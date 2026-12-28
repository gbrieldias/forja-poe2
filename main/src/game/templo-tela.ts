// O console do Vaal Temple numa foto: as cartas da mão, as salas do tabuleiro e o nível de cada uma.
// O console fica sempre no mesmo lugar da tela, e o jogo o aumenta junto com a altura. As salas são reconhecidas pelo ícone, então serve em qualquer idioma.
// Só olha a imagem que recebe: quem tira a foto é o main.ts, uma por tecla, ou a pessoa, com um print.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { indice, LADO, LADOS, nomeCasa } from '../../../shared/templo';
import type { CasaTemplo } from '../../../shared/tipos';
import { amostra, desvio, parecido, vetor, type Foto, type Vetor } from './icones-tela';

export interface IconeSala { id: string; v: Vetor }
/** Onde o console está na foto. `k`: 1 numa tela de 1080 de altura; `x` e `y`: o centro da casa A1; `esq`: a borda esquerda da tela. */
export interface Lugar { k: number; x: number; y: number; esq: number }
export interface TemploLido { lugar: Lugar; casas: Record<string, CasaTemplo>; cartas: { id: string; y: number }[]; duvidas: string[] }

/** Medidas numa tela de 1080 de altura, tiradas de fotos do jogo: meia largura e meia altura de uma casa, o centro da A1 e a coluna das cartas. */
const MX = 52, MY = 44.52, Y0 = 162.4, CARTA = { x: 281.5, meio: 521.5, passo: 108 }, MEIA = 19.6;
/** Nas fotos do jogo, a sala certa passa de 0,8, e um chão de Path ou uma casa vazia não chega a 0,4. Desenho que não é de sala nenhuma fica no meio: com chão no centro e saída nos lados, ainda é Path até `COM_CHAO`. */
const PARECE = 0.7, FOLGA = 0.05, DESENHO = 0.45, COM_CHAO = 0.6;
/** As alturas de tela mais comuns, para achar o console num print recortado. */
const TELAS = [1080, 1440, 2160, 1600, 1200, 1050, 900, 768, 720, 1920];

export function abreIconesTemplo(dados: string): IconeSala[] {
  const d = JSON.parse(readFileSync(path.join(dados, 'icones-templo.json'), 'utf8')) as { salas: [string, string][] };
  return d.salas.map(([id, b]) => ({ id, v: vetor(Buffer.from(b, 'base64'), true) }));
}
const centro = (g: Lugar, i: number): [number, number] => { const c = i % LADO, r = Math.floor(i / LADO); return [g.x + (c - r) * MX * g.k, g.y + (c + r) * MY * g.k]; };
const claros = (a: Vetor, b: Vetor): number => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] * b[i]; return 2 * s; };

/** Cor média de um quadradinho; null fora da foto. */
function cor(f: Foto, x: number, y: number, meia: number): [number, number, number] | null {
  const x0 = Math.round(x - meia), y0 = Math.round(y - meia), n = Math.max(1, Math.round(2 * meia));
  if (x0 < 0 || y0 < 0 || x0 + n > f.l || y0 + n > f.a) return null;
  let r = 0, g = 0, b = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = ((y0 + j) * f.l + x0 + i) * 4; b += f.px[p]; g += f.px[p + 1]; r += f.px[p + 2]; }
  return [r / (n * n), g / (n * n), b / (n * n)];
}
/** O chão de um Path é marrom, e vermelho quando tem energia. A casa vazia é cinza, ou verde quando a carta escolhida cabe nela. */
const chao = (c: [number, number, number] | null): boolean => !!c && c[0] > 20 && c[0] - c[2] > 6 && c[0] >= c[1];

