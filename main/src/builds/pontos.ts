// Acerta os pesos da pesquisa por pontos. O site soma peso vezes valor, uma reta; a build não é: duas resistências podem render juntas o que
// nenhuma rende sozinha. Aqui muitas raras são sorteadas só no texto, as que ficariam no topo da lista são calculadas inteiras, e os pesos
// se ajustam ao que a conta respondeu. No fim valem os pesos cujas 20 primeiras deram o maior ganho calculado, inclusive os iniciais.
import type { Conta } from '../../../shared/tipos';

export interface Atributo { h: string; /** o valor em que ele foi medido, e o ganho ali */ em: number; g: number }
export interface Lote { valores: Record<string, number>[]; /** null: a peça não serve, e o site também a esconderia */ calcula: (i: number[]) => Promise<(Conta | null)[]> }
const PAGINA = 20, VOLTAS = 4, /** o quanto confiar nos pesos medidos um a um, contra o que a amostra diz */ CONFIA = [2, 8, 32];

/** Mínimos quadrados puxados para os pesos medidos um a um: sem dado que diga o contrário, vale a medição. */
export function ajusta(x: number[][], y: number[], a0: number[], lambda: number): { a: number[]; b: number } {
  const k = a0.length, n = x.length, mx = a0.map((_, j) => x.reduce((s, l) => s + l[j], 0) / n), my = y.reduce((s, v) => s + v, 0) / n;
  const r = y.map((v, i) => v - my - x[i].reduce((s, z, j) => s + a0[j] * (z - mx[j]), 0));
  const m = a0.map((_, p) => [...a0.map((_, q) => x.reduce((s, l) => s + (l[p] - mx[p]) * (l[q] - mx[q]), 0) + (p === q ? lambda : 0)), x.reduce((s, l, i) => s + (l[p] - mx[p]) * r[i], 0)]);
  for (let i = 0; i < k; i++) {
    let p = i; for (let j = i + 1; j < k; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
    [m[i], m[p]] = [m[p], m[i]];
    for (let j = i + 1; j < k; j++) { const f = m[j][i] / m[i][i]; if (f) for (let q = i; q <= k; q++) m[j][q] -= f * m[i][q]; }
  }
  const d = new Array<number>(k).fill(0);
  for (let i = k - 1; i >= 0; i--) d[i] = (m[i][k] - d.reduce((s, v, j) => (j > i ? s + m[i][j] * v : s), 0)) / m[i][i];
  const a = a0.map((v, j) => v + d[j]);
  return { a, b: my - a.reduce((s, v, j) => s + v * mx[j], 0) };
}
/** Devolve o ganho que cada atributo passa a valer no valor medido. `antes` e `depois`: o ganho médio das 20 primeiras com os pesos medidos um a um e com os escolhidos. */
export async function afina(l: Atributo[], lote: Lote, ganho: (c: Conta) => number, cabem: number): Promise<{ g: number[]; antes: number; depois: number; n: number }> {
  const x = lote.valores.map((v) => l.map((a) => (v[a.h] ?? 0) / a.em)), visto = new Map<number, number | null>();
  const ve = async (i: number[]) => { const novos = i.filter((k) => !visto.has(k)); if (novos.length) (await lote.calcula(novos)).forEach((c, k) => visto.set(novos[k], c && ganho(c))); };
  // só entra na consulta o que soma, e só os que o site aceita
  const limpa = (a: number[]) => { const fica = new Set(a.map((v, j) => [v, j] as const).filter(([v]) => v > 0.1).sort((p, q) => q[0] - p[0]).slice(0, cabem).map(([, j]) => j)); return a.map((v, j) => (fica.has(j) ? v : 0)); };
  const nota = async (a: number[]): Promise<number> => {
    const s = x.map((v, i) => [v.reduce((t, z, j) => t + z * a[j], 0), i] as const).sort((p, q) => q[0] - p[0]); let bons: number[] = [];
    for (let d = 0; d < 3 && bons.length < PAGINA; d++) { const i = s.slice(d * PAGINA, (d + 1) * PAGINA).map((v) => v[1]); await ve(i); bons = [...bons, ...i.flatMap((k) => visto.get(k) ?? [])]; }
    bons = bons.slice(0, PAGINA); return bons.length ? bons.reduce((p, q) => p + q, 0) / bons.length : -Infinity;
  };
  const a0 = l.map((a) => a.g); let bom = limpa(a0); const antes = await nota(bom); let depois = antes;
  await ve(x.slice(0, 40).map((_, i) => i));
  // cada volta calcula as que os pesos novos poriam no topo, e a seguinte já aprende com elas: é ali que o erro da reta importa
  for (let v = 0; v < VOLTAS; v++) {
    const t = [...visto].flatMap(([i, g]) => (g == null ? [] : [[i, g] as const])); if (t.length < 25) break;
    let subiu = false;
    for (const c of CONFIA) { const a = limpa(ajusta(t.map(([i]) => x[i]), t.map(([, g]) => g), a0, c).a), n = await nota(a); if (n > depois + 1e-9) { bom = a; depois = n; subiu = true; } }
    if (!subiu && v) break;
  }
  return { g: bom, antes, depois, n: visto.size };
}
