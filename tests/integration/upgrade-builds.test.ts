// O mesmo otimizador em outras classes: a mesma peça vale coisas diferentes em builds diferentes, e uma troca que desliga algo não é recomendada.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classe, melhorOferta, type Oferta } from '../../shared/recomenda';
import { abre, objetivo, rara, veste } from '../apoio/forja';
import { leLink } from '../apoio/mercado';

const FORJA = { dps: 1, ehp: 0.5, golpe: 0.5 }, tira = (t: string) => t.replace(/\d+(\.\d+)?/g, '#');
test('5. ganho que desliga o que a build usa não é recomendado sem aviso', async () => {
  const { f, fecha } = await abre('b00');
  try {
    await objetivo(f, 'forja', FORJA);
    await veste(f, 'Amulet', rara('Stellar Amulet', ['+50 to Spirit', '+24 to all Attributes', '+14% to all Elemental Resistances'], 'Em uso'));
    const c = await f.compara({ raw: rara('Stellar Amulet', ['+50 to Spirit', '+3 to Level of all Projectile Skills', '+14% to all Elemental Resistances', '40% increased Critical Damage Bonus']), slots: ['Amulet'] }), o = c.op[0], v = o.veredito;
    assert.ok((v.medidas.dps ?? 0) > 5, JSON.stringify(v.medidas)); assert.ok(v.quebra.length, 'a falta de atributo tem de aparecer');
    const k: Oferta = { id: 'a', slot: 'Amulet', nome: 'a', ganho: v.pontos, dano: v.medidas.dps!, vida: v.vida_pct, divine: 1, troca: '', selo: v.selo, quebra: v.quebra, perde: o.perde, reserva: false, velho: false, unico: false };
    assert.ok(['condicionado', 'incompativel'].includes(classe(k, f.estado().ajustes.regua))); assert.equal(melhorOferta([k], f.estado().ajustes.regua), null);
  } finally { fecha(); }
});
test('9. o mesmo anel, builds diferentes: os pesos da pesquisa mudam', async () => {
  const ve = async (id: string) => {
    const { f, nivel, fecha } = await abre(id);
    try {
      await objetivo(f, 'forja', FORJA); await veste(f, 'Ring 1', rara('Prismatic Ring', ['+30 to maximum Life', '+20 to maximum Mana'], 'Em uso'));
      const a = await f.analisa({ slot: 'Ring 1', nivel, completa: false }), p = a.planos.find((y) => y.id === 'forja')!;
      assert.ok(p, `${id}: ${a.deixadas.map((d) => d.porque).join()}`);
      return { pesos: Object.fromEntries(leLink(p.link).stats.find((g) => g.type === 'weight')!.filters.map((y) => [y.id, y.value!.weight!])), bons: a.mods.filter((m) => m.papel === 'prioritario' || m.papel === 'desejavel').map((m) => tira(m.t)) };
    } finally { fecha(); }
  };
  const [a, b] = await Promise.all([ve('b13'), ve('b22')]);
  assert.notDeepEqual(Object.keys(a.pesos).sort(), Object.keys(b.pesos).sort());
  assert.ok(a.bons.some((t) => /to Attacks$/.test(t)), a.bons.join(' | ')); assert.notDeepEqual(a.bons, b.bons);
});
