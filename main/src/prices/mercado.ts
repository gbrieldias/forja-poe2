import type { Media, MediaBase, Mercado, PrecosTela, PrecosUnicos, PrecoUnico } from '../../../shared/tipos';
import { pastaDaLiga, TROCAS, UNICOS } from '../../../shared/precos';
import { baixaJson, ErroSite } from '../services/rede';
import { idsDoModelo, opcoesCom } from '../trade/atributos';

/** Os preços do poe.ninja que a tarefa do GitHub publica uma vez por hora (.github/workflows/precos.yml). O programa não chama o poe.ninja para preço: ele pede que não (docs/API_GGG.md). */
const ORIGEM = 'https://raw.githubusercontent.com/gbrieldias/forja-poe2/precos/';
const lista = (liga: string, tipo: string): string => `${ORIGEM}${pastaDaLiga(liga)}/${tipo}.json`;
interface Ligas { economyLeagues?: { name?: string; indexed?: boolean; hardcore?: boolean }[] }
interface Moedas { quando?: number; core?: { items?: { id: string; name: string }[]; primary?: string; rates?: Record<string, number> }; items?: { id: string; name: string }[]; lines?: { id: string; primaryValue: number }[] }

/** Quantas unidades de cada moeda valem 1 Divine Orb. A moeda de base muda conforme a liga, então a conta é sempre relativa ao divine. */
export function cotacoes(e: Moedas): Pick<Mercado, 'porDivine' | 'nomes'> {
  const v = new Map((e.lines ?? []).filter((l) => l.primaryValue > 0).map((l) => [l.id, l.primaryValue]));
  // a moeda de base pode vir sem linha própria: ela vale 1
  const base = e.core?.primary, taxa = e.core?.rates?.['divine'];
  if (base && !v.has(base) && v.size) v.set(base, 1);
  if (!v.has('divine') && taxa && taxa > 0) v.set('divine', 1 / taxa);
  const d = v.get('divine');
  const porDivine: Record<string, number> = d ? Object.fromEntries([...v].map(([k, x]) => [k, d / x])) : {};
  const nomes = Object.fromEntries([...(e.core?.items ?? []), ...(e.items ?? [])].map((i) => [i.id, i.name]));
  return { porDivine, nomes };
}
/** Sem uma liga escolhida, ou se ela acabou: a de agora, que não é Standard nem hardcore. */
export function ligaDaVez(l: NonNullable<Ligas['economyLeagues']>, quer: string): string {
  const nomes = l.flatMap((x) => (x.name ? [x.name] : []));
  if (nomes.includes(quer)) return quer;
  const comum = l.filter((x) => x.name && !x.hardcore && !/^(HC |Hardcore|Standard|SSF)/i.test(x.name));
  return (comum.find((x) => x.indexed) ?? comum[0])?.name ?? nomes[0] ?? '';
}
export async function mercado(liga: string): Promise<Mercado> {
  const l = await baixaJson<Ligas>(ORIGEM + 'ligas.json', 'a lista de ligas');
  const ligas = (l.economyLeagues ?? []).flatMap((x) => (x.name ? [x.name] : []));
  if (!ligas.length) throw new Error('A lista de preços não trouxe nenhuma liga.');
  const usada = ligaDaVez(l.economyLeagues ?? [], liga);
  const e = await baixaJson<Moedas>(lista(usada, 'Currency'), 'essa cotação');
  const c = cotacoes(e);
  if (!c.porDivine['divine']) throw new Error(`O poe.ninja ainda não tem cotação na liga ${usada}.`);
  return { liga: usada, pedida: liga, ligas, quando: e.quando ?? Date.now(), ...c };
}

// ---------- preço médio de um item ----------
interface Unico { name: string; baseType: string; primaryValue: number; listingCount?: number; corrupted?: boolean; sparkLine?: { totalChange?: number }; explicitModifiers?: { text?: string; optional?: boolean }[] }
interface Lista<T> { quando?: number; core?: { primary?: string; rates?: Record<string, number> }; items?: { id: string; name: string }[]; lines?: T[] }
const MEIA_HORA = 1_800_000;
/** Quem aperta Atualizar várias vezes seguidas recebe a mesma lista: o GitHub também guarda cada arquivo por alguns minutos. */
const UM_MINUTO = 60_000;
const guardadas = new Map<string, { em: number; ate: number; recusou?: boolean; d: Promise<Lista<unknown>> }>();
export const esqueceListas = (): void => guardadas.clear();
/** Cada lista é pedida no máximo a cada meia hora: ela é publicada uma vez por hora. `novo`: a pessoa mandou atualizar, e só vale o que veio há menos de um minuto. Recusa do site continua valendo. */
function pega<T>(liga: string, tipo: string, novo = false): Promise<Lista<T>> {
  const u = lista(liga, tipo), g = guardadas.get(u);
  if (g && Date.now() < g.ate && (!novo || g.recusou || Date.now() - g.em < UM_MINUTO)) return g.d as Promise<Lista<T>>;
  const d = baixaJson<Lista<T>>(u, 'esse preço'), x: { em: number; ate: number; recusou?: boolean; d: typeof d } = { em: Date.now(), ate: Date.now() + MEIA_HORA, d };
  guardadas.set(u, x);
  // o erro também fica guardado um pouco: insistir a cada tecla só prolonga a recusa do site
  d.catch((e: Error) => { x.recusou = e instanceof ErroSite && [403, 429].includes(e.codigo); x.ate = Date.now() + (x.recusou ? 600_000 : UM_MINUTO); });
  return d;
}
/** O valor da lista vem na moeda de base dela; aqui sai sempre em Divine Orb. */
const emDivine = (l: Lista<unknown>, v: number): number | null => { const p = l.core?.primary ?? 'divine', t = p === 'divine' ? 1 : l.core?.rates?.['divine']; return t && v > 0 ? v * t : null; };

