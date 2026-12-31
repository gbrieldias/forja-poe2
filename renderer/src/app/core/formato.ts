import { Pipe, type PipeTransform } from '@angular/core';

const i = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }), d1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }), d2 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
type N = number | null | undefined;
/** Conta que não deu número (divisão por zero, dado que faltou) aparece como falta de dado, nunca como zero. */
const tem = (v: N): v is number => v != null && Number.isFinite(v);
export const num = (v: N, casas: 0 | 1 | 2 = 0): string => (tem(v) ? [i, d1, d2][casas].format(v) : 'sem dado');
export const sinal = (v: N, casas: 0 | 1 | 2 = 1): string => (!tem(v) ? 'sem dado' : Math.abs(v) < 0.5 / 10 ** casas ? num(0, casas) : (v > 0 ? '+' : '−') + num(Math.abs(v), casas));
export const pct = (v: N, casas: 0 | 1 | 2 = 1): string => (tem(v) ? sinal(v, casas) + '%' : 'sem dado');
export const tom = (v: N): string => (!tem(v) ? 'fraco' : v > 0.05 ? 'ganho' : v < -0.05 ? 'perda' : 'fraco');
/** Número digitado num campo, sempre dentro do que o programa aceita. */
export const entre = (v: string | number, min: number, max: number, padrao: number): number => { const n = typeof v === 'number' ? v : v.trim() === '' ? NaN : Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao; };
/** "44.226", "44,226" (o jogo em inglês) e "44226,5" viram 44226: a casa decimal some, o separador de milhar não conta. */
export const inteiro = (v: string): number => Number(v.trim().replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''));
/** Tamanho automático: o mesmo desenho num monitor grande sem ampliação do Windows ficaria miúdo. */
export const escalaTela = (largura: number): number => (largura >= 3400 ? 1.5 : largura >= 2400 ? 1.15 : largura < 980 ? Math.max(0.6, largura / 980) : 1);

/** Valor pequeno precisa de mais casas para não virar zero. */
export const fino = (v: number): string => (Number.isFinite(v) ? new Intl.NumberFormat('pt-BR', v >= 100 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 3 }).format(v) : 'sem dado');
export const quando = (t: number): string => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const hora = (t: number): string => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

@Pipe({ name: 'num' }) export class NumPipe implements PipeTransform { transform = num; }
@Pipe({ name: 'sinal' }) export class SinalPipe implements PipeTransform { transform = sinal; }
@Pipe({ name: 'pct' }) export class PctPipe implements PipeTransform { transform = pct; }
@Pipe({ name: 'quando' }) export class QuandoPipe implements PipeTransform {
  transform = quando;
}
