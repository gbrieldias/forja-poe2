// Catálogo das imagens do jogo: que arquivo é o desenho de cada item, único, gema, passiva e ascendência.
// Só guarda endereços. Nenhuma imagem vem no programa: elas são da Grinding Gear Games e são buscadas quando aparecem na tela.
// A ideia de separar bases, únicos e gemas pelo nome em inglês vem do Guia do Exilado (dataParser/build-*-icons.mjs, MIT).

import { doAtlas } from './atlas';

type Arte = [number, string];
/** `a`: arquivos, com a fonte na primeira letra. O resto aponta para a posição nessa lista. */
export interface Catalogo {
  versao: string; gerado: string; a: string[];
  /** nome em inglês, minúsculo -> [arquivo, classe do item]; mais de um quando o jogo repete o nome */
  itens: Record<string, Arte[]>;
  unicos: Record<string, Arte[]>;
  gemas: Record<string, { s?: number; a?: number }>;
  passivas: Record<string, number>;
  classes: Record<string, number>;
}
/** De onde cada letra busca. Os dois são sites públicos da comunidade. */
export const FONTES: Record<string, string> = { r: 'https://repoe-fork.github.io/poe2/', p: 'https://cdn.poe2db.tw/image/' };

interface Visual { dds_file?: string }
interface Base { name: string; item_class: string; release_state?: string; visual_identity?: Visual }
interface Unico { name: string; item_class: string; is_alternate_art?: boolean; visual_identity?: Visual }
interface GemaCrua { base_item?: { display_name?: string }; gem_type?: string; is_lineage?: boolean; icon_dds_file?: string }
export interface Cru {
  versao: string; hoje: string; arquivos: string[]; bases: Record<string, Base>; unicos: Record<string, Unico>; gemas: Record<string, GemaCrua>;
  /** únicos que o site tem em imagem, mas não na lista: nome minúsculo -> [arquivo, classe] */
  aMais: Record<string, [string, string]>;
  /** as que não vêm do mesmo lugar: seguem as do catálogo anterior, ou as que a ferramenta conferiu uma a uma */
  passivas: Record<string, string>; classes: Record<string, string>;
}
// embrulho, item escondido e sorteio de vendedor repetem nome e não são item de ninguém
const FORA = new Set(['Microtransaction', 'HiddenItem', 'GiftBox', 'ConventionTreasure', 'InstanceLocalItem']);
/** Os ícones das salas do Vaal Temple, pelo id de dados/mapas/templo.json. São os mesmos do console. */
const SALAS: Record<string, string> = {
  garrison: 'Garrison', commander: 'Commander', armoury: 'Armoury', smithy: 'Smithy', generator: 'Generator', spymaster: 'ViperSpymaster',
  legion: 'ViperLegionBarracks', synthflesh: 'Synthflesh', surgeon: 'FleshSurgeon', transcendent: 'TranscendentBarracks', alchemy: 'AlchemyLab', thaumaturge: 'Thaumaturge',
  golem: 'GolemWorks', corruption: 'Corruption', sacrificial: 'SacrificialChamber', vault: 'Vault', architect: 'Architect', atziri: 'Atziri',
};
const SEM_USO = /DNT|UNUSED/, semFim = (p: string) => p.replace(/\.(dds|png|webp)$/i, '');
export const chave = (n: string): string => n.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();

