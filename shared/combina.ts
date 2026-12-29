// Que peças trocar juntas, com quanto dinheiro. Uma peça sozinha pode ser reprovada por derrubar uma resistência que outra troca repõe.
// São conjuntos demais para calcular todos. Um modelo barato prevê cada um a partir das trocas sozinhas, e o Path of Building calcula
// inteiros os promissores e uma cota dos que o modelo não sabe julgar. Nenhuma previsão chega à tela: só entra conjunto calculado.
import { sacrifica, variacoes } from './objetivos';
import { falta, ganhoDe } from './otimiza';
import type { Conta, Exigencia, NomePlano, Objetivo } from './tipos';

export interface Opcao { id: string; slot: string; /** a mesma peça oferecida em dois lugares, como um anel: só dá para vestir uma vez */ peca?: string; /** null: sem preço, e por isso fora do orçamento */ divine: number | null }
/** Um conjunto calculado inteiro. */
export interface Feito { ids: string[]; c: Conta; ganho: number; quebra: string[]; custo: number | null; /** o que o objetivo pede e este conjunto piora de verdade: é uma escolha da pessoa, nunca uma recomendação */ troca?: string }
/** Dá para recomendar: não quebra nada nem abre mão do que foi pedido. */
export const limpo = (x: { quebra: string[]; troca?: string }): boolean => !x.quebra.length && !x.troca;
export interface PedidoCombina {
  ops: Opcao[]; antes: Conta; o: Objetivo; exige: Exigencia[];
  /** quantas peças trocar, no máximo */ max: number;
  /** em Divine Orb; 0: sem limite */ teto: number;
  /** quantos conjuntos de duas ou mais peças calcular */ contas: number;
  calcula: (l: string[][]) => Promise<(Conta | null)[]>;
  nota: (c: Conta, ids: string[]) => { ganho: number; quebra: string[]; troca?: string };
  diz?: (feitas: number, de: number) => void;
  /** a pessoa mandou parar: devolve o que já foi calculado */ parou?: () => boolean;
}
const SOMA = /^(?:Str|Dex|Int|Spirit\w*|ManaRegenRecovery|LifeRegenRecovery|EffectiveMovementSpeedMod|EffectiveLootRarityMod|BlockChance)$/;
const RES = ['Fire', 'Cold', 'Lightning', 'Chaos'] as const;
/** O que a build viraria com as trocas juntas, se elas não interagissem: dano e defesa multiplicam, resistência e atributo somam. */
export function preve(antes: Conta, l: Conta[]): Conta {
  if (l.length === 1) return l[0];
  const a = antes.ficha, ficha: Record<string, number> = {};
  for (const k of Object.keys(a)) {
    const v = a[k] ?? 0;
    if (/^Req/.test(k)) ficha[k] = Math.max(...l.map((c) => c.ficha[k] ?? 0));
    else if (SOMA.test(k) || /Resist/.test(k) || v <= 0) ficha[k] = l.reduce((s, c) => s + (c.ficha[k] ?? 0) - v, v);
    else ficha[k] = l.reduce((s, c) => s * ((c.ficha[k] ?? 0) / v), v);
  }
  // o limite de cada resistência é o que alguma das contas mostrou; passar dele é sobra, e a sobra de uma peça paga a falta de outra
  for (const r of RES) { const k = `${r}Resist`, t = `${k}Total`; if (a[t] == null) continue; const topo = Math.max(75, ...[antes, ...l].map((c) => (c.ficha[t] > c.ficha[k] ? c.ficha[k] : 0))); ficha[k] = Math.min(topo, ficha[t]); }
  const vezes = (q: (c: Conta) => number): number => { const v = q(antes); return v > 0 ? l.reduce((s, c) => s * (q(c) / v), v) : l.reduce((s, c) => s + q(c) - v, v); };
  const of: Record<string, number> = {}; for (const k of Object.keys(antes.of)) of[k] = vezes((c) => c.of[k] ?? 0);
  const outras = antes.outras ? Object.fromEntries(Object.keys(antes.outras).map((k) => [k, vezes((c) => c.outras?.[k] ?? 0)])) : undefined;
  return { ...antes, dps: vezes((c) => c.dps), ficha, of, ...(outras ? { outras } : {}), ...(antes.ambush ? { ambush: { ...antes.ambush, total: vezes((c) => c.ambush?.total ?? 0) } } : {}), desligada: l.find((c) => c.desligada)?.desligada } as Conta;
}
export const chaveDe = (ids: string[]): string => [...ids].sort().join('\u0001');
const DANO: Objetivo = { id: 'dano', pesos: { dps: 1 }, minimos: {} }, DEFESA: Objetivo = { id: 'defesa', pesos: { ehp: 1, golpe: 1 }, minimos: {} };
/** Peças de cada espaço que entram na disputa em conjunto, por critério: sem isso duzentos anúncios dariam milhões de conjuntos. */
const POR_CRITERIO = 7;

