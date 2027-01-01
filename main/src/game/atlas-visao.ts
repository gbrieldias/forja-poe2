// O Atlas numa foto: os mapas que aparecem, o estado de cada um, as linhas tracejadas entre eles e os ícones em cima.
// Só olha a imagem que recebe: quem tira a foto é o main.ts, uma por tecla, ou a pessoa, com um print. O que não aparece na foto não existe aqui.
// O caminho (candidatos pelo brilho, classificador dos mapas, traços seguidos um a um) segue o do The Grand Project (MIT, ver THIRD_PARTY_NOTICES.md).
// Os números do classificador e as amostras dos ícones estão em dados/atlas-visao.json, feitos pelos programas de ferramentas/atlas. Nenhuma imagem vai no programa.
import { naBarra, type ArestaAtlas, type EstadoNo, type FotoAtlas, type NoVisto } from '../../../shared/atlas-rota';
export { naBarra };
import type { Foto } from './icones-tela';

/** Tudo é medido numa tela de 1080 de altura. */
export const ALTURA = 1080;
/** Uma rede de uma camada escondida: média e escala de cada entrada, pesos e vieses. */
export interface Rede { m: number[]; e: number[]; w1: number[][]; b1: number[]; w2: number[]; b2: number }
/** `n`: de quantas capturas de verdade a amostra saiu; 0 é feita da arte do ícone. */
export interface IconeAtlas { id: string; n: number; v: number[] }
/** `moldura`: o aro dourado com pontas dos mapas especiais da Fortress, sem o desenho do meio, que muda de um para outro. */
export interface ModeloAtlas { formato: number; corte: number; mapa: Rede; icones: IconeAtlas[]; moldura?: number[] }
interface Tela { l: number; a: number; r: Float32Array; g: Float32Array; b: Float32Array; v: Float32Array }
export interface Ponto { x: number; y: number }

/** A foto em 1080 de altura, uma cor por plano. Diminuir é pela média de cada área, para o tracejado não sumir. */
export function prepara(f: Foto): Tela {
  const k = f.a / ALTURA, l = Math.max(1, Math.round(f.l / k)), a = ALTURA, n = l * a;
  const t: Tela = { l, a, r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n), v: new Float32Array(n) };
  const passo = (de: number, ate: number, total: number): [number, number][] => {
    // cada ponto novo cobre [i*k, (i+1)*k) da foto; aumentando, mistura os dois vizinhos
    const o: [number, number][] = [];
    if (k >= 1) for (let p = Math.floor(de); p < Math.min(total, Math.ceil(ate)); p++) o.push([p, Math.min(p + 1, ate) - Math.max(p, de)]);
    else { const c = Math.max(0, Math.min(total - 1, (de + ate) / 2 - 0.5)), p = Math.floor(c); o.push([p, 1 - (c - p)]); if (p + 1 < total) o.push([p + 1, c - p]); }
    return o;
  };
  const cols = Array.from({ length: l }, (_, x) => passo(x * k, (x + 1) * k, f.l));
  for (let y = 0; y < a; y++) {
    const lins = passo(y * k, (y + 1) * k, f.a);
    for (let x = 0; x < l; x++) {
      let r = 0, g = 0, b = 0, s = 0;
      for (const [py, wy] of lins) for (const [px, wx] of cols[x]) { const o = (py * f.l + px) * 4, w = wy * wx; b += f.px[o] * w; g += f.px[o + 1] * w; r += f.px[o + 2] * w; s += w; }
      const i = y * l + x;
      t.r[i] = r / s; t.g[i] = g / s; t.b[i] = b / s; t.v[i] = Math.max(r, g, b) / s;
    }
  }
  return t;
}

