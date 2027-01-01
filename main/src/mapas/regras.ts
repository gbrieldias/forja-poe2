// Regras de farm, Rota e ordem do Atlas mais novas que as do programa. Vêm do repositório da Forja, para um patch não esperar versão nova.
// São só textos e números: cada arquivo é conferido antes de valer, e o que não passa é ignorado. O que a pessoa pôs à mão em mapas/ não é tocado.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ICONES, MECANICAS } from '../../../shared/atlas-rota';
import { siteLiberado } from '../../../shared/constantes';
import { ETAPAS, GRUPOS, INVESTE, PRIORIDADES, TIPO_FONTE } from '../../../shared/estrategias';
import { baixa } from '../services/rede';

export const PASTA = 'baixados', ARQUIVOS = ['farm.json', 'atlas-ligas.json', 'rota.json', 'atlas.json', 'farms.json', 'passos.json', 'estrategias.json', 'atlas-focos.json'] as const;
export type ArquivoRegra = (typeof ARQUIVOS)[number];
const ORIGEM = 'https://raw.githubusercontent.com/gbrieldias/forja-poe2/main/dados/mapas/', FORMATO = 1, MAX = 200_000;
type O = Record<string, unknown>;
const o = (x: unknown): x is O => !!x && typeof x === 'object' && !Array.isArray(x), t = (x: unknown, max = 600): boolean => typeof x === 'string' && x.length > 0 && x.length <= max;
const nos = (x: unknown): boolean => Array.isArray(x) && x.length > 0 && x.every((n) => o(n) && t(n['nome'], 100) && [n['porque'], n['opcao'], n['requisito'], n['quando']].every((y) => y === undefined || t(y)));
const l = (x: unknown, vale: (y: unknown) => boolean, min = 0, max = 30): boolean => Array.isArray(x) && x.length >= min && x.length <= max && x.every(vale);
const n = (x: unknown): boolean => x === undefined || (typeof x === 'number' && Number.isFinite(x));
const mods = (x: unknown): boolean => l(x, (m) => o(m) && /^explicit\.stat_\d{1,12}$/.test(String(m['id'])) && t(m['t'], 120) && n(m['min']) && n(m['max']), 1, 8);
/** Estes textos viram busca na loja e endereço no navegador: por isso o formato é fechado. */
const tablet = (x: unknown): boolean => o(x) && Number.isInteger(x['qt']) && /^[A-Z][a-z]+ Tablet$/.test(String(x['base'])) && t(x['porque']) && (x['nome'] === undefined || t(x['nome'], 60)) && (x['mods'] === undefined || mods(x['mods']))
  && (x['ou'] === undefined || (o(x['ou']) && Number.isInteger(x['ou']['min']) && mods(x['ou']['mods']))) && (x['teto'] === undefined || (o(x['teto']) && typeof x['teto']['v'] === 'number' && ['divine', 'exalted', 'chaos'].includes(x['teto']['moeda'] as string)));
