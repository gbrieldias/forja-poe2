// O desenho da Genesis Tree num canvas, com a cara da do jogo: fundo da Breach, ramos de carne e molduras de osso. Os ícones são os do jogo; ramos, molduras e fundo são desenhados aqui.
import type { ArvoreGenesis, NoGenesis } from '../../../../shared/tipos';

export interface VistaG { u: number; x: number; y: number }
export const RAIO_G = [74, 112, 190];
/** `passos`: do foco escolhido, ponto -> número; `perto`: os que dá para pegar agora; `sobram`: pegos que não são do foco */
export interface CenaG { pegos: Set<number>; passos: Map<number, number>; perto: Set<number>; proximo: number | null; womb: string; acha: Set<number>; sobre: number | null; sobram: Set<number> }
type Estado = 'vazio' | 'perto' | 'pego';
const RUMO = '#7fd18b', FIO: Record<'vazio' | 'rumo' | 'pego', [number, string][]> = {
  vazio: [[60, '#120812'], [46, '#2c1730'], [28, '#46243f'], [9, '#7a4365']],
  rumo: [[62, '#0d140e'], [48, '#27402b'], [26, '#4f8a59'], [9, '#c4f0c9']],
  pego: [[76, 'rgb(255 60 190 / .14)'], [52, 'rgb(255 70 195 / .2)'], [48, '#5b1550'], [30, '#c22f97'], [11, '#ffc4ef']],
};
const LADO = 256, C = LADO / 2;
const moldes = new Map<string, HTMLCanvasElement>();
/** A moldura de um ponto, feita uma vez e reusada. O desenho do jogo entra no miolo. */
function molde(t: 0 | 1, e: Estado): HTMLCanvasElement {
  const k = `${t}${e}`, tem = moldes.get(k);
  if (tem) return tem;
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = C * 0.66, cor = e === 'pego' ? ['#ffe1f6', '#d255ae', '#4a1240'] : e === 'perto' ? ['#c9bba9', '#7a6467', '#2b1c28'] : ['#7d6f72', '#44353f', '#170e17'];
  c.width = c.height = LADO;
  if (e === 'pego') { const h = g.createRadialGradient(C, C, r * 0.9, C, C, C); h.addColorStop(0, 'rgb(255 80 200 / .75)'); h.addColorStop(1, 'rgb(255 80 200 / 0)'); g.fillStyle = h; g.beginPath(); g.arc(C, C, C, 0, 7); g.arc(C, C, r - 6, 0, 7, true); g.fill(); }
  const osso = g.createLinearGradient(0, C - r, 0, C + r); osso.addColorStop(0, cor[0]); osso.addColorStop(0.5, cor[1]); osso.addColorStop(1, cor[2]);
  g.fillStyle = osso; g.strokeStyle = '#0c060c'; g.lineWidth = 3; g.lineJoin = 'round';
  // garras: quatro no ponto comum, oito, maiores, no notável
  const n = t ? 8 : 4, alto = t ? 34 : 18, meio = t ? 0.17 : 0.2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n, b = alto * (t && i % 2 ? 0.62 : 1), p = (z: number, q: number): [number, number] => [C + Math.cos(z) * q, C + Math.sin(z) * q];
    g.beginPath(); g.moveTo(...p(a - meio, r)); g.quadraticCurveTo(...p(a - 0.02, r + b * 0.5), ...p(a + 0.12, r + b)); g.quadraticCurveTo(...p(a + 0.13, r + b * 0.4), ...p(a + meio, r)); g.closePath(); g.fill(); g.stroke();
  }
  const l = t ? 20 : 15;
  g.beginPath(); g.arc(C, C, r + 5, 0, 7); g.arc(C, C, r - l, 0, 7, true); g.fill(); g.stroke();
  g.beginPath(); g.arc(C, C, r - l + 1.5, 0, 7); g.strokeStyle = e === 'pego' ? '#fff' : e === 'perto' ? '#a08f86' : '#2b1e29'; g.lineWidth = 3; g.stroke();
  moldes.set(k, c);
  return c;
}
export function caixaDe(a: ArvoreGenesis, womb: string): [number, number, number, number] {
  const l = a.nos.filter((n) => !womb || n.womb === womb), xs = l.map((n) => n.x), ys = l.map((n) => n.y);
  return [Math.min(...xs) - 260, Math.min(...ys) - 260, Math.max(...xs) + 260, Math.max(...ys) + 380];
}
export function pintaGenesis(x: CanvasRenderingContext2D, a: ArvoreGenesis, v: VistaG, t: { l: number; a: number; d: number }, c: CenaG, figura: (n: NoGenesis) => HTMLImageElement | null, nomes: Record<string, string>): void {
  x.setTransform(t.d, 0, 0, t.d, 0, 0); x.globalAlpha = 1;
  x.fillStyle = '#0a050b'; x.fillRect(0, 0, t.l, t.a);
  const X = (q: number) => q * v.u + v.x, Y = (q: number) => q * v.u + v.y;
  const luz = (cx: number, cy: number, r: number, cor: string): void => { const px = X(cx), py = Y(cy), pr = r * v.u; if (px + pr < 0 || px - pr > t.l || py + pr < 0 || py - pr > t.a) return; const g = x.createRadialGradient(px, py, 0, px, py, pr); g.addColorStop(0, cor); g.addColorStop(1, 'rgb(10 5 11 / 0)'); x.fillStyle = g; x.fillRect(px - pr, py - pr, pr * 2, pr * 2); };
  luz(0, -600, 5600, 'rgb(74 24 84 / .55)');
  for (const n of a.nos) if (n.t === 2) luz(n.x, n.y, !c.womb || n.womb === c.womb ? 2300 : 1100, 'rgb(168 36 130 / .34)');
  x.setTransform(v.u * t.d, 0, 0, v.u * t.d, v.x * t.d, v.y * t.d);
  x.lineCap = 'round'; x.imageSmoothingQuality = 'high';
  const claro = (n: NoGenesis) => !c.womb || n.womb === c.womb, tem = (n: NoGenesis) => n.t === 2 || c.pegos.has(n.i), rumo = (n: NoGenesis) => tem(n) || c.passos.has(n.i);
  // ---------- ramos ----------
  for (const tipo of ['vazio', 'rumo', 'pego'] as const) {
    const p = new Path2D(), longe = new Path2D();
    for (const f of a.fios) {
      const de = a.nos[f[0]], ate = a.nos[f[1]], e = tem(de) && tem(ate) ? 'pego' : claro(de) && rumo(de) && rumo(ate) ? 'rumo' : 'vazio';
      if (e !== tipo) continue;
      const q = claro(de) ? p : longe;
      if (f[2]) q.addPath(new Path2D(f[2])); else { q.moveTo(de.x, de.y); q.lineTo(ate.x, ate.y); }
    }
    for (const [q, alfa] of [[longe, 0.35], [p, 1]] as const) { x.globalAlpha = alfa; for (const [l, cor] of FIO[tipo]) { x.lineWidth = l; x.strokeStyle = cor; x.stroke(q); } }
  }
  // ---------- pontos ----------
  x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const n of a.nos) {
    const r = RAIO_G[n.t], k = r * 1.52;
    if (X(n.x + k) < 0 || X(n.x - k) > t.l || Y(n.y + k + 160) < 0 || Y(n.y - k) > t.a) continue;
    const img = figura(n), e: Estado = c.pegos.has(n.i) ? 'pego' : c.perto.has(n.i) ? 'perto' : 'vazio', fundo = claro(n) ? 1 : 0.35;
    x.globalAlpha = fundo;
    if (n.t === 2) {
      const g = x.createRadialGradient(n.x, n.y - r * 0.2, r * 0.1, n.x, n.y, r * 1.25);
      g.addColorStop(0, '#ff9ade'); g.addColorStop(0.35, '#b02a8a'); g.addColorStop(0.8, '#3d1036'); g.addColorStop(1, 'rgb(20 6 20 / 0)');
      x.fillStyle = g; x.beginPath(); x.arc(n.x, n.y, r * 1.25, 0, 7); x.fill();
      x.beginPath(); x.arc(n.x, n.y, r * 0.98, 0, 7); x.strokeStyle = '#2a1026'; x.lineWidth = 34; x.stroke(); x.strokeStyle = '#a3808f'; x.lineWidth = 12; x.stroke();
      if (img) { const m = Math.min((r * 1.5) / img.naturalWidth, (r * 1.5) / img.naturalHeight), w = img.naturalWidth * m, h = img.naturalHeight * m; x.drawImage(img, n.x - w / 2, n.y - h / 2, w, h); }
      const f = Math.max(84, 13 / v.u), py = n.y + r + 30 + f * 0.7; x.font = `600 ${f}px Forja, sans-serif`; x.lineWidth = f * 0.22; x.strokeStyle = '#0a050b'; x.fillStyle = '#f3dcea'; x.strokeText(nomes[n.womb], n.x, py); x.fillText(nomes[n.womb], n.x, py);
      continue;
    }
    x.save(); x.beginPath(); x.arc(n.x, n.y, r * 0.9, 0, 7); x.fillStyle = '#150a16'; x.fill();
    if (img) { x.clip(); x.globalAlpha = fundo * (e === 'pego' ? 1 : c.passos.has(n.i) || e === 'perto' ? 0.85 : 0.45); x.drawImage(img, n.x - r * 0.9, n.y - r * 0.9, r * 1.8, r * 1.8); }
    x.restore();
    x.drawImage(molde(n.t, e), n.x - k, n.y - k, k * 2, k * 2);
    const anel = (cor: string, l: number): void => { x.beginPath(); x.arc(n.x, n.y, r * 1.22, 0, 7); x.strokeStyle = cor; x.lineWidth = l; x.stroke(); };
    const o = claro(n) ? c.passos.get(n.i) : undefined;
    if (n.i === c.proximo) { anel('rgb(127 209 139 / .3)', 52); anel(RUMO, 20); } else if (o && e !== 'pego') anel(RUMO, 9);
    x.globalAlpha = 1;
    if (c.sobram.has(n.i)) anel('#ec6a5a', 18);
    if (c.acha.has(n.i)) anel('#f1c453', 24);
    if (n.i === c.sobre) anel('#fff', 10);
    if (o && e !== 'pego') { const px = n.x + r * 0.95, py = n.y - r * 0.95, b = Math.max(50, 8.5 / v.u); x.beginPath(); x.arc(px, py, b, 0, 7); x.fillStyle = RUMO; x.fill(); x.lineWidth = b * 0.16; x.strokeStyle = '#0a050b'; x.stroke(); x.fillStyle = '#0c140d'; x.font = `700 ${b * 1.24}px Forja, sans-serif`; x.fillText(String(o), px, py + b * 0.08); }
  }
  x.globalAlpha = 1;
}
