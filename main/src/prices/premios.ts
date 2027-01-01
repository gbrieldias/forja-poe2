// Quanto vale cada prêmio do painel Runeshape Combinations.
import type { Premio, PremioLido } from '../../../shared/runas';

interface Fontes { /** uma unidade, em Divine Orb */ troca: (nome: string) => Promise<number | null>; unico: (nome: string) => Promise<number | null>; /** a gema no idioma escolhido para os itens */ nome: (en: string) => string }
const GEMA = new Set(['gema', 'suporte']);

/** O texto que o jogo copiaria desta gema: com ele a busca de preço de sempre procura os anúncios. */
export const textoDaGemaLida = (p: PremioLido): string => `Item Class: ${p.tipo === 'suporte' ? 'Support' : 'Skill'} Gems\nRarity: Gem\n${p.en}\n--------${p.nivel ? `\nLevel: ${p.nivel}` : ''}`;
async function umaUnidade(p: PremioLido, f: Fontes): Promise<number | null> {
  if (!p.tipo) return null;
  if (p.tipo === 'unico') return f.unico(p.en);
  // a troca em pilha é da gema como ela cai: não serve para uma de nível dito, nem para habilidade, que nem é trocada assim
  if (p.tipo === 'gema' || (p.tipo === 'suporte' && p.nivel)) return null;
  if (p.en === 'Divine Orb') return 1;
  for (const n of [...(p.nivel && !/\(Level \d+\)$/.test(p.en) ? [`${p.en} (Level ${p.nivel})`] : []), p.en]) { const v = await f.troca(n); if (v && v > 0) return v; }
  return null;
}
/** Do que vale mais para o que vale menos; sem cotação, no fim e na ordem do painel. Fonte fora do ar não derruba o que as outras trouxeram. */
export async function valores(l: PremioLido[], f: Fontes): Promise<{ itens: Premio[]; erro: string }> {
  let erro = '';
  const itens: Premio[] = [];
  for (const p of l) {
    const v = await umaUnidade(p, f).catch((e: Error) => { erro = e.message; return null; }), gema = GEMA.has(p.tipo);
    itens.push({ ...p, nome: gema ? f.nome(p.en) : p.en, divine: v ? v * p.quantos : null, raw: gema ? textoDaGemaLida(p) : '' });
  }
  return { itens: itens.map((x, i) => ({ x, i })).sort((a, b) => (b.x.divine ?? -1) - (a.x.divine ?? -1) || a.i - b.i).map(({ x }) => x), erro };
}
