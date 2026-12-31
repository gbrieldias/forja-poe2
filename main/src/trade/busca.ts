// Monta o endereço da pesquisa no site oficial. O programa nunca consulta o mercado: só abre a página no navegador.
import { constants, gunzipSync, gzipSync } from 'node:zlib';
import type { FiltroBusca, IdNumero, ModTablet, Peca, PropBusca, TabletFarm } from '../../../shared/tipos';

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
export const ligaDoLink = (url: string): string => { try { return decodeURIComponent(new URL(url).pathname.split('/')[4] ?? ''); } catch { return ''; } };
/** A pesquisa deste endereço soma pontos? Só nela o site mostra "Sum" em cada anúncio, e clicar nele põe os maiores no topo. */
export function somaPontos(url: string): boolean {
  try { return (JSON.parse(gunzipSync(Buffer.from(new URL(url).pathname.split('/').pop() ?? '', 'base64url'), { maxOutputLength: 1e6 }).toString()) as { stats?: { type?: string }[] }).stats?.some((g) => g.type === 'weight') ?? false; } catch { return false; }
}
const SOMA = /^[ \t]*(?:Sum|Soma)[ \t]*:?\s*(-?\d[\d.,]*)[ \t]*$/gim;
const numero = (t: string): number => Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''));
/**
 * Tira da página copiada a soma de pontos que o site escreve em cada anúncio: ela é da pesquisa, não da peça, e a mesma peça viria de novo com outra soma.
 * `emOrdem`: os anúncios vieram dos maiores pontos para os menores. Nulo quando não há somas bastantes para saber. `maior`: a maior soma da lista.
 */
export function leSomas(texto: string): { texto: string; emOrdem: boolean | null; maior: number | null } {
  const v: number[] = [], limpo = texto.replace(SOMA, (_, n: string) => { v.push(numero(n)); return ''; });
  return { texto: limpo, maior: v.length ? Math.max(...v) : null, emOrdem: v.length < 3 ? null : v.every((x, i) => !i || x <= v[i - 1] + 1e-6) };
}
/** O site respondeu que não achou nada: "Showing 0 results (0 matched)". */
export const semNenhum = (t: string): boolean => /^\s*Showing 0 results\b/im.test(t.slice(0, 4000));
type Faixa = { min?: number; max?: number };
const faixa = (x: { min: number | null; max: number | null }): Faixa => ({ ...(x.min != null ? { min: x.min } : {}), ...(x.max != null ? { max: x.max } : {}) });
const cheia = (x: Faixa): boolean => x.min != null || x.max != null;
/** Um atributo que existe em mais de um tipo vira "qualquer um destes". Com filtros demais o site recusa a pesquisa: aí vai só o primeiro tipo de cada um. */
const MAX_FILTROS = 30;
/**
 * O que um atributo gasta do limite do site: 4, como no Path of Building, e mais um para cada ponta da faixa. A conta das pontas é estimativa da Forja:
 * 30 atributos com mínimo e máximo, num grupo só, foram recusados em 31/12/2026.
 */
const gasto = (x: Faixa): number => 4 + (x.min != null ? 1 : 0) + (x.max != null ? 1 : 0), MAX_GASTO = MAX_FILTROS * 5;
/** O tamanho que o site aceita numa consulta e quanto cada parte gasta, como no Path of Building (TradeQueryGenerator.lua): 62 da soma e da categoria, 4 por atributo, 3 por outro filtro. */
const LIMITE = 200;
/** Em que grupo do site cada número mora. */
const GRUPO: Record<IdNumero, string> = { ilvl: 'type_filters', quality: 'type_filters', rune_sockets: 'equipment_filters', gem_level: 'misc_filters', gem_sockets: 'misc_filters', area_level: 'misc_filters', map_tier: 'map_filters' };
/**
 * Todos os atributos que aceitam mais de um tipo vão num grupo só, que pede tantos quantos são os atributos: na peça, cada um está num tipo só.
 * Um grupo para cada atributo, como era até a 0.25.4, fazia o site responder "The search is no longer valid" ao marcar mais prefixos e sufixos.
 */
