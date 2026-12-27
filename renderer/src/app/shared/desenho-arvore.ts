// Desenho da árvore passiva numa tela (canvas). Usado na página e por cima do jogo.
// Medidas de nó e linha seguem tree-geometry.ts e tree-paint.ts do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import type { DadosArvore, Fase, FiltroArvore, NoArvore } from '../../../../shared/tipos';

export type EstadoNo = 'falta' | 'igual' | 'sobra' | 'futura' | 'outra' | 'nada';
export const CORES: Record<Exclude<EstadoNo, 'nada'>, string> = { falta: '#5fe08a', igual: '#f0c35a', sobra: '#ef5b5b', futura: '#62a8ef', outra: '#8f9bb0' };
export const ESPECIAL = '#c79bff';
const RAIO: Record<NoArvore['t'], number> = { comum: 40, atributo: 40, notavel: 60, joia: 60, chave: 100, inicio: 100, asc: 90 };
export interface Vista { x: number; y: number; u: number; l: number; a: number; dpr: number }
export interface Cenario { arv: DadosArvore; por: Map<number, NoArvore>; est: Map<number, EstadoNo>; asc: string | null; origem: NoArvore | null;
  /** os pontos já foram escolhidos: todos aparecem */
  tudo?: boolean }

/** Sem a sua árvore, só a referência aparece, na cor de "falta" sem dizer que falta. */
export function monta(arv: DadosArvore, minha: Fase | null, ref: Fase | null, outras: Fase[], asc: boolean, depois: Fase[] = []): Cenario {
  const a = new Set(minha?.passivas?.nos), b = new Set(ref?.passivas?.nos), est = new Map<number, EstadoNo>();
  for (const f of outras) for (const n of f.passivas?.nos ?? []) est.set(n, 'outra');
  for (const f of depois) for (const n of f.passivas?.nos ?? []) est.set(n, 'futura');
  if (b.size) for (const n of a) est.set(n, 'sobra'); else for (const n of a) est.set(n, 'igual');
  for (const n of b) est.set(n, a.has(n) ? 'igual' : 'falta');
  const p = ref?.passivas ?? minha?.passivas, c = arv.classes.find((x) => x.id === p?.classe), por = new Map(arv.nos.map((n) => [n.i, n]));
  const nome = p && c ? (c.asc[p.asc - 1]?.id ?? null) : null, escolhida = asc ? nome : null;
  const origem = escolhida ? (arv.nos.find((n) => n.a === escolhida && n.t === 'asc') ?? null) : c?.inicio != null ? (por.get(c.inicio) ?? null) : null;
  return { arv, por, est, asc: escolhida, origem };
}
export const visivel = (c: Cenario, n: NoArvore): boolean => (c.tudo ? true : c.asc ? n.a === c.asc : !n.a);
export const raio = (n: NoArvore): number => RAIO[n.t];

