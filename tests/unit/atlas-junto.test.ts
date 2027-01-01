// Várias leituras do Atlas num mapa só: o encaixe, o que fica, o que sai e o que não pode juntar.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { AtlasJunto } from '../../main/src/mapas/atlas-junto';
import { aVista, comoFoto, foraDaTela, junta, levaEscolhas, naFoto, noChao, projeta, rumo, type Junto, type Lugar } from '../../shared/atlas-junto';
import type { EstadoNo, FotoAtlas } from '../../shared/atlas-rota';
import { PERFIL, VISTA, type BaseEstrategias, type Situacao } from '../../shared/estrategias';
import { planejaRota } from '../../shared/navegador';
import { desenha } from '../../shared/tracado';

const BASE = JSON.parse(readFileSync('dados/mapas/estrategias.json', 'utf8')) as BaseEstrategias;
const S: Situacao = { etapa: 'meio', tier: null, atlas: null, falta: true, build: null, porMapa: null, missao: null };
const sorte = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
interface Mapa { x: number; y: number; estado: EstadoNo; icone?: string }
/** Um Atlas inventado, no chão: mapas espalhados, cada um a pelo menos 75 do outro. */
function atlas(semente: number, l = 5200, a = 1700, n = 330): Mapa[] {
  const r = sorte(semente), o: Mapa[] = [];
  for (let t = 0; t < 40_000 && o.length < n; t++) { const x = r() * l - 1000, y = r() * a - a / 2; if (o.every((m) => Math.hypot(m.x - x, m.y - y) > 75)) o.push({ x, y, estado: r() < 0.3 ? 'feito' : r() < 0.5 ? 'aberto' : 'apagado', ...(r() < 0.25 ? { icone: 'mapboss' } : {}) }); }
  return o;
}
/** O que uma leitura traria daquele pedaço: posições com erro, alguns mapas perdidos e alguns falsos. */
function foto(m: Mapa[], dx: number, dy: number, semente: number, perde = 0.07, falsos = 6): FotoAtlas {
  const r = sorte(semente), q: Lugar = { dx, dy, l: 1920 }, nos: FotoAtlas['nos'] = [], quem: number[] = [];
  m.forEach((p, i) => { if (!aVista(q, p.x, p.y, 8) || r() < perde) return; const [x, y] = naFoto(q, p.x, p.y); nos.push({ x: x + (r() - 0.5) * 7, y: y + (r() - 0.5) * 7, estado: p.estado, nota: 0.95, icones: p.icone ? [{ id: p.icone, nota: 0.9 }] : [] }); quem.push(i); });
  // o leitor nunca devolve dois mapas a menos de 36 pontos
  for (let i = 0; i < falsos; i++) { const x = 120 + r() * 1600, y = 130 + r() * 600; if (nos.every((n) => Math.hypot(n.x - x, n.y - y) >= 36)) nos.push({ x, y, estado: 'apagado', nota: 0.6, icones: [] }); }
  const arestas: FotoAtlas['arestas'] = [];
  quem.forEach((a, i) => quem.forEach((b, j) => { if (i < j && Math.hypot(m[a].x - m[b].x, m[a].y - m[b].y) < 125) arestas.push({ a: i, b: j, nota: 0.9, linha: [[nos[i].x, nos[i].y], [nos[j].x, nos[j].y]] }); }));
  return { l: 1920, a: 1080, zoom: 1, nos, arestas, ms: {} };
}
const le = (fs: FotoAtlas[]): { partes: Junto[]; ult: ReturnType<typeof junta> } => { let partes: Junto[] = [], ult!: ReturnType<typeof junta>; fs.forEach((f, i) => { ult = junta(partes, f, i + 1); partes = ult.partes; }); return { partes, ult }; };

