// O Conselheiro em builds que vivem de coisas diferentes: lacaios, dano contínuo, segundo conjunto de armas e escudo de energia.
// O que o plano promete é conferido vestindo as peças de verdade, uma a uma, na ordem que ele manda.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { abre, objetivo, veste } from '../apoio/forja';
import { cena, mediana } from '../apoio/conjuntos';

const slots = ['Helmet', 'Ring 1', 'Belt'];
const confere = (id: string, estilo: string, semente = 3) => test(`${estilo} (${id}): o plano dá, vestido, o que prometeu`, async (t) => {
  const { f, nivel, fecha } = await abre(id);
  try {
    await objetivo(f, 'forja', { dps: 1, ehp: 0.5, golpe: 0.5 }); await mediana(f, slots, nivel, semente);
    const c = await cena(f, slots, nivel, 60, semente), m = await f.conselho({ opcoes: c.ops, teto: 0, max: 3, profundidade: 'rapida' }), p = m.planos.at(-1); assert.ok(m.calculados > 0);
    assert.ok(p, `nenhum plano entre ${m.calculados} conjuntos`);
    t.diagnostic(`${p.ids.length} peças, ${p.ganho.toFixed(1)}%, DPS ${(p.medidas.dps ?? 0).toFixed(1)}%, EHP ${(p.medidas.ehp ?? 0).toFixed(1)}%`);
    assert.ok((p.medidas.dps ?? 0) > -5 && (p.medidas.ehp ?? 0) > -5, 'recomendou trocar um lado pelo outro');
    for (const [i, x] of p.passos.entries()) { const o = c.ops.find((y) => y.id === x)!; await veste(f, o.slot, o.raw.replace(/^(Rarity: RARE\n)/, `$1V${i}`)); }
    const real = f.estado().resumo!.conta!; for (const k of ['Life', 'TotalEHP', 'FireResistTotal', 'EnergyShield']) assert.ok(Math.abs(real.ficha[k] - p.novo.ficha[k]) <= 1e-6 * Math.max(1, Math.abs(real.ficha[k])), `${k}: ${real.ficha[k]} e ${p.novo.ficha[k]}`);
    assert.ok(Math.abs(real.dps - p.novo.dps) <= Math.max(1, real.dps) * 1e-6, `DPS ${real.dps} e ${p.novo.dps}`); assert.equal(real.desligada, undefined);
  } finally { fecha(); }
});
confere('b25', 'lacaios', 8); confere('b03', 'dano contínuo'); confere('b00', 'segundo conjunto de armas'); confere('b29', 'escudo de energia');
