// O que o otimizador de peças decide sem calcular nada: o que a build não pode perder, quanto cada atributo vale para ela e em que papel.
// Todo número vem de uma conta do Path of Building; aqui eles só são comparados com a build de agora.
import { semAtributo } from './desliga';
import { medida, pontos, variacoes } from './objetivos';
import type { Conta, Exigencia, FiltrosLugar, FiltrosMelhora, LinhaPeca, Medida, Medidas, MinimosResist, ModMedido, Objetivo, Papel, Regras, Sondado } from './tipos';
import { RESISTENCIAS } from './veredito';

/** Enquanto a pessoa não mexe: a build precisa continuar funcionando, e o resto é livre. */
export const REGRAS: Regras = { atributos: true, habilidades: false, vida: false, escudo: false, defesa: null, mesmaBase: false, unicos: true };
export const LUGAR: FiltrosLugar = { ilvl: 0, semCorrompido: true, exige: [], fora: [] };
export const FILTROS: FiltrosMelhora = { teto: 0, moeda: 'divine', ganho: 3, lugares: {} };
/** Os dois anéis, ou as duas mãos, usam os mesmos filtros. */
export const categoriaDe = (slot: string): string => slot.replace(/ \d.*$/, '');
export const lugarDe = (f: FiltrosMelhora, slot: string): FiltrosLugar => f.lugares[categoriaDe(slot)] ?? LUGAR;
const ATR = [['Str', 'Força', 'strength'], ['Dex', 'Destreza', 'dexterity'], ['Int', 'Inteligência', 'intelligence']] as const;
type Le = (c: Conta) => number;
const f = (k: string): Le => (c) => c.ficha[k] ?? 0;
const LE: Record<string, Le> = {
  ...Object.fromEntries(RESISTENCIAS.map(([k, , id]) => [`resist:${id}`, f(k)])), ...Object.fromEntries(ATR.map(([k]) => [`atributo:${k}`, (c: Conta) => f(k)(c) - f(`Req${k}`)(c)])),
  ...Object.fromEntries(RESISTENCIAS.map(([k, , id]) => [`sobra:${id}`, f(`${k}Total`)])), ...Object.fromEntries(ATR.map(([k]) => [`sobra:${k}`, (c: Conta) => f(k)(c) - f(`Req${k}`)(c)])), 'sobra:espirito': f('SpiritUnreserved'),
  'espirito': f('SpiritUnreserved'), 'vida': f('Life'), 'escudo': f('EnergyShield'), 'defesa': f('TotalEHP'),
};
const le = (e: Exigencia): Le => LE[e.id] ?? medida(e.id.replace('minimo:', '') as Medida).le;
/**
 * O que a build tem hoje e a troca não pode tirar. O alvo nunca passa do que ela já tem: quem está abaixo do mínimo só não pode piorar.
 * `sem`: a build com uma peça lisa no lugar. O que falta nela é o que a peça nova precisa trazer.
 * `mais`: o que a peça precisa trazer além do que a build já tem, para outra troca poder acontecer.
 */
export function exigencias(antes: Conta, sem: Conta, regras: Regras, resist: MinimosResist, o: Objetivo, mais: Record<string, number> = {}): Exigencia[] {
  const l: Exigencia[] = [], poe = (id: string, nome: string, alvo: number, un = '', busca?: string) => { const e: Exigencia = { id, nome, alvo, un, falta: 0, ...(busca ? { busca } : {}) }; e.falta = falta(e, sem); l.push(e); };
  for (const [k, t, id] of RESISTENCIAS) { const m = resist[id]; if (m != null) poe(`resist:${id}`, `Resistência a ${t}`, Math.min(m, f(k)(antes)), '%', `pseudo_total_${id}_resistance`); }
  // quem já está com atributo faltando só precisa repor o que faria alguma coisa a mais desligar: exigir o número de hoje esconderia peça boa à toa
  const desliga = semAtributo(antes, sem);
  if (regras.atributos) for (const [k, t, id] of ATR) {
    const a = LE[`atributo:${k}`](antes), s = LE[`atributo:${k}`](sem), pede = Math.max(0, ...desliga.filter((x) => x.k === k).map((x) => x.pede - x.tem));
    poe(`atributo:${k}`, t, a >= 0 ? 0 : Math.min(a, s + pede), '', `pseudo_total_${id}`);
  }
  poe('espirito', 'Espírito livre', Math.min(0, f('SpiritUnreserved')(antes)));
  if (regras.vida) poe('vida', 'Vida', f('Life')(antes));
  if (regras.escudo && f('EnergyShield')(antes) > 0) poe('escudo', 'Escudo de energia', f('EnergyShield')(antes));
  if (regras.defesa != null) poe('defesa', 'Vida efetiva (EHP)', f('TotalEHP')(antes) * (1 - regras.defesa / 100));
  for (const [k, min] of Object.entries(o.minimos) as [Medida, number][]) { const m = medida(k); if (m && !RESISTENCIAS.some((r) => r[1] === k && l.some((e) => e.id === `resist:${r[2]}` && e.alvo >= Math.min(min, m.le(antes))))) poe(`minimo:${k}`, m.nome, Math.min(min, m.le(antes)), m.unidade ?? ''); }
  for (const [k, n] of Object.entries(mais)) {
    const r = RESISTENCIAS.find((x) => x[2] === k), t = ATR.find((x) => x[0] === k), id = `sobra:${k}`;
    if (n > 0 && LE[id]) poe(id, r ? `Resistência a ${r[1]} de sobra` : t ? `${t[1]} de sobra` : 'Espírito de sobra', LE[id](antes) + n, r ? '%' : '', r ? `pseudo_total_${k}_resistance` : t ? `pseudo_total_${t[2]}` : undefined);
  }
  return l;
}
/** O que falta a uma conta, no formato que `mais` aceita. `resto`: o que nenhuma outra peça repõe. */
export function reposicao(l: Exigencia[], c: Conta): { mais: Record<string, number>; falta: { nome: string; n: number; un: string }[]; resto: string[] } {
  const mais: Record<string, number> = {}, ft: { nome: string; n: number; un: string }[] = [], resto: string[] = [];
  for (const e of l) { const n = Math.ceil(falta(e, c)); if (n <= 0) continue; const k = /^(?:resist|atributo):(.+)$/.exec(e.id)?.[1] ?? (e.id === 'espirito' ? 'espirito' : ''); if (k) { mais[k] = n; ft.push({ nome: e.nome, n, un: e.un }); } else resto.push(e.nome); }
  return { mais, falta: ft, resto };
}
export const falta = (e: Exigencia, c: Conta): number => Math.max(0, Math.ceil((e.alvo - le(e)(c)) * 100 - 1e-6) / 100);
/** 0 quando nada falta. Cada exigência conta pelo pedaço que ainda falta dela, e assim 10 de Força e 1.000 de Vida ficam na mesma régua. */
export const faltaToda = (l: Exigencia[], c: Conta): number => l.reduce((s, e) => s + (e.falta > 0 ? falta(e, c) / e.falta : falta(e, c) > 0 ? 1 : 0), 0);
export const ganhoDe = (antes: Conta, c: Conta, o: Objetivo): number => pontos(variacoes(antes, c), o);
const NUM = /\d+(?:\.\d+)?/g;
/** O valor que o site compara: com dois números ("Adds 5 to 10"), a média. */
export const mediaDe = (t: string): number => { const v = (t.match(NUM) ?? []).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1; };