function borra(v: Float32Array, l: number, a: number, s: number): Float32Array {
  const m = Math.ceil(s * 3), k = Array.from({ length: 2 * m + 1 }, (_, i) => Math.exp(-((i - m) ** 2) / (2 * s * s))), t = k.reduce((x, y) => x + y, 0), o = new Float32Array(v.length), z = new Float32Array(v.length);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) { let q = 0; for (let i = -m; i <= m; i++) q += k[i + m] * v[y * l + Math.max(0, Math.min(l - 1, x + i))]; o[y * l + x] = q / t; }
  for (let y = 0; y < a; y++) for (let i = -m; i <= m; i++) { const w = k[i + m] / t, d = Math.max(0, Math.min(a - 1, y + i)) * l, c = y * l; for (let x = 0; x < l; x++) z[c + x] += w * o[d + x]; }
  return z;
}
/** Máximo (ou mínimo) numa janela quadrada. */
function extremo(v: Float32Array, l: number, a: number, m: number, sinal: 1 | -1): Float32Array {
  const o = new Float32Array(v.length), z = new Float32Array(v.length);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) { let q = -Infinity; for (let i = Math.max(0, x - m); i <= Math.min(l - 1, x + m); i++) { const w = v[y * l + i] * sinal; if (w > q) q = w; } o[y * l + x] = q; }
  z.fill(-Infinity);
  for (let y = 0; y < a; y++) for (let j = Math.max(0, y - m); j <= Math.min(a - 1, y + m); j++) for (let x = 0; x < l; x++) { const w = o[j * l + x]; if (w > z[y * l + x]) z[y * l + x] = w; }
  if (sinal < 0) for (let i = 0; i < z.length; i++) z[i] = -z[i];
  return z;
}

/** Pontos mais claros que a volta: a base de todo mapa brilha um pouco. */
export function candidatos(t: Tela): (Ponto & { d: number })[] {
  const p = borra(t.v, t.l, t.a, 2), q = borra(t.v, t.l, t.a, 7), d = new Float32Array(p.length), o: (Ponto & { d: number })[] = [];
  for (let i = 0; i < d.length; i++) d[i] = p[i] - q[i];
  const m = extremo(d, t.l, t.a, 6, 1);
  for (let y = 0; y < t.a; y++) for (let x = 0; x < t.l; x++) { const i = y * t.l + x; if (d[i] > 10 && d[i] >= m[i] && !naBarra(t.l, x, y, 3)) o.push({ x, y, d: d[i] }); }
  return o;
}

/** Os traços das linhas: manchas pequenas em âmbar, mais claras que a volta. A névoa do Delirium lava a cor, e a sombra a apaga. */
export function tracos(t: Tela): Ponto[] {
  const { l, a } = t, fundo = extremo(extremo(t.v, l, a, 3, -1), l, a, 3, 1), m = new Uint8Array(l * a), o: Ponto[] = [];
  for (let i = 0; i < m.length; i++) {
    const r = t.r[i], g = t.g[i], b = t.b[i], v = t.v[i], mn = Math.min(r, g, b), c = v - mn, s = v ? (c / v) * 255 : 0;
    if (v < 55 || v !== r || c < 1) continue;
    const h = ((g - b) / c) * 30, sobe = v - fundo[i];
    if ((r > 145 && g > 95 && r - g > 32 && g - b > 35 && b < 145) || (h >= 8 && h <= 30 && ((s >= 110 && sobe >= 18) || (s >= 60 && v >= 110 && sobe >= 15)))) m[i] = 1;
  }
  const fila: number[] = [];
  for (let i = 0; i < m.length; i++) {
    if (m[i] !== 1) continue;
    fila.length = 0; fila.push(i); m[i] = 2;
    let sx = 0, sy = 0, x0 = l, x1 = 0, y0 = a, y1 = 0;
    for (let k = 0; k < fila.length; k++) {
      const p = fila[k], x = p % l, y = (p - x) / l;
      sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, w = y + dy; if (u >= 0 && w >= 0 && u < l && w < a && m[w * l + u] === 1) { m[w * l + u] = 2; fila.push(w * l + u); } }
    }
    const n = fila.length, x = sx / n, y = sy / n;
    if (n >= 2 && n <= 60 && x1 - x0 < 26 && y1 - y0 < 26 && !naBarra(l, x, y)) o.push({ x, y });
  }
  return o;
}

/** Os pontos guardados por quadrados, para achar os de perto sem olhar todos. */
export class Grade {
  private readonly c = new Map<number, number[]>();
  constructor(readonly p: readonly Ponto[], private readonly lado = 40) { p.forEach((q, i) => { const k = this.k(q.x, q.y), l = this.c.get(k); if (l) l.push(i); else this.c.set(k, [i]); }); }
  private k(x: number, y: number): number { return Math.floor(y / this.lado) * 4096 + Math.floor(x / this.lado) + 2048; }
  perto(x: number, y: number, r: number): number[] {
    const o: number[] = [], n = this.lado;
    for (let j = Math.floor((y - r) / n); j <= Math.floor((y + r) / n); j++) for (let i = Math.floor((x - r) / n); i <= Math.floor((x + r) / n); i++) for (const q of this.c.get(j * 4096 + i + 2048) ?? []) if (Math.hypot(this.p[q].x - x, this.p[q].y - y) <= r) o.push(q);
    return o;
  }
}

