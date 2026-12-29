// O otimizador de peças no motor de verdade. Cada teste é uma situação em que copiar os atributos da peça em uso daria a resposta errada.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { com, type Forja } from '../../main/src/builds/forja';
import { aconselha, classe, melhorOferta, primeiro, type Oferta } from '../../shared/recomenda';
import { diagnostica } from '../../shared/diagnostico';
import type { AnaliseSlot, Comparacao, Conta } from '../../shared/tipos';
import { abre, linhas, objetivo, rara, veste, type Aberta } from '../apoio/forja';
import { leLink } from '../apoio/mercado';

const FORJA = { dps: 1, ehp: 0.5, golpe: 0.5 }, LUVA = 'Blacksteel Gauntlets';
// frio 40% cobre o que a build perde sem a luva; o raio de 15% é todo excedente
const FRACA = rara(LUVA, ['+40% to Cold Resistance', '+15% to Lightning Resistance', '+60 to maximum Life', '+20 to maximum Mana'], 'Em uso');
let x: Aberta, f: Forja, luva: AnaliseSlot;
const compara = async (g: Forja, slot: string, raw: string): Promise<Comparacao> => g.compara({ raw, slots: [slot] });
const oferta = (id: string, slot: string, c: Comparacao, divine: number | null = null): Oferta => { const o = c.op[0], v = o.veredito; return { id, slot, nome: c.item.nome, ganho: v.pontos, dano: v.medidas.dps ?? 0, vida: v.vida_pct, divine, troca: '', selo: v.selo, quebra: v.quebra, perde: o.perde, reserva: false, velho: false, unico: c.item.rar === 'UNIQUE' }; };
const regua = () => f.estado().ajustes.regua;
const texto = (t: string) => t.replace(/\d+(\.\d+)?/g, '#');
before(async () => { x = await abre('b13'); f = x.f; await objetivo(f, 'forja', FORJA); await veste(f, 'Gloves', FRACA); luva = await f.analisa({ slot: 'Gloves', nivel: x.nivel, completa: true }); });
after(() => x.fecha());

