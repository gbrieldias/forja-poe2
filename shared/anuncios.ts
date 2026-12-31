// Os anúncios que a pessoa trouxe do site oficial: quanto valem numa moeda só, quais aparecem, em que ordem, e o valor estimado do item.
// A estimativa (um preço por vendedor, sem isca, faixa dos mais baratos) vem de price-estimate.ts do Guia do Exilado, commit 305b480, MIT (THIRD_PARTY_NOTICES.md).
// Nada aqui olha para a build: preço de mercado e ganho na build são duas respostas diferentes.
import type { Anuncio, Cotacao, FiltroAnuncios, MoedaRef, Vigia } from './tipos';

/** Cotação de mais de um dia não converte em silêncio: a tela avisa. */
export const COTACAO_VELHA = 24 * 3_600_000;
export const cotacaoVelha = (c: Cotacao | null, agora = Date.now()): boolean => !c || agora - c.quando > COTACAO_VELHA;

/** Quanto dá em Divine Orb. Nulo sem cotação: moeda desconhecida nunca ganha um valor inventado. */
export function emDivine(v: number, moeda: string, porDivine: Record<string, number>): number | null {
  if (moeda === 'divine') return v;
  const t = porDivine[moeda];
  return t > 0 ? v / t : null;
}
/** O valor na moeda que a pessoa prefere. "auto": em Divine a partir de 1, e em Exalted abaixo disso, como o jogo costuma falar. */
export function naMoeda(divine: number, ref: MoedaRef, porDivine: Record<string, number>): { v: number; n: 'divine' | 'exalted' | 'chaos' } {
  const quer = ref === 'auto' ? (divine >= 1 ? 'divine' : 'exalted') : ref;
  if (quer === 'divine') return { v: divine, n: 'divine' };
  const t = porDivine[quer];
  return t > 0 ? { v: divine * t, n: quer } : { v: divine, n: 'divine' };
}
/** De 0,1 a 0,9 Divine Orb na moeda menor: a conta que se faz de cabeça na hora de pagar. */
export const tabelaDivine = (porDivine: number): [number, number][] => Array.from({ length: 9 }, (_, i) => [(i + 1) / 10, Math.round((porDivine * (i + 1)) / 10)]);

/**
 * O valor do item com folga, para achar os parecidos. A folga vai sempre para o lado pior, também nos negativos: 30 com 10% vira 27, e −30 vira −33.
 * `teto`: atributo em que o menor é o melhor, e o valor do item é o máximo. `inteiro`: a linha só tem número inteiro, e 94,5 é o mesmo que 95.
 */
export function comFolga(v: number, pct: number, o: { teto?: boolean; inteiro?: boolean } = {}): number {
  if (!pct) return v;
  const x = v + ((o.teto ? 1 : -1) * Math.abs(v) * pct) / 100, c = o.inteiro && Number.isInteger(v) ? 1 : 10;
  const n = c === 1 ? (o.teto ? Math.floor(x + 1e-9) : Math.ceil(x - 1e-9)) : o.teto ? Math.ceil(x * c - 1e-9) / c : Math.floor(x * c + 1e-9) / c;
  return n || 0;
}

// ---------- valor estimado ----------
const AMOSTRA = 10, ISCA = 0.5, MAX_ISCA = 2, SOBRA = 3;
const ALTA = { n: 8, total: 20, abre: 2 }, MEDIA = { n: 4, abre: 4 };
export type Confianca = 'alta' | 'media' | 'baixa' | 'insuficiente';
export interface Estimativa { de: number; valor: number; ate: number; /** vendedores que entraram */ n: number; /** preços deixados de fora por serem isca */ iscas: number; confianca: Confianca; porque: string }
/**
 * O preço mais baixo de cada vendedor, do menor para o maior. Um preço sozinho abaixo da metade do seguinte é isca ou engano, e sai.
 * Dos dez primeiros: o do meio é o valor, e o quarto mais caro fica fora da faixa, porque é o que não vende.
 */
export function estima(l: Pick<Anuncio, 'quem' | 'divine'>[], total: number | null): Estimativa | null {
  // o que está numa moeda sem cotação pode ser o mais barato: se é a maioria, não há estimativa segura
  if (!l.length || l.filter((x) => x.divine == null).length * 2 > l.length) return null;
  const por = new Map<string, number>();
  l.forEach((x, i) => { if (!x.divine || !(x.divine > 0)) return; const k = x.quem || `?${i}`; por.set(k, Math.min(x.divine, por.get(k) ?? Infinity)); });
  const v = [...por.values()].sort((a, b) => a - b);
  let iscas = 0;
  while (iscas < MAX_ISCA && v.length - iscas > SOBRA && v[iscas] < ISCA * v[iscas + 1]) iscas++;
  const p = v.slice(iscas, iscas + AMOSTRA), n = p.length;
  if (!n) return null;
  const de = p[0], ate = p[n < MEDIA.n ? n - 1 : Math.floor((n - 1) * 0.75)], abre = ate / de, tem = total ?? l.length;
  const confianca: Confianca = n < MEDIA.n ? 'insuficiente' : n >= ALTA.n && tem >= ALTA.total && abre <= ALTA.abre ? 'alta' : abre <= MEDIA.abre ? 'media' : 'baixa';
  const porque = confianca === 'insuficiente' ? (n === 1 ? 'Só um vendedor com preço.' : `Só ${n} vendedores com preço.`)
    : confianca === 'baixa' ? 'Os preços estão muito longe uns dos outros.'
    : confianca === 'media' ? (abre > ALTA.abre ? 'O mais caro da faixa passa do dobro do mais barato.' : 'Ainda são poucos anúncios.')
    : 'Os preços estão próximos entre si.';
  return { de, valor: p[(n - 1) >> 1], ate, n, iscas, confianca, porque };
}

