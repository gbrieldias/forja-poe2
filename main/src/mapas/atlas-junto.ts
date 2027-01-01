import path from 'node:path';
import { ICONES, type ArestaAtlas, type EstadoNo } from '../../../shared/atlas-rota';
import { PARTES, TETO, type Junto, type NoJunto } from '../../../shared/atlas-junto';
import { grava, le } from '../database/arquivo';

/** Personagens e ligas guardados. */
const CHAVES = 6, ESTADO: EstadoNo[] = ['feito', 'aberto', 'apagado', 'desconhecido'];
const o = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const l = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const n = (v: unknown, teto = 1e6): number | null => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= teto ? v : null);
/** Arquivo antigo, mexido à mão ou pela metade: entra o que estiver inteiro. Uma parte com mapa quebrado sai inteira, porque as linhas apontam pelo número. */
export function arrumaParte(v: unknown): Junto | null {
  const j = o(v), nos: NoJunto[] = [];
  for (const q of l(j['nos'])) {
    const m = o(q), x = n(m['x']), y = n(m['y']), e = m['estado'] as EstadoNo;
    if (x == null || y == null || !ESTADO.includes(e)) return null;
    nos.push({ x, y, estado: e, nota: n(m['nota'], 1) ?? 0, vezes: Math.max(1, Math.min(9, n(m['vezes'], 99) ?? 1)), quando: n(m['quando'], 1e11) ?? 0, icones: l(m['icones']).map(o).flatMap((i) => (typeof i['id'] === 'string' && Object.hasOwn(ICONES, i['id']) ? [{ id: i['id'], nota: n(i['nota'], 1) ?? 0 }] : [])).slice(0, 8) });
  }
  if (!nos.length || nos.length > TETO) return null;
  const arestas = l(j['arestas']).map(o).flatMap((a): ArestaAtlas[] => {
    const de = n(a['a'], TETO), para = n(a['b'], TETO), linha = l(a['linha']).map((p) => l(p).map((c) => n(c)));
    return de == null || para == null || !nos[de] || !nos[para] || de === para || linha.length < 2 || linha.length > 400 || linha.some((p) => p.length !== 2 || p.some((c) => c == null)) ? [] : [{ a: de, b: para, nota: n(a['nota'], 1) ?? 0, linha: linha as [number, number][] }];
  }).slice(0, TETO * 4);
  return { nos, arestas, leituras: Math.max(1, n(j['leituras'], 1e6) ?? 1), quando: n(j['quando'], 1e11) ?? 0, zoom: n(j['zoom'], 10) ?? 1 };
}
const um = (v: number): number => Math.round(v * 10) / 10, cem = (v: number): number => Math.round(v * 100) / 100;
/** As leituras do Atlas juntas, por personagem e liga. Só posições, estados e mecânicas: nenhuma imagem. */
export class AtlasJunto {
  private readonly arquivo: string;
  constructor(usuario: string) { this.arquivo = path.join(usuario, 'mapas', 'atlas-junto.json'); }
  private tudo(): Record<string, unknown> { return o(o(le(this.arquivo))['de']); }
  private chave(q: { personagem: string; liga: string }): string { return `${q.personagem}|${q.liga}`.slice(0, 200); }
  partes(q: { personagem: string; liga: string }): Junto[] { const t = this.tudo(), k = this.chave(q); return Object.hasOwn(t, k) ? l(t[k]).slice(0, PARTES).flatMap((p) => arrumaParte(p) ?? []) : []; }
  guarda(q: { personagem: string; liga: string }, partes: Junto[]): void {
    const t = this.tudo(), k = this.chave(q);
    delete t[k];
    if (partes.length) t[k] = partes.map((p) => ({ ...p, nos: p.nos.map((x) => ({ ...x, x: um(x.x), y: um(x.y), nota: cem(x.nota), icones: x.icones.map((i) => ({ id: i.id, nota: cem(i.nota) })) })), arestas: p.arestas.map((a) => ({ ...a, nota: cem(a.nota), linha: a.linha.map((c) => c.map(um)) })) }));
    grava(this.arquivo, { formato: 1, de: Object.fromEntries(Object.entries(t).slice(-CHAVES)) });
  }
}