test('1. a rara recomendada não precisa ter nada da peça em uso', async () => {
  const usa = new Set(linhas(f.estado().resumo!.pecas['Gloves'])), nova = await compara(f, 'Gloves', rara(LUVA, [...luva.melhor!.linhas.map((l) => l.t)]));
  assert.ok(nova.op[0].veredito.pontos > 5 && !nova.op[0].veredito.quebra.length, String(nova.op[0].veredito.pontos));
  const outras = luva.melhor!.linhas.filter((l) => !usa.has(texto(l.t))); assert.ok(outras.length >= 3, luva.melhor!.linhas.map((l) => l.t).join(' | '));
  // e uma sem nenhuma linha em comum também é achada e recomendada: o frio que falta vem de "todas as resistências"
  const c = await compara(f, 'Gloves', rara(LUVA, ['+2 to Level of all Melee Skills', '14% increased Attack Speed', 'Adds 16 to 27 Physical Damage to Attacks', '+15% to all Elemental Resistances']));
  assert.ok(linhas(c.item).every((l) => !usa.has(l)) && c.op[0].veredito.pontos > 5 && !c.op[0].veredito.quebra.length, c.op[0].veredito.quebra.join());
  assert.equal(melhorOferta([oferta('nova', 'Gloves', c)], regua())?.id, 'nova');
  const q = leLink(luva.planos.find((p) => p.id === 'forja')!.link), pede = q.stats.filter((g) => g.type === 'and').flatMap((g) => g.filters.map((y) => y.id));
  assert.ok(pede.every((id) => /^pseudo_|^pseudo\./.test(id)), `a pesquisa só exige totais, nunca linhas da peça: ${pede.join()}`);
});
test('2. resistência que sobra pode virar dano; a que falta, não', async () => {
  const troca = await compara(f, 'Gloves', rara(LUVA, ['+40% to Cold Resistance', '14% increased Attack Speed', '+60 to maximum Life', '+20 to maximum Mana']));
  assert.ok(troca.op[0].veredito.pontos > 2 && !troca.op[0].veredito.quebra.length); assert.equal(troca.op[0].novo.ficha['LightningResist'], 75);
  const perde = await compara(f, 'Gloves', rara(LUVA, ['+15% to Lightning Resistance', '14% increased Attack Speed', '+60 to maximum Life', '+20 to maximum Mana']));
  assert.equal(perde.op[0].veredito.selo, 'Minimo'); assert.match(perde.op[0].veredito.quebra.join(), /frio/);
  assert.deepEqual(luva.exige.filter((e) => e.falta > 0).map((e) => e.id), ['resist:cold']);
});
test('3. números maiores nos mesmos atributos perdem para atributos que rendem mais', async () => {
  const maior = await compara(f, 'Gloves', rara(LUVA, ['+43% to Cold Resistance', '+45% to Lightning Resistance', '+90 to maximum Life', '+60 to maximum Mana'], 'Maior')), outra = await compara(f, 'Gloves', rara(LUVA, ['+40% to Cold Resistance', '14% increased Attack Speed', '+2 to Level of all Melee Skills'], 'Outra'));
  assert.ok(outra.op[0].veredito.pontos > maior.op[0].veredito.pontos + 3, `${outra.op[0].veredito.pontos} ${maior.op[0].veredito.pontos}`);
  assert.equal(melhorOferta([oferta('maior', 'Gloves', maior), oferta('outra', 'Gloves', outra)], regua())?.id, 'outra');
});
test('6. outra base participa, e a pesquisa principal não prende a base', () => {
  assert.ok(luva.bases.length > 1 && luva.bases.some((b) => !b.minha && b.ganho != null));
  assert.equal(leLink(luva.planos.find((p) => p.id === 'forja')!.link).type, undefined);
  assert.ok(luva.planos.every((p) => p.link.startsWith('https://pathofexile2.com/trade/search/')));
});
test('a soma de pontos que o site usa acompanha a conta', () => { assert.ok(luva.prova && luva.prova.n >= 30 && luva.prova.r > 0.8, JSON.stringify(luva.prova)); });
test('8. com objetivo de defesa, a defesa manda', async () => {
  const chaves = (a: AnaliseSlot) => a.mods.filter((m) => m.papel === 'prioritario' || m.papel === 'desejavel').map((m) => texto(m.t));
  const antes = chaves(luva); await objetivo(f, 'sobrevivencia', { ehp: 1, golpe: 1 });
  try {
    const a = await f.analisa({ slot: 'Gloves', nivel: x.nivel, completa: false }), agora = chaves(a);
    assert.ok(antes.includes('#% increased Attack Speed') && !agora.includes('#% increased Attack Speed'), agora.join(' | '));
    assert.ok(agora.some((t) => /maximum Life|Armour|Resistance/.test(t))); assert.ok((a.melhor!.v.ehp ?? 0) > 0);
  } finally { await objetivo(f, 'forja', FORJA); }
});
test('10. o melhor investimento está em outra peça', async () => {
  const anel = await f.analisa({ slot: 'Ring 1', nivel: x.nivel, completa: false }), l = primeiro([{ a: anel, ofertas: [] }, { a: luva, ofertas: [] }], 3, regua());
  assert.equal(l[0].slot, 'Gloves'); assert.ok(l[0].vale && l[0].ate > 5);
  const c = aconselha(anel, [], { ganho: 50, teto: '', regua: regua(), outro: l[0] })!; assert.equal(c.tipo, 'nada'); assert.match(c.texto, /rende mais em luvas/);
});
test('7. um único melhor que as raras é o recomendado', async () => {
  const F = f as unknown as { agora(): unknown; alvo(n: number, v: unknown): Promise<object>; pergunta<T>(o: string, a: object, v: unknown): Promise<T> }, v = F.agora();
  const r = await F.pergunta<{ raw: string }[]>('unicos', { ...(await F.alvo(1, v)), slot: 'Helmet', nivel: x.nivel, nomes: ['Atziri\'s Disdain', 'The Vertex', 'Goldrim', 'Constricting Command', 'The Smiling Knight', 'Black Sun Crest', 'Thrillsteel'] }, v);
  assert.ok(r.length >= 4); await veste(f, 'Helmet', rara('Ancient Visor', ['+20 to maximum Life'], 'Em uso'));
  const l: Oferta[] = []; for (const u of r) l.push(oferta(`u${l.length}`, 'Helmet', await compara(f, 'Helmet', u.raw), 1));
  const comum = oferta('rara', 'Helmet', await compara(f, 'Helmet', rara('Ancient Visor', ['+60 to maximum Life', '+20 to maximum Mana'])), 1), b = melhorOferta([comum, ...l], regua());
  assert.ok(b?.unico && b.ganho > comum.ganho, JSON.stringify([comum, ...l].map((o) => [o.nome, o.ganho, o.selo])));
});
test('4. mais DPS escrito na arma não é mais dano na habilidade', async () => {
  const base = f.estado().resumo!.pecas['Weapon 1'].base, antiga = rara(base, ['170% increased Physical Damage', '25% increased Attack Speed', 'Adds 14 to 24 Physical Damage', '+4 to Level of all Attack Skills'], 'Em uso');
  await veste(f, 'Weapon 1', antiga); const hoje = f.estado().resumo!.pecas['Weapon 1'].arma!.dps, c = await compara(f, 'Weapon 1', rara(base, ['170% increased Physical Damage', '25% increased Attack Speed', 'Adds 150 to 250 Fire Damage', 'Adds 130 to 220 Cold Damage']));
  assert.ok(c.item.arma!.dps > hoje, `${c.item.arma!.dps} ${hoje}`); assert.ok(c.op[0].veredito.medidas.dps! < 0, String(c.op[0].veredito.medidas.dps));
  assert.equal(classe(oferta('a', 'Weapon 1', c), regua()), 'downgrade'); assert.equal(melhorOferta([oferta('a', 'Weapon 1', c)], regua()), null);
});
test('o diagnóstico só traz o que a conta prova', () => {
  const c = f.estado().resumo!.conta!, muda = (ficha: Record<string, number>, of = {}): Conta => com(c, { ficha, of } as never), R = { fire: 75, cold: 75, lightning: 75, chaos: null };
  assert.ok(diagnostica(muda({ ColdResist: 60, ColdResistTotal: 60 }), R).some((a) => a.id === 'resist:cold' && a.pede?.[0].min === 15 && /60%/.test(a.prova)));
  assert.ok(!diagnostica(muda({ ColdResist: 75, ColdResistTotal: 75 }), R).some((a) => /cold/.test(a.id)));
});
