// O que trocar primeiro: o momento escolhe os pesos, e a ordem não esconde o que a troca tira.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Mapas } from '../../main/src/mapas/mapas';
import { agora } from '../../shared/agora';
import { OBJETIVO, pontos } from '../../shared/objetivos';
import { compensa, dizTroca, lugarDe, momento, perdas, poeEmOrdem, runasEmOrdem, sinal } from '../../shared/ordem';
import type { EstadoMapas, MapaFeito, OrdemTroca, PecaOrdem, RunaOrdem } from '../../shared/tipos';
import { valida } from '../../shared/validadores';

const mapas = (n: number, x: Partial<MapaFeito> = {}, mortes = 0): EstadoMapas => ({ ...new Mapas(path.resolve('dados'), path.join(tmpdir(), 'forja-ordem-nada')).estado(null, ''), ligado: true,
  lista: Array.from({ length: n }, (_, i): MapaFeito => ({ id: 'MapA', nome: 'A', pt: '', nivel: 80, t: 1 + i * 200, tempo: 120, vezes: 1, mortes: +(i < mortes), parada: '', dentro: false, desde: null, morreu: false, vale: true, ...x })) });
const ficha = { FireResist: 75, ColdResist: 75, LightningResist: 75, ChaosResist: 0, EffectiveLootRarityMod: 1.47, PhysicalMaximumHitTaken: 2200, ChaosMaximumHitTaken: 2000, FireMaximumHitTaken: 7000, ColdMaximumHitTaken: 7000, LightningMaximumHitTaken: 7000 };
const minimos = { fire: 75, cold: 75, lightning: 75, chaos: null };
const de = (m: EstadoMapas | null, f: Record<string, number> = {}, x: Partial<Parameters<typeof momento>[0]> = {}) => momento({ ficha: { ...ficha, ...f }, nivel: 88, objetivo: OBJETIVO, minimos, mapas: m, ...x });
const peca = (slot: string, ganho: number, x: Partial<PecaOrdem> = {}): PecaOrdem => ({ slot, lugar: lugarDe(slot), nome: slot, ganho, medidas: {}, linhas: ['+100 de vida'], perde: [], quebra: '', vale: ganho >= 3 && !x.quebra, ...x });
const runa = (ganho: number, sai = ''): RunaOrdem => ({ slot: 'Boots', lugar: 'Botas', nome: 'R', pt: '', sai, saiPt: '', ganho, medidas: {}, divine: null });

