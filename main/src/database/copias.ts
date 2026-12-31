// Cópias de segurança e arquivos de personagem. Os dois são um arquivo só (.forja): JSON comprimido, com a soma do conteúdo para saber se chegou inteiro.
// O que vem de fora é tratado como desconhecido: tamanho limitado, só os campos conhecidos, e nenhum nome de arquivo dele é usado sem estar na lista.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { CopiaSalva, MotivoCopia } from '../../../shared/tipos';
import { grava, le } from './arquivo';

export const PASTA_COPIAS = 'copias';
/** Das automáticas ficam as mais novas; as que a pessoa pediu têm conta própria e não são empurradas para fora por elas. */
const FICAM = { auto: 10, pessoa: 10 };
const MAX_ARQUIVO = 30_000_000, MAX_ABERTO = 200_000_000;
/** Só estes nomes entram numa cópia e voltam dela. */
const VALE = /^(forja|moedas|icones-aprendidos)\.json$|^(referencias|mapas)\/[A-Za-z0-9-]{1,60}\.json$/;
const NOME = /^(\d{4}-\d\d-\d\d)-(\d{6})-([a-z-]+)\.forja$/;

export interface BancoCru { formato?: number; perfis?: unknown; ativo?: unknown; refs?: unknown; historico?: unknown; vigias?: unknown; [k: string]: unknown }
interface Pacote { tipo: 'forja-dados' | 'forja-personagens'; formato: 1; versao: string; quando: number; personagens: number; soma: string; arquivos: Record<string, string> }
export const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : []);
const soma = (a: Record<string, string>): string => { const h = createHash('sha256'); for (const k of Object.keys(a).sort()) h.update(k).update('\0').update(a[k]).update('\0'); return h.digest('hex'); };
const conta = (forja: string | undefined): number => { try { return lista((JSON.parse(forja ?? '{}') as BancoCru).perfis).length; } catch { return 0; } };

export function fecha(tipo: Pacote['tipo'], arquivos: Record<string, string>, versao: string, quando = Date.now()): Buffer {
  return gzipSync(JSON.stringify({ tipo, formato: 1, versao, quando, personagens: conta(arquivos['forja.json']), soma: soma(arquivos), arquivos } satisfies Pacote));
}
/** Abre e confere. Diz em português o que está errado, sem detalhes técnicos. */
export function abre(b: Uint8Array): Pacote {
  if (b.length > MAX_ARQUIVO) throw new Error('Este arquivo é grande demais para ser da Forja.');
  let p: Pacote;
  try { p = JSON.parse(gunzipSync(b, { maxOutputLength: MAX_ABERTO }).toString('utf8')) as Pacote; } catch { throw new Error('Este arquivo não é da Forja, ou está estragado.'); }
  if (!p || typeof p !== 'object' || !['forja-dados', 'forja-personagens'].includes(p.tipo) || !p.arquivos || typeof p.arquivos !== 'object') throw new Error('Este arquivo não é da Forja, ou está estragado.');
  if (p.formato !== 1) throw new Error('Este arquivo veio de uma versão mais nova da Forja. Atualize o programa e tente de novo.');
  const a: Record<string, string> = {};
  for (const [k, v] of Object.entries(p.arquivos)) { if (!VALE.test(k) || typeof v !== 'string') throw new Error('Este arquivo tem algo que a Forja não reconhece, então não foi usado.'); a[k] = v; }
  if (soma(a) !== p.soma) throw new Error('Este arquivo está incompleto ou foi alterado, então não foi usado.');
  for (const v of Object.values(a)) try { JSON.parse(v); } catch { throw new Error('Este arquivo está estragado, então não foi usado.'); }
  return { ...p, arquivos: a, quando: Number.isFinite(p.quando) ? p.quando : 0, versao: String(p.versao ?? '').slice(0, 20) };
}