/** Escolhe a versão certa do único: mesma base e mesmo estado de corrompido; as outras vão junto para comparar. */
export function escolheUnico(l: Lista<Unico>, nome: string, base: string, corrompido: boolean): Media | null {
  const v = (l.lines ?? []).filter((x) => x.name === nome).flatMap((x) => { const d = emDivine(l, x.primaryValue); return d ? [{ base: x.baseType, corrompido: !!x.corrupted, divine: d, anuncios: x.listingCount ?? null, semana: x.sparkLine?.totalChange ?? null }] : []; });
  const nota = (x: MediaBase) => Number(x.base === base) * 2 + Number(x.corrompido === corrompido);
  v.sort((a, b) => nota(b) - nota(a) || (b.anuncios ?? 0) - (a.anuncios ?? 0));
  return v.length ? { ...v[0], exata: v[0].base === base, outras: v.slice(1, 5) } : null;
}
export async function precoUnico(liga: string, categoria: string | null, nome: string, base: string, corrompido: boolean): Promise<Media | null> {
  const c = categoria ?? '', certa = c.startsWith('weapon') ? 0 : c.startsWith('armour') ? 1 : c.startsWith('accessory') ? 2 : c.startsWith('jewel') ? 3 : 4;
  let falhou: Error | null = null;
  for (const t of [UNICOS[certa], ...UNICOS.filter((_, i) => i !== certa)]) {
    try { const r = escolheUnico(await pega<Unico>(liga, t), nome, base, corrompido); if (r) return r; } catch (e) { falhou = e as Error; }
  }
  if (falhou) throw falhou;
  return null;
}
/** Os únicos de vestir à venda na liga, cada um com o preço da versão sem corrupção. Arma, armadura e acessório: o que entra num espaço da build. */
export async function unicosDaLiga(liga: string): Promise<{ nomes: string[]; preco: (nome: string, base: string) => Media | null }> {
  const l = await Promise.all(UNICOS.slice(0, 3).map((t) => pega<Unico>(liga, t)));
  return {
    nomes: [...new Set(l.flatMap((x) => (x.lines ?? []).map((y) => y.name)))],
    preco: (nome, base) => { for (const x of l) { const p = escolheUnico(x, nome, base, false); if (p) return p; } return null; },
  };
}
/** O poe.ninja não lista os modificadores destes; o site oficial, sim. Megalomaniac traz passivas Notable, e no site cada uma é "Allocates" e o nome. */
const SEM_LISTA: Record<string, string> = { Megalomaniac: 'Allocates ' };
const FAIXA = /\d-+\d/;
/** "[Resistances|Fire Resistance]" é a palavra com a explicação do jogo: fica só o que se lê. */
const semMarca = (t: string): string => t.replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1').replace(/\s+/g, ' ').trim();
/** Uma lista do poe.ninja, com os modificadores que servem para procurar cada único: os sorteados e os que têm faixa. O que é igual em todas as cópias não separa uma da outra. */
export function listaUnicos(l: Lista<Unico>, tipo: string): PrecoUnico[] {
  return (l.lines ?? []).flatMap((x) => {
    const divine = emDivine(l, x.primaryValue);
    if (!divine) return [];
    const crus = (x.explicitModifiers ?? []).filter((m) => m.optional || FAIXA.test(m.text ?? '')).map((m) => semMarca(m.text ?? ''));
    const mods = new Map<string, PrecoUnico['mods'][number]>();
    for (const t of crus.length ? crus : Object.hasOwn(SEM_LISTA, x.name) ? opcoesCom(SEM_LISTA[x.name]) : []) { const ids = idsDoModelo(t); if (ids.length && !mods.has(ids[0])) mods.set(ids[0], { t, pt: t, ids, valor: FAIXA.test(t) }); }
    return [{ id: `${x.name}|${x.baseType}|${x.corrupted ? 1 : 0}`, grupo: tipo === 'UniqueJewels' && /\bDiamond$/.test(x.baseType) ? 'Diamonds' : tipo, nome: x.name, base: x.baseType, corrompido: !!x.corrupted, divine, anuncios: x.listingCount ?? null, semana: x.sparkLine?.totalChange ?? null, mods: [...mods.values()].sort((a, b) => a.t.localeCompare(b.t, 'en')) }];
  });
}
/** Todos os únicos da liga. Lista que não veio é dita, e as outras valem. `porDivine`: a cotação que a tela já mostra; a das listas de únicos difere um pouco. */
export async function precosUnicos(liga: string, porDivine = 0, novo = false): Promise<PrecosUnicos> {
  const v = await Promise.allSettled(UNICOS.map((t) => pega<Unico>(liga, t, novo))), veio = v.flatMap((x, i) => (x.status === 'fulfilled' ? [{ l: x.value, tipo: UNICOS[i] }] : [])), itens = veio.flatMap((x) => listaUnicos(x.l, x.tipo));
  if (!veio.length) throw (v[0] as PromiseRejectedResult).reason;
  const c = veio.map((x) => x.l.core).find((x) => x?.rates), p = c?.primary ?? 'divine', r = c?.rates ?? {}, d = p === 'divine' ? 1 : (r['divine'] ?? 0);
  return { liga, quando: Math.min(...veio.map((x) => x.l.quando ?? Date.now())), exalted: porDivine > 0 ? porDivine : d > 0 ? (p === 'exalted' ? 1 : (r['exalted'] ?? 0)) / d : 0, faltam: UNICOS.filter((_, i) => v[i].status === 'rejected'), itens };
}
/** Runa, essência, gema bruta e o resto que se troca em pilha: procura o nome em inglês nas listas. O nível só separa as gemas brutas. */
export async function precoTroca(liga: string, ingles: string[], nivel?: number): Promise<{ nome: string; divine: number } | null> {
  const nomes = new Set(ingles.flatMap((l) => (l.startsWith('Uncut ') && nivel ? [l, `${l} (Level ${nivel})`] : [l])));
  let falhou: Error | null = null;
  for (let n = 0; n < TROCAS.length; n += 4) {
    for (const x of await Promise.allSettled(TROCAS.slice(n, n + 4).map((t) => pega<{ id: string; primaryValue: number }>(liga, t)))) {
      if (x.status === 'rejected') { falhou = x.reason as Error; continue; }
      const i = x.value.items?.find((k) => nomes.has(k.name)), l = i && x.value.lines?.find((k) => k.id === i.id), d = l ? emDivine(x.value, l.primaryValue) : null;
      if (i) return { nome: i.name, divine: d ?? 0 };
    }
  }
  // faltou alguma lista: dizer "sem preço" seria um chute
  if (falhou) throw falhou;
  return null;
}

