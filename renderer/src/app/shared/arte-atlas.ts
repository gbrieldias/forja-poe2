// A árvore do Atlas com a cara da do jogo: ícones, molduras, medalhões e o desenho de cada liga. As imagens são baixadas quando a tela abre (main/src/imagens/atlas.ts).
// Enquanto uma imagem não chega, ou com as imagens desligadas, vale o desenho simples.
import type { NoAtlas } from '../../../../shared/tipos';
import { menores, type Folha } from './arvore-poe';

const MOLDURA = ['comum', 'notavel', 'chave'] as const;
/** Metade do lado, em unidades da árvore: um ponto da imagem do jogo vale uma unidade. */
const LADO = { moldura: [55, 75, 110], icone: [39, 53, 72], inicio: 118, fundo: 1000 } as const;
/** O desenho da liga fica nesta distância acima do começo da árvore; o de Expedition, no centro. */
const SOBE: Record<string, number> = { Delirium: 730, Abyss: 650, Incursion: 650, Breach: 710, Ritual: 750, Expedition: 0 };
/** fechado, dá para pegar, pego */
export type EstadoAtlas = 0 | 1 | 2;

export class ArteAtlas {
  private readonly peca = new Map<string, Folha | null>();
  /** `veio`: chegou mais uma imagem, é hora de pintar de novo. */
  constructor(private readonly veio: () => void, private readonly ligada: () => boolean) {}
  private folha(nome: string, jeito: '' | 'aceso' | 'escuro' = ''): Folha | null {
    const k = nome + jeito, tem = this.peca.get(k);
    if (tem !== undefined) return tem;
    if (!this.ligada()) return null;
    this.peca.set(k, null);
    const i = new Image();
    i.onload = () => { this.peca.set(k, menores(jeito ? redondo(i) : i, jeito ? 176 : i.naturalWidth, jeito === 'escuro')); this.veio(); };
    i.src = `forja://app/arte-jogo/atlas?n=${nome}`;
    return null;
  }
  private poe(g: CanvasRenderingContext2D, f: Folha, x: number, y: number, meio: number, escala: number): void {
    let i = 0;
    while (i < f.niveis.length - 1 && f.lado / 2 ** (i + 1) >= meio * 2 * escala) i++;
    const m = f.niveis[i] as HTMLCanvasElement | HTMLImageElement, a = (meio * m.height) / m.width;
    g.drawImage(m, x - meio, y - a, meio * 2, a * 2);
  }
  /** O desenho apagado atrás da árvore de uma liga. */
  fundo(g: CanvasRenderingContext2D, n: NoAtlas, escala: number): void {
    const sobe = SOBE[n.grupo], f = sobe === undefined ? null : this.folha('fundo-' + n.grupo);
    if (f) this.poe(g, f, n.x, n.y - sobe, LADO.fundo, escala);
  }
  /** O medalhão de onde a árvore sai. Devolve falso se a imagem ainda não está aqui. */
  inicio(g: CanvasRenderingContext2D, n: NoAtlas, escala: number): boolean {
    const f = this.folha('inicio-' + n.grupo);
    if (f) this.poe(g, f, n.x, n.y, LADO.inicio * (n.grupo === 'Main' ? 1.9 : 1), escala);
    return !!f;
  }
  no(g: CanvasRenderingContext2D, n: NoAtlas, e: EstadoAtlas, escala: number): boolean {
    const m = this.folha(`${MOLDURA[n.t]}-${e}`), i = this.folha(String(n.g), e === 2 ? 'aceso' : 'escuro');
    if (!m) return false;
    if (i) this.poe(g, i, n.x, n.y, LADO.icone[n.t], escala); else { g.beginPath(); g.arc(n.x, n.y, LADO.icone[n.t], 0, 7); g.fillStyle = '#0d0f13'; g.fill(); }
    this.poe(g, m, n.x, n.y, LADO.moldura[n.t], escala);
    return true;
  }
}
/** O ícone vem quadrado, e o vão da moldura é redondo. */
function redondo(i: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 176;
  g.beginPath(); g.arc(88, 88, 87, 0, 7); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 176, 176);
  return c;
}
