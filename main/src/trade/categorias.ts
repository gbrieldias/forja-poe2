// Que filtros já vêm marcados na busca de preço de cada tipo de item (dados/categorias.json).
// Vale o que costuma formar o preço no mercado, igual para todo mundo: a build aberta não entra nesta conta.
// A ideia de pontuar por tier, valor e assunto e os casos por categoria vêm do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { somadaEm } from './busca';
import type { IdNumero, LinhaBusca, NumeroBusca, Peca, PropBusca } from '../../../shared/tipos';

/** marca: dano = os números da arma; pontos = os atributos mais fortes; tier = só tier 1 e 2; todas; nenhuma. ilvl 0 = o nível do item não pesa. */
export interface Categoria { nome: string; grupo: string; marca: 'dano' | 'pontos' | 'tier' | 'todas' | 'nenhuma'; base?: boolean; soquetes?: number; ilvl: number; destaque?: string[]; qualidade?: number; nivelGema?: number; troca?: boolean; area?: boolean }
let tab: Record<string, Categoria> = {};
export function abreCategorias(dados: string): void { tab = JSON.parse(readFileSync(path.join(dados, 'categorias.json'), 'utf8')) as typeof tab; }
/** Tipo novo no jogo cai aqui: procura pela base, com tudo à mão e nada marcado. */
const OUTRA: Categoria = { nome: 'Item', grupo: 'outro', marca: 'nenhuma', base: true, ilvl: 0 };
export const categoria = (classe: string | null | undefined): Categoria => tab[classe ?? ''] ?? OUTRA;

