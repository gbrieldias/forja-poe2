// O que uma troca muda de mais importante, na ordem em que a pessoa precisa ver: resistências primeiro, depois dano e defesas, e o que passa a faltar.
// Só lê as duas contas do Path of Building (antes e depois): nenhum número nasce aqui.
import { casas, medida, variacoes } from './objetivos';
import type { Conta, Medida, MinimosResist } from './tipos';
import { RESISTENCIAS } from './veredito';

export type Tom = 'perda' | 'alerta' | 'ganho' | '';
/** `valor`: o que vale no jogo; `total`: com o que passa do limite. `falta`: quanto falta para o mínimo; `sobra`: quanto dá para perder sem sair do limite. */
export interface ResistNova { id: keyof MinimosResist; nome: string; antes: number; valor: number; total: number; dif: number; falta: number; sobra: number; tom: Tom; diz: string }
export interface MudaNumero { id: Medida | 'inimigo'; nome: string; valor: string; dif: string; tom: Tom }
export interface Impacto { resist: ResistNova[]; numeros: MudaNumero[]; aviso: string; bom: string }

const NOME: Record<string, string> = { fire: 'Fogo', cold: 'Frio', lightning: 'Raio', chaos: 'Caos' };
/** Dano e EHP aparecem sempre; o resto, quando muda. */
const NUMEROS: [Medida, string][] = [['dps', 'Dano'], ['ehp', 'Vida efetiva'], ['vida', 'Vida'], ['escudo', 'Escudo de energia'], ['evasao', 'Evasão'], ['armadura', 'Armadura'], ['bloqueio', 'Bloqueio'], ['golpe', 'Maior golpe'],
  ['espirito', 'Espírito'], ['movimento', 'Movimento'], ['mana', 'Mana'], ['raridade', 'Raridade'], ['forca', 'Força'], ['destreza', 'Destreza'], ['inteligencia', 'Inteligência']];
const SEMPRE = 2, MAX = 8;
const sinal = (v: number, c = 0): string => (v > 0 ? '+' : v < 0 ? '−' : '') + new Intl.NumberFormat('pt-BR', { maximumFractionDigits: c }).format(Math.abs(v));
const junta = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
const maiuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function impacto(a: Conta, n: Conta, minimos: MinimosResist): Impacto {
  const f = (c: Conta, k: string): number => Math.round(c.ficha[k] ?? 0);
  const resist = RESISTENCIAS.map(([k, , id]): ResistNova => {
    const antes = f(a, k), valor = f(n, k), t0 = c0(a, k), total = c0(n, k), dif = total - t0, min = minimos[id], falta = min == null ? 0 : Math.max(0, min - valor), sobra = Math.max(0, total - valor);
    const caiu = falta > 0 && valor < antes;
    const tom: Tom = caiu ? 'perda' : falta > 0 ? 'alerta' : min != null && antes < min ? 'ganho' : valor < antes ? 'alerta' : valor > antes ? 'ganho' : '';
    const diz = falta > 0 ? `faltam ${falta}` : sobra > 0 ? `sobram ${sobra}` : min != null ? 'no limite' : '';
    return { id, nome: NOME[id], antes, valor, total, dif, falta, sobra, tom, diz };
  });
  const v = variacoes(a, n), l = NUMEROS.flatMap(([id, nome], i): (MudaNumero & { peso: number; fixo: boolean })[] => {
    const m = medida(id), x = v[id] ?? 0, d = m.le(n) - m.le(a), fixo = i < SEMPRE && (id !== 'dps' || a.dps > 0 || n.dps > 0);
    // arredondado, não mudou nada que a pessoa veja
    const igual = casas(m, m.le(n)) === casas(m, m.le(a));
    if (igual && !fixo) return [];
    // o dano no mesmo número que a tela do jogo mostra, como no resto da comparação
    const mostra = id === 'dps' ? (n.jogo?.dps ?? n.dps) : m.le(n);
    const linha: MudaNumero & { peso: number; fixo: boolean } = { id, nome, valor: casas(m, mostra), dif: igual ? 'igual' : i < SEMPRE ? sinal(x, 1) + '%' : sinal(d) + (m.unidade ?? ''), tom: igual ? '' : d > 0 ? 'ganho' : 'perda', peso: d < 0 ? 1000 : Math.abs(x), fixo };
    // penetração, precisão e afins não aparecem no painel do jogo: quando contra o inimigo a troca muda outra coisa, a pessoa vê os dois
    const luta = id === 'dps' && a.peloJogo && a.dps > 0 ? (n.dps / a.dps - 1) * 100 : x;
    return Math.abs(luta - x) < 1 ? [linha] : [linha, { id: 'inimigo', nome: 'Contra o inimigo', valor: casas(m, n.dps), dif: sinal(luta, 1) + '%', tom: luta > 0 ? 'ganho' : 'perda', peso: Math.abs(luta), fixo }];
  });
  // quando não cabe tudo, o que sai são os menores ganhos: perda nunca some
  const fica = new Set([...l].sort((x, y) => Number(y.fixo) - Number(x.fixo) || y.peso - x.peso).slice(0, Math.max(MAX, l.filter((x) => x.fixo || x.tom === 'perda').length)));
  const cai = resist.filter((r) => r.tom === 'perda'), chega = resist.filter((r) => minimos[r.id] != null && r.antes < minimos[r.id]! && !r.falta);
  return {
    resist, numeros: l.filter((x) => fica.has(x)).map(({ peso: _p, fixo: _f, ...x }) => x),
    aviso: cai.length ? `${maiuscula(junta(cai.map((r) => `${r.nome.toLowerCase()} fica em ${r.valor}% (faltam ${r.falta})`)))}. Reponha em outra peça antes de trocar.` : '',
    bom: chega.length ? `${maiuscula(junta(chega.map((r) => r.nome.toLowerCase())))} ${chega.length > 1 ? 'chegam' : 'chega'} ao mínimo.` : '',
  };
}
/** Sem o total na conta, vale o que aparece no jogo. */
function c0(c: Conta, k: string): number { return Math.round(c.ficha[k + 'Total'] ?? c.ficha[k] ?? 0); }
/** Queda de resistência que o quadro do alto já mostra. */
export const jaDitoNoImpacto = (t: string): boolean => /^Resistência a \S+ cai de /.test(t);
