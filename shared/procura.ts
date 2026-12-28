// Procura por nome, em português ou inglês, sem ligar para acento nem maiúscula.
const dobra = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const comeca = (s: string, t: string): boolean => s.startsWith(t) || s.includes(' ' + t);

/** Todas as palavras precisam aparecer. Quem tem uma palavra que começa com o que foi digitado vem antes; no resto, vale a ordem da lista. */
export function procuraNome<T extends { en: string; pt: string }>(l: T[], busca: string): T[] {
  const p = dobra(busca).split(/\s+/).filter(Boolean);
  if (!p.length) return l;
  const nota = (g: T): number => { const n = [dobra(g.pt), dobra(g.en)]; if (!n.some((x) => p.every((t) => x.includes(t)))) return -1; return n.some((x) => p.every((t) => comeca(x, t))) ? 1 : 0; };
  return l.map((g) => ({ g, n: nota(g) })).filter((x) => x.n >= 0).sort((a, b) => b.n - a.n).map((x) => x.g);
}