export function monta(c: Cru): Catalogo {
  const tem = new Map(c.arquivos.filter((x) => x.endsWith('.webp')).map((x) => [semFim(x).toLowerCase(), semFim(x)])), a: string[] = [], onde = new Map<string, number>();
  const poe = (x: string): number => { let i = onde.get(x); if (i === undefined) { i = a.push(x) - 1; onde.set(x, i); } return i; };
  const arq = (p?: string): number | null => { const x = p && tem.get(semFim(p).toLowerCase()); return x ? poe('r' + x) : null; };
  const itens: Catalogo['itens'] = {}, unicos: Catalogo['unicos'] = {}, gemas: Catalogo['gemas'] = {};
  const junta = (m: Catalogo['itens'], x: Base | Unico) => {
    const i = arq(x.visual_identity?.dds_file), k = chave(x.name);
    if (i == null || !k || SEM_USO.test(x.name)) return;
    const l = (m[k] ??= []);
    if (!l.some((y) => y[0] === i && y[1] === x.item_class)) l.push([i, x.item_class]);
  };
  // os itens do PoE2 trazem "Four" no identificador: na repetição de nome, vêm antes dos que sobraram do primeiro jogo
  const ordem = (id: string) => (/\/Four/.test(id) ? 0 : 1);
  for (const [, x] of Object.entries(c.bases).sort((p, q) => ordem(p[0]) - ordem(q[0]))) if (x.release_state !== 'unreleased' && !FORA.has(x.item_class)) junta(itens, x);
  for (const x of Object.values(c.unicos).sort((p, q) => Number(!!p.is_alternate_art) - Number(!!q.is_alternate_art))) junta(unicos, x);
  for (const [n, [p, k]] of Object.entries(c.aMais)) { const i = arq(p); if (i != null) unicos[n] ??= [[i, k]]; }
  for (const g of Object.values(c.gemas)) {
    const n = g.base_item?.display_name, i = arq(g.icon_dds_file);
    // suporte de linhagem aparece no jogo com o desenho da própria gema, e o ícone "Blank" é só um lugar vazio
    if (!n || i == null || g.is_lineage || SEM_USO.test(n) || /\/Blank\w*Support$/.test(a[i])) continue;
    const l = (gemas[chave(n)] ??= {}), k = g.gem_type === 'support' ? 's' : 'a';
    l[k] ??= i;
  }
  const outros = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).map(([k, p]) => { const i = arq(p); return [k, i ?? poe('p' + semFim(p))]; }));
  const passivas = outros(c.passivas), classes = outros(c.classes);
  return { versao: c.versao, gerado: c.hoje, a, itens, unicos, gemas, passivas, classes };
}
export const tamanhos = (c: Catalogo) => ({ itens: Object.keys(c.itens).length, unicos: Object.keys(c.unicos).length, gemas: Object.keys(c.gemas).length, passivas: Object.keys(c.passivas).length, classes: Object.keys(c.classes).length });
/** Um catálogo novo só toma o lugar do que funciona se estiver inteiro: mesmas partes, nada apontando para fora e sem encolher. */
export function problema(novo: Catalogo, velho: Catalogo | null): string {
  if (!Array.isArray(novo?.a) || !novo.a.every((x) => /^[rp][\w '()&,.+-]+(\/[\w '()&,.+-]+)+$/.test(x) && !x.includes('..'))) return 'tem endereço fora do esperado';
  const n = novo.a.length, ok = (i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < n;
  if (![...Object.values(novo.itens), ...Object.values(novo.unicos)].every((l) => l.length && l.every((x) => ok(x[0])))) return 'tem item sem arquivo';
  if (![...Object.values(novo.passivas), ...Object.values(novo.classes), ...Object.values(novo.gemas).flatMap((g) => [g.s, g.a].filter((x) => x !== undefined))].every(ok)) return 'tem gema ou passiva sem arquivo';
  if (!velho) return '';
  const a = tamanhos(novo), b = tamanhos(velho);
  for (const k of Object.keys(b) as (keyof typeof b)[]) if (a[k] < b[k] * 0.9) return `veio incompleto em ${k} (${a[k]} contra ${b[k]})`;
  return '';
}

