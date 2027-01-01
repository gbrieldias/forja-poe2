// O desenho da rota: as marcas acompanham a resolução e o zoom, e não tapam o que o jogo mostra.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { FotoAtlas } from '../../shared/atlas-rota';
import { PERFIL, VISTA, type BaseEstrategias, type Situacao } from '../../shared/estrategias';
import { planejaRota, type Plano } from '../../shared/navegador';
import { ajuste, anda, apara, comprimento, corpo, curva, desenha, escala, lugarSeta, sentido, type Ponto } from '../../shared/tracado';

const B = JSON.parse(readFileSync('dados/mapas/estrategias.json', 'utf8')) as BaseEstrategias;
const SEI: Situacao = { etapa: 'fim', tier: 15, atlas: { tem: 75, de: 75 }, falta: false, build: 'firme', porMapa: null, missao: null };
/** Uma fila de mapas com Breach, numa janela de qualquer tamanho. */
function foto(l: number, a: number, n = 7): FotoAtlas {
  const k = a / 1080, nos = Array.from({ length: n }, (_, i) => ({ x: (500 + i * 110) * k, y: (500 + (i % 2) * 40) * k, estado: i ? (i === 1 ? 'aberto' as const : 'apagado' as const) : 'feito' as const, nota: 1, icones: i ? [{ id: 'breach', nota: 1 }] : [] }));
  return { l, a, zoom: 1, ms: {}, nos, arestas: nos.slice(1).map((q, i) => ({ a: i, b: i + 1, nota: 1, linha: [[nos[i].x, nos[i].y], [(nos[i].x + q.x) / 2, nos[i].y - 10 * k], [q.x, q.y]] as Ponto[] })) };
}
const plano = (f: FotoAtlas): Plano => planejaRota(B, f, { ...PERFIL, objetivo: 'breach' }, SEI, { farm: '', destino: null, corr: {} });

test('nas resoluções e nos zooms pedidos, a mesma cena dá o mesmo desenho, só maior', () => {
  const base = foto(1920, 1080), d0 = desenha(base, plano(base), VISTA);
  for (const [l, a] of [[2560, 1440], [3440, 1440], [3840, 2160], [1280, 720]]) {
    const f = foto(l, a), d = desenha(f, plano(f), VISTA), k = a / 1080;
    assert.ok(Math.abs(d.k - d0.k * k) < 1e-9, `${l}x${a}`);
    d.marcas.forEach((m, i) => { assert.ok(Math.abs(m.x - d0.marcas[i].x * k) < 0.01 && Math.abs(m.y - d0.marcas[i].y * k) < 0.01); assert.equal(m.tipo, d0.marcas[i].tipo); });
    assert.ok(Math.abs(d.seta!.y - d0.seta!.y * k) < 0.5 && d.seta!.lado === d0.seta!.lado);
  }
  const perto = { ...base, zoom: 1.6 }, longe = { ...base, zoom: 0.5 };
  assert.ok(ajuste(longe) < 1 && ajuste(perto) > 1 && ajuste(perto) <= 1.12 && ajuste(longe) >= 0.72);
  assert.equal(escala(base, 2), 2);
});
test('a seta não tapa o mapa, os ícones dele nem os vizinhos, e troca de lado quando falta lugar', () => {
  const f = foto(1920, 1080), s = lugarSeta(f, 1, 1), c = corpo(f, 1);
  assert.equal(s.lado, 'cima');
  assert.ok(s.y < c.y, 'acima dos ícones');
  const topo = { ...f, nos: f.nos.map((n, i) => (i === 1 ? { ...n, y: 40 } : n)) };
  assert.notEqual(lugarSeta(topo, 1, 1).lado, 'cima');
  const cheio = { ...f, nos: [...f.nos, { ...f.nos[1], y: f.nos[1].y - 80 }] };
  assert.notEqual(lugarSeta(cheio, 1, 1).lado, 'cima');
});
test('os três modos: só o próximo; os próximos; a rota inteira', () => {
  const f = foto(1920, 1080, 9), p = plano(f), n = (v: Partial<typeof VISTA>): number => desenha(f, p, { ...VISTA, ...v }).marcas.length;
  assert.equal(p.rota.passos.length, 8);
  assert.equal(n({ visao: 'minima' }), 1);
  assert.deepEqual(desenha(f, p, { ...VISTA, visao: 'minima' }).trechos, []);
  for (const frente of [3, 4, 5] as const) assert.equal(n({ frente }), frente);
  assert.equal(n({ visao: 'completa' }), 8);
  assert.equal(desenha(f, p, VISTA).resto, 4);
  const op = desenha(f, p, VISTA).trechos.map((t) => t.opaco);
  assert.ok(op.every((x, i) => !i || x <= op[i - 1]));
});
test('a linha não passa por cima dos mapas, e a curva começa e termina onde deve', () => {
  const l: Ponto[] = [[0, 0], [50, 0], [50, 50]], q = apara(l, 10, 10);
  assert.deepEqual(q, [[10, 0], [50, 0], [50, 40]]);
  assert.ok(comprimento(apara([[0, 0], [10, 0]], 20, 20)) > 1, 'trecho curto não some');
  assert.match(curva(q), /^M10 0Q50 0 50 40$/);
  assert.equal(curva([[0, 0], [5, 5]]), 'M0 0L5 5');
  assert.equal(curva([]), '');
  assert.deepEqual(anda(l, 75).p, [50, 25]);
  assert.equal(sentido(l, 74).length, 1);
  assert.equal(Math.round(sentido([[0, 0], [0, 300]], 74)[0].ang), 90);
});
