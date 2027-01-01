// O painel Runeshape Combinations: que prêmios estão escritos nele. Trabalha só com o texto da foto e com o lugar de cada linha.
// O que está fora do painel, como o bate-papo, nunca é olhado; o que não bate com nenhum nome do jogo é dito como não reconhecido.
export type TipoPremio = 'gema' | 'suporte' | 'troca' | 'unico';
/** Os nomes do jogo em cada idioma, já dobrados por `dobra`. */
export type NomesPremio = Map<string, { en: string; tipo: TipoPremio }>;
/** `duvida`: o texto lido, quando não é igual ao nome achado. `en` vazio: não reconhecido. */
export interface PremioLido { lido: string; en: string; tipo: TipoPremio | ''; nivel: number | null; quantos: number; duvida: boolean }
/** Um prêmio com o valor de todos os que vêm juntos. `raw`: o texto da gema, para procurar os anúncios. */
export interface Premio extends PremioLido { nome: string; divine: number | null; raw: string }
type Caixa = [x: number, y: number, l: number, a: number];

export const dobra = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** O nome do painel. Nos outros idiomas ele é reconhecido pelas linhas de gema. */
const TITULOS = ['runeshape combinations', 'combinacoes de formas runicas'];

function longe(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n.push(Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + Number(a[i - 1] !== b[j - 1]))); v = n; }
  return v[b.length];
}
/** Uma letra trocada a cada oito, no máximo duas, e só quando um nome só serve. */
function perto(t: string, nomes: NomesPremio, serve: (x: TipoPremio) => boolean): { en: string; tipo: TipoPremio } | null {
  const max = Math.min(2, t.length >> 3), v = max ? [...nomes].filter(([k, x]) => serve(x.tipo) && longe(k, t, max) <= max) : [];
  return new Set(v.map(([, x]) => x.en)).size === 1 ? v[0][1] : null;
}
/** "Skill Level 20: Skyfall", "Divine Orb x10", "Uncut Skill Gem (Level 20)". O que vem antes dos dois-pontos muda com o idioma: dele só se usa o número. */
export function lePremio(linha: string, nomes: NomesPremio): PremioLido {
  // número com letra parecida no meio: "2o" é 20
  const lido = linha.trim().replace(/(?<=\d)[oO]|(?<=[x×])[lI](?=[\doO])/g, (c) => (/o/i.test(c) ? '0' : '1')), q = /\s+[x×]\s?(\d{1,3})$/i.exec(lido) ?? /^(\d{1,3})\s?[x×]\s+/i.exec(lido), limpo = q ? lido.replace(q[0], '').trim() : lido;
  const g = /^([^:：]{2,40})[:：]\s*(.+)$/u.exec(limpo), p = /\((\D*)(\d{1,2})\)$/.exec(limpo), nivel = Number((g ? /(\d{1,2})\s*$/.exec(g[1])?.[1] : p?.[2]) ?? 0) || null;
  const serve = (t: TipoPremio): boolean => (g ? t === 'gema' || t === 'suporte' : true);
  // o nível entre parênteses faz parte do nome de alguns itens de troca: em inglês ele já vem na lista
  for (const t of g ? [g[2]] : [limpo, ...(p ? [limpo.slice(0, p.index)] : [])]) {
    const k = dobra(t), certo = nomes.get(k), x = certo && serve(certo.tipo) ? certo : perto(k, nomes, serve);
    if (x) return { lido, en: x.en, tipo: x.tipo, nivel, quantos: q ? Math.max(1, Number(q[1])) : 1, duvida: x !== certo };
  }
  return { lido, en: '', tipo: '', nivel, quantos: 1, duvida: false };
}
/** Os prêmios do painel, de cima para baixo; nulo quando ele não está na tela. */
export function leRunas(linhas: string[], onde: Caixa[], nomes: NomesPremio): PremioLido[] | null {
  const l = linhas.map((t, i) => ({ t, k: dobra(t), c: onde[i] })).filter((x) => x.c && x.k), fim = (c: Caixa): number => c[0] + c[2];
  const titulo = l.find((x) => TITULOS.some((t) => longe(t, x.k, 3) <= 3));
  let dentro = l.filter((x) => x !== titulo);
  if (titulo) {
    // o painel tem cerca de três vezes a largura do título, com ele no meio, e a altura é parecida com isso
    const [x, y, w] = titulo.c, meio = x + w / 2;
    dentro = dentro.filter(({ c }) => c[1] > y && c[1] < y + 3.8 * w && c[0] > meio - 1.7 * w && fim(c) < meio + 1.7 * w);
  }
  const v = dentro.map((x) => ({ ...x, p: lePremio(x.t, nomes) })).sort((a, b) => a.c[1] - b.c[1]), certos = v.filter((x) => x.p.en), gemas = certos.filter((x) => /[:：]/.test(x.t));
  if (!certos.length || (!titulo && gemas.length < 3)) return null;
  // os prêmios terminam todos na mesma margem: é ela que separa uma linha mal lida dos desenhos das runas
  const de = titulo ? certos : gemas, margem = de.map((x) => fim(x.c)).sort((a, b) => a - b)[de.length >> 1];
  return v.filter((x) => Math.abs(fim(x.c) - margem) < 1.2 * x.c[3] && /\p{L}{3}/u.test(x.t)).map((x) => x.p);
}
