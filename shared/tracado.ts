// Onde cada marca da rota fica: contas de desenho, sem tela, para valer igual no jogo e na Forja e ter teste.
// Tudo na unidade da foto. `k` é o tamanho das marcas: 1 numa janela de 1080 de altura, 2 em 2160.
import type { FotoAtlas } from './atlas-rota';
import type { Plano, Rota } from './navegador';
import type { VistaNav } from './estrategias';

export type Ponto = [number, number];
export const escala = (f: FotoAtlas, vezes = 1): number => (f.a / 1080) * vezes;
/** Com o Atlas afastado os mapas ficam juntos: marca do tamanho de sempre taparia o vizinho. Afastar diminui, aproximar quase não aumenta. */
export const ajuste = (f: FotoAtlas): number => Math.max(0.72, Math.min(1.12, f.zoom || 1));
const dist = (a: Ponto, b: Ponto): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const comprimento = (l: Ponto[]): number => l.reduce((s, p, i) => (i ? s + dist(p, l[i - 1]) : 0), 0);

/** Ponto a uma distância do começo, com a direção de quem anda. */
export function anda(l: Ponto[], d: number): { p: Ponto; ang: number } {
  let falta = Math.max(0, d);
  for (let i = 1; i < l.length; i++) {
    const t = dist(l[i - 1], l[i]), ang = Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]);
    if (falta <= t || i === l.length - 1) { const q = t ? Math.min(1, falta / t) : 0; return { p: [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * q, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * q], ang }; }
    falta -= t;
  }
  return { p: l[0] ?? [0, 0], ang: 0 };
}
/** Tira uma ponta de cada lado, para a linha não passar por cima do mapa. Trecho curto demais fica só com o meio. */
export function apara(l: Ponto[], de: number, ate: number): Ponto[] {
  const t = comprimento(l);
  if (l.length < 2 || t < 1) return l;
  const s = Math.min(1, (t * 0.8) / (de + ate)), a = de * s, b = t - ate * s, o: Ponto[] = [anda(l, a).p];
  let soma = 0;
  for (let i = 1; i < l.length; i++) { soma += dist(l[i - 1], l[i]); if (soma > a && soma < b) o.push(l[i]); }
  o.push(anda(l, b).p);
  return o;
}
const n = (v: number): string => String(Math.round(v * 10) / 10);
/** A linha lida vem em pedaços retos. Cada quina vira uma curva que passa pelo meio dos pedaços: nunca sai para longe do que foi lido. */
export function curva(l: Ponto[]): string {
  if (l.length < 2) return '';
  let d = `M${n(l[0][0])} ${n(l[0][1])}`;
  for (let i = 1; i < l.length - 1; i++) { const fim = i === l.length - 2, m: Ponto = fim ? l[i + 1] : [(l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2]; d += `Q${n(l[i][0])} ${n(l[i][1])} ${n(m[0])} ${n(m[1])}`; }
  return l.length === 2 ? d + `L${n(l[1][0])} ${n(l[1][1])}` : d;
}
/** As pontinhas que dizem o sentido: uma no meio do trecho curto, mais nos compridos. */
export function sentido(l: Ponto[], cada: number): { x: number; y: number; ang: number }[] {
  const t = comprimento(l), q = Math.max(1, Math.min(4, Math.round(t / cada)));
  return t < cada * 0.35 ? [] : Array.from({ length: q }, (_, i) => { const a = anda(l, (t * (i + 0.5)) / q); return { x: a.p[0], y: a.p[1], ang: (a.ang * 180) / Math.PI }; });
}

interface Caixa { x: number; y: number; l: number; a: number }
const cruza = (a: Caixa, b: Caixa): number => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.a, b.y + b.a) - Math.max(a.y, b.y));
const fora = (c: Caixa, f: FotoAtlas, m: number): number => c.l * c.a - cruza(c, { x: m, y: m, l: f.l - 2 * m, a: f.a - 2 * m });
/** O mapa e os ícones dele, que ficam logo acima. É o que nenhuma marca deve tapar. */
export function corpo(f: FotoAtlas, i: number): Caixa { const q = f.nos[i], z = (f.zoom || 1) * (f.a / 1080), r = 13 * z, topo = q.icones.length ? 42 * z : r, larga = Math.max(r, q.icones.length * 14 * z); return { x: q.x - larga, y: q.y - topo, l: larga * 2, a: topo + r }; }
export type Lado = 'cima' | 'direita' | 'esquerda' | 'baixo';
const GIRO: Record<Lado, number> = { cima: 0, direita: 90, baixo: 180, esquerda: 270 };
/** A seta fica do lado em que tapa menos. Em cima é o lugar de costume; só sai de lá se houver motivo. `evita`: linhas da rota e o quadro. */
export function lugarSeta(f: FotoAtlas, i: number, k: number, evita: Caixa[] = []): { lado: Lado; x: number; y: number; giro: number } {
  const c = corpo(f, i), q = f.nos[i], alto = 54 * k, larga = 30 * k, folga = 15 * k, perto = f.nos.flatMap((o, j) => (j !== i && Math.hypot(o.x - q.x, o.y - q.y) < 200 * k ? [corpo(f, j)] : []));
  const ponta: Record<Lado, Ponto> = { cima: [q.x, c.y - folga], direita: [c.x + c.l + folga, q.y], baixo: [q.x, c.y + c.a + folga], esquerda: [c.x - folga, q.y] };
  const caixa = (l: Lado): Caixa => { const [x, y] = ponta[l]; return l === 'cima' ? { x: x - larga / 2, y: y - alto, l: larga, a: alto } : l === 'baixo' ? { x: x - larga / 2, y, l: larga, a: alto } : l === 'direita' ? { x, y: y - larga / 2, l: alto, a: larga } : { x: x - alto, y: y - larga / 2, l: alto, a: larga }; };
  const area = larga * alto, nota = (l: Lado, gosto: number): number => { const b = caixa(l); return gosto + (fora(b, f, 6 * k) * 6 + perto.reduce((s, o) => s + cruza(b, o), 0) * 2 + evita.reduce((s, o) => s + cruza(b, o), 0) * 1.5) / area; };
  const lado = (['cima', 'direita', 'esquerda', 'baixo'] as Lado[]).map((l, g) => ({ l, n: nota(l, g * 0.12) })).sort((a, b) => a.n - b.n)[0].l, [x, y] = ponta[lado];
  return { lado, x, y, giro: GIRO[lado] };
}
/** O nome ao lado do mapa: à direita, à esquerda ou embaixo, onde houver lugar. */
export function lugarRotulo(f: FotoAtlas, i: number, k: number, larga: number, evita: Caixa[], raio = 27): { x: number; y: number; fim: 'start' | 'end' | 'middle'; caixa: Caixa } {
  const q = f.nos[i], a = 20 * k, r = raio * k;
  const op = [{ x: q.x + r, y: q.y, fim: 'start' as const, cx: q.x + r }, { x: q.x - r, y: q.y, fim: 'end' as const, cx: q.x - r - larga }, { x: q.x, y: q.y + r + 14 * k, fim: 'middle' as const, cx: q.x - larga / 2 }, { x: q.x, y: q.y + r + 36 * k, fim: 'middle' as const, cx: q.x - larga / 2 }];
  return op.map((o, g) => { const caixa = { x: o.cx, y: o.y - a / 2, l: larga, a }; return { x: o.x, y: o.y, fim: o.fim, caixa, n: g * 60 * k * k + fora(caixa, f, 4 * k) * 4 + evita.reduce((s, e) => s + cruza(caixa, e), 0) + f.nos.reduce((s, _, j) => s + (j === i ? 0 : cruza(caixa, corpo(f, j))), 0) }; }).sort((x, y) => x.n - y.n)[0];
}
/** O número fica embaixo; se ali houver outro mapa ou um ícone, vai para um dos lados. */
function lugarSelo(f: FotoAtlas, i: number, k: number, tipo: MarcaDes['tipo']): Ponto {
  const r = 11 * k, op: Ponto[] = tipo === 'proximo' ? [[21, 24], [-21, 24]] : tipo === 'passagem' ? [[0, 20], [20, 0], [-20, 0]] : [[0, 26], [26, 0], [-26, 0]];
  const nota = ([x, y]: Ponto): number => { const b = { x: f.nos[i].x + x * k - r, y: f.nos[i].y + y * k - r, l: 2 * r, a: 2 * r }; return f.nos.reduce((s, _, j) => s + (j === i ? 0 : cruza(b, corpo(f, j))), 0); };
  return op.map((p) => ({ p, n: nota(p) })).sort((a, b) => a.n - b.n)[0].p;
}
export const pedacos = (l: Ponto[], m: number): Caixa[] => l.slice(1).map((p, i) => ({ x: Math.min(p[0], l[i][0]) - m, y: Math.min(p[1], l[i][1]) - m, l: Math.abs(p[0] - l[i][0]) + 2 * m, a: Math.abs(p[1] - l[i][1]) + 2 * m }));

