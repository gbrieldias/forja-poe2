// Ctrl+C num item: a resposta curta, por cima do veredito, e a lista do que foi copiado.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COPIADOS, decide, decideEm, mesmaPeca, poeCopia, resumeCopia } from '../../shared/decisao';
import { Vigia } from '../../main/src/clipboard/vigia';
import type { Comparacao, ItemCopiado, OpcaoTroca, Peca, Preco, Selo } from '../../shared/tipos';

const peca = (nome: string, ...l: string[]): Peca => ({ nome, nomePt: nome, base: 'Ruby Ring', basePt: '', rar: 'RARE', tipo: 'Ring', categoria: null, ilvl: 80, q: 0, nivelReq: 60, corrompido: false, linhas: l.map((t) => ({ t, pt: t })), naoLidas: [], concede: [] }) as unknown as Peca;
const op = (slot: string, atual: Peca | null, pontos: number, medidas: Record<string, number> = {}, selo: Selo = 'Upgrade', x = {}): OpcaoTroca => ({ slot, atual, novo: {}, perde: [], veredito: { selo, nome: '', pontos, medidas, dif: 0, pct: 0, vida_pct: 0, quebra: [], alertas: [], motivos: [], ...x } }) as unknown as OpcaoTroca;
const comp = (item: Peca, ...o: OpcaoTroca[]): Comparacao => ({ raw: '', item, antes: {}, op: o, nivelPersonagem: 89, naoCalculado: [], preco: null, idioma: null }) as unknown as Comparacao;
const novo = peca('Novo', '+80 to maximum Life'), a = peca('Anel A', '+10 to maximum Life'), b = peca('Anel B', '+20 to maximum Life');

test('melhor, pior e quase igual têm resposta direta, e com dois anéis ela diz qual sai', () => {
  assert.equal(decide(comp(novo, op('Ring 2', b, 6), op('Ring 1', a, 2)))!.titulo, 'Troque no Anel 2');
  assert.equal(decide(comp(novo, op('Helmet', a, 6)))!.titulo, 'Troque');
  assert.deepEqual([decide(comp(novo, op('Helmet', a, 1, {}, 'Marginal')))!.titulo, decide(comp(novo, op('Helmet', a, 1, {}, 'Marginal')))!.tom], ['Fique com a sua', '']);
  assert.equal(decide(comp(novo, op('Helmet', a, -8, {}, 'Downgrade')))!.tom, 'perda');
  assert.equal(decide(comp(novo, op('Ring 1', null, 2, {}, 'Marginal')))!.titulo, 'Use');
});
test('ganhar de um lado e perder muito do outro não vira um simples "troque"', () => {
  const d = decide(comp(novo, op('Helmet', a, 8, { dps: 8, ehp: -12 })))!; assert.equal(d.tom, 'alerta'); assert.match(d.porque, /perde 12% de vida efetiva/);
  assert.equal(decide(comp(novo, op('Helmet', a, 4, { dps: -9, ehp: 17 })))!.titulo, 'Mais defesa, menos dano');
  const q = decide(comp(novo, op('Ring 2', b, -2.1, { dps: -2.1, ehp: 6.5, raridade: -15 }, 'Downgrade')))!; assert.equal(q.titulo, 'Mais defesa, dano quase igual'); assert.match(q.porque, /o dano muda −2,1%.*Perde 15% de raridade/);
  assert.match(decide(comp(novo, op('Boots', a, 9, { dps: 9, movimento: -30 })))!.porque, /Perde 30% de velocidade/);
});
test('peça que derruba resistência ou desliga algo nunca recebe "troque"', () => {
  const r = decide(comp(novo, op('Helmet', a, 15, { dps: 15 }, 'Minimo', { resist: true, quebra: ['Resistência a fogo cai de 75% para 60%, abaixo do mínimo de 75%'] })))!;
  assert.deepEqual([r.titulo, r.tom], ['É melhor, mas cubra a resistência antes', 'alerta']); assert.match(r.porque, /fogo cai/);
  assert.equal(decide(comp(novo, op('Helmet', a, -5, {}, 'Incompativel', { quebra: ['A peça pede nível 92'] })))!.titulo, 'Fique com a sua');
  assert.equal(decide(comp(novo, op('Helmet', a, 20, {}, 'Incompativel', { quebra: ['A peça pede nível 92'] })))!.titulo, 'É melhor, mas ainda não troque');
});
test('copiar a peça que já está em uso diz isso, mesmo com outro nome e no pior dos dois lugares', () => {
  const igual = peca('Outro nome', '+10 to maximum Life'); assert.ok(mesmaPeca(a, igual)); assert.ok(!mesmaPeca(null, igual));
  const c = comp(igual, op('Ring 2', b, 4), op('Ring 1', a, 0, {}, 'Equivalente'));
  assert.deepEqual([decide(c)!.titulo, decide(c)!.porque], ['Você já usa esta peça', 'Está em Anel 1.']);
  assert.equal(decideEm(c, c.op[0]).titulo, 'Troque no Anel 2'); assert.equal(resumeCopia('x', 1, { comp: c }).pontos, null);
});
test('a lista guarda o mais novo primeiro, sem repetir, e o que não é peça entra com o preço', () => {
  const i = (id: number, texto: string): ItemCopiado => ({ id, texto, quando: id, nome: texto, rar: '', lugar: '', titulo: '', tom: '', pontos: null });
  let l: ItemCopiado[] = []; for (let n = 1; n <= 40; n++) l = poeCopia(l, i(n, `item ${n}`));
  assert.equal(l.length, COPIADOS); assert.equal(l[0].texto, 'item 40'); l = poeCopia(l, i(41, 'item 30')); assert.equal(l[0].id, 41); assert.equal(l.filter((x) => x.texto === 'item 30').length, 1);
  const p = resumeCopia('y', 2, { preco: { nome: 'Chaos Orb', classe: 'Moeda', item: null } as unknown as Preco }); assert.deepEqual([p.nome, p.titulo, p.pontos], ['Chaos Orb', 'Valor de mercado', null]);
  assert.equal(resumeCopia('z', 3, { comp: comp(novo, op('Ring 2', b, 6)) }).lugar, 'Anel 2');
});
test('cada Ctrl+C da pessoa é lido uma vez, e a cópia de fora do jogo ou da própria Forja não abre nada', async () => {
  let vez = 5, nossa = -1, lidas = 0; const v = new Vigia(() => vez, (x) => x === nossa, async () => `item ${++lidas}`), voltas = async (n: number) => { const l: string[] = []; for (let i = 0; i < n; i++) l.push(await v.olha()); return l.filter(Boolean); };
  v.naoOlhes(); assert.deepEqual(await voltas(3), [], 'o que já estava copiado antes de o jogo vir para a frente');
  vez++; assert.deepEqual(await voltas(5), ['item 1']);
  vez++; assert.deepEqual(await voltas(3), ['item 2'], 'o mesmo item copiado de novo abre de novo');
  vez++; nossa = vez; assert.deepEqual(await voltas(3), [], 'cópia feita por uma tecla da Forja');
  vez++; v.naoOlhes(); assert.deepEqual(await voltas(3), [], 'copiou em outro programa e voltou'); assert.equal(lidas, 2);
});
