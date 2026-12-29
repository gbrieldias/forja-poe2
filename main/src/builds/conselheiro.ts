// O Conselheiro: com as peças que já têm preço, decide o que trocar, em que ordem e com quanto dinheiro. Só faz contas na build:
// nenhuma consulta sai daqui. Quem escolhe os conjuntos é shared/combina.ts; aqui cada plano é conferido, explicado e posto em ordem.
import { chaveDe, combina, degraus, limpo, paretoDe, planos, type Feito, type Opcao } from '../../../shared/combina';
import { caiNaTela, medida, sacrifica } from '../../../shared/objetivos';
import { falta } from '../../../shared/otimiza';
import type { Conta, Exigencia, Montado, NomePlano, Objetivo, Parcela, PlanoCompra, Profundidade, Veredito } from '../../../shared/tipos';

/** Conjuntos de duas ou mais peças calculados em cada profundidade. O que cada quantia acha está medido em docs/OPTIMIZATION_ENGINE.md: perto de 150 às vezes perde o melhor, e 400 é o padrão por isso. */
export const CONTAS: Record<Profundidade, number> = { rapida: 120, inteligente: 400, profunda: 1500 };
export type Trocada = Conta & { perde: string[]; nivelReq: number };
export interface FonteConselho {
  /** cada conjunto de peças vestido inteiro. `jogo`: também o número que a tela do jogo mostra */
  veste: (l: { slot: string; raw: string }[][], jogo?: boolean) => Promise<{ antes: Conta; l: (Trocada | null)[] }>;
  julga: (antes: Conta, c: Trocada) => Veredito;
  diz: (feitas: number, de: number) => void;
  parou: () => boolean;
}
export interface PedidoConselho { opcoes: (Opcao & { raw: string })[]; teto: number; max: number; profundidade: Profundidade; objetivo: Objetivo; ganhoMin: number; exige: (antes: Conta) => Exigencia[] }

const partes = <T>(l: T[]): T[][] => l.reduce<T[][]>((r, x) => [...r, ...r.map((y) => [...y, x])], [[]]).filter((x) => x.length);
const ordens = <T>(l: T[]): T[][] => (l.length < 2 ? [l] : l.flatMap((x, i) => ordens(l.filter((_, j) => j !== i)).map((r) => [x, ...r])));

