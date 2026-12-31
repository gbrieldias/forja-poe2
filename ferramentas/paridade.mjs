// Compara a busca de equipamentos da Forja com o Path of Building oficial, sem internet: mesma build, mesmo espaço, mesmas opções.
// Uso: node ferramentas/paridade.mjs <pasta do Path of Building oficial> [parte/partes] [arquivo de saída]
// A referência (ferramentas/paridade/oficial.lua) usa os controles do Trader original; a Forja, o que o programa instalado usa (forja-ajudante --mercado).
import { spawn } from 'node:child_process'; import { createInterface } from 'node:readline'; import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), alvo = path.join(raiz, 'ajudante/target/release');
const oficial = path.resolve(process.argv[2] ?? ''), [parte, partes] = (process.argv[3] ?? '1/1').split('/').map(Number);
const TOL = 1e-9; // as duas contas são as mesmas; a folga é só a do texto do JSON, que guarda 14 casas

function liga(exe, args, embrulha) {
  const f = spawn(exe, args, { stdio: ['pipe', 'pipe', 'inherit'] }), fila = [];
  createInterface({ input: f.stdout }).on('line', (l) => { const [ok, ruim] = fila.shift(), r = JSON.parse(l); if (r.erro != null) ruim(new Error(r.erro)); else ok(r.ok); });
  f.on('exit', (c) => fila.splice(0).forEach((p) => p[1](new Error('o processo saiu: ' + c))));
  return { pede: (op, a) => new Promise((ok, ruim) => { fila.push([ok, ruim]); f.stdin.write(JSON.stringify(embrulha(op, a)) + '\n'); }), fim: () => f.kill() };
}
const ref = liga(path.join(alvo, 'examples/pob_oficial.exe'), [oficial, path.join(raiz, 'ferramentas/paridade/oficial.lua')], (_, a) => a);
const forja = liga(path.join(alvo, 'forja-ajudante.exe'), ['--mercado', path.join(raiz, 'dados')], (op, a) => ({ op, a, n: 1 }));

const builds = Object.entries(JSON.parse(readFileSync(path.join(raiz, 'dados/builds.json'), 'utf8')));
const xml = (c) => inflateSync(Buffer.from(c.replace(/-/g, '+').replace(/_/g, '/'), 'base64')).toString('utf8');
const perto = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= TOL * Math.max(1, Math.abs(a), Math.abs(b)));
/** O primeiro lugar em que dois valores diferem, ou nada. */
function difere(a, b, onde = '') {
  if (perto(a, b)) return '';
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = difere(a[k], b[k], `${onde}.${k}`); if (d) return d; }
    return '';
  }
  return `${onde}: ${JSON.stringify(a)} no original, ${JSON.stringify(b)} na Forja`;
}
const porId = (l) => Object.fromEntries((l ?? []).map((x) => [x.id, x]));
/** Os filtros de peso na ordem do id: a ordem entre eles não muda a pesquisa, só qual entra quando falta espaço. */
const emOrdem = (q) => ({ ...q, stats: q.stats.map((g) => ({ ...g, filters: [...(Array.isArray(g.filters) ? g.filters : [])].sort((a, b) => (a.id < b.id ? -1 : 1)) })) });

const DIVINES = { exalted: 0.0025, chaos: 0.02, divine: 1 }, MOEDAS = ['exalted', 'divine', 'chaos'];
const PESOS = { vida: [{ stat: 'Life', peso: 1 }], defesa: [{ stat: 'TotalEHP', peso: 1 }, { stat: 'FireTakenHit', peso: 0.5 }], misto: [{ stat: 'FullDPS', peso: 1 }, { stat: 'Life', peso: 0.33 }, { stat: 'EffectiveMovementSpeedMod', peso: 0.2 }, { stat: 'ColdMaximumHitTaken', peso: 0.7 }], mana: [{ stat: 'Mana', peso: 0.4 }, { stat: 'EnergyShield', peso: 0.9 }] };
const OPCOES = [
  {}, { corrompidos: false }, { espelhados: false }, { runas: 2 }, { runas: 3, preco: 5, moeda: 4 }, { preco: 40, nivel: 60 }, { encaixes: 2, ward: 50 }, { corrompidos: false, espelhados: false, runas: 2, preco: 300, moeda: 2, nivel: 75, encaixes: 1 },
  { anoint: 2 }, { anoint: 3 }, { mods: 2, preco: 12 }, { mods: 5, corrompidos: false },
];
const conta = { casos: 0, iguais: 0, consultas: 0, pesos: 0, anuncios: 0, ordens: 0, ajustes: 0, semBusca: 0, semCategoria: 0, empates: 0 }, ruins = [], exemplos = [];
const pecas = [];
for (const [, c] of builds.slice(0, 14)) for (const p of (await ref.pede('', { pecas: true, xml: xml(typeof c === 'string' ? c : c.codigo) })) ?? []) pecas.push(p);
const familia = (s) => (/^Weapon/.test(s) ? 'Weapon' : /^Ring/.test(s) ? 'Ring' : /^Jewel/.test(s) ? 'Jewel' : /^Charm/.test(s) ? 'Charm' : s);