export function parecidos(liga: string, f: FiltroBusca): string {
  const filters: Record<string, { filters: Record<string, unknown> }> = {}, poe = (g: string, k: string, v: unknown) => { (filters[g] ??= { filters: {} }).filters[k] = v; };
  const muitos = f.linhas.reduce((n, l) => n + l.ids.length, 0) > MAX_FILTROS || f.linhas.reduce((n, l) => n + l.ids.length * gasto(faixa(l)), 0) > MAX_GASTO;
  const e: unknown[] = [], ou: unknown[] = [];
  let juntas = 0;
  for (const p of f.props) if (cheia(faixa(p))) { if (p.id.startsWith('pseudo_')) e.push({ id: `pseudo.${p.id}`, value: faixa(p), disabled: false }); else poe(p.id.startsWith('map_') ? 'map_filters' : 'equipment_filters', p.id, faixa(p)); }
  for (const l of f.linhas) {
    if (l.ids.length > 1 && !muitos) { juntas++; ou.push(...l.ids.map((id) => ({ id, value: faixa(l), disabled: false }))); }
    else e.push({ id: l.ids[0], value: faixa(l), disabled: false });
  }
  if (f.categoria && !f.base && !f.nome) poe('type_filters', 'category', { option: f.categoria });
  if (f.raridade !== 'any') poe('type_filters', 'rarity', { option: f.raridade });
  for (const n of f.numeros) if (cheia(faixa(n))) poe(GRUPO[n.id], n.id, faixa(n));
  if (f.identificado) poe('misc_filters', 'identified', { option: f.identificado === 'sim' ? 'true' : 'false' });
  for (const k of ['corrupted', 'mirrored', 'sanctified'] as const) if (f[k]) poe('misc_filters', k, { option: f[k] === 'sim' ? 'true' : 'false' });
  if (f.moeda) poe('trade_filters', 'price', { option: f.moeda });
  if (f.desde) poe('trade_filters', 'indexed', { option: f.desde });
  return link(liga, { status: { option: f.venda }, ...(f.nome ? { name: f.nome } : {}), ...(f.base ? { type: f.base } : {}), stats: [{ type: 'and', filters: e }, ...(juntas ? [{ type: 'count', value: { min: juntas }, filters: ou }] : [])], filters });
}
/** Meio por cento para cada lado: até 200, um número inteiro só combina com ele mesmo. */
const rente = (v: number): Faixa => { const d = Math.max(0.01, Math.abs(v) * 0.005); return { min: Math.round((v - d) * 100) / 100, max: Math.round((v + d) * 100) / 100 }; };
/**
 * A pesquisa que acha uma peça só. O site não procura item raro pelo nome nem tem endereço para cada anúncio: a base e os valores exatos é que a separam das outras.
 * Cada linha vai só nos tipos em que ela pode estar numa peça à venda, e bastam seis: com todas as linhas em todos os tipos, o site recusava a pesquisa ("The search is no longer valid").
 * Com quatro linhas ou mais, uma pode não bater: basta o site guardar um atributo de outro jeito para a peça sumir de uma busca que exige todos.
 * O nível do item vai junto: é o que mais separa peças parecidas, e gasta pouco do limite.
 */