const RAIO = 16, LARGO = 48;
const DISCO: [number, number, number][] = [];
for (let y = -RAIO; y <= RAIO; y++) for (let x = -RAIO; x <= RAIO; x++) { const r = Math.hypot(x, y); if (r < RAIO) DISCO.push([x, y, Math.floor(r / 2)]); }
const VOLTA: [number, number, number][] = [];
for (let y = -LARGO; y <= LARGO; y += 2) for (let x = -LARGO; x <= LARGO; x += 2) { const r = Math.hypot(x, y); if (r >= 16 && r < LARGO) VOLTA.push([x, y, Math.floor((r - 16) / 8)]); }
/** O que o classificador vê em volta de um ponto: claro, cor e variação em anéis, o desenho em 9 por 9, o ouro da borda e os traços que saem dali. */
export function medidas(t: Tela, p: Ponto & { d: number }, g: Grade): number[] {
  const { l, a } = t, X = Math.round(p.x), Y = Math.round(p.y), o: number[] = [p.d], n = new Float32Array(8), s = Array.from({ length: 8 }, () => new Float64Array(5));
  const em = (x: number, y: number): number => Math.max(0, Math.min(a - 1, y)) * l + Math.max(0, Math.min(l - 1, x));
  for (const [x, y, k] of DISCO) { const i = em(X + x, Y + y), v = t.v[i], q = s[k]; n[k]++; q[0] += v; q[1] += v * v; q[2] += t.r[i] - t.g[i]; q[3] += t.g[i] - t.b[i]; q[4] += v - Math.min(t.r[i], t.g[i], t.b[i]); }
  s.forEach((q, k) => { const m = q[0] / n[k]; o.push(m, Math.sqrt(Math.max(0, q[1] / n[k] - m * m)), q[2] / n[k], q[3] / n[k], q[4] / n[k]); });
  const d = new Float32Array(81);
  let m = 0, e = 0;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { let q = 0; for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) q += t.v[em(X + (i - 4) * 3 + u - 1, Y + (j - 4) * 3 + v - 1)]; d[j * 9 + i] = q / 9; m += q / 9; }
  m /= 81; for (const q of d) e += (q - m) ** 2;
  e = Math.sqrt(e / 81) + 1; for (const q of d) o.push((q - m) / e);
  const vn = new Float32Array(4), vv = new Float32Array(4), vo = new Float32Array(4);
  for (const [x, y, k] of VOLTA) { const i = em(X + x, Y + y), r = t.r[i], c = t.g[i], b = t.b[i]; vn[k]++; vv[k] += t.v[i]; if (r > 110 && r > c && c > b && r - b > r * 0.35 && c - b > (r - b) * 0.27) vo[k]++; }
  for (let k = 0; k < 4; k++) o.push(vv[k] / vn[k], (vo[k] / vn[k]) * 100);
  const setor = new Uint8Array(12), anel = [0, 0, 0, 0];
  for (const q of g.perto(X, Y, 48)) { const x = g.p[q].x - X, y = g.p[q].y - Y, r = Math.hypot(x, y); anel[r < 10 ? 0 : r < 20 ? 1 : r < 32 ? 2 : 3]++; if (r >= 12 && r < 45) setor[Math.min(11, Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 12))]++; }
  o.push(...anel, setor.reduce((q, x) => q + (x > 0 ? 1 : 0), 0), setor.reduce((q, x) => q + (x > 1 ? 1 : 0), 0));
  return o;
}
export function nota(r: Rede, x: number[]): number {
  let s = r.b2;
  for (let j = 0; j < r.w1.length; j++) { const w = r.w1[j]; let q = r.b1[j]; for (let i = 0; i < x.length; i++) q += w[i] * Math.max(-6, Math.min(6, (x[i] - r.m[i]) / r.e[i])); if (q > 0) s += r.w2[j] * q; }
  return 1 / (1 + Math.exp(-s));
}

