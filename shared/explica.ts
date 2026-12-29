// Põe em palavras um plano do Conselheiro. Cada frase sai de uma conta já feita: tirar a peça do plano, vestir só ela, ou comparar com outro plano.
// Sem conta que sustente, a frase não aparece.
import { casas, medida } from './objetivos';
import type { Conselho } from './recomenda';
import type { Medida, Montado, NomePlano, Objetivo, PlanoCompra } from './tipos';

export const PLANOS: Record<NomePlano, { nome: string; diz: string }> = {
  economico: { nome: 'Econômico', diz: 'O mais barato que já dá pelo menos metade do maior ganho.' }, recomendado: { nome: 'Recomendado', diz: 'O mais barato com 85% do maior ganho. Se um dez vezes mais barato der 70% do que ele dá, é esse.' }, maximo: { nome: 'Máximo', diz: 'O maior ganho entre os conjuntos calculados.' },
  dano: { nome: 'Mais dano', diz: 'O que mais aumenta o DPS.' }, defesa: { nome: 'Mais sobrevivência', diz: 'O que mais aumenta a vida efetiva.' }, equilibrio: { nome: 'Dano e defesa juntos', diz: 'O que mais aumenta o lado que menos ganha.' },
  uma: { nome: 'Uma peça', diz: 'A melhor troca de uma peça só.' }, duas: { nome: 'Duas peças', diz: 'A melhor dupla, quando ganha da melhor troca única.' }, tres: { nome: 'Três peças', diz: 'O melhor trio, quando ganha da melhor dupla.' },
};
const n = (v: number, c = 1): string => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: c }).format(v);
const pct = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${n(Math.abs(v))}%`;
export const divines = (v: number | null): string => (v == null ? 'sem preço' : v >= 1 ? `${n(v)} Divine` : v > 0 ? 'menos de 1 Divine' : 'de graça');
const junta = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
export type Nomeia = (id: string) => { nome: string; lugar: string };
export interface Explicado { bom: string[]; junto: string[]; ruim: string[]; ordem: string }
/** A partir de quantos pontos de diferença vale a pena dizer que as peças se ajudam, ou se atrapalham. */
const NOTA = 1;

export function explicaPlano(p: PlanoCompra, o: Objetivo, nome: Nomeia): Explicado {
  const bom: string[] = [], ruim: string[] = [], junto: string[] = [], q = (id: string) => nome(id).nome;
  for (const k of (Object.keys(o.pesos) as Medida[]).filter((x) => (o.pesos[x] ?? 0) > 0 && x !== 'outras')) {
    const d = p.medidas[k] ?? 0, m = medida(k); if (Math.abs(d) >= 0.1) (d > 0 ? bom : ruim).push(`${m.nome} ${d > 0 ? 'sobe' : 'cai'} de ${casas(m, m.le(p.antes))} para ${casas(m, m.le(p.novo))}${m.escala === 'rel' ? ` (${pct(d)})` : ''}.`);
  }
  if (p.ids.length > 1) {
    for (const x of p.parcelas) {
      const outras = junta(p.ids.filter((y) => y !== x.id).map(q));
      if (x.quebraSozinha.length) junto.push(`${q(x.id)} só entra com ${outras}. Sozinha: ${x.quebraSozinha[0]}.`);
      else if (x.quebraSem.length) junto.push(`Sem ${q(x.id)}, o resto do plano não funciona: ${x.quebraSem[0]}. Sozinha ela dá ${pct(x.sozinha)}.`);
      else if (x.falta - x.sozinha >= NOTA) junto.push(`${q(x.id)} rende mais acompanhada: ${pct(x.sozinha)} sozinha, ${pct(x.falta)} dentro do plano.`);
      else if (x.sozinha - x.falta >= NOTA) junto.push(`${q(x.id)} rende menos aqui: ${pct(x.sozinha)} sozinha, ${pct(x.falta)} depois das outras.`);
      else junto.push(`${q(x.id)} responde por ${pct(x.falta)}: é o que o plano perde sem ela.`);
    }
    if (Math.abs(p.soma - p.ganho) >= NOTA) junto.push(`Somar os ganhos separados daria ${pct(p.soma)}. Calculadas juntas, dão ${pct(p.ganho)}.`);
  }
  ruim.push(...p.alertas.map((x) => `${x}.`));
  const ordem = p.ids.length < 2 ? '' : p.seguro ? `Vista nesta ordem: ${p.passos.map((i) => `${q(i)} (${nome(i).lugar.toLowerCase()})`).join(', depois ')}. A build funciona em todos os passos.` : 'Compre todas antes e vista de uma vez: em qualquer ordem, algum passo deixa a build abaixo de um mínimo.';
  return { bom, junto, ruim, ordem };
}
/** O que muda ao pagar mais: do plano mais barato para o seguinte. */
export function comparaPlanos(l: PlanoCompra[]): string[] {
  return l.slice(1).flatMap((x, i) => { const a = l[i], d = (x.custo ?? 0) - (a.custo ?? 0), g = x.ganho - a.ganho; return d > 0 && g > 0 ? [`De ${PLANOS[a.nome].nome} para ${PLANOS[x.nome].nome}: mais ${divines(d)} por mais ${n(g)} pontos de ganho${a.ganho > 0 ? `. ${(x.custo ?? 0) / Math.max(a.custo ?? 0, 1e-9) >= 2 && a.custo ? `Custa ${n(x.custo! / a.custo, 0)} vezes mais` : `Custa ${n((d / Math.max(a.custo ?? 0, 1e-9)) * 100, 0)}% a mais`} e rende ${n((g / a.ganho) * 100, 0)}% a mais` : ''}.`] : []; });
}
/** A partir de onde gastar mais quase não ajuda: o primeiro degrau que já dá 90% do maior ganho. Sem três degraus não há curva para ler. */
export function ondeParar(l: Montado['degraus']): { custo: number; ganho: number } | null {
  if (l.length < 3) return null; const topo = l.at(-1)!, x = l.find((y) => y.ganho >= topo.ganho * 0.9)!;
  return x === topo || x.custo > topo.custo * 0.7 ? null : x;
}
/** A frase do alto da tela, a partir do plano recomendado. */
export function conselhoDoPlano(m: Montado, nome: Nomeia): Conselho | null {
  const p = m.planos.find((x) => x.nome === 'recomendado') ?? m.planos[0]; if (!p) return null;
  const nomes = p.ids.map((i) => nome(i).nome), d = p.medidas.dps ?? 0, v = p.medidas.ehp ?? 0, lado = [Math.abs(d) >= 0.1 ? `${pct(d)} de DPS` : 'o mesmo DPS', Math.abs(v) >= 0.1 ? `${pct(v)} de vida efetiva` : 'a mesma vida efetiva'].join(' e ');
  const presa = p.parcelas.find((x) => x.quebraSozinha.length), topo = m.planos.at(-1)!;
  return { tipo: 'compra', id: p.ids[0], estimado: false, titulo: nomes.length > 1 ? `Troque ${nomes.length} peças juntas: ${junta(nomes)}` : `Compre ${nomes[0]}`,
    texto: `${nomes.length > 1 ? 'Juntas dão' : 'Dá'} ${lado} por ${divines(p.custo)}.${presa ? ` ${nome(presa.id).nome} sozinha seria reprovada; ${nomes.length > 2 ? 'as outras repõem' : 'a outra repõe'} o que ela tira.` : ''}${topo !== p && topo.ganho - p.ganho >= 0.5 ? ` O plano ${PLANOS[topo.nome].nome.toLowerCase()} chega a ${pct(topo.ganho)} no objetivo, contra ${pct(p.ganho)} deste, por ${divines(topo.custo)}.` : ''}` };
}