export async function combina(p: PedidoCombina): Promise<Feito[]> {
  const feitos = new Map<string, Feito>(), op = new Map(p.ops.map((x) => [x.id, x])), custo = (ids: string[]): number | null => ids.reduce<number | null>((s, i) => { const d = op.get(i)!.divine; return s == null || d == null ? null : s + d; }, 0);
  const cabe = (ids: string[]): boolean => { if (new Set(ids.map((i) => op.get(i)!.slot)).size < ids.length || new Set(ids.map((i) => op.get(i)!.peca ?? i)).size < ids.length || ids.some((i, k) => ids.indexOf(i) !== k)) return false; const c = custo(ids); return p.teto <= 0 || (c != null && c <= p.teto * 1.0001); };
  const parou = p.parou ?? (() => false); let gastas = 0;
  const faz = async (l: string[][]): Promise<void> => {
    const novos = l.filter((x, i) => !feitos.has(chaveDe(x)) && l.findIndex((y) => chaveDe(y) === chaveDe(x)) === i);
    for (let i = 0; i < novos.length && !parou(); i += 24) {
      const lote = novos.slice(i, i + 24), cs = await p.calcula(lote); gastas += lote.filter((x) => x.length > 1).length;
      lote.forEach((ids, k) => { const c = cs[k]; if (c) feitos.set(chaveDe(ids), { ids, c, custo: custo(ids), ...p.nota(c, ids) }); });
      if (l[0].length > 1) p.diz?.(Math.min(gastas, p.contas), p.contas);
    }
  };
  await faz(p.ops.filter((x) => cabe([x.id])).map((x) => [x.id]));
  if (p.max < 2) return [...feitos.values()];
  const so = (id: string) => feitos.get(id)!, vivos = p.ops.filter((x) => feitos.has(x.id) && !so(x.id).c.desligada);
  // de cada espaço ficam as boas por motivos diferentes: ganho, ganho sem olhar o que quebra, um lado só, preço, e as que têm sobra para emprestar
  const usa = new Set<string>(), de = Map.groupBy(vivos, (x) => x.slot);
  for (const l of de.values()) {
    const poe = (nota: (id: string) => number, qual: (id: string) => boolean = () => true) => l.map((x) => x.id).filter(qual).sort((a, b) => nota(b) - nota(a)).slice(0, POR_CRITERIO).forEach((x) => usa.add(x));
    poe((i) => so(i).ganho, (i) => limpo(so(i))); poe((i) => so(i).ganho); poe((i) => ganhoDe(p.antes, so(i).c, DANO)); poe((i) => ganhoDe(p.antes, so(i).c, DEFESA));
    poe((i) => so(i).ganho / Math.max(0.05, op.get(i)!.divine ?? Infinity), (i) => so(i).ganho > 0);
    for (const k of [...RES.map((r) => `${r}ResistTotal`), 'Str', 'Dex', 'Int', 'SpiritUnreserved']) l.map((x) => x.id).filter((i) => (so(i).c.ficha[k] ?? 0) > (p.antes.ficha[k] ?? 0) && so(i).ganho > -10).sort((a, b) => so(b).ganho + ((so(b).c.ficha[k] ?? 0) - (so(a).c.ficha[k] ?? 0)) * 0.1 - so(a).ganho).slice(0, 3).forEach((x) => usa.add(x));
  }
  const ops = [...usa], maisCara = Math.max(0, ...ops.map((x) => op.get(x)!.divine ?? 0));
  // faixas de preço: sem limite de gasto, a peça mais cara da lista tomaria a busca inteira, e o bom conjunto barato nunca seria calculado
  const CORTES = p.teto > 0 ? [1, 0.5, 0.2].map((x) => x * p.teto) : [Infinity, ...(maisCara > 1 ? [maisCara * 0.1, maisCara * 0.01] : [])];
  interface Ideia { ids: string[]; g: number; dano: number; defesa: number; faltam: number; custo: number }
  /** quanto a conta de verdade passou da previsão em cada par: em conjuntos maiores o erro conhecido entra na conta */
  const erro = new Map<string, number>();
  const pensa = (ids: string[]): Ideia => {
    const x = preve(p.antes, ids.map((i) => so(i).c)); let g = ganhoDe(p.antes, x, p.o);
    if (ids.length > 2) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) g += erro.get(chaveDe([ids[i], ids[j]])) ?? 0;
    return { ids, g, dano: ganhoDe(p.antes, x, DANO), defesa: ganhoDe(p.antes, x, DEFESA), faltam: p.exige.reduce((s, e) => s + (falta(e, x) > 0 ? 1 : 0), sacrifica(variacoes(p.antes, x), p.o).length ? 1 : 0), custo: custo(ids) ?? Infinity };
  };
  /** Divide a cota entre motivos: o melhor previsto em cada faixa de preço, um lado só, e os que a previsão reprova por pouco. */
  const escolhe = (l: Ideia[], n: number): string[][] => {
    const bons = l.filter((x) => !x.faltam), quase = l.filter((x) => x.faltam === 1), r = new Map<string, string[]>(), pega = (de: Ideia[], nota: (x: Ideia) => number, q: number) => { let k = 0; for (const x of [...de].sort((a, b) => nota(b) - nota(a))) { if (k >= q) break; const c = chaveDe(x.ids); if (r.has(c) || feitos.has(c)) continue; r.set(c, x.ids); k++; } };
    for (const [i, c] of CORTES.entries()) pega(c === Infinity ? bons : bons.filter((x) => x.custo <= c), (x) => x.g, Math.ceil(n * (CORTES.length === 1 ? 0.6 : [0.4, 0.12, 0.08][i])));
    pega(bons, (x) => x.g / Math.max(0.1, x.custo), Math.ceil(n * 0.08)); pega(bons, (x) => x.dano, Math.ceil(n * 0.08)); pega(bons, (x) => x.defesa, Math.ceil(n * 0.08)); pega(quase, (x) => x.g, Math.ceil(n * 0.12));
    pega(l, (x) => x.g - x.faltam * 5, n - r.size);
    return [...r.values()];
  };
  const cota = p.max > 2 ? [0.4, 0.35] : [0.8]; let nivel = ops.map((x) => [x]);
  for (let t = 2; t <= p.max && !parou(); t++) {
    const ja = new Set<string>(), l: Ideia[] = [];
    for (const b of nivel) for (const x of ops) { if (b.includes(x)) continue; const ids = [...b, x], k = chaveDe(ids); if (ja.has(k)) continue; ja.add(k); if (cabe(ids)) l.push(pensa(ids)); }
    if (!l.length) break;
    await faz(escolhe(l, Math.ceil(p.contas * (cota[t - 2] ?? 0.2))));
    if (t === 2) for (const x of l) { const y = feitos.get(chaveDe(x.ids)); if (y) erro.set(chaveDe(x.ids), y.ganho - x.g); }
    // as bases do próximo tamanho: os melhores conjuntos calculados e os melhores só previstos
    const reais = [...feitos.values()].filter((x) => x.ids.length === t).sort((a, b) => Number(limpo(b)) - Number(limpo(a)) || a.quebra.length - b.quebra.length || b.ganho - a.ganho);
    nivel = [...new Map([...reais.slice(0, 40).map((x) => x.ids), ...[...reais].sort((a, b) => b.ganho - a.ganho).slice(0, 20).map((x) => x.ids), ...l.sort((a, b) => a.faltam - b.faltam || b.g - a.g).slice(0, 60).map((x) => x.ids)].map((x) => [chaveDe(x), x])).values()];
  }
  // retoques: em volta do melhor de cada faixa de preço, troca, tira ou põe uma peça por vez até ninguém ganhar
  const melhor = (c: number): Feito | undefined => [...feitos.values()].filter((x) => limpo(x) && (c === Infinity || (x.custo ?? Infinity) <= c)).sort((a, b) => b.ganho - a.ganho)[0];
  for (let mudou = true; mudou && gastas < p.contas && !parou();) {
    mudou = false;
    for (const c of CORTES) {
      const m = melhor(c); if (!m || gastas >= p.contas || parou()) continue;
      const v = [...(m.ids.length < p.max ? ops.map((x) => [...m.ids, x]) : []), ...m.ids.flatMap((_, i) => { const r = m.ids.filter((_, j) => j !== i); return [r, ...ops.map((x) => [...r, x])]; })].filter((x) => x.length && cabe(x) && !feitos.has(chaveDe(x)) && (custo(x) ?? Infinity) <= c * 1.0001 || (c === Infinity && x.length > 0 && cabe(x) && !feitos.has(chaveDe(x)))).map(pensa).sort((a, b) => a.faltam - b.faltam || b.g - a.g).slice(0, Math.min(24, p.contas - gastas));
      if (v.length) await faz(v.map((x) => x.ids));
      if ((melhor(c)?.ganho ?? -Infinity) > m.ganho + 1e-6) mudou = true;
    }
  }
  return [...feitos.values()];
}

