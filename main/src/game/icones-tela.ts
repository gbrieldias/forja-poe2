// Quais suportes estão ligados em cada habilidade, pela foto do painel de Habilidades. O jogo não escreve o nome deles ali: só mostra o desenho.
// Cada desenho é comparado com uma amostra de 12 por 12 pontos da arte de cada gema (dados/icones-gemas.json, feita por ferramentas/icones-gemas.py).
// Só olha a imagem que recebe; quem tira a foto é o main.ts, uma por tecla.
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** Pontos em BGRA, linha por linha, como o Windows entrega. */
export interface Foto { l: number; a: number; px: Uint8Array }
/** Um encaixe com suporte. `op`: os que podem ser, do mais parecido em diante; `certo`: o desenho é um só, e se sobra dúvida é entre os graus dele. */
export interface Encaixe { op: string[]; certo: boolean; /** onde está na foto: canto e lado do quadrado */ onde: [number, number, number]; /** o que a foto mostra ali, para a Forja aprender com a resposta da pessoa */ amostra: string; /** encaixes com o mesmo número têm o mesmo desenho */ igual: number; /** a pessoa já disse qual é este desenho */ sabe?: string }
export type Vetor = Float32Array;
/** Um desenho que a pessoa já disse qual é. */
export interface Aprendido { en: string; v: Vetor }
interface Desenho { nomes: string[]; v: Vetor }
/** `vistos`: suportes cujo desenho no jogo já foi conferido numa foto. Em alguns a arte publicada é outra. */
export interface Icones { suportes: Desenho[]; habilidades: Desenho[]; vistos: Desenho[] }

const N = 12, LADO = N;
/** Medidas do painel numa tela de 1080 de altura. Ele fica sempre à esquerda, e o jogo o aumenta junto com a altura. */
const BASE = 1080, SKILL = { x: 122.5, meia: 20, de: 150, ate: 860 }, SUP = { x: [213.5, 293.5, 374.5, 454.5, 533.5], desce: 64.5, meia: 12 };
/** Abaixo disto o encaixe está vazio: o fundo dele é quase liso. */
const LISO = 9;
/** Quanto o melhor precisa parecer, a folga dele para o segundo, e até onde vai a lista de quem pode ser. */
const PARECE = 0.5, FOLGA = 0.08, PERTO = 0.12, COMBINA = 0.05;
/** A primeira habilidade precisa ser clara. As outras já têm lugar certo, e o aro da habilidade ligada esconde parte do desenho. */
const LINHA = 0.7, NA_LINHA = 0.45, PASSO = 148;
const DENTRO = Array.from({ length: N * N }, (_, i) => Math.hypot((i % N) - (N - 1) / 2, Math.floor(i / N) - (N - 1) / 2) < N * 0.48);

/** O suporte é comparado pelo contorno e pela cor, em 16 por 16: o jogo põe um brilho de vidro por cima do desenho, que muda o claro e o escuro, e quase não mexe nas bordas. */
const NS = 16, MEIA_S = 11;
const DENTRO_S = Array.from({ length: NS * NS }, (_, i) => Math.hypot((i % NS) - (NS - 1) / 2, Math.floor(i / NS) - (NS - 1) / 2) < NS * 0.48);
export function vetorSuporte(rgb: ArrayLike<number>): Vetor {
  const v = new Float32Array(NS * NS * 5), l = new Float32Array(NS * NS), em = (x: number, y: number): number => l[y * NS + x];
  for (let i = 0; i < NS * NS; i++) l[i] = (rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2]) / 3;
  let cor = 0, borda = 0;
  for (let i = 0; i < NS * NS; i++) {
    if (!DENTRO_S[i]) continue;
    const x = i % NS, y = Math.floor(i / NS), xa = Math.max(0, x - 1), xb = Math.min(NS - 1, x + 1), ya = Math.max(0, y - 1), yb = Math.min(NS - 1, y + 1);
    for (let k = 0; k < 3; k++) { const c = (v[i * 5 + k] = rgb[i * 3 + k] - l[i]); cor += c * c; }
    borda += (v[i * 5 + 3] = (em(xb, y) - em(xa, y)) / (xb - xa)) ** 2 + (v[i * 5 + 4] = (em(x, yb) - em(x, ya)) / (yb - ya)) ** 2;
  }
  const a = Math.sqrt(0.4) / (Math.sqrt(cor) || 1), b = Math.sqrt(0.6) / (Math.sqrt(borda) || 1);
  for (let i = 0; i < v.length; i++) v[i] *= i % 5 < 3 ? a : b;
  return v;
}

