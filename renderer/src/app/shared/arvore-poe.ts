// A árvore de passivas com a cara da do jogo: ícones, molduras, desenhos dos grupos, anel do centro e a ascendência dentro dele.
// As imagens são as que o Path of Building publica, baixadas quando a árvore abre (main/src/imagens/arvore.ts). Sem elas, a tela usa o desenho simples de desenho-arvore.ts.
// Tamanhos, em unidades da árvore, iguais aos do Path of Building (PassiveTree.lua, GetNodeTargetSize): metade do lado.
import type { DadosArvore, Fase, NoArvore, Passivas } from '../../../../shared/tipos';
import { CORES, monta, type Cenario, type EstadoNo, type Vista } from './desenho-arvore';

interface Indice {
  /** ponto: número na folha de 64, ou 1000 mais o número na de 128 */
  icone: Record<string, number>;
  efeito: Record<string, number>;
  /** desenho no meio de um grupo: [x, y, desenho, ponto] */
  fundo: [number, number, number, number][];
  /** só aparece depois de marcar estes pontos (Oracle, por exemplo) */
  trava: Record<string, number[]>;
  asc: Record<string, [number, number, string]>;
  joias: Record<string, number>;
  /** peça: [arquivo, camada] e, quando é só um pedaço, [x, y, largura, altura] */
  folhas: Record<string, { lado: number; pecas: [string, number, number?, number?, number?, number?][] }>;
}
const pegador = (baixa: boolean) => async (nome: string): Promise<ArrayBuffer> => { const r = await fetch(`${RAIZ}${nome}${baixa ? '' : '?guardada'}`); if (!r.ok) throw new Error(nome); return r.arrayBuffer(); };
/** A mesma folha em tamanhos cada vez menores: de longe, reduzir de uma vez só deixaria os desenhos serrilhados. */
export interface Folha { lado: number; niveis: CanvasImageSource[] }
const RAIZ = '/arte-arvore/', POR_LINHA = 16;
/** Peças ainda comprimidas (BC1 e BC7): quem abre é a placa de vídeo, que também junta todas numa folha só. */
class Placa {
  private readonly tela = new OffscreenCanvas(16, 16);
  private readonly g: WebGLRenderingContext;
  private readonly formatos: Record<number, number>;
  constructor() {
    const g = this.tela.getContext('webgl', { antialias: false, depth: false }), bc1 = g?.getExtension('WEBGL_compressed_texture_s3tc'), bc7 = g?.getExtension('EXT_texture_compression_bptc') as { COMPRESSED_RGBA_BPTC_UNORM_EXT: number } | null | undefined;
    if (!g || !bc1 || !bc7) throw new Error('A placa de vídeo não abre estas imagens.');
    this.g = g; this.formatos = { 71: bc1.COMPRESSED_RGBA_S3TC_DXT1_EXT, 98: bc7.COMPRESSED_RGBA_BPTC_UNORM_EXT };
    const parte = (tipo: number, t: string) => { const s = g.createShader(tipo)!; g.shaderSource(s, t); g.compileShader(s); return s; }, p = g.createProgram()!;
    g.attachShader(p, parte(g.VERTEX_SHADER, 'attribute vec2 q; uniform vec4 corte; varying vec2 u; void main() { u = corte.xy + q * corte.zw; gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.); }'));
    g.attachShader(p, parte(g.FRAGMENT_SHADER, 'precision highp float; uniform sampler2D t; varying vec2 u; void main() { vec4 c = texture2D(t, u); gl_FragColor = vec4(c.rgb * c.a, c.a); }'));
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'q'); g.linkProgram(p); g.useProgram(p); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.corte = g.getUniformLocation(p, 'corte')!;
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
  }
  private readonly corte: WebGLUniformLocation;
  junta(b: ArrayBuffer, f: Indice['folhas'][string]): ImageBitmap {
    const g = this.g, n = f.pecas.length, v = new DataView(b);
    this.tela.width = Math.min(n, POR_LINHA) * f.lado; this.tela.height = Math.ceil(n / POR_LINHA) * f.lado;
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    let o = 0;
    for (const [i, [, , x = 0, y = 0, cl, ca]] of f.pecas.entries()) {
      const [l, a, fmt, tam] = [0, 4, 8, 12].map((k) => v.getUint32(o + k, true));
      g.compressedTexImage2D(g.TEXTURE_2D, 0, this.formatos[fmt], l, a, 0, new Uint8Array(b, o + 16, tam));
      o += 16 + tam;
      g.uniform4f(this.corte, x / l, y / a, (cl ?? l) / l, (ca ?? a) / a);
      // a tela da placa conta as linhas de baixo para cima
      g.viewport((i % POR_LINHA) * f.lado, this.tela.height - (Math.floor(i / POR_LINHA) + 1) * f.lado, f.lado, f.lado);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }
    const e = g.getError();
    if (e) throw new Error(`A placa de vídeo recusou a imagem (${e}).`);
    return this.tela.transferToImageBitmap();
  }
  fecha(): void { this.g.getExtension('WEBGL_lose_context')?.loseContext(); }
}
const larg = (i: CanvasImageSource): [number, number] => [(i as ImageBitmap).width, (i as ImageBitmap).height];
export function menores(i: CanvasImageSource, lado: number, escura = false): Folha {
  const niveis: CanvasImageSource[] = [];
  let antes = i;
  for (let l = lado; l >= 8; l /= 2) {
    if (l === lado && !escura) { niveis.push(i); continue; }
    const [w, h] = larg(i), c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = Math.round((w * l) / lado); c.height = Math.round((h * l) / lado);
    g.imageSmoothingQuality = 'high'; g.drawImage(antes, 0, 0, c.width, c.height);
    if (escura && l === lado) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#808080'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(antes, 0, 0, c.width, c.height); }
    niveis.push(c); antes = c;
  }
  return { lado, niveis };
}
type Nome = 'i64' | 'e64' | 'i128' | 'e128' | 'molduras' | 'asc' | 'abissal' | 'joias' | 'desenhos' | 'anel' | 'aceso';
export class ArteArvore {
  private readonly classes = new Map<string, Folha | null>();
  private constructor(readonly d: Indice, readonly f: Record<Nome, Folha>, private readonly pega: (nome: string) => Promise<ArrayBuffer>, private readonly veio: () => void) {}
  /** `baixa`: pode buscar o que falta; sem isso, só o que já está no PC. Sem as imagens, devolve nulo e vale o desenho simples. */
  static async abre(baixa: boolean, veio: () => void): Promise<ArteArvore | null> {
    let placa: Placa | null = null;
    try {
      const r = await fetch(RAIZ + 'indice');
      if (!r.ok) return null;
      const d = (await r.json()) as Indice, p = (placa = new Placa()), pega = pegador(baixa), nomes = ['icones-64', 'icones-128', 'molduras', 'molduras-asc', 'molduras-abissal', 'joias', 'desenhos', 'anel', 'anel-aceso'] as const;
      const [i64, i128, mol, asc, abissal, joias, des, anel, aceso] = (await Promise.all(nomes.map(pega))).map((b, i) => p.junta(b, d.folhas[nomes[i]]));
      return new ArteArvore(d, { i64: menores(i64, 64), e64: menores(i64, 64, true), i128: menores(i128, 128), e128: menores(i128, 128, true), molduras: menores(mol, 160), asc: menores(asc, 160), abissal: menores(abissal, 160), joias: menores(joias, 128), desenhos: menores(des, 256), anel: menores(anel, 1600), aceso: menores(aceso, 1600) }, pega, veio);
    } catch { return null; } finally { placa?.fecha(); }
  }
  /** O quadro da classe ou da ascendência. Só o que aparece é aberto. */
  classe(nome: string): Folha | null {
    const tem = this.classes.get(nome);
    if (tem !== undefined) return tem;
    this.classes.set(nome, null);
    const f = 'classe-' + nome.replaceAll(' ', '-');
    void this.pega(f).then((b) => { const p = new Placa(); try { this.classes.set(nome, menores(p.junta(b, this.d.folhas[f]), 1500)); } finally { p.fecha(); } this.veio(); }).catch(() => undefined);
    return null;
  }
}

