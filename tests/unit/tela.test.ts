import assert from 'node:assert/strict';
import { test } from 'node:test';
import { naLuta, doPainel, fatorTela, gemaDoId, julgaPeloJogo, naTela, peloJogo, resumoNaTela, revisaTela } from '../../shared/tela';
import { impacto } from '../../shared/impacto';
import { variacoes } from '../../shared/objetivos';
import { valida } from '../../shared/validadores';
import type { Conta, Resumo } from '../../shared/tipos';

const conta = (dps: number) => ({ dps: 900, jogo: { dps, medio: 500, velocidade: 2, semRage: dps / 2 } }) as Conta;
test('a conta parte do DPS que o jogo mostra, e a troca entra em cima dele', () => {
  const f = fatorTela(48820, 45217)!, antes = naTela(conta(45217), f), depois = naTela(conta(45217 * 1.1), f);
  assert.equal(Math.round(antes.jogo!.dps), 48820); assert.equal(Math.round(depois.jogo!.dps), 53702); assert.equal(Math.round(antes.jogo!.semRage!), 24410);
  // o dano médio acompanha: DPS é o médio vezes os usos por segundo
  assert.equal(antes.dps, 900); assert.equal(Math.round(antes.jogo!.medio), 540);
});
test('longe demais da conta, o número do jogo não é usado', () => {
  assert.equal(fatorTela(48820, 10000), null); assert.equal(fatorTela(100, 45217), null); assert.equal(fatorTela(48820, 0), null);
  const c = conta(10); assert.equal(naTela(c, undefined), c); assert.equal(naTela({ dps: 5 } as Conta, 1.1).jogo, undefined);
});
test('longe demais fica marcado até a build fechar com o jogo, e aí a conta parte dele', () => {
  const t = { Eviscerate: { dps: 180456, fator: 1, quando: 1, longe: 65453 } }, sk = (jogo: number) => [{ gema: 'Eviscerate', jogo }];
  assert.deepEqual(revisaTela(t, sk(70000)).Eviscerate, { ...t.Eviscerate, longe: 70000 }, 'ainda longe: segue avisando, com a conta de agora');
  const certa = revisaTela(t, sk(179000)).Eviscerate; assert.equal(certa.longe, undefined); assert.ok(Math.abs(certa.fator - 180456 / 179000) < 1e-9);
  assert.deepEqual(revisaTela(t, []), t, 'sem a habilidade na conta, nada muda');
  const antes = { Eviscerate: { dps: 110, fator: 1.1, quando: 1, remede: true } }; assert.deepEqual(revisaTela(antes, sk(110)).Eviscerate, { dps: 110, fator: 1, quando: 1 }, 'peça que já estava no corpo não soma duas vezes');
  assert.equal(revisaTela({ Eviscerate: { dps: 110, fator: 1.1, quando: 1 } }, sk(110), ['Eviscerate']).Eviscerate.fator, 1, 'nível que esperava a peça');
  const boa = { Eviscerate: { dps: 100, fator: 1.1, quando: 1 } }; assert.deepEqual(revisaTela(boa, sk(300)), boa, 'trocar de peça depois não desfaz o que já fechou');
});
test('cada habilidade tem o seu número, e as outras não mudam', () => {
  assert.equal(gemaDoId('Ice Shot#1'), 'Ice Shot');
  const r = { usar: 'Ice Shot#1', conta: conta(100), skills: [{ gema: 'Ice Shot', jogo: 100 }, { gema: 'Snipe', jogo: 100 }] } as unknown as Resumo, n = resumoNaTela(r, { 'Ice Shot': { dps: 110, fator: 1.1, quando: 1 } });
  assert.deepEqual(n.skills.map((s) => Math.round(s.jogo!)), [110, 100]); assert.equal(Math.round(n.conta!.jogo!.dps), 110); assert.equal(r.skills[0].jogo, 100); assert.equal(resumoNaTela(r), r);
  assert.deepEqual(valida('build.tela', { en: 'Snipe', dps: null }), { en: 'Snipe', dps: null }); assert.throws(() => valida('build.tela', { en: 'Snipe', dps: 0 })); assert.throws(() => valida('build.tela', { en: 'Snipe', nivel: 41 })); assert.throws(() => valida('build.tela', { dps: 10 }));
});
test('a porcentagem da troca é a do número que a pessoa vê, e a do inimigo aparece quando é outra', () => {
  const c = (jogo: number, dps: number, dot = 0) => ({ dps, jogo: { dps: jogo, medio: 1, velocidade: 1 }, ficha: {}, of: { TotalDotDPS: dot } }) as unknown as Conta, a = c(48820, 40000), n = c(53702, 48000);
  assert.equal(julgaPeloJogo(a, [n], 'build'), true); assert.equal(variacoes(peloJogo(a), peloJogo(n)).dps, 10); assert.equal(variacoes(a, n).dps, 20);
  const l = impacto(peloJogo(a), peloJogo(n), { fire: 75, cold: 75, lightning: 75, chaos: null } as never).numeros; assert.deepEqual(l.slice(0, 2).map((x) => [x.nome, x.dif]), [['Dano', '+10%'], ['Contra o inimigo', '+20%']]);
  assert.equal(impacto(peloJogo(a), peloJogo(c(53702, 44000)), {} as never).numeros.some((x) => x.id === 'inimigo'), false);
  assert.equal(julgaPeloJogo(a, [n], 'boss'), false); assert.equal(julgaPeloJogo(c(100, 1000, 900), [n], 'build'), false); assert.equal(julgaPeloJogo(a, [{ ...n, jogo: undefined }], 'build'), false);
  const parada = { ...n, dps: 0, jogo: undefined } as Conta; assert.equal(julgaPeloJogo(a, [parada], 'build'), true); assert.equal(variacoes(peloJogo(a), peloJogo(parada)).dps, -100);
});
test('o segundo número só existe quando o painel do jogo escreve outro', () => {
  const j = { dps: 200, medio: 1, velocidade: 1 };
  assert.equal(naLuta({ ...j, painel: 100 }), 200); assert.equal(naLuta(j), null); assert.equal(naLuta({ ...j, painel: 200.1 }), null); assert.equal(naLuta(undefined), null);
  assert.equal(naTela({ dps: 1, jogo: { ...j, painel: 100, noPainel: { medio: 10, velocidade: 2 } } } as unknown as Conta, 1.5).jogo!.noPainel!.medio, 15);
});
test('com Ambush, ou em habilidade que o jogo mostra por uso, a comparação é com o número do painel', () => {
  const s = { gema: 'Shadow Assault', jogo: 200, painel: 100 }; assert.equal(doPainel(s), 100); assert.equal(doPainel({ jogo: 200 }), 200);
  // o que foi medido com o Ambush dentro da conta é medido de novo, uma vez só
  const velho = { 'Shadow Assault': { dps: 101, fator: 0.505, quando: 1 } }, novo = revisaTela(velho, [s]); assert.deepEqual(novo['Shadow Assault'], { dps: 101, fator: 1.01, quando: 1, painel: true });
  assert.deepEqual(revisaTela(novo, [{ ...s, painel: 150 }]), novo, 'trocar de peça depois não desfaz');
  const longe = { 'Shadow Assault': { dps: 101, fator: 1, quando: 1, longe: 200 } }; assert.equal(revisaTela(longe, [s])['Shadow Assault'].longe, undefined);
  const r = resumoNaTela({ usar: 'Shadow Assault#1', conta: { dps: 900, jogo: { dps: 200, painel: 100, medio: 1, velocidade: 1 } }, skills: [s] } as unknown as Resumo, novo);
  assert.equal(r.skills[0].painel, 101); assert.equal(r.skills[0].jogo, 202); assert.equal(r.conta!.jogo!.painel, 101);
});
