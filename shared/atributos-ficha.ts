// Quantos pontos de atributo foram para cada lado. O registro do jogo não diz, mas a ficha do personagem mostra o total de cada um.
export type Tres = Record<'str' | 'dex' | 'int', number>;
const K = ['str', 'dex', 'int'] as const, CINCO: Tres = { str: 5, dex: 5, int: 5 };

/**
 * `conta` é o que a Forja calcula com a divisão `atual`; `lida` é o que o jogo mostra; `vale` é quanto cada ponto rende.
 * Só responde quando a diferença fecha em pontos inteiros e na quantidade exata que a pessoa tem: se falta uma peça ou um bônus, não fecha.
 */
export function divideAtributos(total: number, atual: Tres, conta: Tres, lida: Tres, vale: Tres = CINCO): Tres | null {
  const r = {} as Tres;
  for (const k of K) {
    const n = atual[k] + (lida[k] - conta[k]) / vale[k];
    r[k] = Math.round(n) || 0;
    // o jogo arredonda cada total: um de atributo a mais ou a menos não quer dizer nada
    if (r[k] < 0 || Math.abs(n - r[k]) > 1.01 / vale[k] + 0.05) return null;
  }
  return r.str + r.dex + r.int === total ? r : null;
}
/** Uma divisão possível e perto da certa, para descobrir na conta quanto cada ponto vale. */
export function perto(total: number, atual: Tres, conta: Tres, lida: Tres): Tres {
  const n = K.map((k) => Math.max(0, atual[k] + (lida[k] - conta[k]) / 5)), s = n[0] + n[1] + n[2] || 1, l = n.map((x) => Math.floor((x / s) * total));
  l[n.indexOf(Math.max(...n))] += total - l[0] - l[1] - l[2];
  return { str: l[0], dex: l[1], int: l[2] };
}
export const valor = (a: Tres, contaA: Tres, b: Tres, contaB: Tres): Tres => { const r = { ...CINCO }; for (const k of K) if (a[k] !== b[k]) r[k] = Math.max(5, (contaB[k] - contaA[k]) / (b[k] - a[k])); return r; };
/** O jogo e a conta dão o mesmo, com a folga do arredondamento. */
export const confere = (a: Tres, b: Tres): boolean => K.every((k) => Math.abs(a[k] - b[k]) <= 1);
