// Texto que o programa inteiro escreve ou procura do mesmo jeito.
/** Sem acento nem maiúscula, para procurar. */
export const dobra = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** "1 ponto", "3 pontos", "1.200 pontos". */
export const conta = (n: number, um: string, varios: string): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
/** "a", "a e b", "a, b e c". */
export const junta = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
/** Número como se escreve aqui: "1.234,5", "1.200" e "12,5". Vazio é null; o que não é número, undefined. */
export const leNumero = (v: string): number | null | undefined => { if (v.trim() === '') return null; const n = Number(v.includes(',') || /^\s*-?\d{1,3}(\.\d{3})+\s*$/.test(v) ? v.replace(/\./g, '').replace(',', '.') : v); return Number.isFinite(n) ? n : undefined; };
/** O caminho de volta. `digitado`: o texto do campo fica como a pessoa pôs enquanto ainda vale este número; trocar "1." por "1" no meio estragaria o "1.200". */
export const escreveNumero = (n: number | null, digitado?: string): string => (digitado != null && leNumero(digitado) === n ? digitado : n == null ? '' : String(n).replace('.', ','));