const notas = (x: unknown): boolean => x === undefined || l(x, (n) => o(n) && t(n['t'], 60) && t(n['d']), 1, 12);
const guia = (fontes: O) => (f: unknown): boolean => {
  const cita = (x: unknown): boolean => l(x, (k) => typeof k === 'string' && k in fontes, 1), nosOuNada = (x: unknown): boolean => Array.isArray(x) && (!x.length || nos(x));
  return o(f) && ['id', 'nome', 'alvo', 'resumo', 'precisa', 'noMapa'].every((k) => t(f[k])) && typeof f['liga'] === 'string' && typeof f['grupo'] === 'string' && (f['semNivel'] === undefined || t(f['semNivel'])) && o(f['mestre']) && t(f['mestre']['nome'], 40) && t(f['mestre']['porque']) && l(f['mestre']['passivas'], (x) => t(x, 80))
    && nosOuNada(f['atlas']) && nosOuNada(f['ligaAtlas']) && ['passos', 'evite', 'discordam'].every((k) => l(f[k], (x) => t(x))) && cita(f['fontes']) && notas(f['antes']) && notas(f['emGrupo']) && (f['vende'] === undefined || l(f['vende'], (x) => t(x, 200), 1))
    && l(f['niveis'], (v) => o(v) && ['barato', 'eficiente', 'melhor'].includes(v['id'] as string) && ['nome', 'custo', 'rende', 'waystone', 'onde', 'porque'].every((k) => t(v[k])) && l(v['tablets'], tablet, 1, 8) && cita(v['fontes']), 1, 3);
};
const foco = (f: unknown): boolean => o(f) && /^[a-z]{2,30}$/.test(String(f['id'])) && t(f['nome'], 60) && t(f['diz'], 200) && l(f['primeiro'], (x) => t(x, 100)) && o(f['opcoes']) && Object.values(f['opcoes']).every((x) => t(x)) && [f['cuidado'], f['medido']].every((x) => x === undefined || t(x, 200)) && (f['maior'] === undefined || f['maior'] === true) && (f['motivos'] === undefined || (o(f['motivos']) && Object.values(f['motivos']).every((x) => t(x, 200))));
const FASE = ['antes', 'mapa', 'sessao'], IR = ['atlas', 'rota', 'genesis', 'templo', 'navegar', 'resumo'], cod = (x: unknown): boolean => /^[a-z][a-z0-9-]{0,23}$/.test(String(x)), dia = (x: unknown): boolean => /^\d{4}-\d\d-\d\d$/.test(String(x));
/** O passo a passo: só texto, com botões para telas da própria Forja. Endereço de site não entra. */
const jornada = (g: unknown): boolean => o(g) && [1, 2, 3].includes(g['dificuldade'] as number) && ['porque_dificuldade', 'velocidade', 'consistencia', 'sorte'].every((k) => t(g[k], 200)) && ['ignora', 'otimiza'].every((k) => l(g[k], (x) => t(x, 300)))
  && l(g['proximos'], (x) => o(x) && t(x['id'], 40) && t(x['porque'], 300)) && l(g['passos'], (p) => o(p) && cod(p['id']) && FASE.includes(p['fase'] as string) && t(p['t'], 80) && ['obj', 'porque', 'pronto'].every((k) => t(p[k], 400)) && l(p['faca'], (x) => t(x, 300), 1, 6)
    && (p['alertas'] === undefined || l(p['alertas'], (x) => t(x, 300), 1, 4)) && (p['item'] === undefined || t(p['item'], 60)) && (p['ir'] === undefined || IR.includes(p['ir'] as string)), 1, 24)
  && (g['passos'] as O[]).some((p) => p['fase'] === 'mapa') && new Set((g['passos'] as O[]).map((p) => p['id'])).size === (g['passos'] as O[]).length;