/** O quanto do maior ganho cada plano precisa dar. Dentro disso vale o mais barato: são critérios da Forja, escritos na tela. */
export const PARTE = { economico: 0.5, recomendado: 0.85, maximo: 0.995 } as const;
/** Uma peça caríssima não pode ditar a recomendação: quem dá 70% do ganho do recomendado por um décimo do preço toma o lugar dele. Abaixo de 1 Divine não há o que poupar. */
export const PECHINCHA = { ganho: 0.7, preco: 0.1, desde: 1 } as const;
/** Os planos de investimento, só com conjuntos calculados, com preço e que não quebram nada. Planos iguais viram um só, o de nome mais forte. */
export function planos(l: Feito[], ganhoMin: number): { nome: NomePlano; f: Feito }[] {
  const b = l.filter((x) => limpo(x) && x.custo != null && x.ganho >= ganhoMin), topo = Math.max(...b.map((x) => x.ganho)); if (!b.length) return [];
  const barato = (min: number): Feito => b.filter((x) => x.ganho >= min - 1e-9).sort((x, y) => x.custo! - y.custo! || y.ganho - x.ganho || x.ids.length - y.ids.length)[0];
  const r: { nome: NomePlano; f: Feito }[] = [], poe = (nome: NomePlano, f: Feito | undefined) => { if (f && !r.some((x) => chaveDe(x.f.ids) === chaveDe(f.ids))) r.push({ nome, f }); };
  const caro = barato(topo * PARTE.recomendado), bem = caro.custo! > PECHINCHA.desde ? b.filter((x) => x.custo! <= caro.custo! * PECHINCHA.preco && x.ganho >= caro.ganho * PECHINCHA.ganho).sort((x, y) => y.ganho - x.ganho || x.custo! - y.custo!)[0] : undefined;
  poe('recomendado', bem ?? caro); poe('economico', barato(Math.max(ganhoMin, topo * PARTE.economico))); poe('maximo', barato(topo * PARTE.maximo));
  return r.sort((x, y) => x.f.custo! - y.f.custo!);
}
/** Quem ninguém supera ao mesmo tempo em dano, defesa e preço. */
export function paretoDe(l: Feito[], antes: Conta): Feito[] {
  const b = l.filter((x) => !x.quebra.length && x.custo != null).map((f) => ({ f, d: ganhoDe(antes, f.c, DANO), v: ganhoDe(antes, f.c, DEFESA), c: f.custo! }));
  return b.filter((x) => !b.some((y) => y !== x && y.d >= x.d && y.v >= x.v && y.c <= x.c && (y.d > x.d || y.v > x.v || y.c < x.c))).map((x) => x.f);
}
/** Quanto cada Divine a mais ainda rende, do mais barato ao mais caro, só nos conjuntos que valem a pena para o preço. */
export function degraus(l: Feito[]): { custo: number; ganho: number; n: number }[] {
  const r: { custo: number; ganho: number; n: number }[] = [];
  for (const x of l.filter((y) => limpo(y) && y.custo != null && y.ganho > 0).sort((a, b) => a.custo! - b.custo! || b.ganho - a.ganho)) if (x.ganho > (r.at(-1)?.ganho ?? 0) + 0.25) r.push({ custo: x.custo!, ganho: x.ganho, n: x.ids.length });
  return r;
}
