// A busca de antes contra a de agora: mesma build, mesmo mercado simulado de 20.000 raras, mesmas 20 primeiras calculadas inteiras.
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { abre, objetivo } from '../apoio/forja';
import { diz, placar, type Placar } from '../apoio/compara';

const conta = (t: TestContext, id: string, p: Placar) => { t.diagnostic(`${id} ${p.slot}. Em uso: ${p.usa}`); t.diagnostic(`antiga: ${p.velha ? diz(p.velha) : p.erroVelha}`); for (const [k, n] of Object.entries(p.novas)) t.diagnostic(`${k}: ${diz(n)}`); };
const roda = async (id: string, slot: string): Promise<Placar> => { const { f, nivel, fecha } = await abre(id); try { await objetivo(f, 'forja', { dps: 1, ehp: 0.5, golpe: 0.5 }); return await placar(f, slot, nivel); } finally { fecha(); } };
test('põe na primeira página o que a antiga deixava para trás: peitoral em que duas resistências rendem juntas', async (t) => {
  const p = await roda('b20', 'Body Armour'), nova = p.novas['forja']; conta(t, 'b20', p);
  assert.ok(nova && p.velha); assert.ok(nova.media > p.velha.media, `${nova.media} ${p.velha.media}`); assert.ok(nova.max >= p.velha.max - 0.5);
  const novas = p.melhores.filter((m) => nova.pagina.has(m.a) && !p.velha!.pagina.has(m.a) && m.pontos > p.velha!.media); t.diagnostic(`acima da média da antiga e fora da primeira página dela: ${novas.length}, a melhor com ${novas[0]?.pontos.toFixed(1)}%; destas, ${novas.filter((m) => !p.velha!.ids.has(m.a)).length} nem passavam no filtro dela`);
  assert.ok(novas.length > 0);
});
test('com uma rara comum em uso, a nova não perde para a antiga', async (t) => {
  for (const [id, slot] of [['b13', 'Gloves'], ['b00', 'Amulet']]) { const p = await roda(id, slot), nova = p.novas['forja']; conta(t, id, p); assert.ok(nova && nova.max >= (p.velha?.max ?? 0) * 0.95 && nova.media >= (p.velha?.media ?? 0) * 0.95, diz(nova)); }
});
