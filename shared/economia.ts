// A conta das cotações, separada de onde os números vêm. Tudo parte do que trocou de mão de verdade na troca de moedas do jogo, hora a hora:
// quantas unidades de um item foram dadas e quanto se recebeu por elas em Divine Orb, Exalted Orb e Chaos Orb. Nenhum valor daqui é arredondado; quem arredonda é a tela.

/** Quanto se deu de um item e o que veio em troca, numa hora: [dei, divines], [dei, exalteds], [dei, chaos]. */
export type Trocas = [number, number, number, number, number, number];
export type HoraDaLiga = Record<string, Trocas>;
/** `volume`: quanto girou no período usado, em Divine Orb; `horas`: quantas horas entraram na conta */
export interface Valor { divine: number; volume: number; horas: number }
export interface Cotado { /** quantos valem 1 Divine Orb */ exalted: number; chaos: number; vale: Map<string, Valor> }

export const DIVINE = 'Divine Orb', EXALTED = 'Exalted Orb', CHAOS = 'Chaos Orb';
/** Com isto trocado, em Divine Orb, já basta. Com menos, a conta volta mais uma hora, até juntar. */
export const BASTA = { moeda: 100, item: 60 };
/** Exalted e Chaos giram tanto que uma hora diz o preço. Nos outros itens uma compra grande fora do preço muda a hora inteira: valem sempre três. */
const HORAS_ITEM = 3;
/** Quanto sai de cada ponta, das trocas mais baratas e das mais caras: vale a média da metade do meio. */
const PONTA = 0.25;
/** Uma hora com preço mais que o dobro, ou menos que a metade, do preço do meio é engano de alguém e sai da conta. */
const LONGE = 2;

/** O valor do meio, contando cada um pelo peso dele. */
export function meio(l: { v: number; peso: number }[]): number {
  const o = [...l].sort((a, b) => a.v - b.v), total = o.reduce((s, x) => s + x.peso, 0);
  let soma = 0;
  for (const x of o) { soma += x.peso; if (soma * 2 >= total) return x.v; }
  return 0;
}
/** `l`: uma entrada por hora, da mais nova para a mais velha. Junta horas até `basta` e tira a que ficou longe das outras. */
function junta(l: { dei: number; veio: number; girou: number }[], basta: number): { v: number; volume: number; horas: number } | null {
  const usa: typeof l = [];
  let girou = 0;
  for (const x of l) { if (!(x.dei > 0 && x.veio > 0)) continue; usa.push(x); if ((girou += x.girou) >= basta) break; }
  if (!usa.length) return null;
  // o peso é a quantidade, e não o valor: um preço absurdo de alto pesaria mais justamente por ser absurdo
  const m = meio(usa.map((x) => ({ v: x.veio / x.dei, peso: x.dei }))), boas = usa.filter((x) => { const r = x.veio / x.dei / m; return r <= LONGE && r >= 1 / LONGE; });
  return { v: boas.reduce((s, x) => s + x.veio, 0) / boas.reduce((s, x) => s + x.dei, 0), volume: boas.reduce((s, x) => s + x.girou, 0), horas: boas.length };
}
/** O valor de um item em Divine Orb. Um preço por hora e por moeda, a média da metade do meio.
 *  Moeda que vale mais que o item pesa menos: ninguém dá troco de um Chaos Orb, e quem paga 1 por algo que vale um décimo dele não está dizendo o preço. */