export interface Pergunta { tipo: string; nome: string; base?: string; rar?: string; sup?: boolean; dica?: string }
const GEMAS = /Skill Gem$/, ELEMENTO = /fire|cold|lightning|ruby|sapphire|emerald/;
/** Escolhe o arquivo. Sem certeza de que é aquele item, não devolve nada: imagem de outro item é pior que nenhuma. */
export function resolve(c: Catalogo, q: Pergunta): string | null {
  const f = (i: number | undefined | null) => (i == null ? null : (c.a[i] ?? null)), n = chave(q.nome), b = chave(q.base ?? '');
  const um = (l: Arte[] | undefined): string | null => {
    if (!l?.length) return null;
    // variantes de um mesmo único (Grand Spectrum, Guiding Palm): a base ou o elemento está no nome do arquivo
    const arq = (x: Arte) => c.a[x[0]].split('/').pop()!.toLowerCase();
    if (l.length === 1 || !l.every((x) => ELEMENTO.test(arq(x)))) return f(l[0][0]);
    const d = [b, q.dica ?? ''].filter((x) => ELEMENTO.test(x));
    return f(l.find((x) => d.some((y) => arq(x).includes(y)))?.[0]);
  };
  const gema = (inteiro: string): string | null => {
    // companheiro e espectro levam o nome do monstro; a imagem do jogo é a da gema
    const nome = c.gemas[inteiro] ? inteiro : /^(tamed )?companion\b/.test(inteiro) ? 'companion: {0}' : /^(summon )?spectre\b/.test(inteiro) ? 'spectre: {0}' : inteiro;
    const g = c.gemas[nome], i = q.sup ? (g?.s ?? g?.a) : (g?.a ?? g?.s);
    if (i != null) return f(i);
    const l = c.itens[nome]?.filter((x) => GEMAS.test(x[1]) && !/Blank\w*Gem$/i.test(c.a[x[0]]));
    return l?.length ? f((l.find((x) => q.sup === x[1].startsWith('Support')) ?? l[0])[0]) : null;
  };
  switch (q.tipo) {
    case 'gema': return gema(n);
    case 'passiva': return f(c.passivas[q.nome]);
    case 'classe': return f(c.classes[n]);
    case 'atlas': return doAtlas(q.nome);
    case 'sala': return Object.hasOwn(SALAS, n) ? `pArt/2DArt/UIImages/InGame/Incursion2/RoomIcons/Icon${SALAS[n]}` : null;
    case 'item': {
      if (q.rar === 'UNIQUE' || q.rar === 'RELIC') return um(c.unicos[n]);
      // raro e mágico têm nome sorteado: o que identifica é a base; moeda, runa e waystone só têm o nome
      const i = um(c.itens[b]) ?? um(c.itens[n]) ?? magico(c, n);
      return i && !/Blank\w*Gem$/i.test(i) ? i : gema(n);
    }
    default: return null;
  }
}
/** Mágico sem base separada ("Glowing Ruby Ring of the Fox"): a maior base que aparece inteira dentro do nome. */
function magico(c: Catalogo, n: string): string | null {
  const p = n.replace(/ of .*/, '').split(' ');
  for (let t = p.length; t >= 2; t--) for (let i = 0; i + t <= p.length; i++) { const l = c.itens[p.slice(i, i + t).join(' ')]; if (l) return c.a[l[0][0]]; }
  // base de uma palavra só ("Heavy Greatsword of...", "Authoritative Sapphire"): só no fim do nome, e nunca as genéricas nem o que não é equipamento
  const l = /^(ring|garment)$/.test(p.at(-1)!) ? undefined : c.itens[p.at(-1)!]?.filter((x) => /Sword|Mace|Dagger|Bow|Jewel/.test(x[1]));
  if (l?.length) return c.a[l[0][0]];
  return null;
}
/** Todos os arquivos de um índice de pastas do site. */
export function arquivosDoIndice(j: unknown): string[] {
  const r: string[] = [];
  const anda = (n: { contents?: { type: string; name: string; contents?: never }[] }, p: string): void => { for (const x of n.contents ?? []) { const q = p + x.name; if (x.type === 'directory') anda(x, q + '/'); else if (q.startsWith('Art/')) r.push(q); } };
  anda((j as { contents?: never }[])[0] ?? {}, '');
  return r;
}