/** O jogo pinta o centro de cada mapa: verde é concluído, azul com feixe é aberto agora, cinza é ainda fechado. O resto fica sem certeza. */
export function estadoDe(t: Tela, x: number, y: number): { estado: EstadoNo; nota: number } {
  let azul = 0, verde = 0, n = 0, claro = 0;
  const X = Math.round(x), Y = Math.round(y);
  for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) {
    if (i * i + j * j > 64 || X + i < 0 || Y + j < 0 || X + i >= t.l || Y + j >= t.a) continue;
    const k = (Y + j) * t.l + X + i, r = t.r[k], g = t.g[k], b = t.b[k];
    n++; claro = Math.max(claro, t.v[k]);
    // a moldura prateada dos mapas especiais também é um pouco azul; o aceso passa muito disso
    if (b > 110 && b - r > 50 && b - g > 8) azul++;
    else if (g > 75 && g - r > 26 && g - b > 12) verde++;
  }
  const a = azul / n, v = verde / n;
  if (a >= 0.13 && a > v * 2) return { estado: 'aberto', nota: Math.min(1, a / 0.27) };
  if (v >= 0.12 && v > a * 2) return { estado: 'feito', nota: Math.min(1, v / 0.3) };
  if (a < 0.06 && v < 0.05 && claro > 85) return { estado: 'apagado', nota: Math.min(1, 1 - (a + v) * 6) };
  return { estado: 'desconhecido', nota: 0.3 };
}

/** Um centro azul bem aceso, com o terreno em volta sem essa cor, só existe em mapa: vale mesmo quando o classificador duvida, como com o Atlas em outro zoom. */
export function aceso(t: Tela, x: number, y: number): boolean {
  if (estadoDe(t, x, y).estado !== 'aberto') return false;
  let dentro = 0, nd = 0, fora = 0, nf = 0;
  for (let j = -5; j <= 24; j++) for (let i = -24; i <= 24; i++) {
    const r = Math.hypot(i, j), X = Math.round(x) + i, Y = Math.round(y) + j;
    // o feixe sobe a partir do mapa: em cima não conta
    if (X < 0 || Y < 0 || X >= t.l || Y >= t.a || (r > 5 && (r < 17 || r > 24 || j < 4))) continue;
    const k = Y * t.l + X, q = t.b[k] - t.r[k] > 40 && t.b[k] > 165;
    if (r <= 5) { nd++; if (q) dentro++; } else { nf++; if (q) fora++; }
  }
  return dentro / nd > 0.55 && fora / nf < 0.03;
}