/** Estratégias da Navegação: só condições e sinais que a Forja conhece. Campo que ela não entende derruba o arquivo, em vez de valer pela metade. */
const so = (x: O, nomes: string[]): boolean => Object.keys(x).every((k) => nomes.includes(k)), de = (x: unknown, nomes: object): boolean => x === undefined || l(x, (y) => typeof y === 'string' && Object.hasOwn(nomes, y), 1);
const cond = (x: unknown): boolean => x === undefined || (o(x) && so(x, ['atlas', 'etapa', 'build', 'prioridade', 'investe']) && (x['atlas'] === undefined || ['falta', 'cheio'].includes(x['atlas'] as string)) && de(x['etapa'], ETAPAS) && de(x['build'], { fragil: 1, firme: 1, forte: 1 }) && de(x['prioridade'], PRIORIDADES) && de(x['investe'], INVESTE));
const sinal = (x: unknown): boolean => o(x) && so(x, ['icone', 'mec', 'estado', 'abre']) && de(x['icone'], ICONES) && de(x['mec'], MECANICAS) && (x['estado'] === undefined || ['aberto', 'apagado'].includes(x['estado'] as string)) && (x['abre'] === undefined || (Number.isInteger(x['abre']) && (x['abre'] as number) > 0));
const cita = (x: unknown, f: O): boolean => l(x, (k) => typeof k === 'string' && Object.hasOwn(f, k));
const regra = (f: O) => (r: unknown): boolean => o(r) && so(r, ['id', 'vale', 'se', 'talvez', 'no', 'papel', 'motivo', 'porque', 'fontes']) && cod(r['id']) && de(r['vale'], GRUPOS) && cond(r['se']) && (r['talvez'] === undefined || typeof r['talvez'] === 'boolean') && sinal(r['no']) && ['principal', 'ajuda', 'desempate', 'evita', 'guarda'].includes(r['papel'] as string) && t(r['motivo'], 60) && t(r['porque'], 300) && cita(r['fontes'], f);
const objetivo = (f: O) => (x: unknown): boolean => o(x) && cod(x['id']) && Object.hasOwn(GRUPOS, String(x['grupo'])) && t(x['nome'], 60) && t(x['d'], 160) && Array.isArray(x['alvo']) && x['alvo'].length === 2 && x['alvo'].every((y) => t(y, 60)) && (x['farm'] === undefined || t(x['farm'], 40)) && (x['mecanica'] === undefined || Object.hasOwn(MECANICAS, String(x['mecanica'])))
  && (x['conselho'] === undefined || typeof x['conselho'] === 'boolean') && (x['escolhe'] === undefined || ['destino', 'mecanica'].includes(x['escolhe'] as string)) && l(x['regras'], regra(f)) && l(x['dicas'], (d) => o(d) && so(d, ['se', 't', 'fontes']) && cond(d['se']) && t(d['t'], 300) && cita(d['fontes'], f));
const FORMA: Record<ArquivoRegra, (j: O) => boolean> = {
  'farms.json': (j) => t(j['patch'], 20) && /^\d{4}-\d\d-\d\d$/.test(String(j['pesquisado_em'])) && o(j['fontes']) && Object.values(j['fontes']).every((x) => o(x) && t(x['nome'], 80) && t(x['sobre'], 120) && siteLiberado(String(x['url']))) && l(j['farms'], guia(j['fontes']), 1) && notas(j['grupo']),
  'passos.json': (j) => t(j['patch'], 20) && dia(j['revisado']) && dia(j['vale_ate']) && o(j['guias']) && Object.keys(j['guias']).length > 0 && Object.values(j['guias']).every(jornada),
  'estrategias.json': (j) => t(j['patch'], 20) && t(j['liga'], 60) && dia(j['pesquisado_em']) && dia(j['vale_ate']) && o(j['fontes']) && Object.values(j['fontes']).every((x) => o(x) && t(x['nome'], 80) && siteLiberado(String(x['url'])) && t(x['data'], 12) && t(x['patch'], 12) && Object.hasOwn(TIPO_FONTE, String(x['tipo'])))
    && l(j['comuns'], regra(j['fontes'])) && l(j['objetivos'], objetivo(j['fontes']), 1) && ['atlas', 'abrir'].every((k) => (j['objetivos'] as O[]).some((x) => x['id'] === k)) && new Set((j['objetivos'] as O[]).map((x) => x['id'])).size === (j['objetivos'] as O[]).length,
  'farm.json': (j) => t(j['patch'], 20) && /^\d{4}-\d\d-\d\d$/.test(String(j['pesquisado_em'])) && typeof j['raridade'] === 'number' && t(j['comeco'], 40) && o(j['rende']) && Object.values(j['rende']).every((x) => t(x, 60))
    && o(j['outros']) && t(j['outros']['nome'], 120) && t(j['outros']['porque']) && o(j['ligas']) && Object.keys(j['ligas']).length > 0 && Object.values(j['ligas']).every((x) => o(x) && ['faz', 'caminho', 'passa'].includes(x['solto'] as string) && t(x['porque'])),
  'atlas-ligas.json': (j) => o(j['ligas']) && Object.keys(j['ligas']).length > 0 && Object.values(j['ligas']).every(nos),
  'atlas-focos.json': (j) => o(j['arvores']) && Object.keys(j['arvores']).length > 0 && Object.values(j['arvores']).every((x) => l(x, foco, 1, 12)),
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