// ---------- a lista ----------
export const SEM_FILTRO: FiltroAnuncios = { moeda: '', compra: '', desde: 0, de: null, ate: null, ordem: 'preco' };
export const DATAS: [number, string][] = [[0, 'Qualquer data'], [60, 'Última hora'], [720, 'Últimas 12 horas'], [1440, 'Último dia'], [4320, 'Últimos 3 dias'], [10_080, 'Última semana'], [43_200, 'Último mês']];
/** Só mexe no que já veio: filtrar e ordenar nunca consulta o site. O que a página não disse não passa num filtro que depende disso. `de` e `ate` em Divine Orb. */
export function mostra(l: Anuncio[], f: FiltroAnuncios, agora = Date.now()): Anuncio[] {
  const fim = (x: number | null) => x ?? Infinity;
  const v = l.filter((x) => (!f.moeda || x.preco[1] === f.moeda) && (!f.compra || (x.imediata != null && x.imediata === (f.compra === 'ja'))) && (!f.desde || (x.desde != null && agora - x.desde <= f.desde * 60_000))
    && (f.de == null || (x.divine != null && x.divine >= f.de)) && (f.ate == null || (x.divine != null && x.divine <= f.ate)));
  const por: Record<FiltroAnuncios['ordem'], (a: Anuncio, b: Anuncio) => number> = {
    preco: (a, b) => fim(a.divine) - fim(b.divine), caro: (a, b) => (b.divine ?? -1) - (a.divine ?? -1),
    novo: (a, b) => (b.desde ?? 0) - (a.desde ?? 0), ilvl: (a, b) => b.ilvl - a.ilvl || fim(a.divine) - fim(b.divine),
  };
  return v.sort(por[f.ordem]);
}
const NUMERO = /\d+(?:[.,]\d+)?/g;
const frase = (t: string): string => t.replace(/\s*\([a-z]+\)\s*$/i, '').replace(NUMERO, '#').replace(/[^\p{L}#%]+/gu, ' ').trim().toLowerCase();
const media = (t: string): number | null => { const n = (t.match(NUMERO) ?? []).map((x) => Number(x.replace(',', '.'))); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null; };
/** A linha que o site não sabe procurar é conferida aqui: a peça precisa ter a mesma frase, com número igual ou maior. */
export function temLinhas(x: Pick<Anuncio, 'raw' | 'pt'>, pedidas: string[]): boolean {
  const l = [...x.raw.split('\n'), ...x.pt];
  return pedidas.every((p) => { const f = frase(p), v = media(p); return l.some((y) => frase(y) === f && (v == null || (media(y) ?? -Infinity) >= v)); });
}
/** O mesmo vendedor com a mesma peça e o mesmo preço é uma linha só. */
export function agrupa(l: Anuncio[]): (Anuncio & { vezes: number })[] {
  const m = new Map<string, Anuncio & { vezes: number }>();
  l.forEach((x, i) => { const k = x.quem ? `${x.quem}|${x.preco[0]}|${x.preco[1]}|${x.nome}|${x.base}` : `?${i}`, t = m.get(k); if (t) t.vezes++; else m.set(k, { ...x, vezes: 1 }); });
  return [...m.values()];
}
/** Rolou a página e trouxe de novo: o que já estava fica, com o preço de agora, e o que é novo entra. */
export function soma(antes: Anuncio[], novos: Anuncio[]): { itens: Anuncio[]; entraram: number } {
  const chave = (x: Anuncio) => `${x.quem}|${x.raw}`, m = new Map(antes.map((x) => [chave(x), x])), n = m.size;
  for (const x of novos) { const k = chave(x), t = m.get(k); m.set(k, t ? { ...x, id: t.id, desde: x.desde ?? t.desde, imediata: x.imediata ?? t.imediata } : x); }
  return { itens: [...m.values()], entraram: m.size - n };
}
/** "agora", "há 2 min", "há 3 h", "ontem", "há 5 dias". Vazio sem data. */
export function haQuanto(desde: number | null, agora = Date.now()): string {
  if (desde == null) return '';
  const m = Math.max(0, Math.round((agora - desde) / 60_000)), d = Math.round(m / 1440);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  if (m < 1440) return `há ${Math.round(m / 60)} h`;
  return d === 1 ? 'ontem' : d < 30 ? `há ${d} dias` : d < 60 ? 'há 1 mês' : `há ${Math.floor(d / 30)} meses`;
}

// ---------- pesquisa acompanhada ----------
/** Os que cabem no limite e ainda não tinham aparecido. A Forja compara com o que a pessoa trouxe da última vez: ela não vigia o site sozinha. */
export function novosDaVigia(v: Vigia, l: Anuncio[], porDivine: Record<string, number>): Anuncio[] {
  const teto = v.limite ? emDivine(v.limite[0], v.limite[1], porDivine) : null, viu = new Set(v.vistos);
  if (v.limite && teto == null) return [];
  return l.filter((x) => !viu.has(marcaDe(x)) && (teto == null || (x.divine != null && x.divine <= teto + 1e-9)));
}
/** Uma marca curta do anúncio, sem o nome de quem vende. */
export function marcaDe(x: Pick<Anuncio, 'quem' | 'raw' | 'preco'>): string {
  let h = 5381;
  for (const c of `${x.quem}|${x.preco[0]}${x.preco[1]}|${x.raw}`) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}