interface Passeio { a: number; b: number; traco: number[]; linha: [number, number][]; nota: number; reto: number }
const PASSO = 22, SALTO = 36, CHEGA = 18, GRAU = 5, COS_GIRO = Math.cos((50 * Math.PI) / 180), COS_SAIDA = Math.cos((18 * Math.PI) / 180);
/** De cada mapa, segue traço por traço até o primeiro mapa que aparecer. Só conta como linha a que tem traços a espaços certos, sem dar volta. */
function passeios(nos: Ponto[], tr: Ponto[]): Passeio[] {
  const g = new Grade(tr), gn = new Grade(nos, 60), viz = new Map<number, number[]>(), usado = new Uint8Array(tr.length), saida: Passeio[] = [];
  const volta = (i: number): number[] => { let v = viz.get(i); if (!v) viz.set(i, (v = g.perto(tr[i].x, tr[i].y, SALTO))); return v; };
  nos.forEach((A, a) => {
    for (const s of g.perto(A.x, A.y, 50)) {
      let p = tr[s], cur = s, w = 0, fim = -1;
      const r0 = Math.hypot(p.x - A.x, p.y - A.y);
      if (r0 < 9) continue;
      let dx = (p.x - A.x) / r0, dy = (p.y - A.y) / r0, comp = r0;
      const us = [s], linha: [number, number][] = [[A.x, A.y], [p.x, p.y]], passos: number[] = [];
      usado[s] = 1;
      for (let q = 0; q < 120; q++) {
        let bi = -1, bc = Infinity, bx = 0, by = 0, bl = 0;
        for (const [R, tol] of [[PASSO, 1], [SALTO, 0.7]]) {
          for (const k of volta(cur)) {
            if (usado[k]) continue;
            const vx = tr[k].x - p.x, vy = tr[k].y - p.y, L = Math.hypot(vx, vy);
            if (L < 2 || L > R) continue;
            const an = (w * L) / 2, ex = dx * Math.cos(an) - dy * Math.sin(an), ey = dx * Math.sin(an) + dy * Math.cos(an), fr = vx * ex + vy * ey, lat = Math.abs(ex * vy - ey * vx);
            if (fr < L * COS_GIRO || lat > (3.5 + 0.12 * L) * tol) continue;
            if (L + 3 * lat < bc) { bc = L + 3 * lat; bi = k; bx = vx / L; by = vy / L; bl = L; }
          }
          if (bi >= 0) break;
        }
        const ax = bi >= 0 ? tr[bi].x : p.x + dx * PASSO, ay = bi >= 0 ? tr[bi].y : p.y + dy * PASSO, sx = ax - p.x, sy = ay - p.y, s2 = sx * sx + sy * sy || 1;
        let melhor = Infinity;
        for (const k of gn.perto(p.x, p.y, Math.sqrt(s2) + CHEGA)) {
          if (k === a) continue;
          const u = Math.max(0, Math.min(1, ((nos[k].x - p.x) * sx + (nos[k].y - p.y) * sy) / s2));
          if (Math.hypot(p.x + u * sx - nos[k].x, p.y + u * sy - nos[k].y) < CHEGA && u < melhor) { melhor = u; fim = k; }
        }
        if (fim >= 0) { comp += Math.hypot(nos[fim].x - p.x, nos[fim].y - p.y); break; }
        if (bi < 0) {
          let d = 40;
          for (const k of gn.perto(p.x, p.y, 40)) { const e = Math.hypot(nos[k].x - p.x, nos[k].y - p.y); if (k !== a && e <= d && (nos[k].x - p.x) * dx + (nos[k].y - p.y) * dy > 0) { d = e; fim = k; } }
          if (fim >= 0) comp += d;
          break;
        }
        const giro = Math.atan2(dx * by - dy * bx, dx * bx + dy * by);
        w = 0.5 * w + 0.5 * Math.max(-1 / 90, Math.min(1 / 90, (2 * giro) / Math.max(bl, 1)));
        dx = bx; dy = by; p = tr[bi]; cur = bi; us.push(bi); usado[bi] = 1; linha.push([p.x, p.y]); passos.push(bl); comp += bl;
      }
      for (const k of us) usado[k] = 0;
      if (fim < 0 || us.length < 3) continue;
      const reto = Math.hypot(nos[fim].x - A.x, nos[fim].y - A.y), certo = passos.filter((x) => x >= 5 && x <= 15).length / Math.max(1, passos.length);
      if (reto < 25 || comp > 1.8 * reto || certo < 0.55) continue;
      linha.push([nos[fim].x, nos[fim].y]);
      saida.push({ a, b: fim, traco: us, linha, reto, nota: ((us.length / Math.max(1, reto / 10)) * certo) / (comp / reto) });
    }
  });
  return saida;
}
const lado = (a: number[], b: number[], c: number[]): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
export function cruza(p: [number, number][], q: [number, number][]): boolean {
  for (let i = 0; i + 1 < p.length; i++) for (let j = 0; j + 1 < q.length; j++) if (lado(p[i], p[i + 1], q[j]) * lado(p[i], p[i + 1], q[j + 1]) < 0 && lado(q[j], q[j + 1], p[i]) * lado(q[j], q[j + 1], p[i + 1]) < 0) return true;
  return false;
}
/**
 * As linhas entre os mapas. Dois mapas perto um do outro não estão ligados por isso: só o tracejado seguido de ponta a ponta liga.
 * As linhas do jogo não se cruzam nem se dividem no meio, então a que cruzaria uma mais certa, ou usaria os traços dela, sai.
 * A nota junta quanto da linha tem traço e se o caminho de volta deu no mesmo lugar.
 */
