// Lê gemas, peças, passivas e fases do XML do Path of Building 2, sem abrir o motor.
// Adaptado de pob-build-data.cjs, pob-follow.cjs e roll-ranges.cjs do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import { deflateSync, inflateSync } from 'node:zlib';
import { limpaTitulo, pistas } from '../../../shared/fases';
import type { Conjuntos, Fase, Gema, Grupo, Passivas, PecaRef } from '../../../shared/tipos';
import { gemaDe } from './gemas';

/** O mesmo limite do motor (ajudante/crates/nucleo/src/codigo.rs): acima dele a build abriria e nunca calcularia. */
const MAX = 4_000_000;
export function decodifica(codigo: string): string {
  const c = codigo.trim();
  const ruim = 'Esse código não é do Path of Building. Copie de novo, inteiro.';
  if (c.startsWith('<')) { if (!ehBuild(c)) throw new Error(ruim); return c; }
  if (!/^[A-Za-z0-9_\-+/=\s]+$/.test(c)) throw new Error(ruim);
  let x: string;
  try { x = inflateSync(Buffer.from(c.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'), 'base64'), { maxOutputLength: MAX }).toString('utf8'); } catch (e) { throw new Error((e as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE' ? 'Esta build é grande demais para a Forja abrir. No Path of Building, apague os conjuntos de peças e as árvores que não usa e copie o código de novo.' : ruim); }
  if (/<PathOfBuilding\b/.test(x.slice(0, 400))) throw new Error('Essa build é do Path of Exile 1. A Forja só calcula o Path of Exile 2.');
  if (!ehBuild(x)) throw new Error(ruim);
  return x;
}
export const codifica = (xml: string): string => deflateSync(Buffer.from(xml, 'utf8')).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
const MARK = /<Gem\b[^<>]*?\bnameSpec="((?:Freezing|Voltaic|Sniper(?:'|&apos;|&#39;)s|Bloodhound(?:'|&apos;|&#39;)s) Mark)"[^<>]*>/g;
/** As Marks da build. O Eternal Mark é suporte, e não entra. */
export function marksDe(codigo: string): string[] { try { return [...new Set([...decodifica(codigo).matchAll(MARK)].filter((m) => !/\benabled="false"/.test(m[0])).map((m) => solta(m[1])))]; } catch { return []; } }
/** A mesma build sem o que a Mark dá em luta. A gema continua lá, com o que ela pede e reserva: só o efeito fica desligado, e o dano vira o da habilidade em si, como na tela do jogo. */
export function semMark(codigo: string): string {
  const x = decodifica(codigo), y = x.replace(MARK, (g) => { const l = g.replace(/\senableGlobal[12]="[^"]*"/g, ''), fim = l.endsWith('/>') ? '/>' : '>'; return `${l.slice(0, -fim.length).trimEnd()} enableGlobal1="false" enableGlobal2="false"${fim}`; });
  return x === y ? codigo : codifica(y);
}
export const ehBuild = (x: string): boolean => /^\s*(?:<\?xml[^>]*\?>\s*)?<PathOfBuilding2\b/.test(x) && x.trimEnd().endsWith('</PathOfBuilding2>');

const ponto = (n: number, m: string) => (n <= 0x10ffff ? String.fromCodePoint(n) : m);
const solta = (s: string) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (m, n) => ponto(Number(n), m)).replace(/&#x([0-9a-f]+);/gi, (m, n) => ponto(parseInt(n, 16), m)).replace(/&amp;/g, '&');
type At = Record<string, string>;
function atributos(t: string): At {
  const o: At = {};
  for (const m of t.matchAll(/(?<![\w:-])([A-Za-z_][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o[m[1]] = solta(m[2] ?? m[3] ?? '');
  return o;
}
/** Uma passada com indexOf: texto colado pode ser malicioso, e expressão preguiçosa travaria. */
function* tags(s: string, nome: string): Generator<{ at: At; dentro: string }> {
  const abre = new RegExp(`<${nome}\\b([^<>]*?)(\\/?)>`, 'g'), fecha = `</${nome}>`;
  let m: RegExpExecArray | null;
  while ((m = abre.exec(s))) {
    if (m[2]) { yield { at: atributos(m[1]), dentro: '' }; continue; }
    const i = m.index + m[0].length, f = s.indexOf(fecha, i);
    if (f < 0) return;
    yield { at: atributos(m[1]), dentro: s.slice(i, f) };
    abre.lastIndex = f + fecha.length;
  }
}
const uma = (s: string, n: string) => tags(s, n).next().value ?? null;
const num = (v: string | undefined, p: number): number => { const n = Number(v); return v && v !== 'nil' && Number.isFinite(n) ? n : p; };
const ids = (t?: string) => (t ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0);

// ---------- gemas ----------
function grupo(at: At, dentro: string): Grupo {
  const gemas = [...dentro.matchAll(/<Gem\b([^<>]*?)\/?>/g)].map((m): Gema => {
    const a = atributos(m[1]);
    return { ...gemaDe(a['nameSpec'] ?? '', /SupportGem/i.test(a['gemId'] ?? '') || /^Support/.test(a['skillId'] ?? '')), nivel: num(a['level'], 0) || null, qualidade: num(a['quality'], 0), ligada: a['enabled'] !== 'false' };
  });
  return {
    rotulo: at['label'] === 'nil' ? '' : (at['label'] ?? ''), ligado: at['enabled'] !== 'false', espaco: at['slot'] === 'nil' ? '' : (at['slot'] ?? ''), fonte: at['source'] === 'nil' ? '' : (at['source'] ?? ''),
    conjuntos: [1, 2, 3].filter((n) => at[`set${n}`] !== 'false'), gemas: gemas.filter((g) => g.nome),
  };
}
interface Linha { titulo: string; ativa: boolean }
function conjuntosGemas(x: string): (Linha & { grupos: Grupo[] })[] {
  const s = uma(x, 'Skills');
  if (!s) return [];
  const ativo = num(s.at['activeSkillSet'], 1), l = [...tags(s.dentro, 'SkillSet')];
  return (l.length ? l : [{ at: { id: '1' } as At, dentro: s.dentro }]).map((c, i) => ({
    titulo: c.at['title'] ?? '', ativa: num(c.at['id'], i + 1) === ativo, grupos: [...tags(c.dentro, 'Skill')].map((g) => grupo(g.at, g.dentro)).filter((g) => g.gemas.length),
  }));
}

// ---------- peças ----------
const SOBRE = /^(?:Unique ID|Base Type Id|Item Level|Quality|LevelReq|Level|Sockets|Rune|Limited to|Radius|Requires|Implicits|Armour|Evasion|Evasion Rating|Energy Shield|Ward|Runic Ward|Spirit|Block|Charm Slots|Catalyst|CatalystQuality|Talisman Tier|Has Alt Variant|Selected Variant|Selected Alt Variant|Allow Duplicate Variants|Variant|Version|Selected Version|Base Variant|Selected Base Variant|League|Source|Prefix|Suffix|Crafted|Note|Item Class|ArmourBasePercentile|EvasionBasePercentile|EnergyShieldBasePercentile)\b[^:]*:/i;
const MARCA = /^(?:(?:Twice )?Corrupted|Requires Class .+|Mirrored|Fractured Item|Synthesised Item|Sanctified|Unidentified|Split|Desecrated)$/i;
const ETIQ = /^(?:\{[^}]*\}\s*)+/;
const casas = (n: string) => (n.split('.')[1] ?? '').length;
function comValor(l: string): string {
  const e = ETIQ.exec(l)?.[0] ?? '', t = l.slice(e.length).trim(), r = /\{range:([^}]*)\}/.exec(e);
  if (!r) return t;
  const v = r[1].split(',').map(Number);
  let i = 0;
  return t.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a: string, b: string) => {
    const p = 10 ** Math.max(casas(a), casas(b)), s = v[i++] ?? v[0] ?? 0.5;
    return String(Math.floor((Number(a) + s * (Number(b) - Number(a))) * p + 0.5) / p);
  }).replace(/\+-(?=\d)/g, '-');
}
/** Peça única com versões guarda as linhas de todas: ficam só as da versão escolhida. */
function escolhidas(l: string[]): string[] {
  const tem = (r: string) => l.flatMap((x) => new RegExp(`^${r}: (\\S+)`).exec(x)?.[1] ?? []);
  const alt = l.some((x) => /^Has Alt Variant/.test(x)) ? tem('Selected Alt Variant(?: \\w+)?') : [];
  const v: Record<string, string[]> = { version: tem('Selected Version'), base: tem('Selected Base Variant'), variant: [...tem('Selected Variant'), ...alt] };
  return l.filter((x) => {
    const e = ETIQ.exec(x)?.[0] ?? '';
    return Object.entries(v).every(([k, q]) => { const d = new RegExp(`\\{${k}:([\\d,]+)\\}`).exec(e)?.[1].split(','); return !d || !q.length || d.some((n) => q.includes(n)); });
  });
}
type Item = Omit<PecaRef, 'slot'>;
function item(dentro: string): Item | null {
  const l = solta(dentro.replace(/<[^<>]+>/g, '')).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const rar = /^Rarity:\s*(\w+)/i.exec(l[0] ?? '')?.[1].toUpperCase();
  if (!rar) return null;
  let i = 1;
  const nome = l[i++] ?? '';
  const duas = (rar === 'RARE' || rar === 'UNIQUE') && l[i] && !SOBRE.test(l[i]) && !MARCA.test(l[i]);
  const base = duas ? l[i++] : nome;
  const imp = l.findIndex((x) => /^Implicits:/i.test(x));
  const linhas = escolhidas(l.slice(imp < 0 ? i : imp + 1)).filter((x) => !SOBRE.test(x) && !MARCA.test(x)).map(comValor).filter(Boolean);
  return { nome, base, basePt: base, rar, linhas, pt: linhas, runas: l.filter((x) => /^Rune:\s*(?!None)/.test(x)).length };
}
function conjuntosPecas(x: string): { sets: (Linha & { pecas: PecaRef[] })[]; por: Map<number, Item> } {
  const s = uma(x, 'Items'), por = new Map<number, Item>();
  if (!s) return { sets: [], por };
  for (const t of tags(s.dentro, 'Item')) { const i = item(t.dentro); if (i) por.set(num(t.at['id'], 0), i); }
  const ativo = num(s.at['activeItemSet'], 1);
  const sets = [...tags(s.dentro, 'ItemSet')].map((c, i) => ({
    titulo: c.at['title'] ?? '', ativa: num(c.at['id'], i + 1) === ativo,
    pecas: [...c.dentro.matchAll(/<Slot\b([^<>]*?)\/?>/g)].flatMap((m): PecaRef[] => { const a = atributos(m[1]), p = por.get(num(a['itemId'], 0)); return p && a['name'] && !/Jewel Socket/i.test(a['name']) ? [{ slot: a['name'], ...p }] : []; }),
  }));
  return { sets, por };
}

// ---------- passivas ----------
function arvores(x: string, por: Map<number, Item>): (Linha & { passivas: Passivas })[] {
  const t = uma(x, 'Tree');
  if (!t) return [];
  const ativa = num(t.at['activeSpec'], 1);
  return [...tags(t.dentro, 'Spec')].map((s, i) => {
    const nos = ids(s.at['nodes']), tem = new Set(nos);
    return {
      titulo: s.at['title'] ?? '', ativa: i + 1 === ativa,
      passivas: {
        versao: s.at['treeVersion'] ?? '', classe: num(s.at['classId'], 0), asc: num(s.at['ascendClassId'], 0), nos, set1: ids(uma(s.dentro, 'WeaponSet1')?.at['nodes']), set2: ids(uma(s.dentro, 'WeaponSet2')?.at['nodes']),
        joias: [...s.dentro.matchAll(/<Socket\b([^<>]*?)\/?>/g)].flatMap((m) => { const a = atributos(m[1]), p = por.get(num(a['itemId'], 0)), no = num(a['nodeId'], 0); return p && tem.has(no) ? [{ no, nome: p.nome, base: p.base, rar: p.rar, linhas: p.linhas, pt: p.linhas }] : []; }),
      },
    };
  });
}

// ---------- fases ----------
const chave = (t: string) => limpaTitulo(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export interface Trio<G, A, P> { titulo: string; gemas: G | null; arvore: A | null; pecas: P | null }
/** A lista maior manda; as outras entram pelo título, pela posição quando têm o mesmo tamanho, ou pelo nível escrito. */
export function casa<G extends { titulo: string }, A extends { titulo: string }, P extends { titulo: string }>(g: G[], a: A[], p: P[]): Trio<G, A, P>[] {
  const manda: { titulo: string }[] = [g, a, p].reduce<{ titulo: string }[]>((x, y) => (y.length > x.length ? y : x), []);
  const pega = <T extends { titulo: string }>(l: T[], t: string, i: number, antes: T | null | undefined): T | null => {
    if (!l.length) return null;
    if ((l as unknown) === manda) return l[i];
    if (l.length === 1) return l[0];
    const mesmo = l.find((x) => chave(x.titulo) && chave(x.titulo) === chave(t));
    if (mesmo) return mesmo;
    if (l.length === manda.length) return l[i];
    const n = pistas(t).nivel, ate = n == null ? [] : l.filter((x) => { const m = pistas(x.titulo).nivel; return m != null && m <= n; });
    if (ate.length) return ate.reduce((x, y) => (pistas(y.titulo).nivel! >= pistas(x.titulo).nivel! ? y : x));
    return antes ?? l.find((x) => !manda.some((m) => chave(m.titulo) === chave(x.titulo))) ?? l[0];
  };
  const r: Trio<G, A, P>[] = [];
  manda.forEach((m, i) => { const v = r[i - 1]; r.push({ titulo: m.titulo, gemas: pega(g, m.titulo, i, v?.gemas), arvore: pega(a, m.titulo, i, v?.arvore), pecas: pega(p, m.titulo, i, v?.pecas) }); });
  return r;
}
export function fase(id: string, titulo: string, d: Partial<Fase>): Fase {
  const p = pistas(titulo);
  return { id, titulo: limpaTitulo(titulo), nivel: d.nivel ?? p.nivel, ato: p.ato, grupos: d.grupos ?? [], passivas: d.passivas?.nos.length ? d.passivas : null, pecas: d.pecas ?? [], notas: d.notas ?? '', avisos: d.avisos ?? [], calcula: d.calcula ?? false };
}
export interface BuildLida { classe: string; asc: string; nivel: number; principal: string; notas: string; ativa: Fase; fases: Fase[] }
export function leBuild(xml: string): BuildLida {
  const b = uma(xml, 'Build')?.at ?? {}, g = conjuntosGemas(xml), { sets, por } = conjuntosPecas(xml), a = arvores(xml, por);
  const ativo = <T extends Linha>(l: T[]) => l.find((x) => x.ativa) ?? l[0];
  const da = (id: string, t: string, x?: { grupos: Grupo[] } | null, y?: { passivas: Passivas } | null, z?: { pecas: PecaRef[] } | null) => fase(id, t, { grupos: x?.grupos, passivas: y?.passivas ?? null, pecas: z?.pecas, calcula: true });
  const soc = num(b['mainSocketGroup'], 1), ag = ativo(g)?.grupos ?? [];
  return {
    classe: b['className'] ?? '', asc: /^none$/i.test(b['ascendClassName'] ?? '') ? '' : (b['ascendClassName'] ?? ''), nivel: num(b['level'], 1),
    principal: (ag[soc - 1] ?? ag[0])?.gemas.find((x) => !x.suporte)?.pt ?? '',
    notas: solta(uma(xml, 'Notes')?.dentro ?? '').replace(/\^x[0-9a-f]{6}|\^\d/gi, '').replace(/\r/g, '').trim(),
    ativa: da('ativa', '', ativo(g), ativo(a), ativo(sets)),
    fases: casa(g, a, sets).slice(0, 60).map((t, i) => da(String(i + 1), t.titulo, t.gemas, t.arvore, t.pecas)).filter((f) => f.grupos.length || f.passivas || f.pecas.length),
  };
}
const idSet = (xml: string, n: 'Skills' | 'Items', k: number) => { const l = [...tags(uma(xml, n)?.dentro ?? '', n === 'Skills' ? 'SkillSet' : 'ItemSet')]; return l[k]?.at['id'] ?? String(k + 1); };
const poeAt = (x: string, tag: string, at: string, v: string) => x.replace(new RegExp(`(<${tag}\\b[^<>]*?\\b${at}=")[^"]*(")`), (_, p, q) => p + v + q);
/** Os conjuntos que a pessoa salvou dentro da build no Path of Building. */
export function conjuntos(xml: string): Conjuntos {
  const { sets, por } = conjuntosPecas(xml), nome = (l: Linha[]) => l.map((x, i) => ({ nome: limpaTitulo(x.titulo) || `Conjunto ${i + 1}`, ativo: x.ativa }));
  return { gemas: nome(conjuntosGemas(xml)), pecas: nome(sets), arvore: nome(arvores(xml, por)) };
}
export function comConjunto(xml: string, tipo: keyof Conjuntos, i: number): string {
  return tipo === 'gemas' ? poeAt(xml, 'Skills', 'activeSkillSet', idSet(xml, 'Skills', i)) : tipo === 'pecas' ? poeAt(xml, 'Items', 'activeItemSet', idSet(xml, 'Items', i)) : poeAt(xml, 'Tree', 'activeSpec', String(i + 1));
}
/** Deixa ativos os conjuntos da fase `i`, para o motor calcular ela e não a que estava aberta. */
export function comFase(xml: string, i: number): string {
  const g = conjuntosGemas(xml), { sets, por } = conjuntosPecas(xml), a = arvores(xml, por), t = casa(g, a, sets)[i];
  if (!t) return xml;
  let x = xml;
  if (t.gemas) x = poeAt(x, 'Skills', 'activeSkillSet', idSet(xml, 'Skills', g.indexOf(t.gemas)));
  if (t.pecas) x = poeAt(x, 'Items', 'activeItemSet', idSet(xml, 'Items', sets.indexOf(t.pecas)));
  if (t.arvore) x = poeAt(x, 'Tree', 'activeSpec', String(a.indexOf(t.arvore) + 1));
  return x;
}
