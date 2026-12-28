// Regras de farm, Rota e ordem do Atlas mais novas que as do programa. Vêm do repositório da Forja, para um patch não esperar versão nova.
// São só textos e números: cada arquivo é conferido antes de valer, e o que não passa é ignorado. O que a pessoa pôs à mão em mapas/ não é tocado.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { baixa } from '../services/rede';

export const PASTA = 'baixados', ARQUIVOS = ['farm.json', 'atlas-ligas.json', 'rota.json', 'atlas.json'] as const;
export type ArquivoRegra = (typeof ARQUIVOS)[number];
const ORIGEM = 'https://raw.githubusercontent.com/gbrieldias/forja-poe2/main/dados/mapas/', FORMATO = 1, MAX = 200_000;
type O = Record<string, unknown>;
const o = (x: unknown): x is O => !!x && typeof x === 'object' && !Array.isArray(x), t = (x: unknown, max = 600): boolean => typeof x === 'string' && x.length > 0 && x.length <= max;
const nos = (x: unknown): boolean => Array.isArray(x) && x.length > 0 && x.every((n) => o(n) && t(n['nome'], 100) && [n['porque'], n['opcao'], n['requisito']].every((y) => y === undefined || t(y)));
const FORMA: Record<ArquivoRegra, (j: O) => boolean> = {
  'farm.json': (j) => t(j['patch'], 20) && /^\d{4}-\d\d-\d\d$/.test(String(j['pesquisado_em'])) && typeof j['raridade'] === 'number' && t(j['comeco'], 40) && o(j['rende']) && Object.values(j['rende']).every((x) => t(x, 60))
    && o(j['outros']) && t(j['outros']['nome'], 120) && t(j['outros']['porque']) && o(j['ligas']) && Object.keys(j['ligas']).length > 0 && Object.values(j['ligas']).every((x) => o(x) && ['faz', 'caminho', 'passa'].includes(x['solto'] as string) && t(x['porque'])),
  'atlas-ligas.json': (j) => o(j['ligas']) && Object.keys(j['ligas']).length > 0 && Object.values(j['ligas']).every(nos),
  'rota.json': (j) => Array.isArray(j['paradas']) && j['paradas'].length > 0 && j['paradas'].every((p) => o(p) && t(p['id'], 20) && t(p['nome'], 100) && t(p['texto']) && typeof p['ordem'] === 'number' && Array.isArray(p['areas'])),
  'atlas.json': (j) => Array.isArray(j['fases']) && j['fases'].length > 0 && j['fases'].every((f) => o(f) && nos(f['nos'])),
};
/** Só vale no formato que esta versão entende. */
export const vale = (n: ArquivoRegra, j: unknown): boolean => o(j) && j['formato'] === FORMATO && Number.isInteger(j['revisao']) && FORMA[n](j);
const le = (p: string): unknown => { try { return JSON.parse(readFileSync(p, 'utf8')) as unknown; } catch { return null; } };
const revisao = (n: ArquivoRegra, j: unknown): number => (vale(n, j) ? (j as { revisao: number }).revisao : 0);

/** Busca as que têm revisão maior que a do programa e a já baixada. Devolve o que chegou; sem internet, tudo fica como está. */
export async function buscaRegras(dados: string, usuario: string, pega: (url: string) => Promise<string> = (u) => baixa(u, 'as regras do Atlas', { max: MAX })): Promise<ArquivoRegra[]> {
  const pasta = path.join(usuario, 'mapas', PASTA), vieram: ArquivoRegra[] = [];
  for (const n of ARQUIVOS) {
    let texto: string, j: unknown;
    try { texto = await pega(ORIGEM + n); j = JSON.parse(texto) as unknown; } catch { continue; }
    if (revisao(n, j) <= Math.max(revisao(n, le(path.join(dados, 'mapas', n))), revisao(n, le(path.join(pasta, n))))) continue;
    try { mkdirSync(pasta, { recursive: true }); const f = path.join(pasta, n); writeFileSync(f + '.novo', texto); renameSync(f + '.novo', f); vieram.push(n); } catch { /* sem espaço ou sem permissão: vale o que já havia */ }
  }
  return vieram;
}
