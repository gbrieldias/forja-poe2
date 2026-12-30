// Baixa as listas de preço do poe.ninja e grava só o que a Forja usa. Quem roda é .github/workflows/precos.yml, uma vez por hora.
// O poe.ninja pede que programa de computador não o chame direto: a Forja lê o que esta tarefa publica no ramo "precos" (docs/API_GGG.md).
// Uso: node ferramentas/baixa-precos.mjs <pasta>   A pasta pode já ter a publicação anterior: lista que falhar fica como estava, com a hora antiga.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { pastaDaLiga, TROCAS, UNICOS } from '../shared/precos.ts';

const API = 'https://poe.ninja/poe2/api/';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/** A liga atual, a versão hardcore dela e a Standard. As antigas quase não mudam e só pesariam no site. */
export function escolheLigas(l) {
  const atual = l.find((x) => x.name && x.indexed && !x.hardcore) ?? l.find((x) => x.name && !x.hardcore && x.name !== 'Standard');
  return l.filter((x) => x.name && (x === atual || x.name === 'Standard' || (atual && x.name === `HC ${atual.name}`)));
}
const unico = ({ name, baseType, primaryValue, listingCount, corrupted, sparkLine, explicitModifiers }) => ({ name, baseType, primaryValue, listingCount, corrupted: !!corrupted, sparkLine: { totalChange: sparkLine?.totalChange }, explicitModifiers: explicitModifiers?.map(({ text, optional }) => ({ text, optional })) });
const nome = ({ id, name }) => ({ id, name });
export function enxuta(j, liga, quando, deUnicos) {
  if (!Array.isArray(j.lines)) throw new Error('resposta sem lista');
  return { liga, quando, core: { primary: j.core?.primary, rates: j.core?.rates, items: j.core?.items?.map(nome) }, ...(deUnicos ? {} : { items: j.items?.map(nome) }), lines: deUnicos ? j.lines.map(unico) : j.lines.map(({ id, primaryValue }) => ({ id, primaryValue })) };
}
export async function publica(pasta, { pega = fetch, pausa = 1500, agora = Date.now } = {}) {
  const json = async (u) => {
    const r = await pega(API + u, { headers: { 'user-agent': 'forja-poe2-precos', accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
    // recusa ou pedido de pausa: para tudo, sem insistir
    if (r.status === 403 || r.status === 429) throw Object.assign(new Error(`o poe.ninja recusou (${r.status})`), { para: true });
    if (!r.ok) throw new Error(`erro ${r.status}`);
    return r.json();
  };
  const ligas = escolheLigas((await json('data/index-state')).economyLeagues ?? []), falhas = [];
  if (!ligas.length) throw new Error('o poe.ninja não listou nenhuma liga');
  const pastas = new Set(ligas.map((l) => pastaDaLiga(l.name)));
  let certas = 0;
  for (const l of ligas) {
    mkdirSync(path.join(pasta, pastaDaLiga(l.name)), { recursive: true });
    for (const tipo of ['Currency', ...TROCAS, ...UNICOS]) {
      const deUnicos = UNICOS.includes(tipo);
      await espera(pausa);
      try {
        const j = await json(`economy/${deUnicos ? 'stash/current/item' : 'exchange/current'}/overview?league=${encodeURIComponent(l.name)}&type=${tipo}`);
        writeFileSync(path.join(pasta, pastaDaLiga(l.name), `${tipo}.json`), JSON.stringify(enxuta(j, l.name, agora(), deUnicos))); certas++;
      } catch (e) { if (e.para) throw e; falhas.push(`${l.name}, ${tipo}: ${e.message}`); }
    }
  }
  if (!certas) throw new Error(`nenhuma lista veio. ${falhas[0]}`);
  // liga que acabou sai
  for (const d of readdirSync(pasta, { withFileTypes: true })) if (d.isDirectory() && !d.name.startsWith('.') && !pastas.has(d.name)) rmSync(path.join(pasta, d.name), { recursive: true });
  writeFileSync(path.join(pasta, 'ligas.json'), JSON.stringify({ quando: agora(), economyLeagues: ligas.map(({ name, indexed, hardcore }) => ({ name, indexed: !!indexed, hardcore: !!hardcore })) }));
  writeFileSync(path.join(pasta, 'README.md'), 'Preços do [poe.ninja](https://poe.ninja), atualizados uma vez por hora para a Forja PoE2. Este ramo é refeito a cada hora pela tarefa `.github/workflows/precos.yml`.\n');
  return { certas, falhas };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const pasta = process.argv[2];
  if (!pasta || !existsSync(pasta)) { console.error('Diga uma pasta que existe.'); process.exit(1); }
  try { const r = await publica(pasta); console.log(`${r.certas} listas.`); for (const f of r.falhas) console.log(`::warning::${f}`); } catch (e) { console.error(`::error::${e.message}`); process.exit(1); }
}
