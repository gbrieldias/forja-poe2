// Trabalhador de ferramentas/personagem.mjs: refaz uma build do Path of Building no modelo da Forja e compara as contas das duas.
// As opções de combate (Config) e as runas só planejadas (RuneSlot) saem das duas: não são do personagem.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DadosArvore, Personagem } from '../shared/tipos';
import { novo } from '../main/src/builds/personagem';
import { Ajudante } from '../main/src/pob/ajudante';
import { pontosDe, suportesDados, xmlDoJogo } from '../main/src/pob/build-nova';
import { codifica, decodifica, leBuild } from '../main/src/pob/build-xml';
import { abreGemas } from '../main/src/pob/gemas';
import { Motor, type ResumoBruto, type SkillSalva } from '../main/src/pob/motor';

const dados = path.resolve('dados'), builds = JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>, d = JSON.parse(readFileSync('dados/arvore.json', 'utf8')) as DadosArvore, P = pontosDe(dados);
abreGemas(dados);
const solta = (s: string) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export function paraJogo(xml: string): Personagem {
  const l = leBuild(xml), a = l.ativa, p = a.passivas!, j = novo('Teste', l.classe, l.asc, l.nivel), set3 = (/<WeaponSet3\b[^>]*nodes="([\d,]+)"/.exec([...xml.matchAll(/<Spec\b[\s\S]*?<\/Spec>/g)][Number(/activeSpec="(\d+)"/.exec(xml)?.[1] ?? 1) - 1]?.[0] ?? '')?.[1] ?? '').split(',').filter(Boolean).map(Number), tudo = [...new Set([...p.nos, ...p.set1, ...p.set2, ...set3])];
  const spec = [...xml.matchAll(/<Spec\b[\s\S]*?<\/Spec>/g)][Number(/activeSpec="(\d+)"/.exec(xml)?.[1] ?? 1) - 1]?.[0] ?? '', troca = new Map([...spec.matchAll(/<VariantOverride\b[^>]*>/g)].map((m) => [Number(/nodeId="(\d+)"/.exec(m[0])![1]), Number(/effectId="(\d+)"/.exec(m[0])![1])]));
  const at = (k: string) => (new RegExp(`${k}Nodes="([\\d,]*)"`).exec(spec)?.[1] ?? '').split(',').filter(Boolean).map(Number).filter((n) => tudo.includes(n)).length;
  Object.assign(j, { nos: tudo.filter((n) => !P.bonus.some((b) => b.no === n)), set1: p.set1, set2: p.set2, set3, atributos: { str: at('str'), dex: at('dex'), int: at('int') } });
  j.bonus = P.bonus.filter((b) => tudo.includes(b.no)).map((b) => ({ no: b.no, ...(troca.has(b.no) ? { op: troca.get(b.no) } : {}) }));
  j.escolhas = P.escolhas.filter((b) => troca.has(b.no) && tudo.includes(b.no)).map((b) => ({ no: b.no, op: troca.get(b.no) }));
  const um: Record<string, 'str' | 'dex' | 'int'> = {};
  for (const k of ['str', 'dex', 'int'] as const) for (const n of (new RegExp(`${k}Nodes="([\\d,]*)"`).exec(spec)?.[1] ?? '').split(',').filter(Boolean)) um[n] = k;
  j.atributos!.no = um; j.arma = /<ItemSet\b[^>]*weaponSet="2"/.test(new RegExp(`<ItemSet\\b[^>]*\\bid="${/activeItemSet="(\d+)"/.exec(xml)?.[1] ?? 1}"[^>]*>`).exec(xml)?.[0] ?? '') ? 2 : 1;
  const itens = new Map([...xml.matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)].map((m) => [/\bid="(\d+)"/.exec(m[1])![1], solta(m[2].replace(/<[^<>]+>/g, '')).trim()]));
  const set = new RegExp(`<ItemSet\\b[^>]*\\bid="${/activeItemSet="(\d+)"/.exec(xml)?.[1] ?? 1}"[\\s\\S]*?</ItemSet>`).exec(xml)?.[0] ?? '';
  const poe = (slot: string, id?: string) => { const raw = itens.get(id ?? ''); if (raw) j.pecas[slot] = { raw, de: 'mao', quando: 0 }; };
  for (const m of set.matchAll(/<Slot\b[^>]*>/g)) { const n = solta(/name="([^"]*)"/.exec(m[0])?.[1] ?? ''); poe(n, /itemId="(\d+)"/.exec(m[0])?.[1]); }
  for (const m of spec.matchAll(/<Socket\b[^>]*>/g)) poe(`Jewel ${/nodeId="(\d+)"/.exec(m[0])![1]}`, /itemId="(\d+)"/.exec(m[0])?.[1]);
  const at2 = (s: string, k: string) => solta(new RegExp(`\\b${k}="([^"]*)"`).exec(s)?.[1] ?? '').replace(/^nil$/, '');
  const gs = new RegExp(`<SkillSet\\b[^>]*\\bid="${/activeSkillSet="(\d+)"/.exec(xml)?.[1] ?? 1}"[\\s\\S]*?</SkillSet>`).exec(xml)?.[0] ?? '';
  for (const [, cab, dentro] of gs.matchAll(/<Skill\b([^>]*[^/])>([\s\S]*?)<\/Skill>/g)) {
    if (at2(cab, 'enabled') !== 'true') continue;
    const l = [...dentro.matchAll(/<Gem\b([^>]*?)(\/>|>([\s\S]*?)<\/Gem>)/g)].map((m) => ({ en: at2(m[1], 'nameSpec'), sup: /SupportGem/.test(m[1]) || /skillId="Support/.test(m[1]), corr: at2(m[1], 'corrupted') === 'true', ok: at2(m[1], 'enabled') === 'true', nivel: (Number(at2(m[1], 'level')) || 1) + (Number(at2(m[1], 'corruptLevel')) || 0), qualidade: Number(at2(m[1], 'quality')) || 0, st: [...(m[3] ?? '').matchAll(/<StatSetIndex\b[^>]*>/g)].map((x) => [at2(x[0], 'grantedEffect'), Number(at2(x[0], 'index'))] as const) })).filter((x) => x.ok && x.en);
    const [s, ...resto] = l;
    if (!s || s.sup) continue;
    // Exsanguinate só existe dada pela ascendência, mesmo quando quem fez a build a escreveu solta
    const i = Number(at2(cab, 'mainActiveSkill')) || 1, st = l.flatMap((x) => x.st).find((x) => x[0] !== 'index' && x[1] > 1), dada = !!at2(cab, 'source') || s.en === 'Exsanguinate', c = [at2(cab, 'set1'), at2(cab, 'set2')];
    const h: Personagem['skills'][number] = { en: s.en, nivel: s.nivel, qualidade: s.qualidade, suportes: resto.filter((x) => x.sup).map((x) => x.en), dentro: resto.filter((x) => !x.sup), conjunto: c[0] === c[1] ? (c[0] === 'true' ? 0 : 3) : c[0] === 'true' ? 1 : 2, de: 'mao', ...(dada ? { dada } : {}), ...(s.corr ? { corr: true } : {}), ...(i > 1 || st ? { parte: { i, id: st?.[0] ?? 'x', s: st?.[1] ?? 1, nome: '' } } : {}) };
    if (!dada || resto.length || h.parte) j.skills.push(h);
  }
  return j;
}
const VE = ['Life', 'Mana', 'EnergyShield', 'Armour', 'Evasion', 'FireResist', 'ColdResist', 'LightningResist', 'ChaosResist', 'Str', 'Dex', 'Int', 'Spirit'];
async function uma(id: string): Promise<void> {
  const pasta = mkdtempSync(path.join(tmpdir(), 'forja-p-')), a = new Ajudante('ajudante/target/release/forja-ajudante.exe', '--motor', dados, path.join(pasta, 'log'), 60_000), m = new Motor(a);
  const o = { id, quem: '', skill: '', dps: [0, 0], dif: [] as string[], solta: 0, erro: '' };
  try {
    const xml = decodifica(builds[id]).replace(/<Config\b[^>]*\/>|<Config\b[\s\S]*?<\/Config>|<RuneSlot\b[^>]*\/>/g, ''), j = paraJogo(xml), n = xmlDoJogo(j, d, P);
    o.solta = n.soltos;
    const s = (codigo: string, manual: string | null, skills: SkillSalva[] = []) => ({ codigo, pecas: {}, nivel: null, skills, cenario: 'mapa', proprio: {}, manual });
    let r2: ResumoBruto; const r1 = await m.conta<ResumoBruto>(s(codifica(xml), null), 'abrir');
    r2 = await m.conta<ResumoBruto>(s(codifica(n.xml), r1.usar, suportesDados(j)), 'abrir');
    // a gema da pessoa e a mesma habilidade dada por uma passiva trocam de ordem: aí vale a outra
    const irma = r1.usar?.replace(/#1$/, '#2');
    if (irma !== r1.usar && [...xml.matchAll(new RegExp(`<Skill\\b[^>]*>\\s*<Gem\\b[^>]*nameSpec="${r1.usar!.slice(0, -2)}"`, 'g'))].length > 1) { const o = await m.conta<ResumoBruto>(s(codifica(n.xml), irma!, suportesDados(j)), 'abrir'), longe = (r: ResumoBruto) => Math.abs((r.conta?.dps ?? 0) - (r1.conta?.dps ?? 0)); if (longe(o) < longe(r2)) r2 = o; }
    Object.assign(o, { quem: r1.asc || r1.classe, skill: r1.usar ?? '' });
    const f1 = r1.conta?.ficha ?? {}, f2 = r2.conta?.ficha ?? {};
    for (const k of VE) if (Math.abs((f1[k] ?? 0) - (f2[k] ?? 0)) > 0.5) o.dif.push(`${k} ${f1[k]} -> ${f2[k]}`);
    o.dps = [r1.conta?.dps ?? 0, r2.conta?.dps ?? 0];
    if (r1.asc !== r2.asc || r1.nivel !== r2.nivel) o.dif.push(`${r1.asc} ${r1.nivel} -> ${r2.asc} ${r2.nivel}`);
    if (r1.nos !== r2.nos) o.dif.push(`pontos ${r1.nos} -> ${r2.nos}`);
  } catch (e) { o.erro = (e as Error).message; } finally { a.desliga(); rmSync(pasta, { recursive: true, force: true, maxRetries: 5 }); }
  console.log(JSON.stringify(o));
}
if (path.basename(process.argv[1] ?? '') === 'personagem.cjs') void (async () => { for (const id of process.argv.slice(2)) await uma(id); process.exit(0); })();