/** Abaixo deste raio na tela, em pixels, o desenho da passiva não se distingue: fica só o ponto. */
const MENOR = 9;
export function pinta(g: CanvasRenderingContext2D, c: Cenario, v: Vista, o: { fundo: boolean; alfa: number; acha?: Set<number>; sobre?: number | null; oculta?: ReadonlySet<FiltroArvore>; figura?: (n: NoArvore) => CanvasImageSource | null }): void {
  g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  g.clearRect(0, 0, v.l, v.a);
  const X = (x: number) => v.x + x * v.u, Y = (y: number) => v.y + y * v.u, fora = (n: NoArvore) => { const x = X(n.x), y = Y(n.y), r = 160 * v.u + 400 * v.u; return x < -r || y < -r || x > v.l + r || y > v.a + r; };
  const some = (e: EstadoNo) => e !== 'nada' && !!o.oculta?.has(e);
  g.globalAlpha = o.alfa;
  g.lineCap = 'round';
  // linhas juntadas por cor: um traço por cor em vez de um por ligação
  const grupos = new Map<string, Path2D>();
  for (const l of c.arv.ligacoes) {
    const a = c.por.get(l[0]), b = c.por.get(l[1]);
    if (!a || !b || !visivel(c, a) || !visivel(c, b) || (fora(a) && fora(b))) continue;
    const ea = c.est.get(a.i) ?? 'nada', eb = c.est.get(b.i) ?? 'nada';
    // o ponto de partida da classe conta como caminho aceso
    const x = a.t === 'inicio' ? eb : ea, y = b.t === 'inicio' ? ea : eb;
    const e: EstadoNo = x === 'nada' || y === 'nada' ? 'nada' : x === 'falta' || y === 'falta' ? 'falta' : x === 'sobra' || y === 'sobra' ? 'sobra' : x === 'futura' || y === 'futura' ? 'futura' : x === 'outra' || y === 'outra' ? 'outra' : 'igual';
    if ((e === 'nada' && !o.fundo) || some(x) || some(y)) continue;
    let p = grupos.get(e);
    if (!p) grupos.set(e, (p = new Path2D()));
    if (l.length > 2) { p.moveTo(X(l[2]) + Math.cos(l[5]) * l[4] * v.u, Y(l[3]) + Math.sin(l[5]) * l[4] * v.u); p.arc(X(l[2]), Y(l[3]), l[4] * v.u, l[5], l[6], !!l[7]); } else { p.moveTo(X(a.x), Y(a.y)); p.lineTo(X(b.x), Y(b.y)); }
  }
  for (const e of ['nada', 'outra', 'futura', 'sobra', 'igual', 'falta'] as const) {
    const p = grupos.get(e);
    if (!p) continue;
    g.strokeStyle = e === 'nada' ? '#3f434d' : CORES[e];
    g.lineWidth = e === 'nada' ? Math.max(0.6, 9 * v.u) : Math.max(1.6, 18 * v.u);
    g.stroke(p);
  }
  for (const n of c.arv.nos) {
    if (!visivel(c, n) || fora(n)) continue;
    const e = c.est.get(n.i) ?? 'nada', x = X(n.x), y = Y(n.y), r = Math.max(e === 'nada' ? 0.7 : 2.2, raio(n) * v.u);
    if ((e === 'nada' && !o.fundo) || some(e)) continue;
    g.beginPath();
    if (n.t === 'chave') { g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); } else if (n.t === 'joia') g.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); else g.arc(x, y, r, 0, Math.PI * 2);
    if (o.fundo) { g.fillStyle = e === 'nada' ? (n.t === 'comum' || n.t === 'atributo' ? '#23262c' : '#2f323a') : CORES[e]; g.fill(); if (e === 'nada' && r > 3) { g.strokeStyle = n.t === 'chave' || n.t === 'notavel' ? '#8d6735' : '#4a4e59'; g.lineWidth = 1; g.stroke(); } }
    else { g.strokeStyle = CORES[e as 'igual']; g.lineWidth = Math.max(2, 14 * v.u); g.stroke(); }
    const fig = r >= MENOR ? o.figura?.(n) : null;
    if (fig) { const k = r * (e === 'nada' ? 0.94 : 0.8); g.globalAlpha = o.alfa * (e === 'nada' ? 0.6 : 1); g.drawImage(fig, x - k, y - k, k * 2, k * 2); g.globalAlpha = o.alfa; }
    // roxo: pontos especiais do caminho (chave, joia e ascendência)
    if (e !== 'nada' && !o.oculta?.has('especial') && (n.t === 'chave' || n.t === 'joia' || (n.a && n.t === 'notavel'))) { g.beginPath(); g.arc(x, y, r + Math.max(3, 22 * v.u), 0, Math.PI * 2); g.strokeStyle = ESPECIAL; g.lineWidth = Math.max(1.5, 8 * v.u); g.stroke(); }
    if (o.acha?.has(n.i) || o.sobre === n.i) { g.beginPath(); g.arc(x, y, r + 5, 0, Math.PI * 2); g.strokeStyle = '#fff0cc'; g.lineWidth = 2; g.stroke(); }
  }
  g.globalAlpha = 1;
}
/** Enquadra os pontos acesos. */
export function enquadra(c: Cenario, l: number, a: number): Vista {
  const p = [...c.est.keys()].map((i) => c.por.get(i)).filter((n): n is NoArvore => !!n && visivel(c, n)), q = p.length ? p : c.arv.nos.filter((n) => visivel(c, n));
  const xs = q.map((n) => n.x), ys = q.map((n) => n.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const u = Math.min(0.5, Math.min(l / (x1 - x0 + 900), a / (y1 - y0 + 900)));
  return { u, x: l / 2 - ((x0 + x1) / 2) * u, y: a / 2 - ((y0 + y1) / 2) * u, l, a, dpr: devicePixelRatio || 1 };
}