/** Ícone cinza (Golem Works, e o Architect e a Atziri antes de encontrados) quase não tem cor: neles o claro e escuro conta sozinho. */
const nota = (a: Vetor, b: Vetor): number => Math.max(parecido(a, b), claros(a, b) * 0.9);
const olha = (f: Foto, x: number, y: number, k: number, v: Vetor, volta = [0]): number => Math.max(...volta.flatMap((dx) => volta.map((dy) => nota(vetor(amostra(f, x + dx * k, y + dy * k, MEIA * k), true), v))));
/** Que sala é o ícone naquele ponto. `id` vazio: há um desenho, mas nenhum parecido o bastante. */
function qual(f: Foto, x: number, y: number, k: number, ic: readonly IconeSala[]): { id: string; n: number } | null {
  if (x - MEIA * k < 0 || y - MEIA * k < 0 || x + MEIA * k > f.l || y + MEIA * k > f.a || desvio(amostra(f, x, y, MEIA * k)) < 9) return null;
  const v: Vetor[] = [];
  for (const dx of [-1.5, 0, 1.5]) for (const dy of [-1.5, 0, 1.5]) v.push(vetor(amostra(f, x + dx * k, y + dy * k, MEIA * k), true));
  const l = ic.map((q) => ({ id: q.id, n: Math.max(...v.map((w) => nota(w, q.v))) })).sort((a, b) => b.n - a.n);
  const outro = l.find((q) => q.id !== l[0].id);
  return { id: l[0].n >= PARECE && l[0].n - (outro?.n ?? 0) >= FOLGA ? l[0].id : '', n: l[0].n };
}
/** O número romano embaixo do ícone, à direita: conta os traços em pé, mais claros que o que há dos dois lados. Sem número, é o nível I. */
export function nivel(f: Foto, cx: number, cy: number, k: number): number {
  const linhas = [11, 12, 13, 14, 15, 16, 17], de = Math.round(cx + 8 * k), ate = Math.round(cx + 29 * k), conta = new Array<number>(ate - de).fill(0), l = Math.max(2, Math.round(2.6 * k));
  let altas = 0;
  for (const dy of linhas) {
    const y = Math.round(cy + dy * k);
    if (y < 0 || y >= f.a || de < l || ate + l >= f.l) return 1;
    const v = (x: number): number => { const p = (y * f.l + x) * 4; return (f.px[p + 1] + f.px[p + 2]) / 2; };
    for (let x = de; x < ate; x++) if (v(x) > 95 && v(x - l) < v(x) * 0.65 && v(x + l) < v(x) * 0.65) { conta[x - de]++; altas++; }
  }
  let n = 0, fim = -9;
  // os dois lados de um traço grosso são o mesmo traço
  conta.forEach((q, i) => { if (q < 5) return; if (i - fim > 3 * k) n++; fim = i; });
  // no IV só o I fica em pé: o V é inclinado
  return n >= 3 ? 3 : n === 2 ? 2 : n === 1 && altas >= 14 * Math.max(1, k) ? 4 : 1;
}
/** As saídas de uma carta Path: o chão chega ao meio de cada lado do losango dela. */
const saidas = (f: Foto, x: number, y: number, dx: number, dy: number, meia: number): number => LADOS.reduce((m: number, d, i) => (chao(cor(f, x + [dx, dx, -dx, -dx][i], y + [-dy, dy, dy, -dy][i], meia)) ? m + d : m), 0);