/** Metade da comparação é claro e escuro, metade é cor. Tirar a média e o tamanho faz o ícone apagado valer igual ao aceso. */
export function vetor(rgb: ArrayLike<number>, redondo: boolean): Vetor {
  const v = new Float32Array(N * N * 4), m = [0, 0, 0, 0];
  let q = 0;
  for (let i = 0; i < N * N; i++) {
    if (redondo && !DENTRO[i]) continue;
    const l = (rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2]) / 3;
    q++;
    [l, rgb[i * 3] - l, rgb[i * 3 + 1] - l, rgb[i * 3 + 2] - l].forEach((x, k) => { v[i * 4 + k] = x; m[k] += x; });
  }
  let claro = 0, cor = 0;
  for (let i = 0; i < N * N; i++) {
    if (redondo && !DENTRO[i]) continue;
    for (let k = 0; k < 4; k++) { const x = (v[i * 4 + k] -= m[k] / q); if (k) cor += x * x; else claro += x * x; }
  }
  const a = Math.SQRT1_2 / (Math.sqrt(claro) || 1), b = Math.SQRT1_2 / (Math.sqrt(cor) || 1);
  for (let i = 0; i < v.length; i++) v[i] *= i % 4 ? b : a;
  return v;
}
export const parecido = (a: Vetor, b: Vetor): number => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

/**
 * Dois encaixes da foto com o mesmo desenho dão quase 1, porque são a mesma imagem do jogo. Na foto usada para medir, o par diferente mais parecido deu 0,78.
 */
const MESMO = 0.92;
export const mesmoDesenho = (a: Vetor, b: Vetor): boolean => parecido(a, b) >= MESMO;
const emTexto = (o: Float32Array): string => Buffer.from(Uint8Array.from(o, (x) => Math.max(0, Math.min(255, Math.round(x))))).toString('base64');
export function vetorDe(amostra: string): Vetor | null { const b = Buffer.from(amostra, 'base64'); return b.length === N * N * 3 ? vetor(b, true) : null; }

export function abreIcones(dados: string): Icones {
  const d = JSON.parse(readFileSync(path.join(dados, 'icones-gemas.json'), 'utf8')) as Record<'suportes' | 'habilidades', [string[], string][]> & { vistos?: [string[], string][] };
  const f = (l: [string[], string][], redondo: boolean): Desenho[] => l.map(([nomes, b]) => ({ nomes, v: vetor(Buffer.from(b, 'base64'), redondo) }));
  return { suportes: d.suportes.map(([nomes, b]) => ({ nomes, v: vetorSuporte(Buffer.from(b, 'base64')) })), habilidades: f(d.habilidades, false), vistos: f(d.vistos ?? [], true) };
}

/** Cada ponto é uma média em volta do lugar dele, com o mesmo desfoque da amostra guardada: é o que perdoa um ícone fora do lugar por um pixel. */
const VOLTA = [-1.2, -0.6, 0, 0.6, 1.2].flatMap((x) => [-1.2, -0.6, 0, 0.6, 1.2].map((y) => ({ x, y, peso: Math.exp(-(x * x + y * y) / 0.72) }))), PESO = VOLTA.reduce((t, v) => t + v.peso, 0);
/** Um quadrado da foto em N por N pontos. */
export function amostra(f: Foto, cx: number, cy: number, meia: number, N = LADO): Float32Array {
  const o = new Float32Array(N * N * 3), p = (2 * meia) / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const w of VOLTA) {
    const x = cx - meia + (i + 0.5 + w.x) * p - 0.5, y = cy - meia + (j + 0.5 + w.y) * p - 0.5, m = w.peso / PESO;
    const x0 = Math.max(0, Math.min(f.l - 2, Math.floor(x))), y0 = Math.max(0, Math.min(f.a - 2, Math.floor(y))), dx = Math.max(0, Math.min(1, x - x0)), dy = Math.max(0, Math.min(1, y - y0));
    for (let c = 0; c < 3; c++) {
      const a = (y0 * f.l + x0) * 4 + 2 - c, b = a + f.l * 4;
      o[(j * N + i) * 3 + c] += m * ((f.px[a] * (1 - dx) + f.px[a + 4] * dx) * (1 - dy) + (f.px[b] * (1 - dx) + f.px[b + 4] * dx) * dy);
    }
  }
  return o;
}
export function desvio(o: Float32Array): number {
  let s = 0, q = 0, n = 0;
  for (let i = 0; i < N * N; i++) if (DENTRO[i]) { const l = (o[i * 3] + o[i * 3 + 1] + o[i * 3 + 2]) / 3; s += l; q += l * l; n++; }
  return Math.sqrt(Math.max(0, q / n - (s / n) ** 2));
}

/**
 * `nomes`: as habilidades que a leitura do texto achou na tela. `serve`: se um suporte combina com ela, quando se sabe.
 * Habilidade que não foi achada no painel, ou cuja linha de suportes está cortada pela rolagem, fica fora do resultado.
 */
