import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** JSON gravado por troca, com a cópia anterior ao lado: queda de luz no meio não perde o arquivo. */
export function le<T>(arquivo: string): T | null {
  for (const a of [arquivo, arquivo + '.bak']) {
    try { return JSON.parse(readFileSync(a, 'utf8')) as T; } catch { /* tenta a cópia */ }
  }
  return null;
}
export function grava(arquivo: string, v: unknown): void {
  mkdirSync(path.dirname(arquivo), { recursive: true });
  const novo = arquivo + '.novo';
  writeFileSync(novo, JSON.stringify(v));
  if (existsSync(arquivo)) copyFileSync(arquivo, arquivo + '.bak');
  renameSync(novo, arquivo);
}
/** Junta gravações seguidas numa só. */
export function gravador(arquivo: string, v: () => unknown, ms = 300): { marca(): void; agora(): void } {
  let t: NodeJS.Timeout | null = null, sujo = false, falhas = 0;
  const tenta = (): boolean => {
    if (t) clearTimeout(t);
    t = null;
    try { grava(arquivo, v()); sujo = false; falhas = 0; return true; } catch (e) { console.error('gravar', (e as Error).message); return false; }
  };
  // antivírus ou cópia de segurança pode segurar o arquivo por um instante: a mudança fica marcada até entrar no disco
  const espera = (q: number): void => { t ??= setTimeout(() => { if (!tenta()) espera(Math.min(60_000, 1000 * 2 ** falhas++)); }, q); };
  return {
    marca() { sujo = true; espera(ms); },
    agora() { for (let i = 0; sujo && i < 5; i++) if (!tenta()) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 120); },
  };
}
