// A resposta curta para "troco ou fico com a minha?", em cima do veredito. Nenhum número nasce aqui.
import { nomeLugar } from './constantes';
import type { Comparacao, ItemCopiado, Medidas, OpcaoTroca, Peca, Preco } from './tipos';

export interface Decisao { titulo: string; porque: string; tom: 'ganho' | 'perda' | 'alerta' | ''; slot: string }
/** Um lado que cai isto ou mais muda a resposta: melhor na média não quer dizer melhor para quem está morrendo. */
const TROCO = 5;
const corpo = (p: Peca): string => JSON.stringify([p.base, p.rar, p.ilvl, p.q, p.corrompido, p.linhas.map((l) => l.t).sort()]);
/** O jogo já mudou o nome de peças raras de um patch para outro: a mesma peça é a de texto igual. */
export const mesmaPeca = (a: Peca | null, b: Peca): boolean => !!a && corpo(a) === corpo(b);
/** O que ninguém gosta de descobrir depois de trocar. */
const leva = (m: Medidas): string => { const l = [(m.raridade ?? 0) <= -10 ? `${Math.round(-m.raridade!)}% de raridade` : '', (m.movimento ?? 0) <= -5 ? `${Math.round(-m.movimento!)}% de velocidade de movimento` : ''].filter(Boolean); return l.length ? ` Perde ${l.join(' e ')}.` : ''; };
const n = (v: number): string => `${Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

export function decideEm(c: Comparacao, o: OpcaoTroca): Decisao {
  const v = o.veredito, slot = o.slot, d = (titulo: string, porque: string, tom: Decisao['tom']): Decisao => ({ titulo, porque, tom, slot }), onde = c.op.length > 1 ? ` no ${nomeLugar(o)}` : '';
  if (mesmaPeca(o.atual, c.item)) return d('Você já usa esta peça', o.atual ? `Está em ${nomeLugar(o)}.` : '', '');
  const melhor = v.pontos >= 3, dano = v.medidas.dps ?? 0, vida = v.medidas.ehp ?? 0;
  if (v.selo === 'Incompativel') return melhor ? d('É melhor, mas ainda não troque', v.quebra[0], 'alerta') : d('Fique com a sua', v.quebra[0], 'perda');
  if (v.selo === 'Minimo') return melhor ? d(v.resist ? 'É melhor, mas cubra a resistência antes' : 'É melhor, mas sai do mínimo que você pediu', v.quebra[0], 'alerta') : d('Fique com a sua', v.quebra[0], 'perda');
  if (v.selo === 'SemDados') return d('Sem dano na conta para comparar', 'Escolha a habilidade principal na Forja.', 'alerta');
  if (!o.atual && v.pontos > 0) return d(`Use${onde}`, 'O espaço está vazio.', 'ganho');
  if (dano >= 3 && vida <= -TROCO) return d('Mais dano, menos defesa', `Ganha ${n(dano)} de dano e perde ${n(vida)} de vida efetiva. Troque se você não está morrendo.${leva(v.medidas)}`, 'alerta');
  if (vida >= 3 && dano <= -TROCO) return d('Mais defesa, menos dano', `Ganha ${n(vida)} de vida efetiva e perde ${n(dano)} de dano. Troque se você está morrendo.${leva(v.medidas)}`, 'alerta');
  if (melhor) return d(`Troque${onde}`, (v.alertas[0] ?? 'É melhor no que a sua build procura.').replace(/([^.!])$/, '$1.') + leva(v.medidas), 'ganho');
  if (vida >= TROCO && dano > -TROCO) return d('Mais defesa, dano quase igual', `Ganha ${n(vida)} de vida efetiva, e o dano muda ${dano < 0 ? '−' : '+'}${n(dano)}. Troque se você está morrendo.${leva(v.medidas)}`, 'alerta');
  if (dano >= TROCO && vida > -TROCO) return d('Mais dano, defesa quase igual', `Ganha ${n(dano)} de dano, e a vida efetiva muda ${vida < 0 ? '−' : '+'}${n(vida)}.${leva(v.medidas)}`, 'alerta');
  if (v.pontos > -3) return d('Fique com a sua', 'As duas são quase iguais para a sua build.', '');
  return d('Fique com a sua', 'Esta é pior para a sua build.', 'perda');
}
/** A resposta para a peça inteira. Se ela já está em uso em algum lugar, é isso que a pessoa quer saber. */
export function decide(c: Comparacao): Decisao | null {
  const usa = c.op.find((o) => mesmaPeca(o.atual, c.item)), o = usa ?? c.op[0];
  return o ? decideEm(c, o) : null;
}

/** Quantos itens copiados ficam na lista. */
export const COPIADOS = 30;
export function resumeCopia(texto: string, quando: number, r: { comp: Comparacao } | { preco: Preco }): Omit<ItemCopiado, 'id'> {
  if ('comp' in r) {
    const d = decide(r.comp), o = r.comp.op.find((x) => x.slot === d?.slot);
    return { texto, quando, nome: r.comp.item.nomePt || r.comp.item.nome, rar: r.comp.item.rar, lugar: o ? nomeLugar(o) : '', titulo: d?.titulo ?? 'Não entra na sua build', tom: d?.tom ?? '', pontos: o && !mesmaPeca(o.atual, r.comp.item) ? o.veredito.pontos : null };
  }
  const p = r.preco;
  return { texto, quando, nome: p.nome || p.item?.nomePt || 'Item', rar: p.item?.rar ?? '', lugar: p.classe, titulo: 'Valor de mercado', tom: '', pontos: null };
}
/** O mais novo primeiro. O mesmo item copiado de novo sobe, em vez de repetir. */
export const poeCopia = (l: ItemCopiado[], i: ItemCopiado): ItemCopiado[] => [i, ...l.filter((x) => x.texto !== i.texto)].slice(0, COPIADOS);