export interface TrechoDes { d: string; grosso: number; opaco: number; primeiro: boolean; incerto: boolean; pontas: { x: number; y: number; ang: number }[]; grad: [Ponto, Ponto] }
export interface MarcaDes { no: number; n: number; x: number; y: number; tipo: 'proximo' | 'passagem' | 'alvo' | 'fim'; opaco: number; /** onde cabe o número, em volta da marca */ selo: Ponto; rotulo: { t: string; x: number; y: number; fim: 'start' | 'end' | 'middle' } | null }
export interface Desenho { k: number; /** o próximo mapa está fora da tela: para que lado ele fica */ borda: { x: number; y: number; ang: number; fim: 'start' | 'end' | 'middle'; tx: number; ty: number } | null; seta: ReturnType<typeof lugarSeta> | null; trechos: TrechoDes[]; marcas: MarcaDes[]; guardados: { no: number; x: number; y: number }[]; outra: string[]; resto: number }
/** Quantos mapas aparecem no jogo. Com muita coisa na tela, menos. */
export function quantos(v: VistaNav, f: FotoAtlas, total: number): number { return v.visao === 'completa' ? total : v.visao === 'minima' ? 1 : Math.min(total, f.nos.filter((n) => n.x > 0 && n.y > 0 && n.x < f.l && n.y < f.a).length > 110 ? Math.min(3, v.frente) : v.frente); }
/** Mais longe no plano, mais apagado: o olho vai primeiro ao próximo. */
const FADA = [1, 0.95, 0.8, 0.66, 0.56];
/** Na beirada livre da tela, do lado em que o mapa fica: longe das barras do jogo e do quadro da Forja. */
function naBorda(f: FotoAtlas, ang: number, k: number, quadro: Caixa | null): Desenho['borda'] {
  const e = f.a / 1080, r = (ang * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), x0 = 150 * e, x1 = f.l - 150 * e, y0 = 150 * e, y1 = 860 * e, mx = f.l / 2, my = (y0 + y1) / 2;
  const t = Math.min(c > 1e-6 ? (x1 - mx) / c : c < -1e-6 ? (x0 - mx) / c : Infinity, s > 1e-6 ? (y1 - my) / s : s < -1e-6 ? (y0 - my) / s : Infinity);
  let x = mx + c * t; const y = my + s * t;
  if (quadro && x > quadro.x - 40 * k && x < quadro.x + quadro.l + 40 * k && y > quadro.y - 40 * k && y < quadro.y + quadro.a + 40 * k) x = quadro.x > mx ? quadro.x - 60 * k : quadro.x + quadro.l + 60 * k;
  const lado = c > 0.35 ? 'end' : c < -0.35 ? 'start' : 'middle';
  return { x, y, ang, fim: lado, tx: lado === 'end' ? x - 52 * k : lado === 'start' ? x + 52 * k : x, ty: lado === 'middle' ? y + (s > 0 ? -52 : 62) * k : y + 5 * k };
}
/** `outra`: a rota que a pessoa está comparando; `quadro`: onde fica o quadro, para a seta não ir para baixo dele. */
export function desenha(f: FotoAtlas, p: Plano, v: VistaNav, o: { vezes?: number; tudo?: boolean; outra?: Rota | null; quadro?: Caixa | null; nomes?: boolean; /** mapas fora desta tela, e o lado em que fica o próximo */ fora?: Map<number, number> | null; ang?: number | null } = {}): Desenho {
  const some = (i: number): boolean => !!o.fora?.has(i);
  const k = escala(f, o.vezes ?? 1) * ajuste(f), r = p.rota, q = o.tudo ? r.passos.length : quantos(v, f, r.passos.length), passos = r.passos.slice(0, q), na = new Map(passos.map((x, i) => [x.no, i])), opaco = (i: number): number => (o.tudo ? Math.max(0.8, FADA[Math.min(i, 4)]) : FADA[Math.min(i, 4)]);
  const linhas = v.visao === 'minima' && !o.tudo ? [] : r.trechos.filter((t) => na.has(t.b) && !(some(t.a) && some(t.b))).map((t) => ({ t, l: apara(t.linha, 19 * k, 21 * k), i: na.get(t.b)! }));
  const blocos = [...linhas.flatMap((x) => pedacos(x.l, 4 * k)), ...(o.quadro ? [o.quadro] : [])];
  const trechos = linhas.map(({ t, l, i }): TrechoDes => ({ d: curva(l), grosso: (i === 1 ? 4.4 : 3.2) * k, opaco: opaco(i), primeiro: i === 1, incerto: t.incerto, pontas: sentido(l, 74 * k), grad: [l[0], l.at(-1)!] }));
  const seta = passos.length && !some(passos[0].no) ? lugarSeta(f, passos[0].no, k, blocos) : null, ocupa = [...blocos];
  if (seta) ocupa.push({ x: seta.x - 30 * k, y: seta.y - (seta.lado === 'cima' ? 60 : 30) * k, l: 60 * k, a: 60 * k });
  const marcas = passos.map((x, i) => ({ x, i })).filter(({ x }) => !some(x.no)).map(({ x, i }): MarcaDes => {
    const c = f.nos[x.no], tipo = i === 0 ? 'proximo' : x.no === r.destino ? 'fim' : x.destino ? 'alvo' : 'passagem';
    let rotulo: MarcaDes['rotulo'] = null;
    const selo = lugarSelo(f, x.no, k, tipo);
    ocupa.push({ x: c.x + (selo[0] - 12) * k, y: c.y + (selo[1] - 12) * k, l: 24 * k, a: 24 * k });
    // só leva nome o que tem um ícone para nomear: nos outros o número basta, e a tela fica livre
    if (o.nomes !== false && (x.destino ? c.icones.length > 0 || x.no === p.rota.destino && x.motivo === 'Seu destino' : i === 0) && v.visao !== 'minima') {
      const t = i === 0 && !x.destino ? 'Próximo' : x.motivo.replace(/:.*/, ''), a = lugarRotulo(f, x.no, k, t.length * 7.4 * k + 8 * k, ocupa, i === 0 ? 40 : 29);
      ocupa.push(a.caixa); rotulo = { t, x: a.x, y: a.y, fim: a.fim };
    }
    return { no: x.no, n: i + 1, x: c.x, y: c.y, tipo, opaco: opaco(i), selo, rotulo };
  });
  const vaiTudo = v.visao === 'completa' || !!o.tudo, comparando = o.outra ?? (v.visao === 'completa' ? p.outras[0]?.rota : null);
  return { k, borda: passos.length && some(passos[0].no) && o.ang != null ? naBorda(f, o.ang, k, o.quadro ?? null) : null, seta, trechos, marcas, resto: r.passos.length - q, guardados: vaiTudo ? p.guardados.filter((g) => !some(g.no)).map((g) => ({ no: g.no, x: f.nos[g.no].x, y: f.nos[g.no].y })) : [], outra: comparando ? comparando.trechos.filter((t) => !r.trechos.some((z) => (z.a === t.a && z.b === t.b) || (z.a === t.b && z.b === t.a))).map((t) => curva(apara(t.linha, 19 * k, 19 * k))) : [] };
}
