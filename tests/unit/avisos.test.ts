// Os avisos por cima do jogo: só o que a Forja sabe, do mais grave para o menos.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Mapas } from '../../main/src/mapas/mapas';
import { lugarAgora } from '../../main/src/overlay/agora';
import { avisos, comoFoi, experiencia, type DadosAvisos } from '../../shared/avisos';
import { AJUSTES } from '../../shared/constantes';
import type { EstadoMapas, MapaFeito } from '../../shared/tipos';
import { limpaAjustes, valida } from '../../shared/validadores';

const mapa = (x: Partial<MapaFeito> = {}): MapaFeito => ({ id: 'MapA', nome: 'A', pt: '', nivel: 79, t: 1, tempo: 60, vezes: 1, mortes: 0, parada: '', dentro: false, desde: null, morreu: false, vale: true, ...x });
const com = (...l: MapaFeito[]): EstadoMapas => ({ ...new Mapas(path.resolve('dados'), path.join(tmpdir(), 'forja-avisos-nada')).estado(null, ''), ligado: true, lista: l });
const d = (x: Partial<DadosAvisos> = {}): DadosAvisos => ({ mapas: com(), nivel: 85, resist: [], quebrado: [], incerto: false, reler: false, desligada: '', falta: [], temBuild: true, teclas: { melhorar: 'Alt+U', ler: 'F8' }, teclasRuins: [], ...x });
const ids = (x: Partial<DadosAvisos>): string[] => avisos(d(x)).map((a) => a.id);

test('nada errado, nenhum aviso; build que não é da pessoa não vira conselho', () => {
  assert.deepEqual(ids({}), []);
  assert.deepEqual(ids({ resist: null, temBuild: false }), ['build']);
  assert.deepEqual(ids({ resist: null, falta: ['Equipamento'] }), ['falta']);
});
test('resistência: abaixo do mínimo no endgame, negativa sempre, e o Caos sem mínimo só quando negativo', () => {
  const r = (nome: string, tem: number, min: number | null) => ({ nome, tem, min });
  const l = avisos(d({ resist: [r('fogo', 60, 75), r('frio', 75, 75), r('raio', -12, 75), r('caos', 20, null)] }));
  assert.deepEqual(l.map((a) => [a.id, a.tom]), [['res-fogo', 'grave'], ['res-raio', 'grave']]);
  assert.match(l[0].texto, /Faltam 15%/); assert.match(l[1].titulo, /negativa: -12%/); assert.match(l[0].faz, /Alt\+U/);
  assert.equal(avisos(d({ resist: [r('caos', -30, null)] }))[0].tom, 'alerta');
  assert.deepEqual(ids({ nivel: 30, resist: [r('fogo', 20, 75), r('frio', -5, 75)] }), ['res-frio'], 'na campanha, só a negativa');
  assert.doesNotMatch(avisos(d({ teclas: { melhorar: '', ler: '' }, resist: [r('fogo', 0, 75)] }))[0].faz, /%|undefined/);
});
test('o mais grave vem primeiro, e o aviso dispensado só volta se mudar', () => {
  const l = avisos(d({ mapas: com(mapa({ dentro: true, mortes: 1 })), quebrado: ['Botas desligam'], teclasRuins: ['Alt+N (x)'] }));
  assert.deepEqual(l.map((a) => a.tom), ['grave', 'alerta', 'info']);
  const c = (mortes: number) => avisos(d({ mapas: com(mapa({ dentro: true, mortes })) }))[0].chave;
  assert.equal(c(1), c(1)); assert.notEqual(c(1), c(2));
  const talvez = avisos(d({ quebrado: ['Herald of Ice desliga: pede 80'], incerto: true }));
  assert.deepEqual(talvez.map((a) => [a.id, a.tom]), [['atributos', 'info']]);
  assert.doesNotMatch(talvez[0].titulo + talvez[0].texto, /80|desliga:/, 'sem os pontos conferidos, nenhum número é afirmado');
  assert.deepEqual(ids({ quebrado: ['Botas desligam'], reler: true, incerto: true }), ['reler'], 'nível de leitura antiga: nada de requisito');
  assert.deepEqual(ids({ incerto: true }), [], 'nada falta nem no palpite: não incomoda');
});
test('parada T15 avisa que uma morte perde a tentativa', () => {
  const e = com(), p = e.rota.paradas.find((x) => x.tier >= 15 && !x.feita)!;
  assert.ok(p);
  e.lista = [mapa({ dentro: true, parada: p.id })];
  assert.deepEqual(ids({ mapas: e }), ['parada']);
});
test('experiência: igual à tabela da comunidade, e só avisa quando há mapa melhor', () => {
  assert.equal(experiencia(70, 77), 1); assert.equal(experiencia(32, 37), 1); assert.ok(experiencia(32, 38) < 1);
  assert.ok(Math.abs(experiencia(86, 79) - 0.316) < 0.002); assert.equal(experiencia(90, 1), 0.01);
  assert.deepEqual(ids({ nivel: 90, mapas: com(mapa(), mapa({ dentro: true })) }), [], 'T15 é o topo: não há o que trocar');
  assert.deepEqual(ids({ nivel: 90, mapas: com(mapa(), mapa({ dentro: true, nivel: 70 })) }), ['xp']);
  assert.deepEqual(ids({ nivel: null, mapas: com(mapa(), mapa({ dentro: true, nivel: 70 })) }), [], 'nível desconhecido');
});
test('como foi o último mapa: só fora dele, e a média pede três outros', () => {
  assert.equal(comoFoi([]), null); assert.equal(comoFoi([mapa(), mapa({ dentro: true })]), null);
  assert.equal(comoFoi([mapa(), mapa({ tempo: 50 })])!.dif, null);
  assert.deepEqual(comoFoi([mapa(), mapa(), mapa(), mapa({ nivel: 70, tempo: 900 }), mapa({ tempo: 50, mortes: 2, pt: 'B' })]), { nome: 'B', tempo: 50, dif: -10, mortes: 2 });
});
test('o quadro nunca sai da tela do jogo, em qualquer tamanho', () => {
  for (const t of [{ x: 0, y: 0, l: 1920, a: 1080 }, { x: -2560, y: 100, l: 2560, a: 1440 }, { x: 0, y: 0, l: 800, a: 600 }]) for (const [x, y] of [[0, 0], [1, 1], [0.012, 0.2]]) for (const h of [30, 200, 3000]) {
    const r = lugarAgora(t, { ...AJUSTES.agora, x, y }, h, 1.5);
    assert.ok(r.x >= t.x && r.y >= t.y && r.x + r.l <= t.x + t.l && r.y + r.a <= t.y + t.a, JSON.stringify([t, x, y, h, r]));
  }
});
test('ajustes do quadro: valor absurdo não entra, e quem vem de versão anterior fica com o padrão', () => {
  assert.doesNotThrow(() => valida('ajustes.muda', { agora: AJUSTES.agora }));
  assert.throws(() => valida('ajustes.muda', { agora: { ...AJUSTES.agora, x: 5 } }));
  assert.throws(() => valida('agora.mede', { a: 9999, areas: [] }));
  assert.equal(limpaAjustes({ agora: { abre: 'sim' } })['agora'], undefined);
});
