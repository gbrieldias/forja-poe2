// O que fazer agora: a ordem dos passos, e o que a Forja não sabe não vira conselho.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Mapas } from '../../main/src/mapas/mapas';
import { agora, morrendo } from '../../shared/agora';
import type { EstadoMapas, MapaFeito } from '../../shared/tipos';

const vazio = (): EstadoMapas => ({ ...new Mapas(path.resolve('dados'), path.join(tmpdir(), 'forja-agora-nada')).estado(null, ''), ligado: true });
const mapa = (x: Partial<MapaFeito>): MapaFeito => ({ id: 'MapA', nome: 'A', tier: 15, t: 1, tempo: 60, vezes: 1, mortes: 0, parada: '', dentro: false, desde: null, morreu: false, vale: true, ...x });
const com = (l: Partial<MapaFeito>[]): EstadoMapas => ({ ...vazio(), lista: l.map(mapa) });
const ids = (m: EstadoMapas | null, d: Partial<Parameters<typeof agora>[0]> = {}): string[] => agora({ mapas: m, nivel: 85, resist: null, guia: '', ...d }).map((p) => p.id);

test('registro desligado: só pede para ligar', () => { assert.deepEqual(ids({ ...vazio(), ligado: false, texto: 'desligado' }, { guia: 'x' }), ['registro']); assert.deepEqual(ids(null), []); });
test('na campanha não fala de Atlas', () => { assert.deepEqual(ids(vazio(), { nivel: 40 }), ['campanha']); });
test('fora de mapa: resistência antes da parada, e o guia por último', () => {
  assert.deepEqual(ids(com([{}])), ['parada', 'atlas']);
  const l = agora({ mapas: com([{}]), nivel: 85, resist: [{ nome: 'fogo', tem: 60, min: 75 }, { nome: 'raio', tem: 70.4, min: 75 }], guia: 'Trocar X' });
  assert.deepEqual(l.map((p) => p.id), ['resist', 'parada', 'atlas', 'guia']);
  assert.equal(l[0].titulo, 'Suba a resistência a fogo e raio'); assert.match(l[0].porque, /fogo 60% de 75% e raio 70% de 75%/);
});
test('dentro de um mapa: terminar vem primeiro; na parada certa, ela é o passo', () => {
  assert.deepEqual(ids(com([{ dentro: true }])), ['mapa', 'parada', 'atlas']);
  const l = agora({ mapas: com([{ dentro: true, parada: 'torre' }]), nivel: 85, resist: null, guia: '' });
  assert.deepEqual(l.map((p) => p.id), ['parada', 'atlas']); assert.match(l[0].titulo, /^Você está na parada/);
});
test('mortes: só com cinco mapas do tier e duas com morte, sem contar o mapa aberto', () => {
  const m = (n: number[]): MapaFeito[] => n.map((mortes) => mapa({ mortes }));
  assert.equal(morrendo(m([1, 1, 0, 0])), null); assert.equal(morrendo(m([0, 0, 1, 0, 0])), null);
  assert.deepEqual(morrendo(m([0, 1, 0, 3, 0])), { tier: 15, n: 2 });
  assert.equal(morrendo(m([1, 1, 0, 0, 0, 0, 0])), null, 'as mortes já ficaram para trás');
  assert.equal(morrendo([...m([1, 0, 0, 0]), mapa({ mortes: 1, dentro: true })]), null);
  assert.equal(morrendo([1, 1, 0, 0, 0].map((mortes) => mapa({ mortes, tier: 1 }))), null, 'não há tier abaixo do T1');
  assert.ok(ids(com([0, 1, 0, 3, 0].map((mortes) => ({ mortes })))).indexOf('mortes') === 0);
});
test('missão terminada: a liga que a pessoa já começou; sem nenhuma, ela escolhe', () => {
  const e = com([{}]); e.rota.proxima = '';
  assert.equal(agora({ mapas: e, nivel: 85, resist: null, guia: '' })[0].titulo, 'Escolha uma liga para juntar pontos');
  const lg = e.rota.ligas.find((x) => x.nome === 'Ritual')!; lg.tem = 2;
  assert.equal(agora({ mapas: e, nivel: 85, resist: null, guia: '' })[0].titulo, 'Junte os pontos de Ritual');
  for (const x of e.rota.ligas) x.tem = x.de; assert.ok(!ids(e).includes('liga'));
});
