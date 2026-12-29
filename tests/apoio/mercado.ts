// Um mercado de mentira, sempre igual para a mesma semente: raras que o jogo permite, com atributos e valores sorteados.
// Serve para comparar duas buscas na mesma build sem consultar o site. Não diz nada sobre preço nem sobre o que está à venda hoje.
import { gunzipSync } from 'node:zlib';
import { molde, sorteia, sorteio } from '../../main/src/builds/otimizador';
import { mediaDe } from '../../shared/otimiza';

export interface Mod { t: string; tipo: 'Prefix' | 'Suffix'; ids: string[]; familia: string; especial?: 'desecrated' | 'essencia'; parte?: boolean; tiers: { nivel: number; min: string; max: string }[] }
export interface Anuncio { raw: string; base: string; mods: string[]; valores: Record<string, number> }
interface Grupo { type: string; value?: { min?: number }; filters: { id: string; disabled?: boolean; value?: { weight?: number; min?: number } }[] }
export interface Consulta { type?: string; stats: Grupo[]; filters: Record<string, { filters: Record<string, { option?: string; min?: number; max?: number }> }> }

/** `bases`: a peça lisa de cada base e os atributos que cabem nela. De 4 a 6 atributos, todos os tiers com a mesma chance; `topo`: só os tantos melhores tiers, como nas peças caras. */
export function mercado(bases: { raw: string; nome: string; mods: Mod[] }[], n: number, semente = 7, topo = Infinity): Anuncio[] {
  const r = sorteio(semente), todos = bases.flatMap((b) => b.mods);
  return Array.from({ length: n }, (_, i) => {
    const b = bases[Math.floor(r() * bases.length)], mods = sorteia(b.mods, 1, r, topo)[0], raw = `${b.raw}\n${mods.join('\n')}`.replace(/^(Rarity: RARE\n).+/, `$1Teste ${i + 1}`);
    return { raw, base: b.nome, mods, valores: {} as Record<string, number>, todos };
  }).map(({ todos: t, ...a }) => ({ ...a, valores: rapido(a.raw, t) }));
}
const mapas = new WeakMap<Mod[], Map<string, string>>();
function rapido(raw: string, l: Mod[]): Record<string, number> {
  let ids = mapas.get(l); if (!ids) { ids = new Map(l.filter((m) => m.ids.length === 1).map((m) => [molde(m.t), m.ids[0]])); mapas.set(l, ids); }
  const r: Record<string, number> = {}; for (const x of raw.split('\n')) { const h = ids.get(molde(x)); if (h) r[h] = (r[h] ?? 0) + mediaDe(x); }
  return r;
}
export const leLink = (l: string): Consulta => JSON.parse(gunzipSync(Buffer.from(l.split('/').pop()!, 'base64url')).toString()) as Consulta;
/** Total de um atributo do personagem: a linha dele e a de todos os atributos. */
function atributo(a: Anuncio, qual: string): number {
  let s = 0;
  for (const l of a.raw.split('\n')) { const m = /^\+(\d+) to (.+)$/.exec(l); if (m && (m[2] === 'all Attributes' || m[2].toLowerCase().split(' and ').includes(qual))) s += Number(m[1]); }
  return s;
}
const ELE = ['fire', 'cold', 'lightning'];
function resist(a: Anuncio, qual: string): number {
  let s = 0;
  for (const l of a.raw.split('\n')) { const m = /^\+(\d+)% to (.+) Resistances?$/.exec(l); if (!m) continue; const nomes = m[2].toLowerCase(); if (nomes.includes(qual) || (nomes.includes('all elemental') && ELE.includes(qual))) s += Number(m[1]); }
  return s;
}
/** O que o site faria com a consulta: filtra e põe as maiores somas no topo. `null`: o anúncio não passa. */
export function soma(c: Consulta, a: Anuncio): number | null {
  let total = 0;
  if (c.type && c.type !== a.base) return null;
  for (const g of c.stats) {
    const val = (id: string): number | null => { const p = /pseudo_total_(\w+)_resistance/.exec(id), q = /pseudo_total_(strength|dexterity|intelligence)/.exec(id); return p ? resist(a, p[1]) : q ? atributo(a, q[1]) : a.valores[id.replace(/^\w+\.stat_/, '')] ?? null; };
    const passa = (f: Grupo['filters'][number]) => { const v = val(f.id); return v != null && v >= (f.value?.min ?? -Infinity); };
    if (g.type === 'weight') { const s = g.filters.reduce((t, f) => t + (f.value?.weight ?? 1) * (val(f.id) ?? 0), 0); if (s < (g.value?.min ?? -Infinity)) return null; total = s; }
    else if (g.type === 'and' && !g.filters.every(passa)) return null;
    else if (g.type === 'count' && g.filters.filter(passa).length < (g.value?.min ?? 1)) return null;
  }
  return total;
}
export const acha = (c: Consulta, l: Anuncio[]): Anuncio[] => l.flatMap((a) => { const s = soma(c, a); return s == null ? [] : [{ a, s }]; }).sort((x, y) => y.s - x.s).map((x) => x.a);
