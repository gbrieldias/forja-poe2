// Números lidos no painel do jogo em 29/12/2026 (PoE 2 1.0), com a mesma pessoa trocando só a aljava. A Forja tem de chegar neles sozinha.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { Forja } from '../../main/src/builds/forja';
import { Ajudante } from '../../main/src/pob/ajudante';
import { abreGemas } from '../../main/src/pob/gemas';
import { abreAtributos } from '../../main/src/trade/atributos';
import { abreCategorias } from '../../main/src/trade/categorias';
import type { Personagem } from '../../shared/tipos';

const dados = path.resolve('dados'), j0 = JSON.parse(readFileSync('tests/dados/arqueira.json', 'utf8')) as Personagem;
const PRIMED = 'Rarity: RARE\nPandemonium Spire\nPrimed Quiver\nItem Level: 81\nImplicits: 1\n9% increased Attack Speed\nAdds 1 to 37 Lightning damage to Attacks\n28% increased Damage with Bow Skills\nAdds 11 to 26 Physical Damage to Attacks\nBow Attacks have +59% Surpassing chance to fire an additional Projectile\n+17 to Dexterity\n11% increased Attack Speed';
const JOIA = (nome: string, a: string, b: string) => `Item Class: Jewels\nRarity: Rare\n${nome}\nEmerald\n--------\nItem Level: 80\n--------\n${a}\n${b}\n--------\nPlace into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.`;
let f: Forja, a: Ajudante, dir: string;
const poe = async (m: (j: Personagem) => void = () => undefined): Promise<void> => { const j = structuredClone(j0); m(j); Object.assign(f.perfil!, { jogo: j, skills: [], tela: {}, combate: undefined }); f['refaz'](f.perfil!); await f.calcula(); };
const dps = (): number => f.estado().resumo!.skills.find((s) => s.gema === 'Ice Shot')!.jogo!;
const perto = (x: number, jogo: number, tol: number): void => assert.ok(Math.abs(x / jogo - 1) < tol, `${Math.round(x)}, e o jogo mostra ${jogo}`);
before(async () => {
  abreGemas(dados); abreAtributos(dados); abreCategorias(dados); dir = mkdtempSync(path.join(tmpdir(), 'forja-'));
  a = new Ajudante('ajudante/target/release/forja-ajudante.exe', '--motor', dados, path.join(dir, 'log'), 60_000); f = new Forja({ dados, usuario: dir, documentos: dir, versao: 'teste' }, a, a);
  await f.criaMao({ nome: 'Arqueira', classe: j0.classe, asc: j0.asc, nivel: j0.nivel });
});
after(() => { a.desliga(); f.fecha(); rmSync(dir, { recursive: true, force: true }); });

test('o DPS sai igual ao do painel, sem leitura nenhuma, com as duas aljavas', async () => {
  await poe(); perto(dps(), 50969.8, 0.01);
  const c = f.estado().resumo!.conta!.jogo!; perto(c.velocidade, 2.14, 0.002); perto(c.medio, 23817.66, 0.01);
  await poe((j) => { j.pecas['Weapon 2'].raw = PRIMED; }); perto(dps(), 48820, 0.015);
});
test('a aljava que deu mais dano no jogo é a que a Forja aponta', async () => {
  await poe((j) => { j.pecas['Weapon 2'].raw = PRIMED; });
  const o = (await f.compara({ raw: j0.pecas['Weapon 2'].raw })).op.find((x) => x.slot === 'Weapon 2')!, antes = dps();
  // no jogo, 48.820 para 50.969: +4,4%
  const ganho = o.novo.jogo!.dps / antes - 1; assert.ok(ganho > 0.03 && ganho < 0.06, String(ganho));
});
test('joia copiada no jogo é comparada em cada encaixe, e a que já estava no corpo não conta duas vezes', async () => {
  await poe((j) => { for (const k of Object.keys(j.pecas)) if (k.startsWith('Jewel')) delete j.pecas[k]; });
  const sem = dps(), t = JOIA('Joia Um', '8% increased Attack Damage', '8% increased Projectile Damage'), c = await f.compara({ texto: t });
  assert.deepEqual(c.naoCalculado, []); assert.equal(c.op.length, 3); assert.ok(c.op.every((o) => o.slot.startsWith('Jewel ') && o.perto && o.novo.jogo!.dps > sem));
  // lida com as joias no corpo, que a Forja ainda não conhece
  await f.aplicaSkills([{ nome: 'Ice Shot', en: 'Ice Shot', suporte: false, certeza: 3, valores: { nivel: 20, dps: 50969 }, suportes: j0.skills[0].suportes.slice() }]);
  perto(dps(), 50969, 0.001);
  await f.registra(t); await f.calcula(); perto(dps(), 50969, 0.001);
  assert.ok(f.perfil!.tela!['Ice Shot'].fator < 50969 / sem);
});
test('nível e DPS digitados à mão valem para qualquer habilidade, e os suportes ficam', async () => {
  await poe((j) => { j.skills[0].nivel = 14; j.skills.find((x) => x.en === 'Snipe')!.suportes = ['Rapid Attacks II']; });
  const s = (en: string) => f.estado().resumo!.skills.find((x) => x.gema === en)!;
  assert.equal(s('Ice Shot').nivel, 16);
  // primeiro o DPS, com o nível ainda errado; depois o nível: o ajuste não pode somar os dois
  await f.doPainel({ en: 'Ice Shot', dps: 50969 }); await f.doPainel({ en: 'Ice Shot', nivel: 20 });
  assert.equal(s('Ice Shot').nivel, 20); perto(s('Ice Shot').jogo!, 50969, 0.001); assert.equal(f.perfil!.jogo!.skills[0].nivel, 18); assert.deepEqual(f.perfil!.jogo!.skills[0].suportes, j0.skills[0].suportes);
  assert.ok(Math.abs(f.perfil!.tela!['Ice Shot'].fator - 1) < 0.01);
  const conta = s('Snipe').jogo!; await f.doPainel({ en: 'Snipe', dps: conta * 1.1 }); perto(s('Snipe').jogo!, conta * 1.1, 0.001); perto(s('Ice Shot').jogo!, 50969, 0.001);
  await f.doPainel({ en: 'Snipe', dps: null }); perto(s('Snipe').jogo!, conta, 0.001); assert.deepEqual(f.perfil!.jogo!.skills.find((x) => x.en === 'Snipe')!.suportes, ['Rapid Attacks II']);
  await assert.rejects(f.doPainel({ en: 'Nada', dps: 1 }));
});
