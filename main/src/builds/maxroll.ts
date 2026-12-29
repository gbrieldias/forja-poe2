// Guia ou planner do Maxroll -> fases. O planner usa números internos do jogo, traduzidos por dados/itens-maxroll.json.
// Adaptado de import-maxroll.cjs do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { DadosArvore, Fase, Grupo, Passivas, PecaRef, Referencia } from '../../../shared/tipos';
import { casa, fase } from '../pob/build-xml';
import { gemaDe, nomePorId } from '../pob/gemas';
import { baixa, baixaJson } from '../services/rede';

type J = Record<string, any>;
/** O que o motor precisa para montar a fase no Path of Building (F.montar, em motor.lua). As contas são todas dele. */
export interface PecaMontada { slot: string; no: number; base: string; rar: string; nome: string; q: number; corr: boolean; imp: string[]; enc: string[]; exp: string[]; runas: string[] }
export interface Montagem {
  niveis: true; itens: PecaMontada[]; gemas: { gemas: { id: string; nivel: number; q: number; corr: boolean }[]; weaponSet: string }[];
  arvore: { mainTree: { selectedSlugs: string[] }; set1Tree: { selectedSlugs: string[] }; set2Tree: { selectedSlugs: string[] }; attributeNodes: { nodeSlug: string; attribute: string }[] }; faltas: string[];
}
const arr = (v: unknown): J[] => (Array.isArray(v) ? v : []);
const ESPACO: Record<string, string> = { Weapon: 'Weapon 1', Offhand: 'Weapon 2', Weapon2: 'Weapon 1 Swap', Offhand2: 'Weapon 2 Swap', Helm: 'Helmet', BodyArmour: 'Body Armour', Gloves: 'Gloves', Boots: 'Boots', Belt: 'Belt', Amulet: 'Amulet', Ring: 'Ring 1', LeftRing: 'Ring 1', RightRing: 'Ring 2', Ring2: 'Ring 2', ExtraRing: 'Ring 3' };
interface Catalogo { uniques: Record<string, { name: string; base: string }>; mods: Record<string, string[]> }
let cat: Catalogo | null = null;