const ondeAtziri = (g: Lugar): [number, number] => [g.x + 5 * MX * g.k, g.y + 3 * MY * g.k];
const inteira = (f: Foto): Lugar => { const k = f.a / 1080; return { k, x: f.l / 2 - 0.5 * k, y: Y0 * k, esq: 0 }; };
/** É mesmo o console: a Atziri no lugar dela e o Architect em alguma casa do tabuleiro. */
function confere(f: Foto, g: Lugar, ic: readonly IconeSala[]): boolean {
  const de = (id: string) => ic.find((q) => q.id === id)!.v, [x, y] = ondeAtziri(g);
  return olha(f, x, y, g.k, de('atziri'), [-1.5, 0, 1.5]) >= 0.8 && architect(f, g, ic) >= 0;
}
/** A casa do Architect. Ele muda de cor quando é alcançado, por isso basta ser o mais parecido. */
function architect(f: Foto, g: Lugar, ic: readonly IconeSala[]): number {
  const v = ic.find((q) => q.id === 'architect')!.v;
  let m = { i: -1, n: 0.6 };
  for (let i = 0; i < LADO * LADO; i++) { const [x, y] = centro(g, i); if (desvio(amostra(f, x, y, MEIA * g.k)) < 12) continue; const n = olha(f, x, y, g.k, v, [-1.5, 0, 1.5]); if (n > m.n) m = { i, n }; }
  return m.i;
}
/** Acha o console. A foto da janela já vem no lugar certo; um print recortado é procurado pelo ícone da Atziri, que nunca muda de casa. */
export function acha(f: Foto, ic: readonly IconeSala[]): Lugar | null {
  const g = inteira(f);
  if (confere(f, g, ic)) return g;
  // cópia pequena em cinza, para a procura ser ligeira
  const alvo = ic.find((q) => q.id === 'atziri')!.v, N = 12;
  for (const alt of TELAS) {
    const k = alt / 1080, p = (2 * MEIA * k) / N, l = Math.floor(f.l / p), a = Math.floor(f.a / p);
    if (l < N * 6 || a < N * 4) continue;
    const m = new Float32Array(l * a), r = Math.ceil(p);
    for (let j = 0; j < a; j++) for (let i = 0; i < l; i++) {
      let s = 0, n = 0;
      const x0 = Math.floor(i * p), y0 = Math.floor(j * p);
      for (let y = y0; y < Math.min(f.a, y0 + r); y++) for (let x = x0; x < Math.min(f.l, x0 + r); x++) { const q = (y * f.l + x) * 4; s += f.px[q] + f.px[q + 1] + f.px[q + 2]; n++; }
      m[j * l + i] = s / (3 * n);
    }
    const pts: [number, number][] = [];
    for (let i = 0; i < N * N; i++) if (alvo[i * 4]) pts.push([Math.floor(i / N) * l + (i % N), alvo[i * 4]]);
    const bons: { x: number; y: number; n: number }[] = [];
    for (let j = 0; j + N <= a; j++) for (let i = 0; i + N <= l; i++) {
      const o = j * l + i;
      let s = 0, q = 0, d = 0;
      for (const [e, w] of pts) { const v = m[o + e]; s += v; q += v * v; d += v * w; }
      const dp = q - (s * s) / pts.length;
      if (dp < 144 * 60) continue;
      bons.push({ x: (i + N / 2) * p, y: (j + N / 2) * p, n: (d * Math.SQRT2) / Math.sqrt(dp) });
    }
    bons.sort((x, y) => y.n - x.n);
    for (const b of bons.slice(0, 12)) {
      if (b.n < 0.45) break;
      let m1 = { x: b.x, y: b.y, n: -1 };
      for (const passo of [1.6, 0.5]) { const c = m1.n < 0 ? b : { ...m1 }; for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) { const x = c.x + dx * passo * k, y = c.y + dy * passo * k, n = olha(f, x, y, k, alvo); if (n > m1.n) m1 = { x, y, n }; } }
      const x = m1.x - 5 * MX * k, g2: Lugar = { k, x, y: m1.y - 3 * MY * k, esq: 0 };
      if (m1.n >= 0.8 && confere(f, g2, ic)) return { ...g2, esq: borda(f, g2, ic) };
    }
  }
  return null;
}
/** Num print recortado, quanto da esquerda ficou de fora: a coluna das cartas diz. */
function borda(f: Foto, g: Lugar, ic: readonly IconeSala[]): number {
  // numa tela 16:9 a borda é certa; nas outras, procura a coluna perto da esquerda do print
  const provas = [g.x - (960 - 0.5) * g.k, 0];
  let m = { e: provas[0], n: 0 };
  for (const e of provas) { const n = cartas(f, { ...g, esq: e }, ic).filter((c) => c.id).length; if (n > m.n) m = { e, n }; }
  return m.e;
}
function cartas(f: Foto, g: Lugar, ic: readonly IconeSala[]): { id: string; y: number }[] {
  const x = g.esq + CARTA.x * g.k, topo = g.y - Y0 * g.k;
  let melhor: { id: string; y: number }[] = [];
  // a coluna fica no meio da altura: com número par de cartas, elas andam meia carta
  for (let n = 1; n <= 8; n++) {
    const l: { id: string; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const y = topo + (CARTA.meio + (i - (n - 1) / 2) * CARTA.passo) * g.k, q = qual(f, x, y, g.k, ic);
      if (q?.id) { l.push({ id: q.id, y }); continue; }
      if (!moldura(f, x, y, g.k)) break;
      const p = chao(cor(f, x, y, 4 * g.k)) && !(q && q.n >= COM_CHAO) ? saidas(f, x, y, 18 * g.k, 15.4 * g.k, 2 * g.k) : 0;
      l.push({ id: p ? `path${p}` : '', y });
    }
    if (l.length === n && l.filter((q) => q.id).length > melhor.filter((q) => q.id).length) melhor = l;
  }
  return melhor;
}
/** O losango em volta de uma carta: em cada lado, um risco mais claro que o que há dentro e fora dele. */
function moldura(f: Foto, x: number, y: number, k: number): boolean {
  let n = 0;
  for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    const v = (d: number): number => { const p = (Math.round(y + sy * (24.5 + d * 0.86) * k) * f.l + Math.round(x + sx * (28.5 + d) * k)) * 4; return (f.px[p] + f.px[p + 1] + f.px[p + 2]) / 3 || 0; };
    const risco = Math.max(...[-3, -2, -1, 0, 1, 2, 3].map(v));
    if (risco > 28 && risco > 1.8 * ((v(-7) + v(-6)) / 2) && risco > 1.15 * ((v(7) + v(6)) / 2)) n++;
  }
  return n >= 3;
}