const carimbo = (t: number): string => { const d = new Date(t), n = (x: number) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}`; };
const pasta = (usuario: string): string => path.join(usuario, PASTA_COPIAS);
/** Grava uma cópia dos arquivos `nomes` de `de`, confere e tira as que passaram da conta. */
export function empacota(de: string, nomes: string[], usuario: string, motivo: MotivoCopia, agora = Date.now(), versao = ''): string {
  const arquivos = Object.fromEntries(nomes.filter((n) => VALE.test(n)).flatMap((n) => { const t = readFileSync(path.join(de, n), 'utf8'); try { JSON.parse(t); return [[n, t]]; } catch { const v = le(path.join(de, n)); return v ? [[n, JSON.stringify(v)]] : []; } }));
  if (!arquivos['forja.json']) throw new Error('Não há personagens para copiar.');
  mkdirSync(pasta(usuario), { recursive: true });
  let t = agora, nome = `${carimbo(t)}-${motivo}.forja`;
  while (existsSync(path.join(pasta(usuario), nome))) nome = `${carimbo((t += 1000))}-${motivo}.forja`;
  gravaBytes(path.join(pasta(usuario), nome), fecha('forja-dados', arquivos, versao, agora));
  for (const auto of [true, false]) for (const v of copias(usuario).filter((x) => (x.motivo !== 'pedida') === auto).slice(auto ? FICAM.auto : FICAM.pessoa)) rmSync(path.join(pasta(usuario), v.arquivo), { force: true });
  return nome;
}
export function gravaBytes(arquivo: string, b: Uint8Array): void {
  const novo = arquivo + '.novo', f = openSync(novo, 'w');
  try { writeFileSync(f, b); fsyncSync(f); } finally { closeSync(f); }
  // só ganha o nome certo depois de lido de volta
  try { abre(readFileSync(novo)); renameSync(novo, arquivo); } catch (e) { rmSync(novo, { force: true }); throw e; }
}
/** Da mais nova para a mais velha. */
export function copias(usuario: string): CopiaSalva[] {
  let l: string[] = [];
  try { l = readdirSync(pasta(usuario)); } catch { return []; }
  return l.flatMap((arquivo) => {
    const m = NOME.exec(arquivo);
    if (!m) return [];
    const h = m[2], quando = new Date(`${m[1]}T${h.slice(0, 2)}:${h.slice(2, 4)}:${h.slice(4)}`).getTime();
    return Number.isFinite(quando) ? [{ arquivo, quando, motivo: m[3] as MotivoCopia, tamanho: statSync(path.join(pasta(usuario), arquivo)).size }] : [];
  }).sort((a, b) => b.quando - a.quando);
}
export function leCopia(usuario: string, arquivo: string): Pacote {
  if (!NOME.test(arquivo) || !existsSync(path.join(pasta(usuario), arquivo))) throw new Error('Esta cópia não existe mais.');
  return abre(readFileSync(path.join(pasta(usuario), arquivo)));
}
/** Põe a cópia no lugar. Quem chama já guardou o que havia e fecha o programa em seguida. O arquivo dos personagens é o último. */
export function repoe(usuario: string, p: Pacote): void {
  if (!p.arquivos['forja.json']) throw new Error('Esta cópia não tem os dados do programa.');
  for (const n of Object.keys(p.arquivos).sort((a, b) => Number(a === 'forja.json') - Number(b === 'forja.json'))) grava(path.join(usuario, n), JSON.parse(p.arquivos[n]));
}
/** Um arquivo dos personagens estragado, com a cópia dele estragada também: vale a cópia de segurança mais nova que abre. */
export function salvaVidas(usuario: string): BancoCru | null {
  for (const c of copias(usuario)) try { return JSON.parse(leCopia(usuario, c.arquivo).arquivos['forja.json']) as BancoCru; } catch { /* a seguinte */ }
  return null;
}

/** Junta em `aqui` o que só existe em `de`, pelo código de cada um. O que está nos dois fica como está aqui: nada é sobrescrito nem repetido. */
export function juntaBancos(aqui: BancoCru, de: BancoCru): { banco: BancoCru; vieram: number } {
  const soma = (k: 'perfis' | 'refs' | 'historico' | 'vigias'): Record<string, unknown>[] => { const a = lista(aqui[k]), tem = new Set(a.map((x) => x['id'])); return [...a, ...lista(de[k]).filter((x) => typeof x['id'] === 'string' && !tem.has(x['id']))]; };
  const perfis = soma('perfis');
  return { banco: { ...aqui, perfis, refs: soma('refs'), historico: soma('historico').sort((a, b) => Number(b['quando'] ?? 0) - Number(a['quando'] ?? 0)), vigias: soma('vigias') }, vieram: perfis.length - lista(aqui.perfis).length };
}

const CENARIOS = new Set(['build', 'mapa', 'raro', 'boss', 'pinaculo', 'proprio']), ORIGENS = new Set(['ninja', 'arquivo', 'codigo', 'jogo', 'guia']);
const texto = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
/** Um personagem vindo de um arquivo: o que não tem a forma certa volta ao começo, e sem código não há personagem. */
export function perfilDeFora(x: Record<string, unknown>): Record<string, unknown> | null {
  if (!texto(x['codigo'], 5_000_000) || !texto(x['nome'], 200)) return null;
  const o = x['origem'] as { tipo?: unknown; ref?: unknown } | undefined, obj = (v: unknown): boolean => !!v && typeof v === 'object' && !Array.isArray(v);
  const pecas = obj(x['pecas']) ? Object.fromEntries(Object.entries(x['pecas'] as object).filter(([k, v]) => k.length < 60 && typeof v === 'string' && v.length < 20_000)) : {};
  // caminho de arquivo é do PC de quem mandou
  const origem = o && ORIGENS.has(String(o.tipo)) && o.tipo !== 'arquivo' && typeof o.ref === 'string' && o.ref.length < 1000 && (o.tipo !== 'jogo' || obj(x['jogo'])) ? { tipo: o.tipo, ref: o.ref } : { tipo: 'codigo', ref: '' };
  const r: Record<string, unknown> = { nome: x['nome'].slice(0, 60), codigo: x['codigo'], recebida: texto(x['recebida'], 5_000_000) ? x['recebida'] : x['codigo'], origem, pecas, mudancas: [], cenario: CENARIOS.has(String(x['cenario'])) ? x['cenario'] : 'build', skill: typeof x['skill'] === 'string' ? x['skill'].slice(0, 120) : null, nivel: Number.isInteger(x['nivel']) && Number(x['nivel']) > 0 && Number(x['nivel']) <= 100 ? x['nivel'] : null, skills: lista(x['skills']).filter((s) => typeof s['en'] === 'string' && Array.isArray(s['suportes'])).slice(0, 40), proprio: obj(x['proprio']) ? x['proprio'] : {}, atualizado: Number.isFinite(x['atualizado']) ? x['atualizado'] : Date.now() };
  for (const k of ['jogo', 'combate', 'objetivo', 'filtros', 'tela']) if (obj(x[k])) r[k] = x[k];
  return r;
}
/** O que vai no arquivo de personagens: só eles. Ajustes, histórico, preços e caminhos deste PC ficam aqui. */
export const perfilParaFora = (x: Record<string, unknown>): Record<string, unknown> => { const { naoLiga: _, mudancas: _m, trader: _t, ...r } = x, o = x['origem'] as { tipo?: string } | undefined; return { ...r, ...(o?.tipo === 'arquivo' ? { origem: { tipo: 'codigo', ref: '' } } : {}) }; };