export function conexoes(nos: Ponto[], tr: Ponto[]): { arestas: ArestaAtlas[]; recusadas: number } {
  const ps = passeios(nos, tr), par = (p: Passeio): string => `${Math.min(p.a, p.b)}-${Math.max(p.a, p.b)}`, ida = new Set(ps.map((p) => `${p.a}>${p.b}`));
  const certeza = (p: Passeio): number => Math.min(1, p.nota) * (ida.has(`${p.b}>${p.a}`) ? 1 : 0.55);
  ps.sort((x, y) => certeza(y) - certeza(x) || y.nota - x.nota || x.a - y.a || x.b - y.b);
  const fica: Passeio[] = [], pares = new Set<string>(), dono = new Set<number>(), centro = new Set<number>(), grau = new Map<number, number>(), sai = new Map<number, [number, number][]>();
  let recusadas = 0;
  // o traço no meio de duas linhas é onde elas se cruzam: ali a conta de cruzamento dá zero, e não percebe
  const noMeio = (p: Passeio): number[] => p.traco.slice(2, -2);
  const rumo = (l: [number, number][]): [number, number] => { const f = l.find((q) => Math.hypot(q[0] - l[0][0], q[1] - l[0][1]) >= 25) ?? l[l.length - 1], n = Math.hypot(f[0] - l[0][0], f[1] - l[0][1]) || 1; return [(f[0] - l[0][0]) / n, (f[1] - l[0][1]) / n]; };
  for (const p of ps) {
    if (pares.has(par(p))) continue;
    const da = rumo(p.linha), db = rumo([...p.linha].reverse()), meio = p.linha.length > 5 ? p.linha.slice(2, -2) : p.linha;
    const junto = (n: number, d: [number, number]): boolean => (sai.get(n) ?? []).some((u) => u[0] * d[0] + u[1] * d[1] > COS_SAIDA);
    if ((grau.get(p.a) ?? 0) >= GRAU || (grau.get(p.b) ?? 0) >= GRAU || junto(p.a, da) || junto(p.b, db) || p.traco.filter((k) => dono.has(k)).length > 2 || noMeio(p).some((k) => centro.has(k)) || fica.some((o) => cruza(meio, o.linha))) { recusadas++; continue; }
    fica.push(p); pares.add(par(p));
    for (const [n, d] of [[p.a, da], [p.b, db]] as const) { grau.set(n, (grau.get(n) ?? 0) + 1); sai.set(n, [...(sai.get(n) ?? []), d]); }
    for (const k of p.traco) dono.add(k);
    for (const k of noMeio(p)) centro.add(k);
  }
  return { recusadas, arestas: fica.map((p) => ({ a: Math.min(p.a, p.b), b: Math.max(p.a, p.b), nota: certeza(p), linha: p.a < p.b ? p.linha : [...p.linha].reverse() })) };
}