export interface CenarioPoe extends Cenario { base: Cenario; classe: string; quadro: string; giro: number | null; conj: Map<number, 1 | 2 | 3>; joia: Map<number, string>; solta: Set<number>; temRef: boolean; temMinha: boolean }
/** Como no jogo: a ascendência escolhida fica dentro do anel do centro, e as outras não aparecem. */
export function montaPoe(arv: DadosArvore, arte: ArteArvore, minha: Fase | null, ref: Fase | null, outras: Fase[], set3: number[] = []): CenarioPoe {
  const base = monta(arv, minha, ref, outras, false), p: Passivas | null | undefined = ref?.passivas ?? minha?.passivas, c = arv.classes.find((x) => x.id === p?.classe), asc = p && c ? c.asc[p.asc - 1] : undefined, no = asc && arte.d.asc[asc.id], [dx, dy] = no ?? [0, 0];
  // encaixes que só existem com a joia Voices: aparecem quando estão em uso
  const visto = (n: NoArvore): boolean => { const t = n.n === 'Sinister Jewel Socket' ? [-1] : arte.d.trava[n.i]; return !t || base.est.has(n.i) || t.every((i) => base.est.has(i)); };
  const nos = arv.nos.flatMap((n) => (n.a ? (n.a === asc?.id ? [{ ...n, x: n.x - dx, y: n.y - dy }] : []) : visto(n) ? [n] : [])), por = new Map(nos.map((n) => [n.i, n]));
  const ligacoes = arv.ligacoes.flatMap((l) => { const a = por.get(l[0]); return !a || !por.has(l[1]) ? [] : a.a && l.length > 2 ? [[l[0], l[1], l[2] - dx, l[3] - dy, ...l.slice(4)]] : [l]; });
  const ini = c?.inicio != null ? por.get(c.inicio) : null, conj = new Map<number, 1 | 2 | 3>(), joia = new Map<number, string>();
  const m = minha?.passivas ?? ref?.passivas;
  for (const n of m?.set1 ?? []) conj.set(n, 1);
  for (const n of m?.set2 ?? []) conj.set(n, 2);
  for (const n of set3) conj.set(n, 3);
  for (const j of m?.joias ?? []) joia.set(j.no, [j.nome, j.base].find((x) => x && x.toLowerCase() in arte.d.joias)?.toLowerCase() ?? '');
  const est = new Map([...base.est].filter(([i]) => por.has(i)));
  // dá para pegar agora: encosta em algo que a pessoa já tem
  const tem = (i: number) => { const e = est.get(i); return e === 'igual' || e === 'sobra' || i === ini?.i; }, solta = new Set<number>();
  for (const l of ligacoes) { if (tem(l[0]) && !tem(l[1])) solta.add(l[1]); if (tem(l[1]) && !tem(l[0])) solta.add(l[0]); }
  return { arv: { ...arv, nos, ligacoes }, por, est, asc: null, tudo: true, origem: ini ?? null, base, classe: c?.nome ?? '', quadro: asc?.nome ?? c?.nome ?? '', giro: ini ? Math.PI / 2 + Math.atan2(ini.y, ini.x) : null, conj, joia, solta, temRef: !!ref?.passivas, temMinha: !!minha?.passivas };
}

