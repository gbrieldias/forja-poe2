// Os nomes do jogo que podem aparecer como prêmio no painel Runeshape Combinations, em inglês e no idioma do jogo.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { dobra, type NomesPremio, type TipoPremio } from '../../../shared/runas';

interface Coisa { ns: string; ref: string; cat?: string }
const prontos = new Map<string, NomesPremio>();
/** `trocas`: o que tem preço em pilha, para separar a moeda da base de equipamento com nome parecido. Só é montado na primeira vez que a pessoa lê o painel. */
export function nomesDePremio(dados: string, idioma: string, trocas: string[]): NomesPremio {
  const pronto = prontos.get(idioma);
  if (pronto) return pronto;
  const json = <T>(a: string): T => JSON.parse(readFileSync(path.join(dados, a), 'utf8')) as T, itens = json<{ itens: Coisa[] }>('catalogo.json').itens, emPilha = new Set(trocas), m: NomesPremio = new Map();
  let la: Record<string, string> = {};
  if (/^[a-zA-Z-]{2,10}$/.test(idioma) && idioma !== 'en') try { la = json<{ nomes?: Record<string, string> }>(`idiomas/${idioma}.json`).nomes ?? {}; } catch { /* idioma sem arquivo: valem os nomes em inglês */ }
  const poe = (n: string, en: string, tipo: TipoPremio): void => { const k = dobra(n); if (k && !m.has(k)) m.set(k, { en, tipo }); };
  for (const n of trocas) poe(n, n, 'troca');
  itens.forEach((c, i) => {
    const tipo: TipoPremio | null = c.ns === 'GEM' ? (c.cat?.startsWith('Support') ? 'suporte' : 'gema') : c.ns === 'UNIQUE' ? 'unico' : emPilha.has(c.ref) || c.cat === 'Currency' || /^Uncut |Flux$/.test(c.ref) ? 'troca' : null;
    if (!tipo) return;
    // gema que também se troca em pilha continua gema: é assim que o painel a chama
    if (tipo !== 'troca') m.set(dobra(c.ref), { en: c.ref, tipo }); else poe(c.ref, c.ref, tipo);
    if (la[i]) poe(la[i], c.ref, tipo);
  });
  prontos.set(idioma, m);
  return m;
}