const MAX = 4, MINIMO = 3;
/** Valem em qualquer item, seja qual for a categoria. */
const EXTRA: [RegExp, number][] = [[/to Level of all .*Skills$/i, 2], [/to Spirit$|increased Spirit$/i, 2], [/Rarity of Items found/i, 1], [/Light Radius/i, -4], [/per Enemy (Killed|Hit)|enemy killed/i, -2]];
const ASSUNTO = (m: string): string => (/^(armour|evasion|energy_shield|runic_ward)$/.test(m) ? 'defences' : /_resistance$/.test(m) ? 'resistance' : m);
/** Estes já estão dentro do DPS da arma ou da defesa da peça. */
const NO_DPS = /^\d+% increased Physical Damage$|^Adds \d+ to \d+ \w+ Damage$|increased Attack Speed$/i;
const NA_DEFESA = /^(\d+% increased|\+\d+ to) (Armour|Evasion|(maximum )?Energy Shield)/i;
const rolou = (l: LinhaBusca): number => {
  const v = (l.t.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number), p = (l.faixa?.r ?? l.varia ?? []).flatMap(([a, b], i) => (v[i] == null || a === b ? [] : [(v[i] - a) / (b - a)]));
  return p.length ? Math.min(1, Math.max(0, p.reduce((a, b) => a + b, 0) / p.length)) : 0.5;
};
/** Tier vale até 2, o valor até 0,5, assunto que pesa na categoria 1,5. Sem tier (foto, encanto), fica no meio. */
export function nota(l: LinhaBusca, c: Categoria): number {
  const f = l.faixa, tier = !f ? 1 : f.de >= 4 && f.tier >= f.de ? 0 : ((f.de - f.tier + 1) / f.de) * 2;
  const pesa = (f?.marcas ?? []).some((m) => c.destaque?.includes(ASSUNTO(m)));
  return tier + rolou(l) * 0.5 + (pesa ? 1.5 : 0) + EXTRA.reduce((s, [r, p]) => (r.test(l.t) ? s + p : s), 0);
}
export interface Marcado { props: PropBusca[]; linhas: LinhaBusca[]; numeros: NumeroBusca[]; baseDeCraft: boolean }
export function marca(p: Peca, props: PropBusca[], linhas: LinhaBusca[], extras: Partial<Record<string, number>>, identificado: boolean): Marcado {
  const c = categoria(p.classe), unico = p.rar === 'UNIQUE', proprias = linhas.map((l) => ({ ...l })), nums = props.map((x) => ({ ...x }));
  const liga = (id: string) => { const x = nums.find((n) => n.id === id); if (x) x.marca = true; return !!x; };
  const fica = (l: LinhaBusca) => l.origem !== 'rune' && l.origem !== 'enchant';
  if (!identificado) { /* sem ver os atributos, só a base conta */ }
  else if (unico) {
    // o que varia de um para o outro é o que muda o preço; com muitos assim, marcar tudo não acharia nenhum
    const v = proprias.filter((l) => l.varia?.length && fica(l));
    if (v.length <= 3) for (const l of v) l.marca = true;
  } else if (c.marca === 'todas') for (const l of proprias) l.marca = l.origem !== 'implicit';
  else if (c.marca === 'tier') for (const l of proprias) l.marca = (l.faixa?.tier ?? 9) <= 2;
  else if (c.marca === 'dano' && p.arma) { liga('dps'); liga('edps'); liga('pdps'); }
  else if (c.marca !== 'nenhuma') {
    const comDano = !!p.arma && c.grupo === 'arma', lista = proprias.filter((l) => fica(l) && !(comDano && NO_DPS.test(l.t))).map((l) => ({ l: [l], n: nota(l, c), prop: '' }));
    // duas ou mais resistências valem juntas: anúncio parecido raramente tem as mesmas
    const res = lista.filter((x) => /^\+\d+% to (Fire|Cold|Lightning|all Elemental)/i.test(x.l[0].t));
    if (res.length > 1 && nums.some((n) => n.id === 'pseudo_total_elemental_resistance')) {
      for (const x of res) lista.splice(lista.indexOf(x), 1);
      lista.push({ l: [], n: Math.max(...res.map((x) => x.n)) + 0.25 * (res.length - 1), prop: 'pseudo_total_elemental_resistance' });
    }
    // a defesa da peça já soma os atributos dela
    const def = lista.filter((x) => x.l.length && NA_DEFESA.test(x.l[0].t)), maior = nums.filter((n) => ['ar', 'ev', 'es'].includes(n.id)).sort((a, b) => b.valor - a.valor)[0];
    if (def.length && maior && c.grupo === 'armadura') { for (const x of def) lista.splice(lista.indexOf(x), 1); lista.push({ l: [], n: Math.max(...def.map((x) => x.n)) + 0.25 * (def.length - 1), prop: maior.id }); }
    for (const x of lista.filter((y) => y.n >= MINIMO).sort((a, b) => b.n - a.n).slice(0, MAX)) {
      // vida vale pela soma: o que importa a quem compra é o total, venha de onde vier
      for (const l of x.l) if (!(/^\+\d+ to maximum Life$/.test(l.t) && liga('pseudo_total_life'))) l.marca = true;
      if (x.prop) liga(x.prop);
    }
  }
  // o que a corrupção acrescentou faz parte do preço
  if (p.corrompido && !unico && c.marca === 'pontos') for (const l of proprias) if (l.origem === 'enchant') l.marca = true;

  const naConta = (l: LinhaBusca): string => somadaEm(l.t, nums) || (p.arma && c.grupo === 'arma' && NO_DPS.test(l.t) ? (nums.find((n) => n.id === 'dps')?.pt ?? '') : '') || (c.grupo === 'armadura' && NA_DEFESA.test(l.t) && nums.some((n) => ['ar', 'ev', 'es'].includes(n.id)) ? 'Defesa da peça' : '');
  for (const l of proprias) { const s = naConta(l); if (s) l.somada = s; }
  const numeros: NumeroBusca[] = [], poe = (id: IdNumero, pt: string, valor: number | undefined, sim: boolean, exato = false) => { if (valor && valor > 0) numeros.push({ id, pt, valor, marca: sim, ...(exato ? { exato } : {}) }); };
  const teto = c.ilvl, soq = extras['rune_sockets'];
  // base boa para crafting: nível alto, fraturada, qualidade ou sockets acima do normal, e ainda dá para mexer
  const baseDeCraft = !unico && !p.corrompido && identificado && !!teto && ['arma', 'conjurador', 'armadura', 'acessorio'].includes(c.grupo) && (p.ilvl >= teto - 1 || p.q > 20 || (soq ?? 0) > (c.soquetes ?? 0) || linhas.some((l) => l.origem === 'fractured'));
  poe('ilvl', 'Nível do item', teto ? Math.min(p.ilvl, teto) : p.ilvl, !unico && !!teto && (p.rar === 'NORMAL' || !identificado || c.grupo === 'mapa'));
  poe('quality', 'Qualidade', p.q, p.q >= (c.qualidade ?? 21));
  poe('rune_sockets', 'Sockets', soq, (soq ?? 0) > (c.soquetes ?? 0) || (p.corrompido && !unico && (soq ?? 0) > 0));
  poe('gem_level', 'Nível da gema', extras['gem_level'], (extras['gem_level'] ?? 0) >= (c.nivelGema ?? 99));
  poe('gem_sockets', 'Sockets da gema', extras['gem_sockets'], (extras['gem_sockets'] ?? 0) >= 3);
  poe('map_tier', 'Tier', extras['map_tier'], true, true);
  poe('area_level', 'Nível da área', extras['area_level'], !!c.area);
  return { props: nums, linhas: proprias, numeros, baseDeCraft };
}
const MAPA: [string, string, string][] = [['map_iir', 'Raridade de itens (%)', 'Item Rarity (%)'], ['map_packsize', 'Tamanho dos grupos (%)', 'Pack Size (%)'], ['map_rare_monsters', 'Raridade dos monstros (%)', 'Monster Rarity (%)'], ['map_magic_monsters', 'Efetividade dos monstros (%)', 'Monster Effectiveness (%)'], ['map_bonus', 'Chance de waystone (%)', 'Waystone Drop Chance (%)'], ['map_revives', 'Renascimentos', 'Revives Available']];
export const propsDeMapa = (extras: Partial<Record<string, number>>): PropBusca[] => MAPA.flatMap(([id, pt, en]) => (extras[id] ? [{ id, pt, en, valor: extras[id]!, marca: false }] : []));