const TAM = { comum: [37, 54], atributo: [37, 54], notavel: [54, 80], chave: [82, 120], joia: [76, 76], inicio: [0, 0], asc: [0, 50] } as const, TAM_ASC = { comum: [37, 80], notavel: [54, 100] } as const;
const MOLDURA = { comum: 0, atributo: 0, notavel: 3, chave: 6, joia: 9 } as const;
/** Pontos de conjunto de armas, nas cores que o Path of Building usa. */
export const CORES_CONJUNTO = { 1: '#dd4b3e', 2: '#3fbf4f', 3: '#4f8fe8' } as const;
/** Linha do jogo, de fora para dentro: [largura, cor], medidas nas imagens de ligação dele. */
export const LINHA: Record<'solta' | 'pega' | 'solta-asc' | 'pega-asc', [number, string][]> = {
  solta: [[11, '#5e5846'], [7, '#0b0a04'], [4, '#2c200e']],
  pega: [[29, 'rgb(120 98 56 / .22)'], [21, 'rgb(159 129 74 / .55)'], [13, '#8e5d24'], [11, '#ffd784'], [7, '#5f4509'], [5, '#f3e4b8'], [2.4, '#fff']],
  'solta-asc': [[29, 'rgb(41 41 41 / .3)'], [17, '#101010'], [11, '#050504'], [5, '#2a261d']],
  'pega-asc': [[29, 'rgb(84 72 48 / .4)'], [17, '#4f3822'], [13, '#6b5431'], [9, '#a48b4e'], [5, '#eae8a9']],
};
export function pintaPoe(g: CanvasRenderingContext2D, c: CenarioPoe, v: Vista, arte: ArteArvore, o: { compara: boolean; acha?: Set<number>; sobre?: number | null }): void {
  g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  g.globalAlpha = 1;
  g.fillStyle = '#080c11'; g.fillRect(0, 0, v.l, v.a);
  g.imageSmoothingQuality = 'medium';
  const X = (x: number) => v.x + x * v.u, Y = (y: number) => v.y + y * v.u, f = arte.f;
  const fora = (x: number, y: number, r: number) => { const a = X(x), b = Y(y), k = r * v.u; return a < -k || b < -k || a > v.l + k || b > v.a + k; };
  /** `n`: qual peça da folha; `r`: metade do lado, em unidades da árvore */
  const poe = (q: Folha, n: number, x: number, y: number, r: number, inteira = false): void => {
    const k = r * v.u, d = k * 2 * v.dpr;
    let i = 0;
    while (i < q.niveis.length - 1 && q.lado / 2 ** (i + 1) >= d) i++;
    const img = q.niveis[i], l = q.lado / 2 ** i;
    if (inteira) g.drawImage(img, X(x) - k, Y(y) - k, k * 2, k * 2); else g.drawImage(img, (n % 16) * l, Math.floor(n / 16) * l, l, l, X(x) - k, Y(y) - k, k * 2, k * 2);
  };
  const compara = o.compara && c.temRef && c.temMinha;
  // fora da comparação, o que a pessoa não tem é só um ponto solto, como no jogo
  const estado = (i: number): EstadoNo => { const e = c.est.get(i) ?? 'nada'; return compara || !c.temRef ? e : e === 'igual' || e === (c.temMinha ? 'sobra' : 'falta') ? 'igual' : 'nada'; };
  const minha = (e: EstadoNo) => e === 'igual' || e === 'sobra';

  // ---------- centro ----------
  if (!fora(0, 0, 2000)) {
    const q = c.quadro ? arte.classe(c.quadro) : null;
    if (q) poe(q, 0, 0, 0, 1500, true);
    if (c.giro != null) { g.save(); g.translate(X(0), Y(0)); g.rotate(c.giro); g.translate(-X(0), -Y(0)); poe(f.aceso, 0, 0, 0, 2000, true); g.restore(); }
    poe(f.anel, 0, 0, 0, 2000, true);
  }
  // ---------- desenhos dos grupos ----------
  g.globalAlpha = 0.15;
  for (const [x, y, n, i] of arte.d.fundo) if (!fora(x, y, 380) && (arte.d.trava[i]?.every((k) => c.est.has(k)) ?? true)) poe(f.desenhos, n, x, y, 380);
  for (const n of c.arv.nos) { const d = arte.d.efeito[n.i]; if (d == null || fora(n.x, n.y, 380)) continue; g.globalAlpha = minha(estado(n.i)) ? 1 : 0.15; poe(f.desenhos, d, n.x, n.y, 380); }
  g.globalAlpha = 1;

  // ---------- ligações ----------
  g.lineCap = 'butt';
  const tracos = new Map<string, Path2D>();
  for (const l of c.arv.ligacoes) {
    const a = c.por.get(l[0])!, b = c.por.get(l[1])!;
    if (l.length > 2 ? fora(l[2], l[3], l[4] + 30) : fora((a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, a.y - b.y) / 2 + 30)) continue;
    const ea = estado(a.i), eb = estado(b.i), x = a.t === 'inicio' ? eb : ea, y = b.t === 'inicio' ? ea : eb, s = a.a ? '-asc' : '';
    const e = x === 'nada' || y === 'nada' ? 'solta' : minha(x) && minha(y) ? (x === 'sobra' && y === 'sobra' ? 'sobra' : 'pega') : x === 'falta' || y === 'falta' ? 'falta' : x === 'futura' || y === 'futura' ? 'futura' : 'outra';
    // o que o guia ainda pede e o que ele não usa: a linha do jogo com a cor da legenda por cima
    const q = e === 'solta' || e === 'pega' ? e + s : e === 'sobra' ? `pega${s} ${e}` : `solta${s} ${e}`, w = compara ? 0 : c.conj.get(a.i) && c.conj.get(a.i) === c.conj.get(b.i) ? c.conj.get(a.i) : 0, k = e === 'pega' && w ? `${q} w${w}` : q;
    let p = tracos.get(k);
    if (!p) tracos.set(k, (p = new Path2D()));
    if (l.length > 2) { p.moveTo(X(l[2]) + Math.cos(l[5]) * l[4] * v.u, Y(l[3]) + Math.sin(l[5]) * l[4] * v.u); p.arc(X(l[2]), Y(l[3]), l[4] * v.u, l[5], l[6], !!l[7]); } else { p.moveTo(X(a.x), Y(a.y)); p.lineTo(X(b.x), Y(b.y)); }
  }
  for (const [k, p] of [...tracos].sort((a, b) => ordem(a[0]) - ordem(b[0]))) {
    const [tipo, cor] = k.split(' ') as [keyof typeof LINHA, string?], pega = tipo.startsWith('pega');
    // de longe as camadas não se distinguem: fica uma só, visível
    if (29 * v.u < 2.5) { g.strokeStyle = pega ? '#ffd784' : '#4a4536'; g.lineWidth = pega ? 1.5 : 0.8; g.stroke(p); }
    else for (const [w, c2] of LINHA[tipo]) if (w * v.u > 0.6 || w === LINHA[tipo][0][0]) { g.strokeStyle = c2; g.lineWidth = Math.max(0.6, w * v.u); g.stroke(p); }
    if (cor) { g.strokeStyle = cor.startsWith('w') ? CORES_CONJUNTO[+cor[1] as 1] : CORES[cor as 'falta']; g.lineWidth = Math.max(1.6, 7 * v.u); g.stroke(p); }
  }

  // ---------- pontos ----------
  const argola = (n: NoArvore, r: number, cor: string, w: number) => { g.beginPath(); g.arc(X(n.x), Y(n.y), r, 0, Math.PI * 2); g.strokeStyle = cor; g.lineWidth = w; g.stroke(); };
  for (const n of c.arv.nos) {
    if (n.t === 'inicio') continue;
    const [ri, rm] = n.a && n.t in TAM_ASC ? TAM_ASC[n.t as 'comum'] : TAM[n.t];
    if (fora(n.x, n.y, rm + 40)) continue;
    const e = estado(n.i), sob = o.sobre === n.i, acesa = minha(e) || sob, nivel = acesa ? 2 : c.solta.has(n.i) ? 1 : 0;
    if (n.t === 'asc') { poe(f.molduras, 12, n.x, n.y, rm); continue; }
    const ic = arte.d.icone[n.i];
    if (ic != null) poe(ic < 1000 ? (acesa ? f.i64 : f.e64) : acesa ? f.i128 : f.e128, ic % 1000, n.x, n.y, ri);
    if (n.a && n.t !== 'joia') poe(n.a === 'Abyssal Lich' ? f.abissal : f.asc, (n.t === 'notavel' ? 3 : 0) + nivel, n.x, n.y, rm); else poe(f.molduras, MOLDURA[n.t as 'comum'] + nivel, n.x, n.y, rm);
    if (n.t === 'joia' && minha(e)) { const j = arte.d.joias[c.joia.get(n.i) ?? '']; if (j != null) poe(f.joias, j, n.x, n.y, rm); }
    const r = rm * v.u * (n.a ? 0.72 : 0.96);
    if (compara && e !== 'nada' && e !== 'igual') argola(n, Math.max(2, r + 5 * v.u), CORES[e], Math.max(1.6, 9 * v.u));
    else if (!compara && c.conj.has(n.i) && e === 'igual') argola(n, Math.max(2, r + 3 * v.u), CORES_CONJUNTO[c.conj.get(n.i)!], Math.max(1.2, 6 * v.u));
    if (o.acha?.has(n.i)) argola(n, Math.max(6, r + 12 * v.u), '#ff3b30', Math.max(2, 8 * v.u));
  }
}
const ordem = (k: string): number => (k.startsWith('solta') ? 0 : 2) + (k.includes(' ') ? 1 : 0);