const molde = (t: string): string => t.replace(NUM, '#').replace(/^[+-]/, '').trim().toLowerCase();
/** A peça tem este atributo, com pelo menos `min` somando as linhas dela? A runa não conta: ela não vem com a peça nova. `t`: o atributo em inglês, com qualquer valor. */
export function temAtributo(linhas: Pick<LinhaPeca, 'k' | 't'>[], t: string, min?: number): boolean {
  const m = molde(t), l = linhas.filter((x) => x.k !== 'runa' && molde(x.t) === m);
  return l.length > 0 && (min == null || l.reduce((s, x) => s + mediaDe(x.t), 0) >= min - 1e-6);
}

const PERTO = 0.1;
/**
 * O papel de cada atributo nesta build. Não há tabela: vale o que ele fez nas duas medições, `liso` (sozinho, na peça lisa) e `cheio`
 * (na peça já boa, com o que falta coberto). O que muda de uma para outra é o retorno que cai, ou a combinação que sobe.
 */
export function papel(m: { liso: number; cheio: number; cobre: boolean; medidas: Medidas; topo: number }): Papel {
  if (m.cobre) return 'obrigatorio';
  const g = Math.max(m.liso, m.cheio);
  if (Math.min(m.liso, m.cheio) <= -PERTO && g <= PERTO) return 'incompativel';
  if (g > PERTO && g >= m.topo / 2) return 'prioritario';
  if (m.liso > PERTO && m.cheio > PERTO) return 'desejavel';
  // só rende sozinho, ou só rende acompanhado
  if (g > PERTO || Object.values(m.medidas).some((x) => Math.abs(x ?? 0) >= 1)) return 'situacional';
  return 'irrelevante';
}
/** Junta as duas medições de cada atributo. A lista da peça lisa é a completa. */
export function classifica(liso: Sondado[], cheio: Sondado[], o: Objetivo, exige: Exigencia[], cobre: (m: Sondado) => boolean, tem: (m: Sondado) => boolean): ModMedido[] {
  const C = new Map(cheio.map((m) => [m.familia + m.ids.join(), m])), g = (m?: Sondado) => (m ? pontos(m.v, o) : 0);
  const topo = Math.max(0, ...liso.map((m) => Math.max(g(m), g(C.get(m.familia + m.ids.join())))));
  return liso.filter((m) => !m.parte).map((m) => {
    const c = C.get(m.familia + m.ids.join()), a = g(m), b = c ? g(c) : a, pede = exige.some((e) => e.falta > 0) && cobre(m);
    return { t: m.t, pt: m.pt, tipo: m.tipo, ids: m.ids, familia: m.familia, nivel: m.nivel, ...(m.especial ? { especial: m.especial } : {}), de: m.tiers.at(-1)?.min ?? m.min, ate: m.tiers[0]?.max ?? m.t, liso: a, cheio: b, v: m.v, vCheio: c?.v ?? m.v, tem: tem(m), papel: papel({ liso: a, cheio: b, cobre: pede, medidas: m.v, topo }) };
  }).sort((x, y) => Math.max(y.liso, y.cheio) - Math.max(x.liso, x.cheio));
}
