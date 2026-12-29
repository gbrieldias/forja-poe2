import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fatorTela, gemaDoId, julgaPeloJogo, naTela, peloJogo, resumoNaTela } from '../../shared/tela';
import { impacto } from '../../shared/impacto';
import { variacoes } from '../../shared/objetivos';
import { valida } from '../../shared/validadores';
import type { Conta, Resumo } from '../../shared/tipos';

const conta = (dps: number) => ({ dps: 900, jogo: { dps, medio: 500, velocidade: 2, semRage: dps / 2 } }) as Conta;
test('a conta parte do DPS que o jogo mostra, e a troca entra em cima dele', () => {
  const f = fatorTela(48820, 45217)!, antes = naTela(conta(45217), f), depois = naTela(conta(45217 * 1.1), f);
  assert.equal(Math.round(antes.jogo!.dps), 48820); assert.equal(Math.round(depois.jogo!.dps), 53702); assert.equal(Math.round(antes.jogo!.semRage!), 24410);
  assert.equal(antes.dps, 900); assert.equal(antes.jogo!.medio, 500);
});
test('longe demais da conta, o número do jogo não é usado', () => {
  assert.equal(fatorTela(48820, 10000), null); assert.equal(fatorTela(100, 45217), null); assert.equal(fatorTela(48820, 0), null);
  const c = conta(10); assert.equal(naTela(c, undefined), c); assert.equal(naTela({ dps: 5 } as Conta, 1.1).jogo, undefined);
});
test('cada habilidade tem o seu número, e as outras não mudam', () => {
  assert.equal(gemaDoId('Ice Shot#1'), 'Ice Shot');
  const r = { usar: 'Ice Shot#1', conta: conta(100), skills: [{ gema: 'Ice Shot', jogo: 100 }, { gema: 'Snipe', jogo: 100 }] } as unknown as Resumo, n = resumoNaTela(r, { 'Ice Shot': { dps: 110, fator: 1.1, quando: 1 } });
  assert.deepEqual(n.skills.map((s) => Math.round(s.jogo!)), [110, 100]); assert.equal(Math.round(n.conta!.jogo!.dps), 110); assert.equal(r.skills[0].jogo, 100); assert.equal(resumoNaTela(r), r);
  assert.deepEqual(valida('build.tela', { dps: null }), { dps: null }); assert.throws(() => valida('build.tela', { dps: 0 }));
});
test('a porcentagem da troca é a do número que a pessoa vê, e a do inimigo aparece quando é outra', () => {
  const c = (jogo: number, dps: number, dot = 0) => ({ dps, jogo: { dps: jogo, medio: 1, velocidade: 1 }, ficha: {}, of: { TotalDotDPS: dot } }) as unknown as Conta, a = c(48820, 40000), n = c(53702, 48000);
  assert.equal(julgaPeloJogo(a, [n], 'build'), true); assert.equal(variacoes(peloJogo(a), peloJogo(n)).dps, 10); assert.equal(variacoes(a, n).dps, 20);
  const l = impacto(peloJogo(a), peloJogo(n), { fire: 75, cold: 75, lightning: 75, chaos: null } as never).numeros; assert.deepEqual(l.slice(0, 2).map((x) => [x.nome, x.dif]), [['Dano', '+10%'], ['Contra o inimigo', '+20%']]);
  assert.equal(impacto(peloJogo(a), peloJogo(c(53702, 44000)), {} as never).numeros.some((x) => x.id === 'inimigo'), false);
  assert.equal(julgaPeloJogo(a, [n], 'boss'), false); assert.equal(julgaPeloJogo(c(100, 1000, 900), [n], 'build'), false); assert.equal(julgaPeloJogo(a, [{ ...n, jogo: undefined }], 'build'), false);
  const parada = { ...n, dps: 0, jogo: undefined } as Conta; assert.equal(julgaPeloJogo(a, [parada], 'build'), true); assert.equal(variacoes(peloJogo(a), peloJogo(parada)).dps, -100);
});
