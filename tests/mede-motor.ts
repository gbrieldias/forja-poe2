// Mede o motor de Melhorar contra a resposta certa: um mercado simulado pequeno o bastante para calcular TODAS as peças.
// Uso: node ferramentas/mede-melhorar.mjs motor <build> <espaços>. Não entra no npm test.
import { abre, objetivo, veste } from './apoio/forja';
import { acha, leLink, mercado, soma, type Anuncio, type Mod } from './apoio/mercado';
import { com } from '../main/src/builds/forja';
import { julga } from '../shared/veredito';
import type { Conta } from '../shared/tipos';
const [id, ...slots] = process.argv.slice(2), N = 1500;
void (async () => {
  const { f, nivel, fecha } = await abre(id);
  try {
    await objetivo(f, 'forja', { dps: 1, ehp: 0.5, golpe: 0.5 });
    const F = f as unknown as { agora(): unknown; alvo(n: undefined, v: unknown): Promise<object>; pergunta<T>(op: string, a: object, v: unknown): Promise<T> };
    for (const slot of slots) {
      let v = F.agora(), x = await F.alvo(undefined, v); const cat = f.estado().resumo!.pecas[slot].categoria!, o = f.estado().perfil!.objetivo;
      const sub = new Map<string, { nome: string; sub?: string; nivel: number; raw: string }>();
      for (const b of (await F.pergunta<{ l: { nome: string; sub?: string; nivel: number; raw: string; categoria: string }[] }>('bases', { ...x, slot, nivel }, v)).l.filter((q) => q.categoria === cat)) { const k = b.sub ?? b.nome; if (!sub.has(k) || b.nivel > sub.get(k)!.nivel) sub.set(k, b); }
      const usa: { raw: string; nome: string; mods: Mod[] }[] = []; for (const b of [...sub.values()].sort((a, b) => b.nivel - a.nivel).slice(0, 4)) usa.push({ raw: b.raw, nome: b.nome, mods: (await F.pergunta<{ l: Mod[] }>('sonda', { ...x, slot, nivel, raw: b.raw }, v)).l });
      type Cru = { erro?: string; muda: object; nivel: number; suportes: number; desligada?: string; nivelReq: number };
      const calcula = async (l: Anuncio[]) => { const q = await F.pergunta<{ antes: Conta; l: Cru[] }>('varias', { ...x, slot, l: l.map((a) => a.raw) }, v); return q.l.map((y) => { if (y.erro) return -999; const c = { ...com(q.antes, y.muda as never), nivel: y.nivel, suportes: y.suportes, desligada: y.desligada } as Conta, w = julga(q.antes, c, { nivelItem: y.nivelReq, nivelPersonagem: nivel, perde: [], regua: f.estado().ajustes.regua, objetivo: o }); return w.quebra.length ? -500 + w.pontos / 100 : w.pontos; }); };
      const usada = mercado(usa, 40, 99, 4), g0 = await calcula(usada), meio = usada[g0.map((g, i) => [g, i]).sort((a, b) => b[0] - a[0])[8][1]]; await veste(f, slot, meio.raw); v = F.agora(); x = await F.alvo(undefined, v);
      const l = mercado(usa, N, 7, 6), t0 = performance.now(), notas = new Map<Anuncio, number>(); for (let i = 0; i < N; i += 250) (await calcula(l.slice(i, i + 250))).forEach((g, k) => notas.set(l[i + k], g)); const ms = (performance.now() - t0) / N;
      const certos = [...l].sort((a, b) => notas.get(b)! - notas.get(a)!), t1 = performance.now(), an = await f.analisa({ slot, nivel, completa: true }), seg = (performance.now() - t1) / 1000;
      const melhor = notas.get(certos[0])!, top = new Set(certos.slice(0, 10)), viu = new Set<Anuncio>(), linhas: string[] = [];
      for (const p of an.planos) { const pg = acha(leLink(p.link), l).slice(0, 10), novos = pg.filter((a) => !viu.has(a) && notas.get(a)! > -400); pg.forEach((a) => viu.add(a)); linhas.push(`   ${p.id.padEnd(11)} recall@10 dela ${pg.filter((a) => top.has(a)).length}/10, melhor ${Math.max(-99, ...pg.map((a) => notas.get(a)!)).toFixed(1)}, novas ${novos.length}, somadas: ${[...viu].filter((a) => top.has(a)).length}/10`); }
      if (process.env.PORQUE) { const c = leLink(an.planos[0].link), pg = new Set(acha(c, l).slice(0, 10)); console.log(id, slot, 'passam', acha(c, l).length, JSON.stringify(an.exige.filter((e) => e.falta).map((e) => [e.id, e.falta])));
        for (const a of certos.slice(0, 10)) if (!pg.has(a)) { const barra = c.stats.filter((g) => !acha({ ...c, stats: [g] }, [a]).length).map((g) => (g.type === 'weight' ? `pontos min ${g.value?.min?.toFixed(1)}, tem ${soma({ ...c, stats: [{ ...g, value: {} }] }, a)?.toFixed(1)}` : JSON.stringify(g).slice(0, 160))); console.log('  ', notas.get(a)!.toFixed(1), barra.join(' ; ') || 'passa, mas fora da página', '|', a.mods.join(' / ')); } }
      const presas = [...notas].filter(([, g]) => g < -400), altas = presas.filter(([, g]) => (g + 500) * 100 > melhor);
      console.log(`${id} ${slot}: ${ms.toFixed(1)} ms por conta, análise completa ${seg.toFixed(1)} s, melhor ${melhor.toFixed(1)}%, reprovadas ${presas.length} de ${N}, das quais ${altas.length} ganhariam mais que a melhor aprovada (até ${Math.max(0, ...presas.map(([, g]) => (g + 500) * 100)).toFixed(1)}%)\n${linhas.join('\n')}`);
    }
  } finally { fecha(); }
})().catch((e: Error) => { console.log('ERRO', id, e.message); process.exit(1); });
