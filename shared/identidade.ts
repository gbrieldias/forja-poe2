// Quem é o item: o que a tela usa para achar a imagem certa e para pôr dois itens lado a lado. Sem Angular, para poder ser testado.
import type { LinhaPeca, Peca, PecaRef } from './tipos';

/** O que identifica a imagem: sempre os nomes em inglês, nunca o traduzido. */
export interface Identidade { nome: string; base?: string; rar?: string; linhas?: PecaRef['linhas'] | Peca['linhas'] }
/** O texto do Path of Building de uma peça guardada diz raridade, nome e base em inglês. */
export function doTexto(raw: string): Identidade | null {
  const l = raw.split(/\r?\n/).map((x) => x.trim()).filter(Boolean), i = l.findIndex((x) => /^Rarity: /i.test(x));
  if (i < 0 || !l[i + 1]) return null;
  const rar = l[i].slice(8).trim().toUpperCase(), dois = rar === 'RARE' || rar === 'UNIQUE' || rar === 'RELIC';
  return { nome: l[i + 1], base: dois ? (l[i + 2] ?? '') : l[i + 1], rar };
}
const ELEMENTO = /\b(fire|cold|lightning)\b/gi;
/** Único com uma arte por elemento: vale quando os atributos citam um só. */
export function dica(p: Identidade): string {
  if (p.rar !== 'UNIQUE' || !p.linhas?.length) return '';
  const s = new Set(p.linhas.flatMap((l) => (typeof l === 'string' ? l : l.t).toLowerCase().match(ELEMENTO) ?? []));
  return s.size === 1 ? [...s][0] : '';
}

/** Palavra que faz um número maior poder ser pior: aí a Forja só diz que mudou. */
const DUBIO = /reduced|less|taken|cost|requirement|lose|cannot|penalty|duration|-\d/i;
const molde = (t: string): string => t.replace(/-?\d+(?:\.\d+)?/g, '#').toLowerCase(), numeros = (t: string): number[] => (t.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
export type Par = 'igual' | 'sobe' | 'desce' | 'muda' | 'unica';
/** Emparelha os atributos que são o mesmo com outro valor: eles vêm primeiro, na mesma ordem dos dois lados. */
export function emparelha(a: Peca | null, b: Peca): { a: { l: LinhaPeca; p: Par }[]; b: { l: LinhaPeca; p: Par }[] } {
  const la = a?.linhas ?? [], livre = new Set(b.linhas), par = new Map<LinhaPeca, LinhaPeca>();
  // primeiro os iguais de verdade; só depois os do mesmo tipo com outro número
  for (const serve of [(l: LinhaPeca, q: LinhaPeca) => q.t === l.t, (l: LinhaPeca, q: LinhaPeca) => q.k === l.k && molde(q.t) === molde(l.t)])
    for (const l of la) { if (par.has(l)) continue; const q = [...livre].find((q) => serve(l, q)); if (q) { par.set(l, q); livre.delete(q); } }
  const x: { l: LinhaPeca; p: Par }[] = [], y: { l: LinhaPeca; p: Par }[] = [], so: { l: LinhaPeca; p: Par }[] = [];
  for (const l of la) {
    const q = par.get(l);
    if (!q) { so.push({ l, p: 'unica' }); continue; }
    const d = numeros(q.t).reduce((s, n, k) => s + n - (numeros(l.t)[k] ?? 0), 0);
    x.push({ l, p: 'igual' }); y.push({ l: q, p: q.t === l.t ? 'igual' : DUBIO.test(q.t) || !d ? 'muda' : d > 0 ? 'sobe' : 'desce' });
  }
  return { a: [...x, ...so], b: [...y, ...[...livre].map((l) => ({ l, p: 'unica' as const }))] };
}