const SEIS = 6, COMUNS = /^(?:explicit|fractured|desecrated)\./;
export function soEsta(liga: string, p: { nome: string; base: string; rar: string; ilvl: number; corrompido: boolean }, linhas: { ids: string[]; valor: number | null }[]): string {
  const f: unknown[] = [];
  let n = 0;
  for (const l of linhas) { const comuns = l.ids.filter((x) => COMUNS.test(x)), ids = (comuns.length ? comuns : l.ids).slice(0, 3); if (!ids.length || n >= SEIS) continue; n++; f.push(...ids.map((id) => ({ id, value: l.valor == null ? {} : rente(l.valor), disabled: false }))); }
  const rar = ({ RARE: 'rare', MAGIC: 'magic', NORMAL: 'normal', UNIQUE: 'unique' } as Record<string, string>)[p.rar], unico = p.rar === 'UNIQUE';
  return link(liga, { status: { option: 'available' }, ...(unico && p.nome ? { name: p.nome } : {}), type: p.base, stats: [{ type: 'and', filters: [] }, ...(n ? [{ type: 'count', value: { min: n > 3 ? n - 1 : n }, filters: f }] : [])],
    filters: { type_filters: { filters: { ...(rar ? { rarity: { option: rar } } : {}), ...(!unico && p.ilvl > 0 ? { ilvl: { min: p.ilvl, max: p.ilvl } } : {}) } }, misc_filters: { filters: { corrupted: { option: String(p.corrompido) } } } } });
}
/**
 * O teto de preço em qualquer moeda. Pedir "até 2 Divine Orbs" à loja só acha quem anunciou em Divine Orb e esconde o que é mais barato em Chaos Orb;
 * sem a moeda, ela compara pelo valor em Exalted Orb. Sem cotação, resta a moeda pedida.
 */
export function ate(v: number, moeda: string, cot: Record<string, number> = {}): { max: number; option?: string } {
  const de = moeda === 'divine' ? 1 : cot[moeda], ex = cot['exalted'];
  return moeda === 'exalted' ? { max: v } : de && ex ? { max: Math.ceil((v / de) * ex) } : { max: v, option: moeda };
}
/**
 * A busca de um Tablet do guia de farm, do mais barato para o mais caro. Sem limite de preço, a loja corta a lista em 10 mil anúncios e o primeiro deixa de ser o mais barato: por isso "qualquer Tablet" abre com até 1 Divine Orb.
 */