export function leTemplo(f: Foto, ic: readonly IconeSala[]): TemploLido | null {
  const g = acha(f, ic);
  if (!g) return null;
  const casas: Record<string, CasaTemplo> = {}, duvidas: string[] = [], arq = architect(f, g, ic);
  for (let i = 0; i < LADO * LADO; i++) {
    const [x, y] = centro(g, i), q = qual(f, x, y, g.k, ic), casa = nomeCasa(i);
    if (i === arq) casas[casa] = { s: 'architect' };
    else if (q?.id && q.id !== 'atziri') { const n = q.id === 'restrita' || q.id === 'vault' ? 1 : nivel(f, x, y, g.k); casas[casa] = n > 1 ? { s: q.id, n } : { s: q.id }; }
    else {
      const p = chao(cor(f, x, y, 4 * g.k)) ? saidas(f, x, y, 0.5 * MX * g.k, 0.5 * MY * g.k, 2 * g.k) : 0;
      if (q && q.n >= (p ? COM_CHAO : DESENHO)) duvidas.push(`a sala em ${casa}`);
      else if (p) casas[casa] = { s: 'path', p };
    }
  }
  const l = cartas(f, g, ic);
  l.forEach((c, i) => { if (!c.id) duvidas.push(`a ${i + 1}ª carta`); });
  return { lugar: g, casas, cartas: l, duvidas };
}
export const naTela = centro;
/** O mouse está em cima da coluna das cartas ou de uma casa ocupada, onde o jogo abre a descrição. */
export function tapado(t: TemploLido, x: number, y: number): boolean {
  const k = t.lugar.k;
  if (t.cartas.some((c) => Math.abs(x - t.lugar.esq - CARTA.x * k) / 52 + Math.abs(y - c.y) / 46 < k)) return true;
  return Object.keys(t.casas).some((c) => { const [a, b] = centro(t.lugar, indice(c)); return Math.abs(x - a) / MX + Math.abs(y - b) / MY < k; });
}
