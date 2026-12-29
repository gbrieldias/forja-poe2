// A busca antiga e a nova no mesmo mercado simulado, com a mesma build. Cada anúncio que apareceria no topo é calculado inteiro no Path of Building.
import { com, type Forja } from '../../main/src/builds/forja';
import { julga } from '../../shared/veredito';
import type { AnaliseSlot, Conta } from '../../shared/tipos';
import { buscaAntiga } from './antigo';
import { veste } from './forja';
import { acha, leLink, mercado, type Anuncio, type Consulta, type Mod } from './mercado';

export interface Nota { achados: number; serve: number; max: number; media: number; /** todos os que passam no filtro, e os que apareceriam na primeira página */ ids: Set<Anuncio>; pagina: Set<Anuncio>; consulta: Consulta }
export interface Placar { slot: string; velha: Nota | null; erroVelha: string; novas: Record<string, Nota>; analise: AnaliseSlot; melhores: { a: Anuncio; pontos: number }[]; usa: string }
type Base = { nome: string; sub?: string; nivel: number; raw: string; categoria: string | null };
interface Dentro { agora(): unknown; alvo(n: undefined, v: unknown): Promise<object>; pergunta<T>(op: string, a: object, v: unknown): Promise<T> }
/** `real`: a peça que a build usa. Sem isso, ela é trocada por uma rara sorteada de qualidade média, que é o caso de quem procura um upgrade. */
export async function placar(f: Forja, slot: string, nivel: number, p: { real?: boolean; n?: number; topo?: number; completa?: boolean } = {}): Promise<Placar> {
  const F = f as unknown as Dentro, o = f.estado().perfil!.objetivo; let v = F.agora(), x = await F.alvo(undefined, v);
  const categoria = f.estado().resumo!.pecas[slot].categoria!, sub = new Map<string, Base>();
  for (const b of (await F.pergunta<{ l: Base[] }>('bases', { ...x, slot, nivel }, v)).l.filter((q) => q.categoria === categoria)) { const k = b.sub ?? b.nome; if (!sub.has(k) || b.nivel > sub.get(k)!.nivel) sub.set(k, b); }
  const usa: { raw: string; nome: string; mods: Mod[] }[] = [];
  for (const b of [...sub.values()].sort((a, b) => b.nivel - a.nivel).slice(0, 5)) usa.push({ raw: b.raw, nome: b.nome, mods: (await F.pergunta<{ l: Mod[] }>('sonda', { ...x, slot, nivel, raw: b.raw }, v)).l });
  type Cru = { erro?: string; muda: object; nivel: number; suportes: number; desligada?: string; nivelReq: number };
  const calcula = async (l: string[]) => { const q = await F.pergunta<{ antes: Conta; l: Cru[] }>('varias', { ...x, slot, l }, v); return q.l.map((y) => { if (y.erro) return { p: -999, ok: false }; const c = { ...com(q.antes, y.muda as never), nivel: y.nivel, suportes: y.suportes, desligada: y.desligada } as Conta, w = julga(q.antes, c, { nivelItem: y.nivelReq, nivelPersonagem: nivel, perde: [], regua: f.estado().ajustes.regua, objetivo: o }); return { p: w.pontos, ok: !w.quebra.length }; }); };
  if (!p.real) { const l = mercado(usa, 40, 99), g = await calcula(l.map((a) => a.raw)), k = g.map((y, i) => ({ ...y, i })).sort((a, b) => Number(b.ok) - Number(a.ok) || b.p - a.p)[12].i; await veste(f, slot, l[k].raw); v = F.agora(); x = await F.alvo(undefined, v); }
  const l = mercado(usa, p.n ?? 20_000, 7, p.topo), visto = new Map<Anuncio, { p: number; ok: boolean }>();
  // as 20 do topo são o que a pessoa vê na primeira página
  const nota = async (link: string): Promise<Nota> => {
    const consulta = leLink(link), t = acha(consulta, l), s = t.slice(0, 20), novos = s.filter((a) => !visto.has(a));
    if (novos.length) (await calcula(novos.map((a) => a.raw))).forEach((y, i) => visto.set(novos[i], y));
    const b = s.map((a) => visto.get(a)!).filter((y) => y.ok).map((y) => y.p);
    return { achados: t.length, serve: b.length, max: b.length ? Math.max(...b) : 0, media: b.length ? b.reduce((a, c) => a + c, 0) / b.length : 0, ids: new Set(t), pagina: new Set(s), consulta };
  };
  let velha: Nota | null = null, erroVelha = '';
  try { velha = await nota((await buscaAntiga(f, { slot, categoria, teto: 0, moeda: 'divine', nivel, objetivo: o, liga: 'Teste', ilvl_min: 0, sem_corrompido: true, exige: [], fora: [], ganho: 3 })).link); } catch (e) { erroVelha = (e as Error).message; }
  const analise = await f.analisa({ slot, nivel, completa: !!p.completa }), novas: Record<string, Nota> = {};
  for (const y of analise.planos) novas[y.id] = await nota(y.link);
  return { slot, velha, erroVelha, novas, analise, usa: f.estado().resumo!.pecas[slot].linhas.map((y) => y.t).join(' | '), melhores: [...visto].filter(([, y]) => y.ok).map(([a, y]) => ({ a, pontos: y.p })).sort((a, b) => b.pontos - a.pontos) };
}
export const diz = (n: Nota | null): string => (n ? `${n.achados} anúncios, ${n.serve} dos 20 primeiros servem, ganho médio ${n.media.toFixed(1)}% e máximo ${n.max.toFixed(1)}%` : 'nenhuma busca');