test('quem morre precisa de defesa, quem demora precisa de dano, quem faz as duas coisas precisa de raridade', () => {
  const d = de(mapas(8, {}, 3)); assert.equal(d.id, 'defesa'); assert.ok(d.objetivo.pesos.ehp! > d.objetivo.pesos.dps!); assert.match(d.motivos[0], /morreu em 3 dos últimos 8 mapas/);
  const l = de(mapas(8, { tempo: 900 })); assert.equal(l.id, 'dano'); assert.ok(l.objetivo.pesos.dps! > l.objetivo.pesos.ehp!);
  const r = de(mapas(8)); assert.equal(r.id, 'raridade'); assert.match(r.motivos[0], /47% de 100%/);
  assert.equal(de(mapas(8), { EffectiveLootRarityMod: 2.1 }).id, 'equilibrio');
});
test('sem mapas que cheguem, na campanha ou com a build de um guia, não inventa momento', () => {
  assert.equal(de(mapas(4)).id, 'equilibrio'); assert.match(de(mapas(4)).motivos[0], /Ainda não há 5 mapas/);
  for (const m of [de(null), de(mapas(8, {}, 3), {}, { nivel: 40 })]) assert.deepEqual(m.objetivo.pesos, { dps: 1, ehp: 1 });
});
test('ponto fraco entra na conta: resistência abaixo do mínimo e caos', () => {
  const m = de(mapas(8), { FireResist: 60 }); assert.equal(m.objetivo.pesos.fogo, 0.5); assert.equal(m.objetivo.pesos.frio, undefined); assert.equal(m.objetivo.pesos.caos, 0.25);
  assert.equal(de(mapas(8), { ChaosResist: 40 }).objetivo.pesos.caos, undefined); assert.equal(de(mapas(8), { ChaosMaximumHitTaken: 5000 }).objetivo.pesos.caos, undefined);
});
test('o objetivo da build só manda quando a pessoa pede, e os mínimos dela valem sempre', () => {
  const objetivo = { id: 'dano', pesos: { dps: 1 }, minimos: { vida: 1500 } };
  assert.deepEqual(de(mapas(8), {}, { objetivo, fixo: true }).objetivo, objetivo);
  const m = de(mapas(8), {}, { objetivo }); assert.equal(m.id, 'raridade'); assert.equal(m.objetivo.pesos.ehp, 1); assert.deepEqual(m.objetivo.minimos, { vida: 1500 });
  // a pesquisa no site recebe estes pesos: precisam passar pela porta
  assert.doesNotThrow(() => valida('melhora.busca', { slot: 'Ring 1', categoria: 'accessory.ring', teto: 0, moeda: 'divine', nivel: 88, objetivo: m.objetivo, liga: 'Standard', ilvl_min: 0, sem_corrompido: true, exige: [], fora: [], ganho: 3 }));
});
test('a ordem: a que só soma, a que troca um lado pelo outro, a que não compensa, a que quebra', () => {
  const l = poeEmOrdem([peca('Belt', 40, { quebra: 'Falta Força' }), peca('Helmet', 1), peca('Gloves', 9, { perde: ['Dano −8%'] }), peca('Ring 1', 4), peca('Boots', 6)]);
  assert.deepEqual(l.map((p) => p.slot), ['Boots', 'Ring 1', 'Gloves', 'Helmet', 'Belt']);
  const o = de(mapas(8)).objetivo; assert.deepEqual(perdas({ dps: -8.9, ehp: 11, mana: -40, raridade: -3 }, o), ['Dano por segundo −8,9%']);
  assert.ok(pontos({ raridade: 20 }, o) > 0); assert.equal(sinal('raridade', 31), '+31 pontos'); assert.equal(sinal('caos', 1), '+1 ponto');
});
test('runas: encaixe vazio primeiro, e trocar uma que já está lá pede mais', () => {
  assert.deepEqual(runasEmOrdem([runa(9, 'A'), runa(1.2), runa(1.5, 'B'), runa(0.4), runa(3)]).map((r) => [r.ganho, r.sai]), [[3, ''], [1.2, ''], [9, 'A']]);
});
test('vira um passo em O que fazer agora, e some quando nada compensa', () => {
  const o = (pecas: PecaOrdem[], runas: RunaOrdem[] = []): OrdemTroca => ({ momento: de(mapas(8)), pecas, runas });
  assert.equal(dizTroca(null), null); assert.equal(dizTroca(o([peca('Belt', 1)])), null);
  const t = dizTroca(o([peca('Ring 1', 8), peca('Belt', 4)], [runa(2)]))!; assert.match(t.titulo, /^Troque primeiro: /); assert.match(t.faz.join(' '), /R no encaixe vazio \(Botas\).*Na sequência: Cinto/);
  assert.match(dizTroca(o([], [runa(2)]))!.titulo, /runa/);
  const m = mapas(8); for (const p of m.rota.paradas) p.feita = true; m.rota.proxima = '';
  const l = agora({ mapas: m, nivel: 88, resist: null, guia: '', troca: t }); assert.ok(l.some((p) => p.id === 'troca'));
  assert.equal(lugarDe('Weapon 2', 'armour.quiver'), 'Aljava');
});

test('trocar um lado pelo outro só vale quando paga, e perder movimento ou raridade sempre aparece', () => {
  assert.equal(compensa(3.7, { dps: -17, ehp: 25 }, OBJETIVO), false);
  assert.equal(compensa(9, { dps: -17, ehp: 35 }, OBJETIVO), true);
  assert.equal(compensa(3.2, { ehp: 6 }, OBJETIVO), true); assert.equal(compensa(2, { ehp: 4 }, OBJETIVO), false);
  assert.deepEqual(perdas({ movimento: -30, raridade: -40, evasao: -50 }, OBJETIVO).length, 2);
});