test('ir e voltar do chão do Atlas dá no mesmo ponto', () => {
  for (const [x, y] of [[0, 0], [1919, 1079], [960, 540], [30, 900]]) { const [a, b] = naFoto({ dx: 0, dy: 0, l: 1920 }, ...noChao(1920, x, y)); assert.ok(Math.hypot(a - x, b - y) < 1e-6); }
});
test('telas seguidas viram um mapa só, cada leitura no lugar certo, também em diagonal e com erro de leitura', () => {
  for (let s = 1; s <= 12; s++) {
    const m = atlas(s), onde = [[0, 0], [700, 60], [1300, -90], [1900, 40], [2500, 0]], { partes, ult } = le(onde.map(([x, y], i) => foto(m, x, y, s * 50 + i)));
    assert.equal(partes.length, 1, `semente ${s}`); assert.equal(partes[0].leituras, 5);
    assert.ok(Math.hypot(ult.lugar.dx - 2500, ult.lugar.dy) < 8, `semente ${s}: ${ult.lugar.dx}, ${ult.lugar.dy}`);
    // ninguém entra duas vezes
    partes[0].nos.forEach((a, i) => { for (const b of partes[0].nos.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 25, `${a.x},${a.y} ${b.x},${b.y}`); });
  }
});
test('lugares diferentes do Atlas não se juntam', () => {
  let juntou = 0;
  for (let s = 1; s <= 40; s++) if (junta(le([foto(atlas(s), 0, 0, s)]).partes, foto(atlas(s + 500), 0, 0, s + 9), 2).encaixou) juntou++;
  assert.equal(juntou, 0);
  const m = atlas(3), { partes } = le([foto(m, 0, 0, 1), foto(m, 2600, 0, 2)]);
  assert.equal(partes.length, 2); assert.equal(partes[0].quando, 2, 'a leitura de agora é a parte aberta');
});
test('a tela do meio une duas partes que estavam separadas', () => {
  const m = atlas(3), { partes, ult } = le([foto(m, 0, 0, 1), foto(m, 1700, 0, 2, 0.07, 6), foto(m, 850, 0, 3)]);
  assert.equal(partes.length, 1); assert.equal(partes[0].leituras, 3); assert.ok(ult.encaixou);
  assert.ok(ult.antes.some((i) => i >= 0), 'os mapas da parte aberta continuam com número');
});
test('mapa lido de novo fica com o estado de agora, e engano de uma leitura só sai na seguinte', () => {
  const m = atlas(7), f1 = foto(m, 0, 0, 1, 0, 8), q1 = junta([], f1, 1);
  const alvo = m.findIndex((p) => p.estado === 'aberto' && aVista({ dx: 0, dy: 0, l: 1920 }, p.x, p.y, 200)); m[alvo].estado = 'feito';
  const q2 = junta(q1.partes, foto(m, 20, 0, 2, 0, 0), 2), achou = q2.partes[0].nos.filter((n) => Math.hypot(n.x - m[alvo].x, n.y - m[alvo].y) < 12);
  assert.equal(achou.length, 1); assert.equal(achou[0].estado, 'feito');
  const falsos = q2.partes[0].nos.filter((n) => aVista(q2.lugar, n.x, n.y, 60) && m.every((p) => Math.hypot(n.x - p.x, n.y - p.y) > 20));
  assert.equal(falsos.length, 0);
  // visto duas vezes e perdido uma: continua
  const q3 = junta(q2.partes, foto(m, 10, 0, 3, 0.1, 0), 3); assert.ok(q3.partes[0].nos.length >= q2.partes[0].nos.length - 2);
});
test('destino e correções seguem os mapas; só o estado corrigido sai quando o mapa é lido de novo', () => {
  const m = atlas(5), q1 = junta([], foto(m, 0, 0, 1, 0, 0), 1), nos = q1.partes[0].nos, longe = nos.findIndex((n) => n.x < -600), perto = nos.findIndex((n) => n.x > 300 && n.x < 500 && Math.abs(n.y) < 200);
  const q2 = junta(q1.partes, foto(m, 750, 0, 2, 0, 0), 2), r = levaEscolhas(q2, { destino: longe }, { [longe]: { estado: 'feito' }, [perto]: { estado: 'feito', evita: true } });
  const d = q2.partes[0].nos[r.pedido.destino!]; assert.ok(Math.hypot(d.x - nos[longe].x, d.y - nos[longe].y) < 1e-6);
  assert.deepEqual(r.corr[r.pedido.destino!], { estado: 'feito' }); assert.deepEqual(r.corr[q2.antes[perto]], { evita: true });
  const outro = junta(q1.partes, foto(atlas(900), 0, 0, 4), 3); assert.deepEqual(levaEscolhas(outro, { destino: longe }, { [perto]: { evita: true } }), { pedido: { destino: null }, corr: {} });
});
test('a rota usa o que está fora da tela, aponta o lado e, se a pessoa quiser, fica só na tela', () => {
  // à direita, só mapas fechados e concluídos; o que dá para fazer ficou à esquerda, na leitura anterior
  const m = atlas(11).map((p): Mapa => (p.x > -150 ? { ...p, estado: p.x > 1400 && p.estado === 'aberto' ? 'apagado' : p.estado, icone: undefined } : p));
  const { ult } = le([foto(m, 0, 0, 1, 0, 0), foto(m, 900, 0, 2, 0, 0)]), j = ult.partes[0], chao = comoFoto(j, 1920), longe = foraDaTela(j, ult.lugar, 2);
  assert.ok(longe.size > 15);
  const vai = (soTela: boolean) => planejaRota(BASE, chao, { ...PERFIL, objetivo: 'tier' }, S, { farm: '', destino: null, corr: {}, longe, soTela }), a = vai(false), b = vai(true);
  assert.ok(a.rota.ok && !a.rota.trocou); const um = a.rota.passos[0].no; assert.ok(longe.has(um));
  const lado = rumo(ult.lugar, j.nos[um].x, j.nos[um].y); assert.match(lado.nome, /esquerda/);
  const d = desenha(projeta(chao, ult.lugar), a, VISTA, { fora: longe, ang: lado.ang }); assert.equal(d.seta, null); assert.ok(d.borda && d.borda.x < 960); assert.ok(d.marcas.every((x) => !longe.has(x.no)));
  assert.ok(b.rota.passos.every((p) => !longe.has(p.no)));
});
test('com centenas de mapas juntos, a rota sai depressa', () => {
  const m = atlas(21, 9000, 2600, 1000), j: Junto = junta([], { ...foto([], 0, 0, 1, 0, 0), nos: m.map((p) => { const [x, y] = naFoto({ dx: 0, dy: 0, l: 1920 }, p.x, Math.min(p.y, 1500)); return { x, y, estado: p.estado, nota: 0.9, icones: p.icone ? [{ id: p.icone, nota: 0.9 }] : [] }; }) }, 1).partes[0];
  const arestas = j.nos.flatMap((a, i) => j.nos.flatMap((b, k) => (i < k && Math.hypot(a.x - b.x, a.y - b.y) < 125 ? [{ a: i, b: k, nota: 0.9, linha: [[a.x, a.y], [b.x, b.y]] as [number, number][] }] : [])));
  const t = performance.now(); planejaRota(BASE, comoFoto({ ...j, arestas }, 1920), { ...PERFIL, objetivo: 'atlas' }, S, { farm: '', destino: null, corr: {} }); const ms = performance.now() - t;
  console.log('mapas', j.nos.length, 'linhas', arestas.length, 'ms', Math.round(ms)); assert.ok(ms < 2500, `${ms} ms`);
});
test('fica guardado por personagem e liga; arquivo estragado não derruba nada', () => {
  const p = mkdtempSync(path.join(tmpdir(), 'forja-junto-')), a = { personagem: 'a', liga: 'L' };
  try {
    const g = new AtlasJunto(p), q = junta([], foto(atlas(2), 0, 0, 1), 5); g.guarda(a, q.partes);
    const v = new AtlasJunto(p).partes(a); assert.equal(v.length, 1); assert.equal(v[0].nos.length, q.partes[0].nos.length); assert.equal(v[0].arestas.length, q.partes[0].arestas.length);
    assert.ok(junta(v, foto(atlas(2), 400, 0, 2), 6).encaixou, 'encaixa também depois de fechar e abrir');
    assert.deepEqual(g.partes({ ...a, liga: 'M' }), []); assert.deepEqual(g.partes({ personagem: 'constructor', liga: '' }), []);
    g.guarda(a, []); assert.deepEqual(g.partes(a), []);
    mkdirSync(path.join(p, 'mapas'), { recursive: true });
    for (const x of ['{"de":{"a|L":[{"nos":', '{"de":{"a|L":[{"nos":[{"x":"1"}]}]}}', '{"de":{"a|L":7}}', '[]', '{"de":{"a|L":[{"nos":[{"x":1,"y":2,"estado":"feito","icones":[{"id":"constructor"}]}],"arestas":[{"a":0,"b":9}]}]}}']) { writeFileSync(path.join(p, 'mapas', 'atlas-junto.json'), x); writeFileSync(path.join(p, 'mapas', 'atlas-junto.json.bak'), x); const r = new AtlasJunto(p).partes(a); assert.ok(r.length === 0 || (r[0].nos.length === 1 && !r[0].arestas.length && !r[0].nos[0].icones.length)); }
  } finally { rmSync(p, { recursive: true, force: true }); }
});