export function tabletNaLoja(liga: string, x: TabletFarm, cot: Record<string, number> = {}): string {
  const f = (m: ModTablet) => ({ id: m.id, value: faixa({ min: m.min ?? null, max: m.max ?? null }), disabled: false });
  const largo = !x.nome && !x.mods && !x.ou && cot['exalted'], preco = x.teto ? ate(x.teto.v, x.teto.moeda, cot) : largo ? ate(1, 'divine', cot) : null;
  return link(liga, { status: { option: 'securable' }, ...(x.nome ? { name: x.nome } : {}), type: x.base, stats: [{ type: 'and', filters: (x.mods ?? []).map(f) }, ...(x.ou ? [{ type: 'count', value: { min: x.ou.min }, filters: x.ou.mods.map(f) }] : [])],
    filters: { ...(x.nome ? {} : { type_filters: { filters: { rarity: { option: 'nonunique' } } } }), ...(preco ? { trade_filters: { filters: { price: preco } } } : {}) } });
}
/** Uma pesquisa por pontos já decidida. Aqui ela só vira o endereço: o que pedir e quanto pesa quem diz é a análise da build (builds/analise.ts). */
export interface Pedida {
  liga: string; categoria: string; base?: string; nivel: number; ilvl: number; semCorrompido: boolean; teto: number; moeda: string;
  /** cotação da liga, para o teto valer em qualquer moeda */
  cot?: Record<string, number>;
  /** peso por unidade do atributo, do que mais rende para o que menos rende */
  pesos: { id: string; peso: number }[];
  min: number; /** DPS mínimo da arma */ arma: number;
  totais: { id: string; min: number }[];
  /** cada um precisa estar na peça; com mais de um nome, qualquer um deles serve */
  exige: { ids: string[]; min?: number }[];
  grupos: { min: number; l: { id: string; min?: number }[] }[];
}
const valor = (min?: number) => (min == null ? {} : { min });
/** Três algarismos, e não casas fixas: o peso de cada ponto de armadura ou precisão é pequeno e viraria zero. */
export function procura(p: Pedida): { link: string; usados: number } {
  const filters: Record<string, { filters: Record<string, unknown> }> = {
    type_filters: { filters: { category: { option: p.categoria }, rarity: { option: 'nonunique' }, ...(p.ilvl > 0 ? { ilvl: { min: p.ilvl } } : {}) } },
    req_filters: { filters: { lvl: { max: p.nivel } } }, trade_filters: { filters: p.teto > 0 ? { price: ate(p.teto, p.moeda, p.cot) } : {} },
    ...(p.arma > 0 ? { equipment_filters: { filters: { dps: { min: p.arma } } } } : {}),
    ...(p.semCorrompido ? { misc_filters: { filters: { corrupted: { option: 'false' } } } } : {}),
  };
  // o site recusa consulta grande demais: quem cede primeiro são os outros tipos do que é exigido, e depois os atributos que menos rendem
  const exige = p.exige.map((x) => ({ ...x, ids: [...x.ids] })), livre = LIMITE - 62 - 3 * Object.values(filters).reduce((n, g) => n + Object.keys(g.filters).length, 0) - 4 * (p.totais.length + 1) - p.grupos.reduce((n, g) => n + 4 * (g.l.length + 1), 0);
  const custo = () => exige.reduce((n, x) => n + 4 * x.ids.length + (x.ids.length > 1 ? 4 : 0), 0);
  for (let i = exige.length - 1; i >= 0 && custo() > livre - 4 * Math.min(p.pesos.length, 8); i--) exige[i].ids = exige[i].ids.slice(0, 1);
  const pesos = p.pesos.slice(0, Math.min(MAX_FILTROS - 2, Math.max(1, Math.floor((livre - custo()) / 4)))), stats: unknown[] = [];
  if (pesos.length) stats.push({ type: 'weight', value: { min: Math.round(p.min * 10) / 10 }, filters: pesos.map((x) => ({ id: x.id, disabled: false, value: { weight: Number(x.peso.toPrecision(3)) } })) });
  const e = [...p.totais.map((x) => ({ id: `pseudo.${x.id}`, value: { min: x.min }, disabled: false })), ...exige.filter((x) => x.ids.length === 1).map((x) => ({ id: x.ids[0], value: valor(x.min), disabled: false }))];
  if (e.length) stats.push({ type: 'and', filters: e });
  for (const x of exige) if (x.ids.length > 1) stats.push({ type: 'count', value: { min: 1 }, filters: x.ids.map((id) => ({ id, value: valor(x.min), disabled: false })) });
  for (const g of p.grupos) stats.push({ type: 'count', value: { min: g.min }, filters: g.l.map((x) => ({ id: x.id, value: valor(x.min), disabled: false })) });
  return { link: link(p.liga, { status: { option: 'securable' }, ...(p.base ? { type: p.base } : {}), stats, filters }), usados: pesos.length };
}

const NOMES: [string, string, string][] = [['ar', 'Armadura', 'Armour'], ['ev', 'Evasão', 'Evasion Rating'], ['es', 'Escudo de energia', 'Energy Shield'], ['ward', 'Proteção rúnica', 'Runic Ward'], ['block', 'Chance de bloqueio (%)', 'Block Chance (%)'], ['spirit', 'Espírito', 'Spirit']];
/** Para baixo: arredondar para cima deixaria o próprio item fora da busca. */
const piso = (v: number, casas: number): number => Math.floor(v * casas + 1e-6) / casas;
/** O total que já conta esta linha, ou vazio. A mesma linha pedida duas vezes estreitaria a busca à toa. */
export function somadaEm(t: string, props: PropBusca[]): string {
  const tem = (id: string) => props.find((x) => x.id === id)?.pt ?? '', v = /^\+\d+(?:\.\d+)?%? to (.+)$/.exec(t)?.[1] ?? '';
  if (v === 'maximum Life') return tem('pseudo_total_life');
  if (v === 'all Elemental Resistances' || /^(?:Fire|Cold|Lightning)(?: and (?:Fire|Cold|Lightning))? Resistances?$/.test(v)) return tem('pseudo_total_elemental_resistance');
  if (v === 'Chaos Resistance') return tem('pseudo_total_chaos_resistance');
  return '';
}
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