export function leSuportes(f: Foto, ic: Icones, nomes: string[], serve: (en: string) => ReadonlySet<string> | null = () => null, aprendidos: Aprendido[] = []): Map<string, Encaixe[]> {
  const q = f.a / BASE, r = new Map<string, Encaixe[]>(), linhas: { y: number; v: Vetor }[] = [];
  for (let y = SKILL.de * q; y < SKILL.ate * q; y++) linhas.push({ y, v: vetor(amostra(f, SKILL.x * q, y, SKILL.meia * q), false) });
  // a habilidade mais fácil de reconhecer diz onde as linhas estão; as outras só podem estar a um número inteiro de linhas dela
  const notas = nomes.flatMap((en) => { const d = ic.habilidades.find((x) => x.nomes.includes(en)); return d ? linhas.map((l) => ({ en, y: l.y, n: parecido(l.v, d.v) })) : []; }).sort((a, b) => b.n - a.n);
  const guia = notas[0], passo = PASSO * q, usadas: number[] = [], vistos: Vetor[] = [];
  if (!guia || guia.n < LINHA) return r;
  for (const { en, y, n } of notas) {
    const k = Math.round((y - guia.y) / passo);
    if (n < NA_LINHA || r.has(en) || usadas.includes(k) || Math.abs(y - guia.y - k * passo) > 3 * q) continue;
    usadas.push(k);
    if (y + (SUP.desce + 24) * q > SKILL.ate * q) continue;
    const cabe = serve(en), l: Encaixe[] = [];
    for (const x of SUP.x) {
      if (desvio(amostra(f, x * q, y + SUP.desce * q, SUP.meia * q)) < LISO) continue;
      const v: Vetor[] = [];
      for (const dx of [-1, 0, 1]) for (const dy of [-2, -1, 0, 1, 2]) v.push(vetor(amostra(f, (x + dx) * q, y + (SUP.desce + dy) * q, SUP.meia * q), true));
      const centro = amostra(f, x * q, y + SUP.desce * q, SUP.meia * q), onde: Encaixe['onde'] = [Math.round((x - 16) * q), Math.round(y + (SUP.desce - 16) * q), Math.round(32 * q)];
      let igual = vistos.findIndex((z) => v.some((w) => mesmoDesenho(w, z)));
      if (igual < 0) igual = vistos.push(vetor(centro, true)) - 1;
      const foto = { onde, amostra: emTexto(centro), igual };
      // o que a pessoa já respondeu vale mais do que a comparação com a arte
      const sei = aprendidos.map((z) => ({ en: z.en, n: Math.max(...v.map((w) => parecido(w, z.v))) })).sort((a, b) => b.n - a.n)[0];
      if (sei?.n >= MESMO) { l.push({ op: ic.suportes.find((z) => z.nomes.includes(sei.en))?.nomes ?? [sei.en], certo: true, sabe: sei.en, ...foto }); continue; }
      // o desenho conferido no jogo dispensa a comparação com a arte; o grau é o que combina com a habilidade
      const graus = (nomes: string[]): string[] => { const k = cabe?.size ? nomes.filter((z) => cabe.has(z)) : []; return k.length ? k : nomes; };
      const visto = ic.vistos.map((z) => ({ nomes: z.nomes, n: Math.max(...v.map((w) => parecido(w, z.v))) })).sort((a, b) => b.n - a.n)[0];
      if (visto?.n >= MESMO) { l.push({ op: graus(ic.suportes.find((z) => z.nomes.includes(visto.nomes[0]))?.nomes ?? visto.nomes), certo: true, ...foto }); continue; }
      const vs: Vetor[] = [];
      for (const dx of [-1.5, -0.75, 0, 0.75, 1.5]) for (const dy of [-2, -1, 0, 1, 2]) vs.push(vetorSuporte(amostra(f, (x + dx) * q, y + (SUP.desce + dy) * q, MEIA_S * q, NS)));
      // combinar com a habilidade só desempata: quem manda é o que o jogo mostra, e o Path of Building não conhece todas as combinações
      const l1 = ic.suportes.map((z) => ({ nomes: graus(z.nomes), n: Math.max(...vs.map((w) => parecido(w, z.v))) + (cabe?.size && z.nomes.some((k) => cabe.has(k)) ? COMBINA : 0) })).sort((a, b) => b.n - a.n);
      const certo = l1[0].n >= PARECE && l1[0].n - (l1[1]?.n ?? 0) >= FOLGA;
      l.push({ op: certo ? l1[0].nomes : l1.filter((z) => z.n >= l1[0].n - PERTO).slice(0, 6).flatMap((z) => z.nomes), certo, ...foto });
    }
    r.set(en, l);
  }
  return r;
}