function item(l: (Trocas | undefined)[], cambio: readonly [number, number, number]): Valor | null {
  const usa: { t: Trocas; hora: number }[] = [];
  let volume = 0;
  for (const [hora, t] of l.entries()) {
    if (hora >= HORAS_ITEM && volume >= BASTA.item) break;
    if (!t) continue;
    usa.push({ t, hora }); volume += cambio.reduce((s, c, i) => s + t[i * 2 + 1] / c, 0);
  }
  // uma primeira ideia do valor, pela menor moeda em que ele foi trocado
  let ideia = 0;
  for (const i of [1, 2, 0]) { const dei = usa.reduce((s, x) => s + x.t[i * 2], 0); if (dei > 0) { ideia = usa.reduce((s, x) => s + x.t[i * 2 + 1], 0) / cambio[i] / dei; break; } }
  const p = usa.flatMap(({ t, hora }) => cambio.flatMap((c, i) => (t[i * 2] > 0 && t[i * 2 + 1] > 0 ? [{ v: t[i * 2 + 1] / c / t[i * 2], peso: t[i * 2] * Math.min(1, ideia * c), hora }] : []))).sort((a, b) => a.v - b.v);
  const total = p.reduce((s, x) => s + x.peso, 0), de = total * PONTA, ate = total - de, horas = new Set<number>();
  let passou = 0, soma = 0, peso = 0;
  for (const x of p) {
    const parte = Math.min(passou + x.peso, ate) - Math.max(passou, de);
    if (parte > 0) { soma += x.v * parte; peso += parte; horas.add(x.hora); }
    passou += x.peso;
  }
  return peso > 0 ? { divine: soma / peso, volume, horas: horas.size } : null;
}
/** As cotações de uma liga. `horas`: da mais nova para a mais velha. Nulo quando não há troca que ligue Divine, Exalted e Chaos: sem ela não existe cotação, e nenhuma é inventada. */
export function cota(horas: HoraDaLiga[]): Cotado | null {
  const par = (de: string, i: 2 | 4, ex = 0): number => junta(horas.map((h) => { const t = h[de]; return { dei: t?.[i] ?? 0, veio: t?.[i + 1] ?? 0, girou: de === DIVINE ? (t?.[i] ?? 0) : (t?.[i + 1] ?? 0) / (ex || 1) }; }), BASTA.moeda)?.v ?? 0;
  let exalted = par(DIVINE, 2), chaos = par(DIVINE, 4);
  // sem troca direta com o Divine, o caminho é pela outra moeda
  if (!exalted && chaos) exalted = chaos * par(CHAOS, 2, 300);
  else if (!chaos && exalted) { const c = par(CHAOS, 2, exalted); chaos = c ? exalted / c : 0; }
  if (!exalted || !chaos) return null;
  const vale = new Map<string, Valor>();
  for (const nome of new Set(horas.flatMap((h) => Object.keys(h)))) {
    const r = item(horas.map((h) => h[nome]), [1, exalted, chaos]);
    if (r) vale.set(nome, r);
  }
  // as três moedas da conta valem o que a troca direta entre elas diz
  for (const [n, d] of [[DIVINE, 1], [EXALTED, 1 / exalted], [CHAOS, 1 / chaos]] as const) vale.set(n, { divine: d, volume: vale.get(n)?.volume ?? 0, horas: vale.get(n)?.horas ?? 0 });
  return { exalted, chaos, vale };
}

/** De uma moeda para outra, passando pelo Divine Orb. Nulo quando falta a cotação de uma delas: moeda sem cotação não vale zero nem o mesmo que outra. */
export function converte(v: number, de: string, para: string, porDivine: Record<string, number>): number | null {
  if (de === para) return v;
  const a = de === 'divine' ? 1 : porDivine[de], b = para === 'divine' ? 1 : porDivine[para];
  return a > 0 && b > 0 ? (v / a) * b : null;
}
/** Quanto dá na moeda que ajuda a entender o preço: um valor em Divine vira Exalted, e os outros viram Divine, ou a outra moeda pequena quando em Divine sobraria uma fração difícil de ler. */
export function equivale(v: number, de: string, porDivine: Record<string, number>): { v: number; n: 'divine' | 'exalted' | 'chaos' } | null {
  const d = converte(v, de, 'divine', porDivine); if (d == null) return null;
  const n = de === 'divine' ? 'exalted' : d >= 0.1 ? 'divine' : de === 'exalted' ? 'chaos' : 'exalted', x = converte(v, de, n, porDivine);
  return x == null ? null : { v: x, n };
}
/** "3/20" é 3 por 20 unidades; "1,5" e "1.5" são o mesmo. Nulo quando não é um preço. */
export function quantia(t: string): number | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+(?:[.,]\d+)?))?\s*$/.exec(t), n = (x: string) => Number(x.replace(',', '.'));
  if (!m) return null;
  const v = m[2] === undefined ? n(m[1]) : n(m[1]) / n(m[2]);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** A troca oficial sai de hora em hora: com mais de três horas, algo impediu a atualização e a tela avisa. */
export const COTACAO_VELHA = 3 * 3_600_000;
/** Menos que isto trocado, em Divine Orb: o preço saiu de poucas trocas. */
export const POUCO = 1;
