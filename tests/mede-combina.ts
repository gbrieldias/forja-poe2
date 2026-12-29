// Compara algoritmos de conjunto com a busca exaustiva. Uso: node ferramentas/mede-melhorar.mjs combina <build> <espaços>. Não entra no npm test.
import { abre, objetivo } from './apoio/forja';
import { limpo, planos, preve } from '../shared/combina';
import { antiga, cena, chaveDe, combina, mediana, todos } from './apoio/conjuntos';
const [id, lista, por, semente] = process.argv.slice(2);
void (async () => {
  const { f, nivel, fecha } = await abre(id);
  try {
    await objetivo(f, 'forja', { dps: 1, ehp: 0.5, golpe: 0.5 });
    await mediana(f, lista.split(','), nivel, Number(semente));
    const c = await cena(f, lista.split(','), nivel, Number(por), Number(semente), true), precos = c.ops.map((x) => x.divine!).sort((a, b) => a - b), t0 = performance.now(), tudo = await todos(c, 3, Infinity), seg = (performance.now() - t0) / 1000;
    for (const [nome, teto] of [['curto', precos[Math.floor(precos.length / 2)]], ['largo', precos[Math.floor(precos.length * 0.7)] * 3]] as const) {
      const dentro = tudo.filter((x) => x.custo! <= teto * 1.0001), certos = dentro.filter((x) => limpo(x)).sort((a, b) => b.ganho - a.ganho), top = new Set(certos.slice(0, 10).map((x) => chaveDe(x.ids))), otimo = certos[0]?.ganho ?? 0;
      const ids = antiga(dentro, c.ops, teto, 3), velho = tudo.find((x) => chaveDe(x.ids) === chaveDe(ids));
      const saida: object[] = [], por = new Map(tudo.map((x) => [chaveDe(x.ids), x])), vale = (ids: string[]) => { const x = por.get(chaveDe(ids)); return !x || x.custo! > teto * 1.0001 ? null : x; };
      // concorrentes com a mesma quantia de contas: sorteio, subida de encosta com recomeço, genético, e só a previsão
      let z = 77; const ac = () => { z = (z * 1103515245 + 12345) % 2147483648; return z / 2147483648; }, um = <T>(l: T[]) => l[Math.floor(ac() * l.length)], slots = [...new Set(c.ops.map((x) => x.slot))], dos = (s: string) => c.ops.filter((x) => x.slot === s);
      const sorteado = () => { const s = [...slots].sort(() => ac() - 0.5).slice(0, 1 + Math.floor(ac() * 3)); return s.map((q) => um(dos(q)).id); }, disputa = (n: number) => { const v = new Map<string, number>(); return { v, conta: (ids: string[]) => { const k = chaveDe(ids); if (v.has(k)) return v.get(k)!; if (v.size >= n) return -Infinity; const x = vale(ids), g = !x ? -999 : !limpo(x) ? x.ganho - 100 : x.ganho; v.set(k, g); return g; }, topo: () => Math.max(0, ...v.values()) }; };
      const vizinho = (ids: string[]) => { const s = new Map(ids.map((i) => [c.ops.find((x) => x.id === i)!.slot, i])), q = um(slots); if (s.has(q) && s.size > 1 && ac() < 0.25) s.delete(q); else { if (!s.has(q) && s.size >= 3) s.delete(um([...s.keys()])); s.set(q, um(dos(q)).id); } return [...s.values()]; };
      const outros = (n: number) => { const a = disputa(n); for (let i = 0; i < n * 3; i++) a.conta(sorteado());
        const b = disputa(n); for (let i = 0; i < 400 && b.v.size < n; i++) { let x = sorteado(), g = b.conta(x); for (let j = 0; j < 25 && b.v.size < n; j++) { const y = vizinho(x), h = b.conta(y); if (h > g) { x = y; g = h; } } }
        const e = disputa(n); let pop = Array.from({ length: 24 }, sorteado); for (let i = 0; i < 60 && e.v.size < n; i++) { const o = pop.map((x) => ({ x, g: e.conta(x) })).sort((p, q) => q.g - p.g).slice(0, 10); pop = [...o.slice(0, 4).map((y) => y.x), ...Array.from({ length: 20 }, () => { const m = new Map([...um(o).x, ...um(o).x].sort(() => ac() - 0.5).map((q) => [c.ops.find((w) => w.id === q)!.slot, q])); let f1 = [...m.values()].slice(0, 3); if (ac() < 0.5) f1 = vizinho(f1); return f1; })]; }
        const so = new Map(tudo.filter((x) => x.ids.length === 1).map((x) => [x.ids[0], x.c])), pr = dentro.map((x) => { const y = preve(c.antes, x.ids.map((i) => so.get(i)!)); return { x, g: c.nota(y) }; }).filter((y) => limpo(y.g)).sort((p, q) => q.g.ganho - p.g.ganho)[0]?.x;
        return { sorteio: +a.topo().toFixed(2), encosta: +b.topo().toFixed(2), genetico: +e.topo().toFixed(2), soPrevisao: pr ? (pr.quebra.length ? 'QUEBRA' : +pr.ganho.toFixed(2)) : 0 }; };
      for (const contas of [150, 400]) { const n0 = c.contas(), t1 = performance.now(), r = await combina({ ops: c.ops, antes: c.antes, o: c.o, exige: c.exige, max: 3, teto, contas, calcula: c.calcula, nota: c.nota }), ok = r.filter((x) => limpo(x)).sort((a, b) => b.ganho - a.ganho), dcg = (l: number[]) => l.reduce((s, v, i) => s + Math.max(0, v) / Math.log2(i + 2), 0), k = Math.min(10, top.size);
        const usadas = c.contas() - n0; saida.push({ contas: usadas, ...outros(usadas), melhor: +(ok[0]?.ganho ?? 0).toFixed(2), recall: ok.filter((x) => top.has(chaveDe(x.ids))).length / (k || 1), precisao: ok.slice(0, k).filter((x) => top.has(chaveDe(x.ids))).length / (k || 1), ndcg: +(dcg(ok.slice(0, k).map((x) => x.ganho)) / (dcg(certos.slice(0, k).map((x) => x.ganho)) || 1)).toFixed(3), s: +((performance.now() - t1) / 1000).toFixed(1) }); }
      console.log(JSON.stringify({ id, teto: `${nome} ${teto.toFixed(1)}`, conjuntos: dentro.length, exaustivaS: +seg.toFixed(1), otimo: +otimo.toFixed(2), pecas: certos[0]?.ids.length ?? 0, comReprovada: certos[0]?.ids.some((i) => tudo.find((x) => x.ids.length === 1 && x.ids[0] === i)?.quebra.length) ?? false, antigo: velho ? (velho.quebra.length ? 'QUEBRA ' : '') + velho.ganho.toFixed(2) : 'nada', novo: saida }));
    }
    // sem limite de gasto e com uma peça caríssima: a recomendação achada contra a que a conta de tudo daria
    const cara = c.ops.reduce((a, b) => ((tudo.find((x) => x.ids.length === 1 && x.ids[0] === b.id)?.ganho ?? -99) > (tudo.find((x) => x.ids.length === 1 && x.ids[0] === a.id)?.ganho ?? -99) ? b : a)), ops = c.ops.map((x) => (x.id === cara.id ? { ...x, divine: 500 } : x)), preco = new Map(ops.map((x) => [x.id, x.divine!])), livre = tudo.map((x) => ({ ...x, custo: x.ids.reduce((s, i) => s + preco.get(i)!, 0) }));
    const rec = (l: typeof livre) => { const x = planos(l as never, 3).find((y) => y.nome === 'recomendado')?.f; return x ? `+${x.ganho.toFixed(2)} por ${x.custo!.toFixed(1)}` : 'nada'; };
    console.log(JSON.stringify({ id, teto: 'sem limite', certo: rec(livre), achado: rec((await combina({ ops, antes: c.antes, o: c.o, exige: c.exige, max: 3, teto: 0, contas: 400, calcula: c.calcula, nota: c.nota })) as never) }));
  } finally { fecha(); }
})().catch((e: Error) => { console.log('ERRO', id, e.stack); process.exit(1); });