/** Um ícone em 13 por 13, miolo e moldura, só dentro do círculo e sem a claridade geral: é o que se compara. */
const LADO_ICONE = 13, DENTRO = Array.from({ length: LADO_ICONE * LADO_ICONE }, (_, k) => Math.hypot((k % LADO_ICONE) - 6, Math.floor(k / LADO_ICONE) - 6) <= 6.4);
export function miolo(t: Tela, x: number, y: number, z = 1): Float32Array | null {
  const w = 14 * z;
  if (x < w || y < w || x > t.l - w - 1 || y > t.a - w - 1) return null;
  const n = LADO_ICONE * LADO_ICONE, o = new Float32Array(n * 3), m = (LADO_ICONE - 1) / 2;
  for (let j = 0; j < LADO_ICONE; j++) for (let i = 0; i < LADO_ICONE; i++) {
    const cx = x + (i - m) * 2 * z, cy = y + (j - m) * 2 * z, X = Math.round(cx - 0.5), Y = Math.round(cy - 0.5), k = j * LADO_ICONE + i;
    if (!DENTRO[k]) continue;
    for (const p of [Y * t.l + X, Y * t.l + X + 1, (Y + 1) * t.l + X, (Y + 1) * t.l + X + 1]) { o[k] += t.r[p] / 4; o[n + k] += t.g[p] / 4; o[2 * n + k] += t.b[p] / 4; }
  }
  let q = 0, s = 0, d = 0;
  for (let i = 0; i < o.length; i++) if (DENTRO[i % n]) { q += o[i]; d++; }
  q /= d;
  for (let i = 0; i < o.length; i++) if (DENTRO[i % n]) { o[i] -= q; s += o[i] * o[i]; }
  s = Math.sqrt(s) || 1; for (let i = 0; i < o.length; i++) o[i] /= s;
  return o;
}
export const igual = (a: ArrayLike<number>, b: ArrayLike<number>): number => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
/** Amostra tirada de captura de verdade; e, para o tipo que ainda não apareceu em nenhuma, a feita da arte, que pede mais. */
export const CORTE_ICONE = 0.8, CORTE_ARTE = 0.8;
type Achado = Ponto & { id: string; nota: number };
/** Os ícones ficam em fila acima do mapa, centrados nele: 24 pontos acima e a 36 um do outro no zoom de fábrica, e mais com o Atlas de perto. Só se olha ali. */
function iconesDe(t: Tela, n: Ponto, ic: IconeAtlas[], z: number, ate = 7): Achado[] {
  const achou: Achado[] = [], p = 3 * z;
  for (let meio = -ate; meio <= ate; meio++) {
    let m = { x: 0, y: 0, id: '', nota: 0, corte: 1 };
    const tenta = (x: number, y: number): void => { const v = miolo(t, x, y, z); if (v) for (const i of ic) { const s = igual(v, i.v); if (s > m.nota) m = { x, y, id: i.id, nota: s, corte: i.n ? CORTE_ICONE : CORTE_ARTE }; } };
    for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) tenta(n.x + meio * 18 * z + dx * p, n.y - 24 * z + dy * p);
    if (m.nota < 0.5) continue;
    const { x, y } = m;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) tenta(x + dx, y + dy);
    if (m.nota >= m.corte) achou.push(m);
  }
  return achou.sort((a, b) => b.nota - a.nota).filter((q, i, l) => !l.slice(0, i).some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 22 * z));
}
const ARO: [number, number][] = [];
for (let y = -16.5; y <= 16.5; y += 1.5) for (let x = -16.5; x <= 16.5; x += 1.5) { const d = Math.hypot(x, y); if (d >= 11 && d <= 17) ARO.push([x, y]); }
/** O aro em volta de um ponto, sem a claridade geral. */
export function aro(t: Tela, x: number, y: number, z = 1): Float32Array | null {
  const w = 18 * z, n = ARO.length;
  if (x < w || y < w || x > t.l - w - 1 || y > t.a - w - 1) return null;
  const o = new Float32Array(n * 3); let q = 0, s = 0;
  for (let i = 0; i < n; i++) { const p = Math.round(y + ARO[i][1] * z) * t.l + Math.round(x + ARO[i][0] * z); o[i] = t.r[p]; o[n + i] = t.g[p]; o[2 * n + i] = t.b[p]; q += o[i] + o[n + i] + o[2 * n + i]; }
  q /= o.length;
  for (let i = 0; i < o.length; i++) { o[i] -= q; s += o[i] * o[i]; }
  s = Math.sqrt(s) || 1; for (let i = 0; i < o.length; i++) o[i] /= s;
  return o;
}
export const CORTE_ARO = 0.72;
/** Os ícones de aro dourado, na imagem toda. Primeiro as quatro pontas douradas, que é barato; a comparação inteira, só onde elas aparecem. */
export function douradas(t: Tela, m: readonly number[], z = 1): (Ponto & { nota: number })[] {
  const d = Math.round(15 * z), w = Math.ceil(18 * z), o: (Ponto & { nota: number })[] = [];
  const ouro = (p: number): boolean => t.r[p] > 105 && t.r[p] - t.b[p] > 38 && t.r[p] >= t.g[p];
  for (let y = w; y < t.a - w; y++) for (let x = w; x < t.l - w; x++) {
    const p = y * t.l + x;
    if (+ouro(p - d) + +ouro(p + d) + +ouro(p - d * t.l) + +ouro(p + d * t.l) < 3) continue;
    const v = aro(t, x, y, z), nota = v ? igual(v, m) : 0;
    if (nota >= CORTE_ARO) o.push({ x, y, nota });
  }
  return o.sort((a, b) => b.nota - a.nota || a.y - b.y || a.x - b.x).filter((q, i, l) => !l.slice(0, i).some((k) => Math.hypot(k.x - q.x, k.y - q.y) < 22 * z));
}
const ZOOMS = [1, 0.8, 0.9, 1.1, 1.2, 1.32, 1.45, 1.6];
/** O tamanho dos ícones acompanha o zoom do Atlas: vale o que faz mais ícones baterem. */
export function zoomDe(t: Tela, nos: Ponto[], ic: IconeAtlas[]): number {
  const comuns = ic.filter((i) => i.n >= 8), poucos = nos.slice(0, 60);
  let melhor = 1, soma = 0;
  for (const z of ZOOMS) { const s = poucos.reduce((q, n) => q + iconesDe(t, n, comuns, z, 1).reduce((x, i) => x + i.nota - 0.7, 0), 0); if (s > soma) { soma = s; melhor = z; } }
  return melhor;
}

