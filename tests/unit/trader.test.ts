// A proteção das resistências na aba Mercado: o que se pede ao site e o que se esconde.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { derruba, dizSomas, passaAFaltar, somasResist } from '../../shared/trader';

const M = { fire: 75, cold: 75, lightning: 75, chaos: null }, r = (fogo: number, frio: number, raio: number, caos: number) => ({ FireResist: Math.min(75, fogo), ColdResist: Math.min(75, frio), LightningResist: Math.min(75, raio), ChaosResist: caos, FireResistTotal: fogo, ColdResistTotal: frio, LightningResistTotal: raio, ChaosResistTotal: caos });
test('a sobra acima do mínimo é gasta, e a que já está abaixo não pode cair mais', () => {
  // fogo sobra 15, frio está no limite, raio já está em 60
  const l = somasResist(r(90, 75, 60, 20), r(50, 75, 30, 0), r(70, 95, 50, 20), M);
  assert.deepEqual(l, [{ id: 'pseudo.pseudo_total_fire_resistance', min: 25 }, { id: 'pseudo.pseudo_total_lightning_resistance', min: 30 }]); assert.equal(dizSomas(l), 'fogo 25%, raio 30%');
});
test('bônus que dobra o que está no anel pede metade, e o que não chega à build não pede nada', () => {
  assert.equal(somasResist(r(75, 75, 75, 0), r(35, 75, 75, 0), r(75, 115, 115, 40), M)[0].min, 20);
  assert.deepEqual(somasResist(r(75, 75, 75, 0), r(35, 75, 75, 0), r(35, 75, 75, 0), M), []);
});
test('caos só conta quando marcado', () => { const a = r(75, 75, 75, 30), b = r(75, 75, 75, 10); assert.deepEqual(derruba(a, b, M), []); assert.deepEqual(derruba(a, b, { ...M, chaos: 30 }), [{ nome: 'caos', de: 30, para: 10 }]); });
test('cair sem passar do mínimo não é perda; melhorar abaixo dele também não', () => { assert.deepEqual(derruba({ FireResist: 80 }, { FireResist: 76 }, M), []); assert.deepEqual(derruba({ FireResist: 40 }, { FireResist: 50 }, M), []); assert.equal(derruba({ FireResist: 40 }, { FireResist: 39 }, M).length, 1); });
test('avisa do atributo e do Espírito que passam a faltar, e não do que já faltava igual', () => {
  assert.deepEqual(passaAFaltar({ Str: 100, ReqStr: 90, SpiritUnreserved: 5 }, { Str: 78.5, ReqStr: 90, SpiritUnreserved: -20 }), ['Falta 12 de Força', 'Falta 20 de Espírito']);
  assert.deepEqual(passaAFaltar({ Str: 80, ReqStr: 90 }, { Str: 80, ReqStr: 90 }), []);
});
