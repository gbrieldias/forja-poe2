// A leitura do Atlas, com imagens desenhadas aqui: nenhuma captura do jogo entra no repositório. As medidas em capturas de verdade estão em docs/ATLAS.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { buildSync } from 'esbuild';
import { leFotoAtlas } from '../../main/src/game/atlas-leitor';
import { conexoes, cruza, estadoDe, leAtlas, miolo, igual, naBarra, prepara, tracos, type ModeloAtlas, type Ponto } from '../../main/src/game/atlas-visao';
import { CERTA, ICONES } from '../../shared/atlas-rota';

type Cor = [number, number, number];
const M = JSON.parse(readFileSync('dados/atlas-visao.json', 'utf8')) as ModeloAtlas;
class Desenho {
  px: Uint8Array;
  constructor(readonly l = 1920, readonly a = 1080, fundo: Cor = [30, 34, 38]) { this.px = new Uint8Array(l * a * 4); for (let i = 0; i < this.px.length; i += 4) this.px.set([fundo[2], fundo[1], fundo[0], 255], i); }
  disco(x: number, y: number, r: number, c: Cor): this { for (let j = Math.ceil(-r); j <= r; j++) for (let i = Math.ceil(-r); i <= r; i++) if (i * i + j * j <= r * r) this.px.set([c[2], c[1], c[0], 255], ((Math.round(y) + j) * this.l + Math.round(x) + i) * 4); return this; }
  /** o tracejado âmbar do jogo, um traço a cada 10 pontos, sem encostar nos mapas */
  linha(a: Ponto, b: Ponto, k = 1): this { const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.round(L / (10 * k)); for (let i = 2; i <= n - 2; i++) this.disco(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, 1.6 * k, [215, 160, 85]); return this; }
  get foto() { return { l: this.l, a: this.a, px: this.px }; }
}
const P = (x: number, y: number): Ponto => ({ x, y });

test('a cor do centro diz o estado; o que não é nenhuma delas fica sem certeza', () => {
  const t = prepara(new Desenho().disco(400, 400, 9, [70, 140, 240]).disco(600, 400, 9, [60, 190, 80]).disco(800, 400, 9, [150, 146, 140]).disco(1000, 400, 9, [40, 42, 40]).foto);
  assert.deepEqual([400, 600, 800, 1000].map((x) => estadoDe(t, x, 400).estado), ['aberto', 'feito', 'apagado', 'desconhecido']);
});
test('a moldura prateada dos mapas especiais não é luz: sem o azul forte no centro, o mapa está fechado', () => {
  const t = prepara(new Desenho().disco(400, 400, 9, [100, 118, 130]).disco(400, 400, 4, [158, 172, 186]).disco(600, 400, 9, [102, 136, 183]).disco(600, 400, 4, [203, 238, 255]).foto);
  assert.equal(estadoDe(t, 400, 400).estado, 'apagado'); assert.equal(estadoDe(t, 600, 400).estado, 'aberto');
});
test('só o tracejado de ponta a ponta liga dois mapas; estar perto não liga', () => {
  const nos = [P(500, 400), P(700, 400), P(700, 480), P(500, 620)], t = prepara(new Desenho().linha(nos[0], nos[1]).foto), { arestas } = conexoes(nos, tracos(t));
  assert.deepEqual(arestas.map((e) => [e.a, e.b]), [[0, 1]]);
  assert.ok(arestas[0].nota >= CERTA);
});
test('linha pela metade não vira conexão certa', () => {
  const nos = [P(500, 400), P(800, 400)], { arestas } = conexoes(nos, tracos(prepara(new Desenho().linha(nos[0], P(620, 400)).foto)));
  assert.ok(!arestas.some((e) => e.nota >= CERTA));
});
test('duas linhas que se cruzam não trocam de destino, e nunca ficam as duas', () => {
  const nos = [P(500, 400), P(700, 600), P(700, 400), P(500, 600)], { arestas } = conexoes(nos, tracos(prepara(new Desenho().linha(nos[0], nos[1]).linha(nos[2], nos[3]).foto)));
  for (const e of arestas) assert.ok([[0, 1], [2, 3]].some(([a, b]) => e.a === a && e.b === b), `${e.a}-${e.b} não existe`);
  assert.ok(arestas.length <= 1);
  assert.ok(cruza([[0, 0], [10, 10]], [[10, 0], [0, 10]])); assert.ok(!cruza([[0, 0], [10, 0]], [[0, 5], [10, 5]]));
});
test('em 4K e em 1440 a mesma linha dá na mesma conexão, com as posições na mesma escala', () => {
  for (const k of [4 / 3, 2]) {
    const nos = [P(500, 400), P(760, 520)], d = new Desenho(1920 * k, 1080 * k).linha(P(500 * k, 400 * k), P(760 * k, 520 * k), k), t = prepara(d.foto);
    assert.equal(t.a, 1080); assert.equal(t.l, 1920);
    assert.deepEqual(conexoes(nos, tracos(t)).arestas.map((e) => [e.a, e.b]), [[0, 1]], `escala ${k}`);
  }
});
test('os painéis do jogo ficam de fora, também em ultrawide', () => {
  for (const l of [1440, 1920, 2520, 3840]) { assert.ok(naBarra(l, l / 2, 40)); assert.ok(naBarra(l, l - 100, 1000)); assert.ok(naBarra(l, 100, 1000)); assert.ok(!naBarra(l, l / 2, 540)); }
});
test('ícone igual a ele mesmo com mais luz; na borda da imagem não há o que comparar', () => {
  const d = (k: number) => prepara(new Desenho().disco(500, 500, 13, [80 * k, 60 * k, 40 * k]).disco(500, 497, 6, [160 * k, 40 * k, 30 * k]).foto);
  assert.ok(igual(miolo(d(1), 500, 500)!, miolo(d(1.4), 500, 500)!) > 0.97);
  assert.equal(miolo(d(1), 5, 5), null);
});
test('outra tela, tela lisa ou imagem pequena não viram Atlas', () => {
  let s = 1; const R = (): number => (s = (s * 16807) % 2147483647) / 2147483647, d = new Desenho();
  for (let i = 0; i < 700; i++) d.disco(20 + R() * 1880, 20 + R() * 1040, 2 + R() * 9, [R() * 255, R() * 255, R() * 255]);
  assert.equal(leAtlas(d.foto, M), null); assert.equal(leAtlas(new Desenho().foto, M), null); assert.equal(leAtlas(new Desenho(900, 500).foto, M), null);
});
test('o modelo tem o formato que a leitura espera, sem imagem dentro, e só ícones que a tela sabe nomear', () => {
  assert.equal(M.formato, 1); assert.equal(M.mapa.w1[0].length, M.mapa.m.length); assert.equal(M.mapa.w1.length, M.mapa.w2.length);
  for (const i of M.icones) { assert.ok(ICONES[i.id], i.id); assert.equal(i.v.length, 507); }
});
test('a leitura roda fora do programa, pelo mesmo arquivo do pacote, e erro dela não trava', async () => {
  const o = path.resolve('out-tests/atlas-obreiro-teste.cjs');
  buildSync({ entryPoints: ['main/src/game/atlas-obreiro.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: o });
  const f = new Desenho().foto;
  assert.equal(await leFotoAtlas(f, M, o), null);
  assert.equal(f.px.length, 1920 * 1080 * 4, 'a imagem de quem chamou continua inteira');
  await assert.rejects(leFotoAtlas(f, null as never, o), /falhou/);
});