/** Tudo o que se troca em pilha, com o preço em Divine Orb. Lista que não veio fica de fora: quem usa diz que falta o preço. */
export async function todasAsTrocas(liga: string): Promise<Record<string, number>> {
  const r: Record<string, number> = {};
  for (let n = 0; n < TROCAS.length; n += 4) for (const x of await Promise.allSettled(TROCAS.slice(n, n + 4).map((t) => pega<{ id: string; primaryValue: number }>(liga, t)))) {
    if (x.status === 'rejected') continue;
    const nomes = new Map((x.value.items ?? []).map((i) => [i.id, i.name]));
    for (const l of x.value.lines ?? []) { const nome = nomes.get(l.id), d = emDivine(x.value, l.primaryValue); if (nome && d) r[nome] = d; }
  }
  return r;
}

// ---------- preços que estão na tela ----------
/** Tira os preços do texto da tela do mercado. Precisa da quantidade e do nome inteiro da moeda na mesma linha; o chat, que tem hora, fica de fora. */
export function precosDaTela(linhas: string[], m: Mercado | null): PrecosTela | null {
  if (!m) return null;
  const moedas = Object.entries(m.nomes).filter(([id]) => id === 'divine' || m.porDivine[id]).sort((a, b) => b[1].length - a[1].length), limpa = (s: string) => s.toLowerCase().replace(/[^a-z0-9.,]/g, '');
  const vistos = linhas.filter((l) => !/\d\d:\d\d/.test(l)).flatMap((l) => {
    const t = limpa(l), c = moedas.find(([, n]) => t.includes(limpa(n)));
    const q = c && /(\d+(?:[.,]\d+)?)x?$/.exec(t.slice(0, t.indexOf(limpa(c[1])))), v = q ? Number(q[1].replace(',', '.')) : 0;
    return c && v > 0 ? [{ valor: v, moeda: c[1], divine: c[0] === 'divine' ? v : v / m.porDivine[c[0]] }] : [];
  }).sort((a, b) => a.divine - b.divine);
  if (vistos.length < 2) return null;
  const n = vistos.length, meio = n >> 1;
  return { vistos, mediana: n % 2 ? vistos[meio].divine : (vistos[meio - 1].divine + vistos[meio].divine) / 2, media: vistos.reduce((s, x) => s + x.divine, 0) / n };
}
