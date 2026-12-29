// Os anúncios da página até a lista da tela, com o ajudante de verdade. Página, peças e vendedores inventados.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estima } from '../../shared/anuncios';
import { abre } from '../apoio/forja';

const um = (n: string, vida: number, preco: string, fim: string) => `${n}\nWide Belt\nItem Level: 80\n+${vida} to maximum Life\n+${vida - 60}% to Fire Resistance\nAsking Price\n${preco}\n${fim}\n`;
const P1 = 'Showing 100 results (3,213 matched)\n' + Array.from({ length: 12 }, (_, i) => um(`Cinto ${'ABCDEFGHIJKL'[i]}`, 90 + i, i === 3 ? '700 × Exalted Orb' : '2 × Divine Orb', `Travel to Hideout\nListed ${i + 1} hours ago\nNomeSecreto${i}#${1000 + i}`)).join('');
const P2 = 'Showing 100 results (3,214 matched)\n' + um('Cinto A', 90, '1.5 × Divine Orb', 'Travel to Hideout\nListed 13 hours ago\nNomeSecreto0#1000') + um('Cinto Novo', 120, '1 × Divine Orb', 'Direct Whisper\nListed 2 minutes ago\nOutroNome#7777');
const L = 'https://pathofexile2.com/trade/search/poe2/Teste/abc';

test('a página vira lista, trazer de novo soma, e a pesquisa acompanhada conta só o que é novo', async () => {
  const { f, fecha } = await abre('b13');
  try {
    f.b.mercado = { ...(f.b.mercado ?? {}), liga: 'Teste', ligas: ['Teste'], quando: Date.now(), porDivine: { exalted: 350 }, nomes: {} } as never;
    const a = await f.precosCopiados(P1, L);
    assert.deepEqual([a.itens.length, a.total, a.entraram, a.semPreco, a.liga], [12, 3213, 12, 0, 'Teste']);
    assert.deepEqual([a.itens[0].ilvl, a.itens[0].imediata, a.itens[3].divine, a.itens[0].pt], [80, true, 2, ['+90 to maximum Life', '+30% to Fire Resistance']]);
    assert.equal(estima(a.itens, a.total)!.valor, 2);
    f.vigia({ nome: 'Cinto', link: L, limite: [1.8, 'divine'] });
    assert.equal(f.vigias()[0].ultima!.novos, 0, 'o que já estava na tela não é novo');
    const b = await f.precosCopiados(P2, L);
    assert.deepEqual([b.itens.length, b.entraram, b.total, b.itens[0].preco[0]], [13, 1, 3214, 1.5], 'o anúncio que baixou de preço é o mesmo');
    assert.equal(b.novosVigia, 2, 'o que baixou para dentro do limite também interessa');
    assert.deepEqual([f.guardados(L)!.itens.length, f.guardados(L + 'x'), f.vigias()[0].ultima!.menor], [13, null, 1]);
    // o nome de quem vende não fica em lugar nenhum
    assert.ok(!/NomeSecreto|OutroNome|#7777/.test(JSON.stringify([b, f.b.vigias])));
    f.esquecePreco(L); assert.equal(f.guardados(L), null);
    f.largaVigia(f.vigias()[0].id); assert.equal(f.vigias().length, 0);
    await assert.rejects(f.precosCopiados('uma linha\nqualquer\nsem peça\nnenhuma', L), /Nenhuma peça encontrada/);
  } finally { fecha(); }
});
