import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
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
  // o conteúdo chega ao disco antes de o nome ser trocado
  const f = openSync(novo, 'w');
  try { writeFileSync(f, JSON.stringify(v)); fsyncSync(f); } finally { closeSync(f); }
  if (existsSync(arquivo)) copyFileSync(arquivo, arquivo + '.bak');
  renameSync(novo, arquivo);
}
/** Junta gravações seguidas numa só. `avisa`: true quando várias tentativas seguidas não entram no disco, e false quando voltam a entrar. */
export function gravador(arquivo: string, v: () => unknown, ms = 300, avisa?: (ruim: boolean) => void): { marca(): void; agora(): void; /** nada mais é gravado: o arquivo foi trocado por outro */ para(): void } {
  let t: NodeJS.Timeout | null = null, sujo = false, falhas = 0, parado = false;
  const tenta = (): boolean => {
    if (t) clearTimeout(t);
    t = null;
    try { grava(arquivo, v()); sujo = false; if (falhas >= 3) avisa?.(false); falhas = 0; return true; } catch (e) { console.error('gravar', (e as Error).message); return false; }
  };
  // antivírus ou cópia de segurança pode segurar o arquivo por um instante: a mudança fica marcada até entrar no disco
  const espera = (q: number): void => { t ??= setTimeout(() => { if (!tenta()) { if (++falhas === 3) avisa?.(true); espera(Math.min(60_000, 1000 * 2 ** (falhas - 1))); } }, q); };
  return {
    para() { parado = true; sujo = false; if (t) clearTimeout(t); t = null; },
    marca() { if (parado) return; sujo = true; espera(ms); },
    agora() { for (let i = 0; sujo && i < 5; i++) if (!tenta()) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 120); },
  };
}
