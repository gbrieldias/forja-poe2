import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pronto } from '../../shared/pronto';
import type { AlvoGuardado, Craft } from '../../shared/tipos';
import { valida } from '../../shared/validadores';
import { julga, leMods, type ContaMapa } from '../../shared/waystone';

// ---------- Waystone ----------
/** todos os modificadores de Waystone do jogo na 1.0.1, com o maior valor de cada um */
const JOGO = ['Monsters deal 24% of Damage as Extra Fire', 'Monsters deal 24% of Damage as Extra Cold', 'Monsters deal 24% of Damage as Extra Lightning', 'Monsters deal 24% of Damage as Extra Chaos', '24% increased Monster Damage', 'Monsters have 15% increased Attack, Cast and Movement Speed',
  'Monsters have 300% increased Critical Hit Chance', 'Monsters have +30% Critical Damage Bonus', '30% more Monster Life', '+40% Monster Elemental Resistances', 'Monsters are Armoured', 'Monsters are Evasive', 'Monsters gain 25% of maximum Life as Extra maximum Energy Shield', 'Monsters have 40% chance to Poison on Hit',
  'Monsters have 25% chance to inflict Bleeding on Hit', 'Monsters have 79% increased Stun Threshold', 'Monsters have 79% increased Ailment Threshold', 'Monsters Break Armour equal to 45% of Physical Damage dealt', 'Monsters have 50% increased Accuracy Rating', 'Monsters have 110% increased Stun Buildup',
  'Monster have 130% increased Elemental Ailment Application', 'Monsters fire 3 additional Projectiles', 'Monsters have 50% increased Area of Effect', 'Players are periodically Cursed with Enfeeble', 'Players are periodically Cursed with Temporal Chains', 'Players are periodically Cursed with Elemental Weakness',
  'Area has patches of Ignited Ground', 'Area has patches of Chilled Ground', 'Area has patches of Shocked Ground', 'Monster Damage Penetrates 16% Elemental Resistances', '-10% maximum Player Resistances', 'Players gain 35% reduced Flask Charges', 'Players have 40% less Recovery Rate of Life and Energy Shield',
  'Players have 30% less Cooldown Recovery Rate', 'Monsters take 30% reduced Extra Damage from Critical Hits', '50% less effect of Curses on Monsters', 'Rare Monsters have 1 additional Modifier'];
const l = (...t: string[]) => t.map((x) => ({ t: x }));
const antes = { golpes: 100, dps: 1000, regen: 0, recarga: 0, resist: [75, 75, 75, 40], vida: 2000, escudo: 0, armadura: 5000, evasao: 100, soma: [90, 75, 80, 40] };
const conta = (cada: Record<string, Partial<ContaMapa['todos']>>, todos: Partial<ContaMapa['todos']>): ContaMapa => ({ antes, cada: Object.entries(cada).map(([id, x]) => ({ ...antes, ...x, id })), todos: { ...antes, ...todos } });
const way = (linhas: { t: string; pt?: string }[], c: ContaMapa | null, nunca: string[] = []) => julga({ nome: 'x', tier: 15, corrompida: false, linhas, nunca }, c);

test('waystone: todos os modificadores do jogo são conhecidos, um por regra', () => {
  const r = leMods(l(...JOGO)); assert.deepEqual(r.desconhecidas, []); assert.deepEqual(r.premios, []);
  assert.equal(new Set(r.mods.map((m) => m.id)).size, JOGO.length);
  assert.deepEqual(leMods(l('-7(-10-3)% maximum Player Resistances')).mods[0].k, { maximo: 7 });
});
test('waystone: sem nada contra, pode fazer; o corte sobe o aviso', () => {
  assert.equal(way(l('Area has patches of Chilled Ground'), conta({}, {})).selo, 'pode');
  assert.equal(way(l('24% increased Monster Damage'), conta({ dano: { golpes: 90 } }, { golpes: 90 })).selo, 'pode');
  assert.equal(way(l('24% increased Monster Damage'), conta({ dano: { golpes: 80 } }, { golpes: 80 })).selo, 'cuidado');
  assert.equal(way(l('24% increased Monster Damage'), conta({ dano: { golpes: 60 } }, { golpes: 60 })).selo, 'perigo');
  // cada um passa, e os dois juntos não
  assert.equal(way(l('24% increased Monster Damage', 'Monsters deal 24% of Damage as Extra Fire'), conta({ dano: { golpes: 88 }, 'extra-fogo': { golpes: 88 } }, { golpes: 62 })).selo, 'perigo');
});
test('waystone: o desconhecido e a falta de build nunca viram "pode fazer"', () => {
  const r = way(l('Something new'), conta({}, {})); assert.equal(r.selo, 'confira'); assert.deepEqual(r.desconhecidas, ['Something new']);
  assert.equal(way(l(JOGO[4]), null).selo, 'confira'); assert.equal(way(l(JOGO[4]), null).golpes, null);
});
test('waystone: o que a pessoa nunca faz é perigo mesmo sem mudar a conta', () => {
  const r = way(l('Area has patches of Shocked Ground', '30% more Monster Life'), conta({}, {}), ['chao-raio']);
  assert.equal(r.selo, 'perigo'); assert.match(r.titulo, /nunca/); assert.equal(r.linhas[0].id, 'chao-raio'); assert.equal(Math.round(r.tempo!), 30);
});
test('waystone: prêmio não é perigo, e o texto do jogo traduzido continua na tela', () => {
  const r = way([{ t: '30% increased Rarity of Items found' }, { t: '24% increased Monster Damage', pt: '24% de Dano de Monstros aumentado' }], conta({ dano: { golpes: 95 } }, { golpes: 95 }));
  assert.equal(r.premios.length, 1); assert.equal(r.linhas[0].pt, '24% de Dano de Monstros aumentado'); assert.equal(r.selo, 'pode');
});

