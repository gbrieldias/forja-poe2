// Monta o endereço da pesquisa no site oficial. O programa nunca consulta o mercado: só abre a página no navegador.
import { constants, gzipSync } from 'node:zlib';
import { pontos } from '../../../shared/objetivos';
import type { FaltaResist, FiltroBusca, IdNumero, Peca, PedidoBusca, PropBusca, Rende } from '../../../shared/tipos';

/**
 * Desde 18/12/2026 o mercado mora em pathofexile2.com e lê do caminho só a consulta, em gzip e base64 sem os "=" do fim.
 * Com o "sort" junto, ele responde "The search is no longer valid". A ordem por preço é a padrão do site.
 * A compactação é a de tabela fixa, com o cabeçalho igual ao do Guia do Exilado (trade-link.ts, MIT): é a forma que se sabe que o site abre.
 */
export function link(liga: string, consulta: unknown): string {
  const g = gzipSync(Buffer.from(JSON.stringify(consulta)), { strategy: constants.Z_FIXED, level: 9 });
  g[8] = 0; g[9] = 0xff;
  return `https://pathofexile2.com/trade/search/poe2/${encodeURIComponent(liga)}/${g.toString('base64url')}`;
}
type Faixa = { min?: number; max?: number };
const faixa = (x: { min: number | null; max: number | null }): Faixa => ({ ...(x.min != null ? { min: x.min } : {}), ...(x.max != null ? { max: x.max } : {}) });
const cheia = (x: Faixa): boolean => x.min != null || x.max != null;
/** Um atributo que existe em mais de um tipo vira "pelo menos um destes". Muitos grupos o site recusa: aí vai só o primeiro tipo. */
const MAX_FILTROS = 30;
/** Em que grupo do site cada número mora. */
const GRUPO: Record<IdNumero, string> = { ilvl: 'type_filters', quality: 'type_filters', rune_sockets: 'equipment_filters', gem_level: 'misc_filters', gem_sockets: 'misc_filters', area_level: 'misc_filters', map_tier: 'map_filters' };
export function parecidos(liga: string, f: FiltroBusca): string {
  const filters: Record<string, { filters: Record<string, unknown> }> = {}, poe = (g: string, k: string, v: unknown) => { (filters[g] ??= { filters: {} }).filters[k] = v; };
  const muitos = f.linhas.reduce((n, l) => n + l.ids.length, 0) > MAX_FILTROS;
  const e: unknown[] = [], ou: unknown[] = [];
  for (const p of f.props) if (cheia(faixa(p))) { if (p.id.startsWith('pseudo_')) e.push({ id: `pseudo.${p.id}`, value: faixa(p), disabled: false }); else poe(p.id.startsWith('map_') ? 'map_filters' : 'equipment_filters', p.id, faixa(p)); }
  for (const l of f.linhas) {
    if (l.ids.length > 1 && !muitos) ou.push({ type: 'count', value: { min: 1 }, filters: l.ids.map((id) => ({ id, value: faixa(l), disabled: false })) });
    else e.push({ id: l.ids[0], value: faixa(l), disabled: false });
  }
  if (f.categoria && !f.base && !f.nome) poe('type_filters', 'category', { option: f.categoria });
  if (f.raridade !== 'any') poe('type_filters', 'rarity', { option: f.raridade });
  for (const n of f.numeros) if (cheia(faixa(n))) poe(GRUPO[n.id], n.id, faixa(n));
  if (f.identificado) poe('misc_filters', 'identified', { option: f.identificado === 'sim' ? 'true' : 'false' });
  for (const k of ['corrupted', 'mirrored', 'sanctified'] as const) if (f[k]) poe('misc_filters', k, { option: f[k] === 'sim' ? 'true' : 'false' });
  if (f.moeda) poe('trade_filters', 'price', { option: f.moeda });
  if (f.desde) poe('trade_filters', 'indexed', { option: f.desde });
  return link(liga, { status: { option: f.venda }, ...(f.nome ? { name: f.nome } : {}), ...(f.base ? { type: f.base } : {}), stats: [{ type: 'and', filters: e }, ...ou], filters });
}
const media = (t: string): number => { const v = (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1; };
/**
 * Pontos que empatam com a peça em uso. A soma dos atributos dela não serve: a base, as runas e os atributos que se multiplicam ficam de fora.
 * Então uma peça é montada e calculada inteira; os pontos dela menos o ganho de verdade dão o empate.
 */
export const empate = (l: { t: string; min: string; g: number }[], ganhoReal: number): number => l.reduce((s, x) => s + (x.g * media(x.min)) / media(x.t), 0) - ganhoReal;
/** Três algarismos, e não casas fixas: o peso de cada ponto de armadura ou precisão é pequeno e viraria zero. */
const peso = (g: number, t: string): number => Number((g / media(t)).toPrecision(3));
/**
 * Busca que soma pontos: cada atributo pesa o que rende, por unidade, no objetivo escolhido e nesta build. Só exige o que foi marcado como obrigatório.
 * `emUso`: quantos pontos uma peça nova precisa só para empatar com a que está em uso (ver `empate`); `arma`: DPS mínimo da arma. Sem isso o site mostraria peças que pioram a build.
 * `resist`: o que a peça tem que trazer para nenhuma resistência cair abaixo do mínimo.
 */
export function melhores(p: PedidoBusca, l: Rende[], emUso: number | null = null, arma = 0, resist: FaltaResist[] = []): string {
  // modificador híbrido tem vários ids e não dá para repartir o ganho entre eles
  const vistos = new Set<string>(), v = l.filter((x) => x.ids.length === 1 && !p.fora.includes(x.ids[0])).map((x) => ({ x, g: pontos(x.v, p.objetivo) })).filter((y) => y.g > 0.1).sort((a, b) => b.g - a.g)
    .filter((y) => !vistos.has(y.x.ids[0]) && vistos.add(y.x.ids[0])).slice(0, 20);
  if (!v.length && !p.exige.length) throw new Error('Nenhum atributo desta peça melhora o objetivo escolhido. Troque o objetivo ou marque um atributo como obrigatório.');
  const filters: Record<string, { filters: Record<string, unknown> }> = {
    type_filters: { filters: { category: { option: p.categoria }, rarity: { option: 'nonunique' }, ...(p.ilvl_min > 0 ? { ilvl: { min: p.ilvl_min } } : {}) } },
    req_filters: { filters: { lvl: { max: p.nivel } } }, trade_filters: { filters: p.teto > 0 ? { price: { max: p.teto, option: p.moeda } } : {} },
    ...(arma > 0 ? { equipment_filters: { filters: { dps: { min: arma } } } } : {}),
    ...(p.sem_corrompido ? { misc_filters: { filters: { corrupted: { option: 'false' } } } } : {}),
  };
  const stats: unknown[] = v.length ? [{ type: 'weight', value: { min: Math.round((emUso == null ? Math.max(p.ganho, v[0].g) : Math.max(0.1, emUso + p.ganho)) * 10) / 10 }, filters: v.map(({ x, g }) => ({ id: `explicit.stat_${x.ids[0]}`, disabled: false, value: { weight: peso(g, x.t) } })) }] : [];
  if (resist.length) stats.push({ type: 'and', filters: resist.map((r) => ({ id: `pseudo.pseudo_total_${r.id}_resistance`, value: { min: r.min }, disabled: false })) });
  if (p.exige.length) stats.push({ type: 'and', filters: p.exige.map((i) => ({ id: `explicit.stat_${i}`, value: {}, disabled: false })) });
  return link(p.liga, { status: { option: 'securable' }, stats, filters });
}

const NOMES: [string, string, string][] = [['ar', 'Armadura', 'Armour'], ['ev', 'Evasão', 'Evasion Rating'], ['es', 'Escudo de energia', 'Energy Shield'], ['ward', 'Proteção rúnica', 'Runic Ward'], ['block', 'Chance de bloqueio (%)', 'Block Chance (%)'], ['spirit', 'Espírito', 'Spirit']];
/** Para baixo: arredondar para cima deixaria o próprio item fora da busca. */
const piso = (v: number, casas: number): number => Math.floor(v * casas + 1e-6) / casas;
/** Números da peça inteira. O que já vem marcado é decidido em categorias.ts. */
export function propsDaPeca(p: Pick<Peca, 'arma' | 'defesa' | 'linhas'>): PropBusca[] {
  const r: PropBusca[] = [], poe = (id: string, pt: string, en: string, valor: number) => { if (valor > 0) r.push({ id, pt, en, valor: piso(valor, id === 'aps' || id === 'crit' ? 100 : 10), marca: false }); };
  if (p.arma) {
    const a = p.arma;
    poe('dps', 'DPS total', 'Total DPS', a.dps); poe('edps', 'DPS elemental', 'Elemental DPS', a.edps); poe('pdps', 'DPS físico', 'Physical DPS', a.pdps);
    poe('aps', 'Ataques por segundo', 'Attacks per Second', a.aps); poe('crit', 'Chance de crítico (%)', 'Critical Hit Chance (%)', a.crit);
  }
  for (const [k, n, en] of NOMES) poe(k, n, en, p.defesa?.[k as keyof NonNullable<Peca['defesa']>] ?? 0);
  // só somam linhas simples; texto diferente destes fica de fora em vez de ser adivinhado
  let vida = 0, ele = 0, caos = 0;
  for (const { t } of p.linhas) {
    const v = /^\+(\d+(?:\.\d+)?)%? to (.+)$/.exec(t); if (!v) continue;
    const n = Number(v[1]);
    if (v[2] === 'maximum Life') vida += n;
    else if (v[2] === 'all Elemental Resistances') ele += 3 * n;
    else if (/Resistances?$/.test(v[2])) { ele += n * (v[2].match(/Fire|Cold|Lightning/g)?.length ?? 0); if (v[2].includes('Chaos')) caos += n; }
  }
  poe('pseudo_total_life', 'Vida somada', 'Total maximum Life', vida); poe('pseudo_total_elemental_resistance', 'Resistências elementais somadas (%)', 'Total Elemental Resistance (%)', ele); poe('pseudo_total_chaos_resistance', 'Resistência a caos somada (%)', 'Total Chaos Resistance (%)', caos);
  return r;
}