function grupos(p: J | null): Grupo[] {
  return arr(p?.['skills']).map((s): Grupo => ({
    rotulo: '', ligado: true, espaco: '', fonte: '', conjuntos: [1, 2, 3],
    gemas: arr(s['gems']).filter((g) => g?.['id']).map((g) => {
      const cru = String(g['id']), n = nomePorId(cru) ?? cru.split('/').pop()!.replace(/^(?:Skill|Support)Gem/, '').replace(/([a-z])([A-Z0-9])/g, '$1 $2').trim();
      return { ...gemaDe(n, /SupportGem/.test(cru)), nivel: Number.isInteger(g['level']) && g['level'] > 0 ? g['level'] : null };
    }),
  })).filter((g) => g.gemas.length);
}
/** O histórico é uma lista de passivas, ou de passos que põem e tiram: refaz na ordem. */
export function passivas(v: J | null, versao: string, classe: number, asc: number): Passivas | null {
  const nos = new Map<number, number>();
  const id = (n: unknown) => Number(typeof n === 'object' && n ? (n as J)['id'] : n);
  const poe = (n: any) => nos.set(id(n), n?.set === 1 || n?.set === 2 ? n.set : 0);
  for (const h of arr(v?.['history'])) {
    if (h && typeof h === 'object' && (Array.isArray(h['add']) || Array.isArray(h['remove']))) { arr(h['add']).forEach(poe); arr(h['remove']).forEach((n) => nos.delete(id(n))); } else poe(h);
  }
  const l = (c?: number) => [...nos].filter(([n, s]) => Number.isInteger(n) && n > 0 && (c == null || s === c)).map(([n]) => n);
  return nos.size ? { versao, classe, asc, nos: l(), set1: l(1), set2: l(2), joias: [] } : null;
}
function mods(g: J | undefined): string[] {
  return Object.entries(g ?? {}).flatMap(([m, v]) => {
    const linhas = Object.hasOwn(cat!.mods, m) ? cat!.mods[m] : [], restam = Object.values((v as J) ?? {}).filter((x): x is number => typeof x === 'number');
    // uma faixa e um número só: vale o do guia, mesmo que a faixa da tabela seja de outra versão do jogo
    const so = restam.length === 1 && linhas.join(' ').split('(').length === 2 && linhas.join(' ').match(/\(-?[\d.]+-(-?[\d.]+)\)/) ? Math.abs(restam[0]) : null;
    return linhas.map((l) => l.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (tudo, a, b) => {
      const [x, y] = [Number(a), Number(b)].sort((p, q) => p - q), i = restam.findIndex((r) => (r >= x && r <= y) || (Math.abs(r) >= x && Math.abs(r) <= y));
      return i < 0 ? (so != null && x >= 0 ? String(so) : tudo) : String(x < 0 ? restam.splice(i, 1)[0] : Math.abs(restam.splice(i, 1)[0]));
    }));
  });
}
function pecas(v: J | null, itens: J): PecaRef[] {
  return Object.entries((v?.['items'] as J) ?? {}).flatMap(([e, n]): PecaRef[] => {
    const it = itens[n as string] as J | undefined, slot = ESPACO[e] ?? (/^(Flask|Charm)(\d)$/.exec(e)?.slice(1).join(' ') ?? '');
    if (!it || !slot) return [];
    const u = it['unique'] && Object.hasOwn(cat!.uniques, it['unique']) ? cat!.uniques[it['unique']] : null;
    const nome = it['name'] && it['name'] !== 'New Item' ? String(it['name']) : (u?.name ?? ''), m = it['mods'] as J | undefined;
    const linhas = ['enchant', 'implicit', 'fractured', 'explicit', 'crafted'].flatMap((k) => mods(m?.[k]));
    return nome || linhas.length ? [{ slot, nome, base: u?.base ?? '', basePt: u?.base ?? '', rar: String(it['rarity'] ?? (u ? 'UNIQUE' : 'RARE')).toUpperCase(), linhas, pt: linhas, runas: 0 }] : [];
  });
}
let runas: Record<string, string> = {};
/** Atributos que citam uma passiva pelo número dela. */
const PASSIVA: Record<string, (n: string) => string> = {
  mod_granted_passive_hash: (n) => `Allocates ${n}`, unique_jewel_grants_notable_hash_1: (n) => `Allocates ${n}`, unique_jewel_grants_notable_hash_2: (n) => `Allocates ${n}`, unique_jewel_grants_notable_hash_3: (n) => `Allocates ${n}`,
  local_unique_jewel_disconnected_passives_can_be_allocated_around_keystone_hash: (n) => `Passives in radius of ${n} can be Allocated without being connected to your tree`,
};
const no = (n: number): string => `node-${n}`;
export function monta(x: { gemas: J | null; arvore: J | null; pecas: J | null }, itens: J, p: Passivas | null, nomeNo: Map<number, string>): Montagem {
  const faltas = new Set<string>(), fora = new Set([...(p?.set1 ?? []), ...(p?.set2 ?? [])]);
  const peca = (n: unknown, slot: string, onde = 0): PecaMontada[] => {
    const it = itens[String(n)] as J | undefined;
    if (!it?.['base']) return [];
    const u = it['unique'] && Object.hasOwn(cat!.uniques, it['unique']) ? cat!.uniques[it['unique']] : null, rar = String(it['rarity'] ?? 'rare').toUpperCase();
    const nome = u?.name || (it['name'] && it['name'] !== 'New Item' ? String(it['name']) : 'Guia').replace(/[\r\n]/g, ' ').slice(0, 80);
    if (rar === 'UNIQUE' && !u) { faltas.add('Uma peça única do guia não foi reconhecida.'); return []; }
    let perdeu = 0;
    const linhas = (q: string): string[] => Object.entries((it['mods']?.[q] as J) ?? {}).flatMap(([m, v]) => {
      const cita = Object.entries((v as J) ?? {}).flatMap(([k, h]) => (Object.hasOwn(PASSIVA, k) && nomeNo.has(h as number) ? [PASSIVA[k](nomeNo.get(h as number)!)] : []));
      if (cita.length) return cita;
      const l = mods({ [m]: v });
      // sem número nenhum é a habilidade que o único concede: o motor tira da ficha dele
      if (l.some((s) => / all 0 Skills/.test(s))) { perdeu++; return []; }
      if (!l.length && !(u && Object.entries((v as J) ?? {}).every(([k]) => k === 'dummy_stat_display_nothing'))) perdeu++;
      return l;
    });
    const r = { slot, no: onde, base: String(it['base']), rar, nome, q: Number.isInteger(it['quality']) && it['quality'] > 0 && it['quality'] <= 60 ? it['quality'] : 0, corr: (Number(it['flags']) & 1) === 1, imp: linhas('implicit'), enc: linhas('enchant'), exp: [...linhas('fractured'), ...linhas('explicit'), ...linhas('crafted')], runas: [] as string[] };
    for (const s of Array.isArray(it['sockets']) ? it['sockets'] : []) { if (!s) continue; const k = runas[String(s).split('/').pop()!]; if (k) r.runas.push(k); else faltas.add(`${nome}: uma runa não foi reconhecida.`); }
    if (perdeu) faltas.add(`${nome === 'Guia' ? 'Uma peça' : nome}: ${perdeu === 1 ? '1 atributo não foi reconhecido' : `${perdeu} atributos não foram reconhecidos`}.`);
    return [r];
  };
  const eq = Object.entries((x.pecas?.['items'] as J) ?? {}).flatMap(([e, n]) => { const slot = ESPACO[e] ?? (/^(Flask|Charm)(\d)$/.exec(e)?.slice(1).join(' ') ?? ''); return slot ? peca(n, slot) : []; });
  const joias = Object.entries((x.arvore?.['jewels'] as J) ?? {}).flatMap(([k, n]) => (/^\d+$/.test(k) ? peca(n, '', Number(k)) : []));
  return {
    niveis: true, itens: [...eq, ...joias], faltas: [...faltas],
    gemas: arr(x.gemas?.['skills']).map((s) => ({ weaponSet: s['weaponSet'] === 1 || s['weaponSet'] === 2 ? String(s['weaponSet']) : '', gemas: arr(s['gems']).filter((g) => g?.['id']).map((g) => ({ id: String(g['id']), nivel: Number.isInteger(g['level']) && g['level'] > 0 && g['level'] <= 40 ? g['level'] : 1, q: Number.isInteger(g['quality']) && g['quality'] > 0 && g['quality'] <= 40 ? g['quality'] : 0, corr: g['corrupted'] === true })) })).filter((s) => s.gemas.length),
    arvore: {
      mainTree: { selectedSlugs: (p?.nos ?? []).filter((n) => !fora.has(n)).map(no) }, set1Tree: { selectedSlugs: (p?.set1 ?? []).map(no) }, set2Tree: { selectedSlugs: (p?.set2 ?? []).map(no) },
      attributeNodes: Object.entries((x.arvore?.['attributes'] as J) ?? {}).flatMap(([k, v]) => (/^\d+$/.test(k) && ['str', 'dex', 'int'][v as number] ? [{ nodeSlug: no(Number(k)), attribute: ['str', 'dex', 'int'][v as number] }] : [])),
    },
  };
}
function texto(v: unknown, fundo = 0): string {
  if (typeof v === 'string') return v.replace(/<br\s*\/?>|<\/(?:p|div|li|h\d)>/gi, '\n').replace(/<[^<>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  const n = v as J | null;
  if (!n || typeof n !== 'object' || fundo > 40) return '';
  const eu = typeof n['text'] === 'string' ? n['text'] : n['type'] === 'linebreak' ? '\n' : '';
  return eu + arr(n['root'] ? [n['root']] : n['children']).map((f) => texto(f, fundo + 1)).join('') + (/paragraph|heading|listitem|quote/.test(String(n['type'])) ? '\n' : '');
}

export function doPlanner(planner: J, url: string, arv: DadosArvore, dados: string): Omit<Referencia, 'id' | 'importada'> & { montagens: Montagem[] } {
  if (!cat) {
    const c = JSON.parse(readFileSync(path.join(dados, 'itens-maxroll.json'), 'utf8')) as Catalogo;
    const extra = JSON.parse(readFileSync(path.join(dados, 'maxroll-extra.json'), 'utf8')) as { runas: Record<string, string>; mods: Record<string, string[]> };
    runas = extra.runas;
    cat = { ...c, mods: { ...extra.mods, ...c.mods } };
  }
  let d: J;
  try { d = typeof planner?.['data'] === 'string' ? JSON.parse(planner['data']) : planner?.['data']; } catch { throw new Error('Não foi possível ler o planner enviado pelo Maxroll.'); }
  const perfis = arr(d?.['profiles']);
  if (!perfis.length) throw new Error('Esse planner do Maxroll está vazio.');
  const cod = String(perfis[0]['ascendancy'] ?? '');
  const c = arv.classes.find((x) => x.asc.some((a) => a.interno === cod)) ?? arv.classes.find((x) => x.nome === cod.replace(/\d+[a-z]?$/, ''));
  const ia = c ? c.asc.findIndex((a) => a.interno === cod) : -1;
  const com = (v: J): J & { titulo: string } => ({ ...v, titulo: String(v['name'] ?? '') });
  const nv = (o: J | null): number | null => { const n = o?.['buildMetadata']?.minLevel; return Number.isInteger(n) && n > 0 && n <= 100 ? n : null; };
  const nomeNo = new Map(arv.nos.map((n) => [n.i, n.n]));
  const pares = perfis.flatMap((p, i): { f: Fase; m: Montagem }[] => {
    const t = casa(arr(p['skills']?.steps).map(com), arr(p['passives']?.variants).map(com), arr(p['equipment']?.variants).map(com));
    const nome = String(p['name'] ?? '');
    return (t.length ? t : [{ titulo: '', gemas: null, arvore: null, pecas: null }]).map((x, k) => { const ps = passivas(x.arvore, arv.versao, c?.id ?? 0, ia + 1); return { m: monta(x, d['items'] ?? {}, ps, nomeNo), f: fase(`${i + 1}.${k + 1}`, t.length > 1 && x.titulo ? (nome ? `${nome}: ${x.titulo}` : x.titulo) : nome || x.titulo, {
      nivel: (k === 0 ? nv(p) : null) ?? nv(x.gemas), grupos: grupos(x.gemas), passivas: ps, pecas: pecas(x.pecas, d['items'] ?? {}),
      notas: k ? '' : ['skills', 'passives', 'equipment'].map((q) => texto(p['widgetNotes']?.[q]).trim()).filter(Boolean).join('\n\n').slice(0, 8000),
    }) }; });
  }).filter(({ f }) => f.grupos.length || f.passivas || f.pecas.length);
  const fases = pares.map((x) => x.f);
  if (!fases.length) throw new Error('Esse guia do Maxroll não tem gemas, peças nem árvore preenchidas.');
  return { nome: String(planner['name'] || perfis[0]['name'] || 'Guia do Maxroll').slice(0, 80), classe: c?.nome ?? '', ascendencia: ia >= 0 ? c!.asc[ia].nome : '', origem: { tipo: 'maxroll', url }, notas: '', principal: fases.at(-1)!.grupos[0]?.gemas.find((g) => !g.suporte)?.pt ?? '', fases, montagens: pares.map((x) => x.m) };
}
export async function maxroll(f: { url: string; id: string | null }, arv: DadosArvore, dados: string): Promise<ReturnType<typeof doPlanner>> {
  let id = f.id;
  if (!id) {
    const h = await baixa(f.url);
    // links de itens no texto também citam planners: vale primeiro o que está no quadro do planner
    for (const m of h.matchAll(/<[a-z][^>]*\bdata-poe2-profile=["']([A-Za-z0-9_-]{1,80})["'][^>]*>/gi)) if (/data-poe2-id=["']planner["']/i.test(m[0])) { id = m[1]; break; }
    id ??= /data-poe2-profile=["']([A-Za-z0-9_-]{1,80})["']/.exec(h)?.[1] ?? null;
    if (!id) throw new Error('Nenhuma build encontrada nesse guia do Maxroll. Abra o planner do guia e copie o link dele.');
  }
  return doPlanner(await baixaJson<J>(`https://planners.maxroll.gg/profiles/poe2/${id}`), f.url, arv, dados);
}
