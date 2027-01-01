// Várias leituras do Atlas num mapa só. Cada uma é uma foto que a pessoa pediu; aqui elas só são encaixadas pelos mapas que se repetem.
// A câmera do jogo olha o Atlas inclinada: o que está mais embaixo na tela está mais perto. Arrastar só desloca o chão, então a conta é feita no chão, onde o desenho inteiro anda igual.
// Encaixe duvidoso não junta nada: a leitura nova fica como uma parte separada.
import { naBarra, type ArestaAtlas, type Correcao, type FotoAtlas, type NoVisto, type Pedido } from './atlas-rota';

/** Inclinação da câmera, medida em 14 pares de capturas de quatro resoluções (docs/ATLAS.md). A altura da foto é sempre 1080. */
export const INCLINA = 0.00037;
const MEIO = 540, PASSO = 12;
/** O quanto um mapa repetido pode cair fora do lugar e ainda ser o mesmo. */
const PERTO = 16, COLADO = 26;
/** Para valer, o encaixe precisa de pelo menos 8 mapas repetidos e de mais da metade dos que deviam aparecer na área em comum. */
export const MINIMO = 8, FRACAO = 0.55;
/** Partes que ficam guardadas, e mapas em cada uma. */
export const PARTES = 4, TETO = 1500;

export interface NoJunto extends NoVisto { /** quantas leituras o viram, menos as que passaram por ali e não viram */ vezes: number; /** quando foi visto por último */ quando: number }
/** `nos` e `arestas` no chão do Atlas, com a origem na primeira leitura. */
export interface Junto { nos: NoJunto[]; arestas: ArestaAtlas[]; leituras: number; quando: number; zoom: number }
/** Onde a última foto fica no mapa junto. */
export interface Lugar { dx: number; dy: number; l: number }

type P = [number, number];
export const noChao = (l: number, x: number, y: number): P => { const w = 1 + INCLINA * (y - MEIO); return [(x - l / 2) / w, (y - MEIO) / w]; };
/** Do chão para a foto. Muito abaixo da tela a conta inverte; ali basta saber que está fora. */
export const naFoto = (q: Lugar, x: number, y: number): P => { const X = x - q.dx, Y = Math.min(y - q.dy, 1900), e = 1 / (1 - INCLINA * Y); return [X * e + q.l / 2, Y * e + MEIO]; };
/** A foto mostra bem este lugar: longe da borda e sem barra do jogo por cima. */
export const aVista = (q: Lugar, x: number, y: number, folga = 45): boolean => { const [X, Y] = naFoto(q, x, y); return y - q.dy < 1900 && X > folga && Y > folga && X < q.l - folga && Y < 1080 - folga && !naBarra(q.l, X, Y, 0); };

