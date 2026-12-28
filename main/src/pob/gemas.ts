import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Atributo, Gema, GemaLista, TextoGema } from '../../../shared/tipos';

interface G { id: string; sup: boolean; cor: Atributo; familia: string; grau: number; pt: string }
let tab: Record<string, G> = {};
let porId = new Map<string, string>(), ingles = false;
export const gemasEmIngles = (sim: boolean): void => { ingles = sim; };
export function abreGemas(dados: string): void {
  tab = JSON.parse(readFileSync(path.join(dados, 'gemas.json'), 'utf8')) as Record<string, G>;
  // o jogo mistura "Gem/" e "Gems/" nos endereços: vale o final
  porId = new Map(Object.entries(tab).map(([n, g]) => [g.id.split('/').pop()!, n]));
}
export function gemaDe(nome: string, suporte = false): Gema {
  const g = Object.hasOwn(tab, nome) ? tab[nome] : undefined;
  return { nome, pt: ingles ? nome : (g?.pt ?? nome), suporte: g?.sup ?? suporte, nivel: null, qualidade: 0, cor: g?.cor ?? '', familia: g?.familia ?? '', grau: g?.grau ?? 0, ligada: true, ...(g ? {} : { dada: true }) };
}
let textos: Record<string, TextoGema> | null = null;
/** Descrição da gema, como no jogo. Só é lida quando alguém abre a dica. */
export function textoDaGema(dados: string, nome: string): TextoGema | null {
  textos ??= JSON.parse(readFileSync(path.join(dados, 'gemas-texto.json'), 'utf8')) as Record<string, TextoGema>;
  return Object.hasOwn(textos, nome) ? textos[nome] : null;
}
/** O catálogo para escolher pelo nome. Habilidade sem grau vem de peça ou passiva, e não de gema. */
export function listaGemas(dados: string): GemaLista[] {
  return Object.entries(tab).filter(([n, g]) => (g.sup || g.grau > 0) && !n.includes('{')).map(([en, g]) => ({ en, pt: ingles ? en : g.pt, jogo: g.pt, sup: g.sup, cor: g.cor, marcas: textoDaGema(dados, en)?.marcas ?? '' })).sort((a, b) => a.pt.localeCompare(b.pt));
}
/** Toda habilidade com nome, inclusive a que vem de peça ou passiva: o painel do jogo mostra as duas do mesmo jeito. */
export const nomesDeHabilidade = (): { en: string; pt: string }[] => Object.entries(tab).filter(([n, g]) => !g.sup && !n.includes('{')).map(([en, g]) => ({ en, pt: g.pt }));
export const nomePorId = (id: string): string | null => porId.get(id.split('/').pop() ?? '') ?? null;
/**
 * O nível da gema num texto copiado do jogo. Com peça que dá nível, "Nível: 19" já é a soma, e as linhas de baixo dizem quanto é da gema e
 * quanto vem de fora. Vale em qualquer idioma: só aceita quando as partes somam o total. Nulo quando não há o que separar.
 */
export function nivelDaGema(texto: string): number | null {
  const l = texto.split(/\r?\n/).map((x) => x.trim());
  for (let i = 0; i < l.length; i++) {
    const total = Number(/^[^:\d]+:\s*(\d+)\s*\(augmented\)$/i.exec(l[i])?.[1] ?? 0), partes: number[] = [];
    if (!total) continue;
    for (let k = i + 1; k < l.length && !/:|^-{3,}/.test(l[k]); k++) { const n = /[+-]?\d+/.exec(l[k]); if (n) partes.push(Number(n[0])); }
    if (partes.length > 1 && partes[0] > 0 && partes.reduce((a, b) => a + b, 0) === total) return partes[0];
  }
  return null;
}
