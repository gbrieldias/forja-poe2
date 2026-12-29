// Procura por nome, em português ou inglês, sem ligar para acento nem maiúscula.
const dobra = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** "2" e "II" são o mesmo grau. */
const GRAU: Record<string, string> = { '1': 'i', '2': 'ii', '3': 'iii', '4': 'iv', '5': 'v' }, GRAUS = new Set(['ii', 'iii', 'iv']);
const comeca = (s: string, t: string): boolean => s.startsWith(t) || s.includes(' ' + t);

/** Todas as palavras precisam aparecer. Quem tem uma palavra que começa com o que foi digitado vem antes; no resto, vale a ordem da lista. */
export function procuraNome<T extends { en: string; pt: string }>(l: T[], busca: string): T[] {
  const p = dobra(busca).split(/\s+/).filter(Boolean).map((t) => GRAU[t] ?? t), exato = new Set(dobra(busca).split(/\s+/).flatMap((t) => GRAU[t] ?? (GRAUS.has(t) ? t : [])));
  if (!p.length) return l;
  const nota = (g: T): number => { const n = [dobra(g.pt), dobra(g.en)]; if (!n.some((x) => { const w = new Set(x.split(' ')); return p.every((t) => (exato.has(t) ? w.has(t) : x.includes(t))); })) return -1; return n.some((x) => p.every((t) => comeca(x, t))) ? 1 : 0; };
  return l.map((g) => ({ g, n: nota(g) })).filter((x) => x.n >= 0).sort((a, b) => b.n - a.n).map((x) => x.g);
}
