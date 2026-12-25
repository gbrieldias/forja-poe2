import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reserva } from '../../shared/constantes';
import { caiNaTela } from '../../shared/objetivos';

test('arma guardada é a do conjunto que a habilidade não usa, não sempre a do segundo', () => {
  assert.equal(reserva('Weapon 1'), false); assert.equal(reserva('Weapon 2 Swap'), true); assert.equal(reserva('Weapon 1 Set 3'), true);
  assert.equal(reserva('Weapon 1', 2), true); assert.equal(reserva('Weapon 1 Swap', 2), false);
  assert.equal(reserva('Weapon 2 Set 3', 3), false);
  for (const s of ['Ring 1', 'Gloves', 'Body Armour']) assert.equal(reserva(s, 2), false);
});

test('queda grande no DPS da tela do jogo faz da peça uma troca, só para quem pediu dano', () => {
  const dano = { id: 'x', pesos: { dps: 1 }, minimos: {} }, vida = { id: 'y', pesos: { ehp: 1 }, minimos: {} };
  assert.ok(Math.abs(caiNaTela(100, 80, dano) + 20) < 1e-9);
  assert.equal(caiNaTela(100, 97, dano), 0); assert.equal(caiNaTela(100, 130, dano), 0); assert.equal(caiNaTela(0, 0, dano), 0);
  assert.equal(caiNaTela(100, 80, vida), 0);
});
