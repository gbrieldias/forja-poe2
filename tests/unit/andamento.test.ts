import assert from 'node:assert/strict';
import test from 'node:test';
import { avanca, dentroDe, type EtapaAnalise, etapaDe, parteDe, porcento } from '../../shared/andamento';
const RAPIDA: EtapaAnalise[] = ['sem', 'bases', 'medir', 'montar', 'conferir', 'pesos'], COMPLETA: EtapaAnalise[] = [...RAPIDA, 'lados', 'outras', 'juntos', 'restricoes', 'valores'];
test('as etapas cobrem de 0 a 100% sem voltar nem deixar buraco', () => {
  for (const [l, completa] of [[RAPIDA, false], [COMPLETA, true]] as const) {
    let fim = 0;
    for (const id of l) { const m = etapaDe(id, completa); assert.equal(m.de, fim, id); assert.ok(m.ate > m.de, id); fim = m.ate; }
    assert.equal(fim, 1);
  }
});
test('a barra espera a etapa acabar e só diz 100 no fim', () => {
  let v = 0.2; for (let i = 0; i < 3000; i++) { const n = avanca(v, 0.7); assert.ok(n >= v && n <= 0.7); v = n; }
  assert.equal(avanca(0.8, 0.7), 0.8); assert.equal(porcento(0.9999), 99); assert.equal(porcento(1), 100); assert.equal(porcento(0.29), 29);
});
test('as partes de uma peça se emendam, nas duas telas', () => {
  assert.deepEqual([parteDe('rapida', false).ate, parteDe('unicos', false).ate, parteDe('completa', false).ate], [parteDe('unicos', false).de, parteDe('completa', false).de, 1]);
  assert.deepEqual([parteDe('rapida', true).ate, parteDe('unicos', true).ate], [parteDe('unicos', true).de, 1]);
});
test('a etapa de uma peça ocupa só a parte dela na conta da build', () => {
  const x = dentroDe({ de: 0.5, ate: 1 }, 0.2, 0.4); assert.ok(Math.abs(x.de - 0.3) < 1e-9 && Math.abs(x.ate - 0.4) < 1e-9);
});