interface Encaixe { lugar: Lugar; pares: [number, number][]; fracao: number }
/** Procura o deslocamento em que mais mapas caem uns sobre os outros, e só aceita se ele explicar a área em comum. */
export function encaixa(j: { x: number; y: number }[], f: { x: number; y: number }[], l: number): Encaixe | null {
  const votos = new Map<number, number>(), chave = (x: number, y: number): number => (Math.round(x / PASSO) + 5000) * 10_000 + Math.round(y / PASSO) + 5000;
  for (const a of j) for (const b of f) { const k = chave(a.x - b.x, a.y - b.y); votos.set(k, (votos.get(k) ?? 0) + 1); }
  // o lugar certo pode cair na divisa de dois quadrados: a soma dos vizinhos decide a fila
  const soma = (k: number): number => { let s = 0; for (const x of [-10_000, 0, 10_000]) for (const y of [-1, 0, 1]) s += votos.get(k + x + y) ?? 0; return s; };
  const fila = [...votos.keys()].filter((k) => votos.get(k)! > 1).map((k) => ({ k, n: soma(k) })).sort((a, b) => b.n - a.n || a.k - b.k).slice(0, 60);
  let bom: Encaixe | null = null;
  for (const { k } of fila) {
    let dx = (Math.floor(k / 10_000) - 5000) * PASSO, dy = ((k % 10_000) - 5000) * PASSO, pares: [number, number][] = [];
    for (let v = 0; v < 3; v++) {
      pares = casa(j, f, dx, dy, v ? PERTO : PERTO * 1.5);
      if (pares.length < MINIMO) break;
      dx = meio(pares.map(([a, b]) => j[a].x - f[b].x)); dy = meio(pares.map(([a, b]) => j[a].y - f[b].y));
    }
    if (pares.length < MINIMO || (bom && pares.length <= bom.pares.length)) continue;
    const lugar = { dx, dy, l }, deviam = j.filter((a) => aVista(lugar, a.x, a.y)).length, fracao = pares.filter(([a]) => aVista(lugar, j[a].x, j[a].y)).length / Math.max(1, deviam);
    if (fracao >= FRACAO) bom = { lugar, pares, fracao };
  }
  return bom;
}
const meio = (v: number[]): number => { const o = v.sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
/** Cada mapa com o mais perto do outro lado, e só se os dois se escolherem. */
function casa(j: { x: number; y: number }[], f: { x: number; y: number }[], dx: number, dy: number, tol: number): [number, number][] {
  const deB = f.map((b) => { let g = -1, m = tol; j.forEach((a, i) => { const e = Math.abs(a.x - b.x - dx) < m ? Math.hypot(a.x - b.x - dx, a.y - b.y - dy) : m; if (e < m) { m = e; g = i; } }); return { g, m }; }), de = new Map<number, number>();
  deB.forEach(({ g, m }, b) => { if (g >= 0 && (!de.has(g) || m < deB[de.get(g)!].m)) de.set(g, b); });
  return [...de].sort((a, b) => a[0] - b[0]);
}

/** As leituras já feitas e onde a última ficou. `atual` é sempre a primeira parte. */
export interface Juncao { partes: Junto[]; lugar: Lugar; /** o número de cada mapa da foto no mapa junto */ daFoto: number[]; /** o número novo de cada mapa da parte que estava aberta; -1 saiu */ antes: number[]; encaixou: boolean }
const chave = (a: number, b: number): number => (a < b ? a * 100_000 + b : b * 100_000 + a);

export function junta(partes: Junto[], f: FotoAtlas, quando: number): Juncao {
  const k = f.a / 1080, chao = f.nos.map((n): NoJunto => { const [x, y] = noChao(f.l / k, n.x / k, n.y / k); return { ...n, x, y, vezes: 1, quando }; });
  const linhas = f.arestas.map((e) => ({ ...e, linha: e.linha.map(([x, y]) => noChao(f.l / k, x / k, y / k)) }));
  const acha = partes.map((p) => encaixa(p.nos, chao, f.l / k));
  const q = acha.findIndex((x) => x);
  if (q < 0) {
    const nova: Junto = { nos: chao, arestas: linhas, leituras: 1, quando, zoom: f.zoom };
    return { partes: [nova, ...partes].slice(0, PARTES), lugar: { dx: 0, dy: 0, l: f.l / k }, daFoto: chao.map((_, i) => i), antes: (partes[0]?.nos ?? []).map(() => -1), encaixou: false };
  }
  // a foto pode cair em duas partes que estavam separadas: ela mesma diz onde uma fica em relação à outra
  let base = partes[q], vem = partes[0]?.nos.map((_, i) => (q === 0 ? i : -1)) ?? [];
  const lugar = acha[q]!.lugar, resto: Junto[] = [];
  partes.forEach((p, i) => {
    const e = acha[i];
    if (i === q) return;
    if (!e) return void resto.push(p);
    const dx = lugar.dx - e.lugar.dx, dy = lugar.dy - e.lugar.dy, u = une(base, { ...p, nos: p.nos.map((n) => ({ ...n, x: n.x + dx, y: n.y + dy })), arestas: p.arestas.map((a) => ({ ...a, linha: a.linha.map(([x, y]): P => [x + dx, y + dy]) })) });
    base = u.j; if (i === 0) vem = u.onde;
  });
  const { j, daFoto, saiu } = poe(base, chao, linhas, lugar, quando, f.zoom);
  return { partes: [j, ...resto].slice(0, PARTES), lugar, daFoto, antes: vem.map((i) => (i < 0 ? -1 : saiu[i])), encaixou: true };
}
/** Duas partes que passam a se tocar. Mapa repetido fica uma vez só, com a leitura mais nova. */
function une(a: Junto, b: Junto): { j: Junto; onde: number[] } {
  const par = new Map(casa(a.nos, b.nos, 0, 0, COLADO).map(([x, y]) => [y, x])), nos = a.nos.map((n) => ({ ...n }));
  const onde = b.nos.map((n, i) => { const g = par.get(i); if (g == null) return nos.push({ ...n }) - 1; const o = nos[g]; nos[g] = { ...(n.quando > o.quando ? n : o), x: o.x, y: o.y, vezes: o.vezes + n.vezes }; return g; });
  return { j: { nos, arestas: soma(a.arestas, b.arestas, onde), leituras: a.leituras + b.leituras, quando: Math.max(a.quando, b.quando), zoom: a.zoom }, onde };
}
/** Linha repetida fica com a leitura mais certa. */
function soma(a: ArestaAtlas[], b: ArestaAtlas[], onde: number[]): ArestaAtlas[] {
  const m = new Map(a.map((e) => [chave(e.a, e.b), e]));
  for (const e of b) { const x = onde[e.a], y = onde[e.b], k = chave(x, y), v = m.get(k); if (x >= 0 && y >= 0 && x !== y && (!v || e.nota >= v.nota)) m.set(k, { a: x, b: y, nota: e.nota, linha: e.linha }); }
  return [...m.values()];
}
/** A foto nova vale mais no que ela mostra bem. Mapa que devia estar ali e não foi visto perde um voto, e sai quando não sobra nenhum: era engano de uma leitura. */
function poe(j: Junto, chao: NoJunto[], linhas: ArestaAtlas[], lugar: Lugar, quando: number, zoom: number): { j: Junto; daFoto: number[]; saiu: number[] } {
  const novos = chao.map((n) => ({ ...n, x: n.x + lugar.dx, y: n.y + lugar.dy })), par = new Map(casa(j.nos, novos, 0, 0, PERTO)), nos: NoJunto[] = [], daFoto = novos.map(() => -1);
  const saiu = j.nos.map((o, i) => {
    const b = par.get(i);
    // dois mapas nunca ficam tão perto: é o mesmo, e vale o lugar lido agora
    if (b == null && novos.some((n) => Math.hypot(n.x - o.x, n.y - o.y) < COLADO)) return -1;
    if (b == null) { const v = aVista(lugar, o.x, o.y) ? o.vezes - 1 : o.vezes; return v > 0 ? nos.push({ ...o, vezes: v }) - 1 : -1; }
    const n = novos[b], nitido = aVista(lugar, n.x, n.y);
    // na borda o ícone pode estar cortado, e estado sem certeza não apaga o que já se sabia
    return (daFoto[b] = nos.push({ ...n, estado: n.estado === 'desconhecido' ? o.estado : n.estado, nota: n.estado === 'desconhecido' ? o.nota : n.nota, icones: nitido || n.icones.length >= o.icones.length ? n.icones : o.icones, vezes: Math.min(o.vezes + 1, 9), quando }) - 1);
  });
  novos.forEach((n, b) => { if (daFoto[b] < 0 && nos.length < TETO) daFoto[b] = nos.push(n) - 1; });
  const antigas = j.arestas.flatMap((e) => (saiu[e.a] >= 0 && saiu[e.b] >= 0 ? [{ ...e, a: saiu[e.a], b: saiu[e.b] }] : []));
  const aqui = linhas.map((e) => ({ ...e, linha: e.linha.map(([x, y]): P => [x + lugar.dx, y + lugar.dy]) }));
  return { j: { nos, arestas: soma(antigas, aqui, daFoto), leituras: j.leituras + 1, quando, zoom }, daFoto, saiu };
}

/** O que a pessoa corrigiu e escolheu continua valendo para os mesmos mapas. O estado corrigido sai quando o mapa é lido de novo: ele pode ter mudado. */
export function levaEscolhas(q: Juncao, pedido: Pedido, corr: Record<number, Correcao>): { pedido: Pedido; corr: Record<number, Correcao> } {
  const vistos = new Set(q.daFoto), o: Record<number, Correcao> = {};
  for (const [i, c] of Object.entries(corr)) { const n = q.antes[+i] ?? -1, { estado, ...r } = c; if (n < 0) continue; const x = vistos.has(n) ? r : c; if (Object.keys(x).length) o[n] = x; }
  const d = pedido.destino == null ? -1 : (q.antes[pedido.destino] ?? -1);
  return { pedido: { destino: d < 0 ? null : d }, corr: o };
}
/** O mapa junto com a cara de uma foto: é o que a rota usa. */
export const comoFoto = (j: Junto, l: number): FotoAtlas => ({ l, a: 1080, zoom: j.zoom, nos: j.nos, arestas: j.arestas, ms: {} });
/** De volta para as posições da foto, com tudo no mesmo número. O que está fora da tela fica com a posição fora dela. */
export function projeta(f: FotoAtlas, q: Lugar): FotoAtlas {
  return { ...f, l: q.l, a: 1080, nos: f.nos.map((n) => { const [x, y] = naFoto(q, n.x, n.y); return { ...n, x, y }; }), arestas: f.arestas.map((e) => ({ ...e, linha: e.linha.map(([x, y]) => naFoto(q, x, y)) })) };
}
/** Os mapas que não estão à vista na última foto, e a quantas telas eles ficam do meio dela. */
export function foraDaTela(j: Junto, q: Lugar, agora: number): Map<number, number> {
  return new Map(j.nos.flatMap((n, i): [number, number][] => (n.quando === agora || aVista(q, n.x, n.y, 12) ? [] : [[i, Math.hypot((n.x - q.dx) / q.l, (n.y - q.dy) / 1080)]])));
}
/** Para que lado da tela fica um lugar do chão. `ang` em graus, 0 à direita e 90 para baixo. */
export function rumo(q: Lugar, x: number, y: number): { ang: number; nome: string } {
  const ang = (Math.atan2(y - q.dy, x - q.dx) * 180) / Math.PI;
  return { ang, nome: ['à direita', 'embaixo, à direita', 'embaixo', 'embaixo, à esquerda', 'à esquerda', 'em cima, à esquerda', 'em cima', 'em cima, à direita'][(Math.round(ang / 45) + 8) % 8] };
}