export async function monta(p: PedidoConselho, f: FonteConselho): Promise<Montado> {
  const t0 = Date.now(), por = new Map(p.opcoes.map((x) => [x.id, x])), vestidas = (l: string[][]) => l.map((c) => c.map((i) => ({ slot: por.get(i)!.slot, raw: por.get(i)!.raw })));
  const antes = (await f.veste([])).antes, exige = p.exige(antes), espirito = exige.find((x) => x.id === 'espirito'), tela = (c: Conta) => c.jogo?.dps ?? c.dps;
  /** Tudo que impede recomendar. Espírito que já faltava e falta mais é só um aviso em outras telas; aqui ninguém paga por uma troca que desliga algo. */
  const exame = (de: Conta, c: Trocada) => {
    const v = f.julga(de, c), menos = espirito && falta(espirito, c) > 0 && !v.quebra.some((x) => /Espírito/.test(x)) ? [`Faltam mais ${Math.ceil(falta(espirito, c))} de Espírito para o que a build reserva`] : [], l = sacrifica(v.medidas, p.objetivo).map((m) => medida(m.id).nome), t = caiNaTela(tela(de), tela(c), p.objetivo);
    return { v, ganho: v.pontos, quebra: [...v.quebra, ...menos], troca: l.join(', ') || (t ? 'DPS no jogo' : '') };
  };
  const feitos = await combina({
    ops: p.opcoes, antes, o: p.objetivo, exige, max: p.max, teto: p.teto, contas: CONTAS[p.profundidade], diz: f.diz, parou: f.parou,
    calcula: async (l) => (await f.veste(vestidas(l))).l,
    nota: (c) => { const { v: _, ...x } = exame(antes, c as Trocada); return x; },
  });
  const valem = feitos.filter((x) => !x.quebra.length && x.custo != null && x.ganho >= p.ganhoMin), certos = valem.filter(limpo), base = planos(feitos, p.ganhoMin), frente = paretoDe(feitos, antes);
  // um lado só, e os dois juntos: saem da mesma lista, e só aparecem quando são outra compra
  const lado = (nota: (v: Veredito) => number, de = valem): Feito | undefined => de.map((x) => ({ x, n: nota(f.julga(antes, x.c as Trocada)) })).filter((y) => y.n > 0.5).sort((a, b) => b.n - a.n)[0]?.x;
  const escolhas: { nome: NomePlano; f: Feito }[] = [], usados = new Set(base.map((x) => chaveDe(x.f.ids))), poe = (nome: NomePlano, x?: Feito) => { if (x && !usados.has(chaveDe(x.ids))) { usados.add(chaveDe(x.ids)); escolhas.push({ nome, f: x }); } };
  const d = (v: Veredito) => v.medidas.dps ?? 0, h = (v: Veredito) => v.medidas.ehp ?? 0;
  poe('dano', lado(d)); poe('defesa', lado(h)); poe('equilibrio', lado((v) => Math.min(d(v), h(v)), certos));
  // a melhor troca de uma, duas e três peças. Mais uma peça só aparece quando ela ganha de verdade da compra menor
  const tamanho: { nome: NomePlano; f: Feito }[] = []; let topo = 0;
  for (const [i, nome] of (['uma', 'duas', 'tres'] as const).entries()) { const x = certos.filter((y) => y.ids.length === i + 1).sort((a, b) => b.ganho - a.ganho)[0]; if (x && x.ganho > topo + 0.25) { tamanho.push({ nome, f: x }); topo = x.ganho; } }

  // conferência: os escolhidos e todos os pedaços deles, com o número que a tela do jogo mostra. É daqui que sai cada frase
  const mostra = [...new Map([...base, ...escolhas, ...tamanho].flatMap((x) => partes(x.f.ids)).map((x) => [chaveDe(x), x])).values()], conf = mostra.length ? await f.veste(vestidas(mostra), true) : { antes, l: [] }, em = new Map(mostra.map((x, i) => [chaveDe(x), conf.l[i]] as const));
  const V = (ids: string[]) => { const c = em.get(chaveDe(ids)), x = c && exame(conf.antes, c); return x ? { ...x.v, quebra: x.quebra, troca: x.troca } : null; };
  const plano = ({ nome, f: x }: { nome: NomePlano; f: Feito }): PlanoCompra[] => { const umLado = nome === 'dano' || nome === 'defesa';
    const v = V(x.ids), novo = em.get(chaveDe(x.ids)); if (!v || !novo || v.quebra.length || (v.troca && !umLado)) return [];
    const parcelas = x.ids.map((id): Parcela => { const s = V([id]), r = x.ids.filter((y) => y !== id), w = r.length ? V(r) : null; return { id, sozinha: s?.pontos ?? 0, quebraSozinha: s?.quebra ?? [], falta: v.pontos - (w?.pontos ?? 0), quebraSem: w?.quebra ?? [] }; });
    // a ordem de vestir: se der, uma em que a build funciona em todos os passos, e com o maior ganho o mais cedo possível
    const passa = (o: string[]) => o.every((_, i) => !V(o.slice(0, i + 1))?.quebra.length), l = ordens(x.ids).map((o) => ({ o, ok: passa(o), g: o.reduce((s, _, i) => s + (V(o.slice(0, i + 1))?.pontos ?? 0), 0) })).sort((a, b) => Number(b.ok) - Number(a.ok) || b.g - a.g)[0];
    return [{ nome, ids: x.ids, custo: x.custo, ganho: v.pontos, antes: conf.antes, novo, medidas: v.medidas, alertas: [...(v.troca ? [`É uma troca, e não uma melhora completa: piora ${v.troca}`] : []), ...v.alertas], parcelas, soma: parcelas.reduce((s, y) => s + y.sozinha, 0), passos: l.o, seguro: l.ok }];
  };
  const melhor = Math.max(0, ...base.map((x) => x.f.ganho)), no = new Set(base.flatMap((x) => x.f.ids)), quantos = [...Map.groupBy(p.opcoes, (x) => x.slot).values()].map((l) => l.length);
  // a resistência que ela derruba também derruba a vida efetiva, e isso a outra peça repõe; dano perdido, não
  const perdeDano = (x: Feito): boolean => sacrifica(f.julga(antes, x.c as Trocada).medidas, p.objetivo).some((m) => m.grupo === 'Dano');
  let c1 = 0, c2 = 0, c3 = 0; for (const n of quantos) { c3 += c2 * n; c2 += c1 * n; c1 += n; }
  return {
    planos: base.flatMap(plano), escolhas: escolhas.flatMap(plano), porTamanho: tamanho.flatMap(plano), degraus: degraus(feitos),
    presas: feitos.filter((x) => x.ids.length === 1 && x.quebra.length && !perdeDano(x) && !x.c.desligada && x.ganho > Math.max(melhor, p.ganhoMin) && !no.has(x.ids[0])).sort((a, b) => b.ganho - a.ganho).slice(0, 5).map((x) => ({ id: x.ids[0], ganho: x.ganho, quebra: x.quebra })),
    opcoes: p.opcoes.length, possiveis: c1 + (p.max > 1 ? c2 : 0) + (p.max > 2 ? c3 : 0), calculados: feitos.length, reprovados: feitos.filter((x) => x.quebra.length).length, naFronteira: frente.length, parado: f.parou(), ms: Date.now() - t0,
  };
}