/** Mais perto que isto, o segundo quase sempre é pedaço do cenário. Medido nos prints (docs/ATLAS.md): tira 12 mapas falsos e perde 5 de verdade, em 1.370. */
const JUNTO = 36;
/** Lê a foto toda. `null`: não é o Atlas, ou não dá para ler. */
export function leAtlas(f: Foto, m: ModeloAtlas): FotoAtlas | null {
  const ms: Record<string, number> = {}, agora = (): number => performance.now(), marca = (k: string, de: number): void => { ms[k] = Math.round(agora() - de); };
  if (f.l < 1000 || f.a < 600) return null;
  const inicio = agora(), t = prepara(f);
  marca('preparo', inicio);
  let q = agora();
  const tr = tracos(t), g = new Grade(tr);
  marca('tracos', q); q = agora();
  let nos: NoVisto[] = [];
  const pontos = candidatos(t).map((p) => { const n = nota(m.mapa, medidas(t, p, g)); return { ...p, n: n < 0.65 && p.d > 18 && aceso(t, p.x, p.y) ? 0.65 : n }; }).sort((a, b) => b.n - a.n || a.y - b.y || a.x - b.x);
  for (const c of pontos) {
    if (c.n < m.corte) break;
    if (nos.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < JUNTO)) continue;
    const e = estadoDe(t, c.x, c.y);
    nos.push({ x: c.x, y: c.y, estado: e.estado, nota: c.n * (e.estado === 'desconhecido' ? 0.5 : 1), icones: [] });
  }
  marca('mapas', q); q = agora();
  // cada ícone é do mapa mais perto do meio da fila dele; o que parecia mapa em cima de um ícone é o próprio ícone
  const z = zoomDe(t, nos, m.icones), especiais = m.moldura ? douradas(t, m.moldura, z) : [];
  // o que passou por mapa e é o próprio ícone, sai: o mapa dele fica embaixo
  const comum = m.icones.filter((i) => i.n >= 8), eIcone = (n: Ponto): boolean => { for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) { const v = miolo(t, n.x + dx * z, n.y + dy * z, z); if (v && comum.some((i) => igual(v, i.v) >= 0.86)) return true; } return false; };
  nos = nos.filter((n) => !especiais.some((e) => Math.hypot(e.x - n.x, e.y - n.y) < 17 * z) && !eIcone(n));
  // embaixo de um ícone sempre há um mapa. A base dos especiais é escura, e a rede não a conhece: vale o ponto claro que está no lugar certo
  const embaixo = (x: number, y: number): NoVisto | null => {
    const perto = (q: Ponto): number => Math.hypot(q.x - x, q.y - y - 25 * z), ja = nos.filter((n) => perto(n) < 12 * z).sort((a, b) => perto(a) - perto(b))[0];
    if (ja) return ja;
    const c = pontos.filter((q) => perto(q) < 9 * z).sort((a, b) => perto(a) - perto(b))[0];
    if (!c) return null;
    const e = estadoDe(t, c.x, c.y), n: NoVisto = { x: c.x, y: c.y, estado: e.estado, nota: 0.8, icones: [] };
    nos.push(n);
    return n;
  };
  const dourado = new Map<NoVisto, number>();
  for (const e of especiais) { const n = embaixo(e.x, e.y); if (n) dourado.set(n, e.nota); }
  const todos = nos.flatMap((n) => iconesDe(t, n, m.icones, z).map((x) => ({ ...x, n, d: Math.abs(x.x - n.x) + Math.abs(x.y - n.y + 24 * z) })));
  todos.sort((x, y) => x.d - y.d);
  const fora = new Set(nos.filter((n) => todos.some((x) => x.n !== n && Math.hypot(x.x - n.x, x.y - n.y) < 13 * z))), dado: typeof todos = [];
  for (const x of todos) if (!fora.has(x.n) && !dado.some((o) => Math.hypot(o.x - x.x, o.y - x.y) < 22 * z)) { dado.push(x); x.n.icones.push({ id: x.id, nota: x.nota }); }
  for (const [n, nota] of dourado) { n.icones = [{ id: 'especial', nota }, ...n.icones.filter((i) => i.nota >= 0.9 && i.id !== 'mapboss')]; fora.delete(n); }
  nos = nos.filter((n) => !fora.has(n));
  marca('icones', q); q = agora();
  const { arestas, recusadas } = conexoes(nos, tr);
  marca('conexoes', q); marca('total', inicio);
  // sem mapas ligados por tracejado não é o Atlas, seja o que for que esteja na tela
  const ligados = new Set(arestas.flatMap((e) => [e.a, e.b]));
  if (nos.length < 8 || ligados.size < nos.length * 0.4) return null;
  return { l: t.l, a: t.a, nos, arestas, zoom: z, ms: { ...ms, recusadas } };
}
