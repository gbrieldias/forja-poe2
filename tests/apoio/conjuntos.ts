// Um problema de orçamento pequeno o bastante para calcular TODOS os conjuntos: a resposta certa contra a qual cada algoritmo é medido.
import { com, type Forja } from '../../main/src/builds/forja';
import { chaveDe, combina, type Feito, type Opcao } from '../../shared/combina';
import { exigencias, REGRAS } from '../../shared/otimiza';
import { julga, minimosResist } from '../../shared/veredito';
import type { Conta } from '../../shared/tipos';
import { veste } from './forja';
import { limpo } from '../../shared/combina';
import { sacrifica } from '../../shared/objetivos';
import { mercado, type Mod } from './mercado';
interface Dentro { agora(): unknown; alvo(n: undefined, v: unknown): Promise<object>; pergunta<T>(op: string, a: object, v: unknown): Promise<T> }
export interface Cena { ops: (Opcao & { raw: string })[]; antes: Conta; calcula: (l: string[][]) => Promise<(Conta | null)[]>; nota: (c: Conta) => { ganho: number; quebra: string[]; troca: string }; contas: () => number; f: Forja }
export async function calculadora(f: Forja, ops: { id: string; slot: string; raw: string }[], nivel: number) {
  const F = f as unknown as Dentro, v = F.agora(), x = await F.alvo(undefined, v), por = new Map(ops.map((q) => [q.id, q])), o = f.estado().perfil!.objetivo, regua = f.estado().ajustes.regua, resist = minimosResist(regua, f.estado().perfil!.filtros?.resist); let n = 0;
  type Cru = { erro?: string; muda: object; nivel: number; suportes: number; desligada?: string; nivelReq: number; cai?: string };
  const roda = async (l: string[][]) => { n += l.length; return F.pergunta<{ antes: Conta; l: Cru[] }>('conjuntos', { ...x, l: l.map((c) => c.map((i) => ({ slot: por.get(i)!.slot, raw: por.get(i)!.raw }))) }, v); };
  const antes = (await roda([])).antes;
  const calcula = async (l: string[][]) => { const q = await roda(l); return q.l.map((y) => (y.erro ? null : ({ ...com(antes, y.muda as never), nivel: y.nivel, suportes: y.suportes, desligada: y.desligada, cai: y.cai } as Conta))); };
  const nota = (c: Conta) => { const w = julga(antes, c, { nivelItem: 0, nivelPersonagem: nivel, perde: [], regua, objetivo: o, resist, regras: REGRAS }); return { ganho: w.pontos, quebra: w.quebra, troca: sacrifica(w.medidas, o).map((m) => m.id).join() }; };
  return { antes, calcula, nota, contas: () => n, exige: exigencias(antes, antes, REGRAS, resist, o), o };
}
/** `por`: anúncios de cada espaço. O preço é inventado: sobe com os tiers da peça, sem olhar para a build, e tem ruído. */
export async function cena(f: Forja, slots: string[], nivel: number, por: number, semente: number, serve = false) {
  const F = f as unknown as Dentro, v = F.agora(), x = await F.alvo(undefined, v), ops: (Opcao & { raw: string })[] = []; let r = semente;
  const acaso = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
  for (const [k, slot] of slots.entries()) {
    const cat = f.estado().resumo!.pecas[slot].categoria, base = (await F.pergunta<{ l: { raw: string; nome: string; nivel: number; categoria: string }[] }>('bases', { ...x, slot, nivel }, v)).l.filter((q) => q.categoria === cat).sort((a, b) => b.nivel - a.nivel)[0];
    const mods = (await F.pergunta<{ l: Mod[] }>('sonda', { ...x, slot, nivel, raw: base.raw }, v)).l, l = mercado([{ raw: base.raw, nome: base.nome, mods }], serve ? por * 6 : por, semente + k, 4);
    const feitas = l.map((a, i) => { const q = a.raw.split('\n').reduce((s, t) => { const m = mods.find((y) => y.tiers.some((z) => z.min.replace(/\d+(\.\d+)?/g, '#') === t.replace(/\d+(\.\d+)?/g, '#'))); if (!m) return s; const alto = Number(/\d+(\.\d+)?/.exec(m.tiers[0].max)?.[0] ?? 1), tem = Number(/\d+(\.\d+)?/.exec(t)?.[0] ?? 0); return s + Math.min(1, tem / alto); }, 0); return { id: `${slot}#${i}`, slot, raw: a.raw, divine: Math.round(Math.exp(q * 0.9 - 2.2 + acaso() * 1.2) * 100) / 100 }; });
    if (!serve) { ops.push(...feitas); continue; }
    // como na vida real, a pessoa traz a primeira página de uma pesquisa: peças boas para esta build, com ou sem resistência
    const c = await calculadora(f, feitas, nivel), g = (await c.calcula(feitas.map((y) => [y.id]))).map((y) => (y ? c.nota(y).ganho : -99));
    ops.push(...feitas.map((y, i) => ({ y, g: g[i] })).sort((a, b) => b.g - a.g).slice(0, por).map((y) => y.y));
  }
  return { ops, ...(await calculadora(f, ops, nivel)) };
}
/** Troca as peças em uso por raras medianas que a build consegue vestir: o caso de quem procura o que melhorar. */
export async function mediana(f: Forja, slots: string[], nivel: number, semente: number): Promise<void> {
  for (const [k, slot] of slots.entries()) {
    const c = await cena(f, [slot], nivel, 24, semente + 50 + k), g = (await c.calcula(c.ops.map((x) => [x.id]))).map((y, i) => ({ i, ...(y ? c.nota(y) : { ganho: -99, quebra: ['x'], troca: '' }) })), bons = g.filter(limpo).sort((a, b) => b.ganho - a.ganho), usa = bons[Math.floor(bons.length / 2)] ?? g.sort((a, b) => a.quebra.length - b.quebra.length || b.ganho - a.ganho)[0];
    await veste(f, slot, c.ops[usa.i].raw.replace(/^(Rarity: RARE\n)/, `$1U${k}`));
  }
}
export async function todos(c: Awaited<ReturnType<typeof cena>>, max: number, teto: number): Promise<Feito[]> {
  const op = new Map(c.ops.map((x) => [x.id, x])), l: string[][] = c.ops.map((x) => [x.id]);
  for (let i = 0, de = 0; i < max - 1; i++) { const fim = l.length; for (let j = de; j < fim; j++) for (const x of c.ops) if (x.id > l[j].at(-1)! && !l[j].some((y) => op.get(y)!.slot === x.slot)) l.push([...l[j], x.id]); de = fim; }
  const custo = (ids: string[]) => ids.reduce((s, i) => s + op.get(i)!.divine!, 0), bons = l.filter((x) => custo(x) <= teto), r: Feito[] = [];
  for (let i = 0; i < bons.length; i += 200) (await c.calcula(bons.slice(i, i + 200))).forEach((y, k) => { if (y) r.push({ ids: bons[i + k], c: y, custo: custo(bons[i + k]), ...c.nota(y) }); });
  return r;
}
/** O que a Forja 0.18 levava a pessoa a fazer: a melhor peça válida de cada espaço, na ordem do ganho, enquanto o dinheiro der. */
export function antiga(l: Feito[], ops: Opcao[], teto: number, max: number): string[] {
  const op = new Map(ops.map((x) => [x.id, x])), so = l.filter((x) => x.ids.length === 1 && limpo(x) && x.ganho > 0).sort((a, b) => b.ganho - a.ganho), r: string[] = []; let resta = teto;
  for (const x of so) { const q = op.get(x.ids[0])!; if (r.length >= max || r.some((i) => op.get(i)!.slot === q.slot) || q.divine! > resta) continue; r.push(q.id); resta -= q.divine!; }
  return r;
}
export { chaveDe, combina };