for (const [i, [nome, c]] of builds.entries()) {
  if (i % partes !== parte - 1) continue;
  const x = xml(typeof c === 'string' ? c : c.codigo);
  const linhas = (await forja.pede('abre', { xml: x })).linhas;
  // charm: o original não pesquisa, e não avisa. A Forja tem que saber disso antes
  const fora = linhas.find((l) => !l.serve && !l.unico);
  if (fora) { const o = await ref.pede('', { xml: x, espaco: fora.nome, linha: fora.linha }); if (o.link || o.pedidos.length) ruins.push(`${nome} ${fora.nome}: a Forja diz que não serve, e o original pesquisou`); else conta.semCategoria++; }
  // quatro espaços por build, andando pela lista: no conjunto das builds todos aparecem
  const serve = linhas.filter((l) => l.serve), escolha = [0, 1, 2, 3].map((k) => serve[(i * 3 + k * Math.max(1, Math.floor(serve.length / 4))) % serve.length]);
  for (const [k, l] of [...new Set(escolha)].entries()) {
    const n = i * 4 + k, op = { ...OPCOES[n % OPCOES.length] }, pesos = [undefined, PESOS.vida, undefined, PESOS.defesa, PESOS.misto, undefined, PESOS.mana][n % 7];
    const rotulo = `${nome} ${l.nome} opções ${n % OPCOES.length} pesos ${pesos ? pesos.map((p) => p.stat) : 'padrão'}`;
    conta.casos++;
    try {
      await forja.pede('abre', { pesos: pesos ?? [], divines: DIVINES, tipoDeVenda: 1 + (n % 5) });
      if (op.mods && l.unico) delete op.mods;
      if (op.mods) { const m = (await forja.pede('opcoes', { linha: l.linha })).mods, pega = (j) => m[(j * 37 + n) % m.length]; op.exige = Array.from({ length: op.mods }, (_, j) => ({ id: pega(j).id, ...(j % 2 ? { min: 5 + j } : {}) })); op.bloqueia = [{ id: pega(9).id }]; delete op.mods; }
      const itens = pecas.filter((p) => familia(p.slot) === familia(l.slot)).slice(0, 18).concat(pecas.filter((p) => familia(p.slot) !== familia(l.slot)).slice(0, 2))
        .map((p, j) => ({ id: 'i' + (j + 1), item: { ...structuredClone(p.item), pseudoMods: [{ description: `Sum: ${900 - j * 13.5}` }] }, listing: { price: { amount: 1 + ((j * 7) % 23), currency: MOEDAS[j % 3], type: '~b/o' }, account: { name: 't' } } }));
      const respostas = [[{ total: 500 }], [{ total: 10000 }, { total: 700 }], [{ total: 3 }, { total: 11 }, { total: 90 }], [{ total: 10000 }, { total: 10000 }, { total: 4000 }]][n % 4];
      const base = { espaco: l.nome, linha: l.linha, valores: op, pesos: pesos ?? [{ stat: 'FullDPS', peso: 1 }, { stat: 'TotalEHP', peso: 0.5 }], divines: DIVINES, tipoDeVenda: 1 + (n % 5) };
      const o = await ref.pede('', { ...base, xml: x, itens, respostas, todos: itens.map((y) => y.id).join(',') });
      const semConta = n % 6 ? null : await ref.pede('', { ...base, itens: undefined });
      let a, erro = '';
      try { await forja.pede('executa', { linha: l.linha, valores: op }); do a = await forja.pede('anda', { ms: 200 }); while (!a.consulta); } catch (e) { erro = e.message; }
      const problemas = []; let empatou = false;
      if (!o.pedidos.length) { conta.semBusca++; if (!erro) problemas.push(`o original não pesquisou (${o.aviso}) e a Forja sim`); else if (!o.aviso.replace(/\^x\w{6}|\^\d/g, '').includes(erro)) problemas.push(`avisos diferentes: ${o.aviso} | ${erro}`); }
      else if (erro) problemas.push(`a Forja não pesquisou: ${erro}`);
      else {
        const q = JSON.parse(o.pedidos[0]), minha = JSON.parse(a.consulta);
        let d = difere(emOrdem(q.query), emOrdem(minha));
        // no limite de filtros do site o original corta a lista; entre dois com o mesmo ganho, qual fica depende da ordem interna do Lua
        if (d) { const ganho = Object.fromEntries(o.mods.map((y) => [y.id, y.media])), v = (z) => z.stats[0].filters.map((y) => ganho[y.id]).sort((y, z2) => z2 - y); const semPeso = (z) => ({ ...z, stats: z.stats.slice(1) }); if (!difere(v(q.query), v(minha)) && !difere(semPeso(emOrdem(q.query)), semPeso(emOrdem(minha))) && !difere(q.query.stats[0].value, minha.stats[0].value)) { d = ''; conta.empates++; empatou = true; } }
        d ||= (q.sort['statgroup.0'] === 'desc' ? '' : 'ordem do site');
        if (d) problemas.push('consulta' + d); else conta.consultas++;
        if (semConta && !empatou) { const e = difere(emOrdem(JSON.parse(semConta.link)), emOrdem(minha)); if (e) problemas.push('link' + e); }
        // no empate, os dois precisam ter os mesmos ganhos, e o mesmo peso em todo atributo que os dois escolheram
        const g = (l) => l.map((y) => y.media).sort((y, z) => z - y), nos2 = new Set(o.mods.map((y) => y.id).filter((id) => a.pesos.some((y) => y.id === id))), so = (l) => porId(l.filter((y) => nos2.has(y.id)));
        const w = empatou ? difere(g(o.mods), g(a.pesos)) || difere(so(o.mods), so(a.pesos)) : difere(porId(o.mods), porId(a.pesos)); if (w) problemas.push('pesos' + w); else conta.pesos += o.mods.length;
        let atual = a.consulta;
        for (let j = 0; j < o.pedidos.length && !empatou; j++) {
          const r = await forja.pede('ajusta', { consulta: atual, total: respostas[Math.min(j, respostas.length - 1)].total, maior: 900 });
          const prox = o.pedidos[j + 1];
          if (!prox) break;
          const e = r.consulta ? difere(emOrdem(JSON.parse(prox).query), emOrdem(JSON.parse(r.consulta))) : 'sem ajuste'; if (e) { problemas.push(`ajuste ${j + 1} ${e}`); break; }
          conta.ajustes++; atual = r.consulta;
        }
        const total = respostas.at(-1).total, v = await forja.pede('avalia', { linha: l.linha, valores: op, consulta: a.consulta, itens: Object.values(o.textos ?? {}).slice(0, Math.min(20, itens.length)) });
        if (total >= 20) {
          const oi = Object.values(o.itens), e = difere(oi, v.itens.map((y) => ({ id: y.id, raw: y.raw, nota: y.nota, pct: y.pct, detalhes: y.detalhes.map((z) => ({ stat: z.stat, pct: z.pct })) })));
          if (e) problemas.push('anúncio' + e); else conta.anuncios += oi.length;
          for (const m of Object.keys(o.ordem)) {
            // empate pode sair em qualquer ordem no table.sort: compara as notas na ordem, e não o número do anúncio
            const nota = (l2, ordem) => ordem.map((y) => l2[y].nota), f = m === 'StatValue' ? difere(nota(oi, Object.values(o.ordem[m])), nota(v.itens, v.ordem[m])) : difere(Object.values(o.ordem[m]), v.ordem[m]);
            if (f) problemas.push(`ordem ${m}${f}`); else conta.ordens++;
          }
        }
        if (exemplos.length < 2) exemplos.push({ caso: rotulo, original: q.query, forja: minha });
      }
      if (problemas.length) ruins.push(`${rotulo}: ${problemas.join('; ')}`); else conta.iguais++;
    } catch (e) { ruins.push(`${rotulo}: ${e.message}`); }
  }
}
ref.fim(); forja.fim();
console.log(JSON.stringify(conta)); ruins.forEach((r) => console.log('DIFERE ' + r.slice(0, 600)));
if (process.argv[4]) writeFileSync(process.argv[4], JSON.stringify({ conta, ruins, exemplos }, null, 1));
process.exit(ruins.length ? 1 : 0);
