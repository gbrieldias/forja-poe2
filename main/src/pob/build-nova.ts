// Uma build que não veio do Path of Building: o personagem pelo registro do jogo, no formato que o motor abre.
// Nenhuma conta aqui: só classe, nível e pontos. Peças e habilidades entram depois, por cima.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { DadosArvore, ExtrasJogo, ParteSkill, Personagem, PontoExtra, SaldoPontos } from '../../../shared/tipos';
import type { SkillSalva } from './motor';

const JOIA = /^Jewel (\d+)$/;
export interface Pontos { versao: string; ids: Record<string, number>; atributos: number[]; bonus: PontoExtra[]; escolhas: PontoExtra[] }
let tab: Pontos | null = null;
export const pontosDe = (dados: string): Pontos => (tab ??= JSON.parse(readFileSync(path.join(dados, 'pontos.json'), 'utf8')) as Pontos);

/** Classe e ascendência. Os pontos dizem em qualquer idioma; o nome no registro só serve quando o jogo está em inglês. */
export function classeDe(d: DadosArvore, nos: number[], nome: string): { classe: string; asc: string } | null {
  const tem = new Set(nos), porNo = new Map(d.nos.map((n) => [n.i, n]));
  for (const i of nos) { const a = porNo.get(i)?.a; if (a) for (const c of d.classes) if (c.asc.some((x) => x.nome === a)) return { classe: c.nome, asc: a }; }
  const c = d.classes.find((x) => x.nome === nome || x.asc.some((a) => a.nome === nome));
  if (c) return { classe: c.nome, asc: c.nome === nome ? '' : nome };
  const inicios = d.ligacoes.flatMap(([a, b]) => (tem.has(a) ? [b] : tem.has(b) ? [a] : [])), l = d.classes.filter((x) => x.inicio != null && inicios.includes(x.inicio));
  // duas classes saem do mesmo lugar da árvore: aí só o nome separa
  return l.length === 1 ? { classe: l[0].nome, asc: '' } : null;
}
/** O que muda as regras de ligação da árvore: joias e passivas que dão outro ponto de partida ou soltam os pontos. Lido do texto delas, em inglês. */
export const regrasDe = (d: DadosArvore, j: Personagem): string => { const tem = new Set(j.nos); return [...Object.entries(j.pecas).filter(([k]) => JOIA.test(k)).map(([, x]) => x.raw), ...d.nos.filter((n) => n.a && tem.has(n.i)).flatMap((n) => n.f)].join('\n'); };
/** O começo da classe, o da ascendência e tudo que se liga a eles. O resto o jogo também não deixaria marcado, a não ser que uma joia ou passiva deixe. */
export function ligados(d: DadosArvore, nos: number[], classe: string, asc: string, regras = ''): { nos: number[]; soltos: number } {
  const quer = new Set(nos), viz = new Map<number, number[]>(), c = d.classes.find((x) => x.nome === classe), outras = [...regras.matchAll(/Allocate Passive Skills from the (\w+)'s starting point/gi)].map((m) => d.inicios?.[m[1]]);
  for (const [a, b] of d.ligacoes) { viz.set(a, [...(viz.get(a) ?? []), b]); viz.set(b, [...(viz.get(b) ?? []), a]); }
  const comeco = [c?.inicio, asc ? d.nos.find((n) => n.t === 'asc' && n.a === asc)?.i : null].filter((x) => x != null), extra = outras.filter((x) => x != null), visto = new Set([...comeco, ...extra]), fila = [...comeco, ...extra];
  while (fila.length) for (const v of viz.get(fila.pop()!) ?? []) if (quer.has(v) && !visto.has(v)) { visto.add(v); fila.push(v); }
  for (const x of extra) if (!comeco.includes(x)) visto.delete(x);
  if (/without being connected|Walk the Paths Not Taken/i.test(regras)) for (const n of nos) visto.add(n);
  return { nos: [...visto], soltos: nos.filter((n) => !visto.has(n)).length };
}
/** O ponto e o caminho mais curto até ele, a partir do que já está marcado. */
export function caminho(d: DadosArvore, marcados: number[], ate: number): number[] {
  const tipo = new Map(d.nos.map((n) => [n.i, n])), alvo = tipo.get(ate), viz = new Map<number, number[]>(), de = new Map<number, number>(marcados.map((m) => [m, m])), fila = [...marcados];
  for (const [a, b] of d.ligacoes) { viz.set(a, [...(viz.get(a) ?? []), b]); viz.set(b, [...(viz.get(b) ?? []), a]); }
  for (let i = 0; i < fila.length && !de.has(ate); i++) for (const v of viz.get(fila[i]) ?? []) { const n = tipo.get(v); if (!de.has(v) && n && n.t !== 'inicio' && n.a === alvo?.a) { de.set(v, fila[i]); fila.push(v); } }
  if (!de.has(ate)) return [];
  const r: number[] = [];
  for (let n = ate; de.get(n) !== n; n = de.get(n)!) r.push(n);
  return r;
}
const limita = (n: number, a: number, b: number): number => Math.max(a, Math.min(b, Math.round(n)));
/** Quantos pontos de atributo vão para cada um. Enquanto a pessoa não diz, ficam repartidos por igual, e a tela pede para conferir. */
export function atributosDe(j: Personagem, nos: number[], p: Pontos): { str: number[]; dex: number[]; int: number[] } {
  // os que a pessoa disse um a um valem primeiro; os outros seguem as quantidades, com os pontos comuns antes dos de um conjunto só
  const q = j.atributos, um = q?.no ?? {}, so = new Set([...j.set1, ...j.set2, ...(j.set3 ?? [])]), todos = nos.filter((n) => p.atributos.includes(n)).sort((a, b) => Number(so.has(a)) - Number(so.has(b)) || a - b);
  const r = { str: [] as number[], dex: [] as number[], int: [] as number[] }, l = todos.filter((n) => { const k = um[n]; if (k) r[k].push(n); return !k; });
  const str = limita((q?.str ?? Math.ceil(todos.length / 3)) - r.str.length, 0, l.length), dex = limita((q?.dex ?? Math.ceil(todos.length / 3)) - r.dex.length, 0, l.length - str);
  r.str.push(...l.slice(0, str)); r.dex.push(...l.slice(str, str + dex)); r.int.push(...l.slice(str + dex));
  return r;
}
const X = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// lacaio que a pessoa escolhe: o nome traz o monstro, e o Path of Building só acha a gema por estes códigos
const lacaio = (en: string): string => en.startsWith('Companion: ') ? ' gemId="Metadata/Items/Gems/SkillGemSummonBeast" skillId="SummonBeastPlayer" variantId="SummonBeast"' : en.startsWith('Spectre: ') ? ' gemId="Metadata/Items/Gems/SkillGemSummonSpectre" skillId="SummonSpectrePlayer" variantId="SummonSpectre"' : '';
export const suportesDados = (j: Personagem): SkillSalva[] => j.skills.filter((s) => s.dada).map((s) => ({ en: s.en, nivel: null, base: null, qualidade: null, suportes: s.suportes, ...(s.dentro ? { dentro: s.dentro } : {}), ...(s.parte ? { parte: s.parte } : {}) }));
export function xmlDoJogo(j: Personagem, d: DadosArvore, p: Pontos): { xml: string; soltos: number } {
  const c = d.classes.find((x) => x.nome === j.classe);
  if (!c) throw new Error('A classe desse personagem não foi reconhecida.');
  const { nos, soltos } = ligados(d, j.nos, j.classe, j.asc, regrasDe(d, j)), tem = new Set(nos), at = atributosDe(j, nos, p), bonus = j.bonus.filter((b) => p.bonus.some((x) => x.no === b.no));
  const troca = [...bonus, ...j.escolhas.filter((e) => tem.has(e.no))].filter((x) => x.op).map((x) => `<VariantOverride nodeId="${x.no}" effectId="${x.op}"/>`).join('');
  // soquete sem ligação com a árvore é dado por peça (óleo no amuleto): quem diz se vale é o motor
  const preso = new Set(d.ligacoes.flat()), pecas = Object.entries(j.pecas).map(([slot, x], i) => ({ slot, id: i + 1, raw: x.raw, no: JOIA.exec(slot)?.[1] })), sets = [j.set1, j.set2, j.set3 ?? []].map((s, i) => { const n = i + 1, l = s.filter((x) => tem.has(x)); return l.length ? `<WeaponSet${n} nodes="${l.join(',')}"/>` : ''; }).join('');
  const gema = (en: string, nivel: number, q: number, s?: ParteSkill, corr = false): string => `<Gem nameSpec="${X(en)}"${lacaio(en)} level="${nivel}" quality="${q}" enabled="true" enableGlobal1="true" enableGlobal2="true" count="1"${corr ? ' corrupted="true" corruptLevel="0"' : ''}${s ? `><StatSetIndex grantedEffect="${X(s.id)}" index="${s.s}"/></Gem>` : '/>'}`;
  // a habilidade que vem de peça ou passiva nasce sozinha no motor: os suportes dela entram depois, por suportesDados
  const skills = j.skills.filter((s) => !s.dada).map((s) => `<Skill enabled="true" set1="${!s.conjunto || s.conjunto === 1}" set2="${!s.conjunto || s.conjunto === 2}" set3="${!s.conjunto || s.conjunto === 3}" mainActiveSkill="${s.parte?.i ?? 1}">${gema(s.en, s.nivel, s.qualidade, s.parte, s.corr)}${(s.dentro ?? []).map((x) => gema(x.en, x.nivel, x.qualidade, s.parte)).join('')}${s.suportes.map((x) => gema(x, 1, 0)).join('')}</Skill>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><PathOfBuilding2><Build level="${limita(j.nivel, 1, 100)}" targetVersion="0_1" characterLevelAutoMode="false" className="${c.nome}" ascendClassName="${j.asc || 'None'}" mainSocketGroup="1" viewMode="TREE"/>`
    + `<Skills activeSkillSet="1"><SkillSet id="1">${skills}</SkillSet></Skills>`
    + `<Items activeItemSet="1">${pecas.map((x) => `<Item id="${x.id}">\n${X(x.raw)}\n</Item>`).join('')}<ItemSet id="1" weaponSet="${j.arma ?? 1}">${pecas.filter((x) => !x.no).map((x) => `<Slot name="${X(x.slot)}" itemId="${x.id}"${/^(Flask|Charm)/.test(x.slot) ? ' active="true"' : ''}/>`).join('')}</ItemSet></Items>`
    + `<Tree activeSpec="1"><Spec treeVersion="${p.versao}" classId="${c.id}" ascendClassId="${j.asc ? c.asc.findIndex((a) => a.nome === j.asc) + 1 : 0}" secondaryAscendClassId="0" masteryEffects="" nodes="${[...nos, ...bonus.map((b) => b.no)].join(',')}">${sets}`
    + `<Sockets>${pecas.filter((x) => x.no && (tem.has(Number(x.no)) || !preso.has(Number(x.no)))).map((x) => `<Socket nodeId="${x.no}" itemId="${x.id}"/>`).join('')}</Sockets><Overrides>${troca}<AttributeOverride strNodes="${at.str.join(',')}" dexNodes="${at.dex.join(',')}" intNodes="${at.int.join(',')}"/></Overrides></Spec></Tree></PathOfBuilding2>`;
  return { xml, soltos };
}
/** O que o registro não diz e a pessoa responde: bônus de missão, escolhas de passiva e atributos. */
/** Encaixe de joia não tem nome: quem o distingue na tela é a passiva notável mais próxima. */
export function pertoDe(d: DadosArvore, no: number, ingles: boolean): string {
  const e = d.nos.find((n) => n.i === no), l = e ? d.nos.filter((n) => n.t === 'notavel' && !n.a).map((n) => ({ n, d: Math.hypot(n.x - e.x, n.y - e.y) })) : [];
  const m = l.length ? l.reduce((a, b) => (b.d < a.d ? b : a)).n : null;
  return m ? (ingles ? m.n : m.p || m.n) : '';
}
/** Pontos de missão por nível de personagem, iguais aos do Path of Building (Build.lua, `acts`). Os de conjunto de armas são outros tantos. */
const MISSAO = [[65, 24], [61, 20], [54, 16], [46, 12], [33, 8], [16, 4]] as const;
/** A ascendência pode dar pontos, trocar pontos comuns por pontos de conjunto e abrir mais um conjunto de armas. Lido do texto em inglês da passiva. */
export function mexeNosPontos(linhas: string[]): [number, number, boolean] | undefined {
  const x = linhas.join('\n'), soma = (re: RegExp) => [...x.matchAll(re)].reduce((s, m) => s + Number(m[1]), 0);
  const da = soma(/Grants (\d+) Passive Skill Points?/gi), vira = soma(/(\d+) Passive Skill Points? becomes? Weapon Set Skill Points?/gi), abre = /additional Weapon Set/i.test(x);
  return da || vira || abre ? [da, vira, abre] : undefined;
}
export function saldoDe(j: Personagem, nos: number[], d: DadosArvore): SaldoPontos {
  // a árvore em uso já vem sem o texto em inglês, com a conta feita em `pts`
  const tem = new Set(nos), asc = d.nos.flatMap((n) => { const p = n.a && tem.has(n.i) ? (n.pts ?? (n.f ? mexeNosPontos(n.f) : undefined)) : undefined; return p ? [p] : []; });
  const missao = MISSAO.find(([n]) => j.nivel >= n)?.[1] ?? 0, ascendencia = asc.reduce((s, p) => s + p[0], 0), nivel = Math.max(0, j.nivel - 1), cabem = nivel + missao + ascendencia;
  const virou = asc.reduce((s, p) => s + p[1], 0), conjuntos = asc.some((p) => p[2]) || j.set3?.length ? 3 : 2, comum = new Set(d.nos.filter((n) => !n.a && n.t !== 'inicio').map((n) => n.i));
  // com cada arma na mão valem os pontos comuns e os dela: o conjunto que mais usa é quem diz se cabe
  const sets = [j.set1, j.set2, j.set3 ?? []].map((s) => s.filter((n) => tem.has(n) && comum.has(n))), so = new Set(sets.flat()), geral = nos.filter((n) => comum.has(n) && !so.has(n)).length;
  return { nivel, missao, ascendencia, cabem, doConjunto: Math.min(cabem, missao + virou), virou, conjuntos, passam: Math.max(0, geral + Math.max(...sets.map((s) => s.length)) - cabem) };
}
export function extrasDe(j: Personagem, d: DadosArvore, p: Pontos, ingles: boolean): ExtrasJogo {
  const { nos, soltos } = ligados(d, j.nos, j.classe, j.asc, regrasDe(d, j)), at = atributosDe(j, nos, p), porNo = new Map(d.nos.map((n) => [n.i, n]));
  const diz = (x: PontoExtra): PontoExtra => ({ no: x.no, nome: x.nome, e: ingles ? x.e : (x.p ?? x.e), ...(x.op ? { op: x.op.map((o) => ({ id: o.id, nome: o.nome, e: ingles ? o.e : (o.p ?? o.e) })) } : {}) });
  const comuns = nos.filter((n) => porNo.get(n)?.t !== 'inicio' && !porNo.get(n)?.a).length;
  return { saldo: saldoDe(j, nos, d), bonus: p.bonus.map(diz), escolhas: p.escolhas.filter((x) => nos.includes(x.no)).map(diz), atributos: { total: at.str.length + at.dex.length + at.int.length, str: at.str.length, dex: at.dex.length, int: at.int.length }, pontos: comuns, ascendencia: nos.filter((n) => porNo.get(n)?.a && porNo.get(n)?.t !== 'asc').length, soltos, faltam: Math.max(0, j.nivel - 1 - comuns), encaixes: nos.filter((n) => porNo.get(n)?.t === 'joia').map((no) => ({ no, perto: pertoDe(d, no, ingles) })), fora: soltos ? j.nos.filter((n) => !nos.includes(n)) : [] };
}