// ---------- craft pronto ----------
const vida: AlvoGuardado = { id: 'IncreasedLife|Prefix', nome: 'Vida', ate: '+(120-129) to maximum Life', nivel: 60, tier: 3 }, fogo: AlvoGuardado = { id: 'FireResistance|Suffix', nome: 'Fogo', ate: '+(41-45)% to Fire Resistance', nivel: 71, tier: 2 };
const mod = (t: string, tipo: 'Prefix' | 'Suffix', grupo: string, nivel: number) => ({ t, pt: t, tipo, tier: 1, de: 8, melhor: 1, familia: `${tipo}|${grupo}`, nivel });
const peca = (mods: Craft['mods'], o: Partial<Craft> = {}): Craft => ({ rar: 'RARE', ilvl: 82, corrompido: false, podeRaro: true, limite: { Prefix: 3, Suffix: 3 }, usados: { Prefix: mods.filter((m) => m.tipo === 'Prefix').length, Suffix: mods.filter((m) => m.tipo === 'Suffix').length }, incertas: 0, duvida: [], topo: 82, familias: 0, noTopo: 0, mods, ...o });
const V = mod('+125 to maximum Life', 'Prefix', 'IncreasedLife', 65), F = mod('+42% to Fire Resistance', 'Suffix', 'FireResistance', 71);
const s = (c: Craft, a = [vida, fogo], n = a.length) => pronto('x', 'y', c, a, n);

test('craft: só para quando saiu tudo o que foi pedido', () => {
  assert.equal(s(peca([V, F])).selo, 'saiu'); assert.equal(s(peca([V])).selo, 'continue'); assert.equal(s(peca([V]), undefined, 1).selo, 'saiu');
});
test('craft: tier fraco não conta, e ocupa o lugar do forte', () => {
  const r = s(peca([{ ...V, nivel: 20 }, F])); assert.equal(r.alvos[0].estado, 'fraco'); assert.equal(r.selo, 'semlugar');
});
test('craft: mesma família com outro texto não é o que a pessoa quer', () => {
  assert.equal(s(peca([mod('+42% to Cold Resistance', 'Suffix', 'FireResistance', 71)]), [fogo]).alvos[0].estado, 'falta');
});
test('craft: sem espaço, corrompida e com linha em dúvida', () => {
  const outro = (i: number) => mod(`+${i} to Strength`, 'Suffix', `S${i}`, 10);
  assert.equal(s(peca([V, outro(1), outro(2), outro(3)])).selo, 'semlugar');
  assert.equal(s(peca([V], { corrompido: true })).selo, 'fechada');
  assert.equal(s(peca([V], { duvida: ['12% increased Armour'], incertas: 1 })).selo, 'confira');
  // peça mágica ainda vira rara: o espaço que vale é o de depois
  assert.equal(s(peca([V], { rar: 'MAGIC', limite: { Prefix: 1, Suffix: 1 }, rara: 3 })).selo, 'continue');
});
test('os ajustes novos passam pela validação e lixo não entra', () => {
  valida('ajustes.muda', { nunca: ['chao-raio'], meta: { alvos: [vida], precisa: 1, tipo: 'Helmet' } }); valida('ajustes.muda', { meta: null });
  assert.throws(() => valida('ajustes.muda', { nunca: ['<script>'] })); assert.throws(() => valida('ajustes.muda', { meta: { alvos: [vida], precisa: 0, tipo: 'x' } }));
});
