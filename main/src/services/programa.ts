// Uma Forja só, e sempre a mais nova. No portátil cada versão pode estar numa pasta, e um ícone antigo continuaria abrindo a versão antiga.
// A cópia mais nova que já abriu neste PC fica anotada junto dos dados da pessoa. Uma mais velha, ao abrir, passa a vez para ela.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { grava, le } from '../database/arquivo';
import { maisNova } from './versao';

export const EXE = 'Forja PoE2.exe';
const ARQ = 'programa.json';

/** A versão que está de verdade ao lado de um executável; vazio quando não é uma Forja inteira. Nunca se confia só no que foi anotado. */
export function versaoDe(exe: string): string {
  if (path.basename(exe).toLowerCase() !== EXE.toLowerCase() || !existsSync(exe)) return '';
  try { const p = JSON.parse(readFileSync(path.join(path.dirname(exe), 'resources', 'app.asar', 'package.json'), 'utf8')) as { name?: string; version?: string }; return p.name === 'forja-poe2' && typeof p.version === 'string' ? p.version : ''; } catch { return ''; }
}
/** Outra cópia, mais nova que esta. Pasta apagada, movida ou que não é da Forja não conta. */
export function maisNovaQue(atual: string, exe: string, outro: unknown): string {
  if (typeof outro !== 'string' || !path.isAbsolute(outro) || path.resolve(outro).toLowerCase() === path.resolve(exe).toLowerCase()) return '';
  return maisNova(versaoDe(outro), atual) ? outro : '';
}
export const anotada = (usuario: string): unknown => le<{ exe?: unknown }>(path.join(usuario, ARQ))?.exe;
/** Quem chega aqui já é a mais nova: a cópia anotada antes, se fosse mais nova, teria ficado com a vez. */
export function anotaPrograma(usuario: string, exe: string): void { if (anotada(usuario) !== exe) grava(path.join(usuario, ARQ), { exe }); }

export interface Atalhos { le: (lnk: string) => string; aponta: (lnk: string, exe: string) => void }
/** Atalhos da Forja (barra de tarefas, menu Iniciar, área de trabalho) que abrem uma versão mais velha, ou uma pasta que não existe mais, passam a abrir esta. Os de outros programas não são tocados. */
export function acertaAtalhos(pastas: string[], exe: string, atual: string, a: Atalhos): number {
  let n = 0;
  for (const d of pastas) {
    let l: string[] = [];
    try { l = readdirSync(d).filter((x) => /\.lnk$/i.test(x)); } catch { continue; }
    for (const x of l) try {
      const lnk = path.join(d, x), alvo = a.le(lnk);
      if (path.basename(alvo).toLowerCase() !== EXE.toLowerCase() || path.resolve(alvo).toLowerCase() === path.resolve(exe).toLowerCase()) continue;
      const v = versaoDe(alvo);
      // existe mas não é uma Forja que dê para reconhecer: fica como está
      if (existsSync(alvo) && (!v || !maisNova(atual, v))) continue;
      a.aponta(lnk, exe); n++;
    } catch { /* atalho estragado ou protegido: os outros continuam */ }
  }
  return n;
}
