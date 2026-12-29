// Um diário curto do que o próprio programa fez: abriu, fechou e por quê. Nada do jogo, da build nem da pessoa entra aqui.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';

const LINHAS = 200;
let arquivo = '';
export const abreDiario = (a: string): void => { arquivo = a; };
/** O caminho da pasta da pessoa traz o nome dela no Windows. Quem anexa o diário a um pedido de ajuda não precisa mostrar isso. */
export function semNome(t: string, casa = homedir()): string {
  let r = t;
  if (casa.length > 3) for (const c of new Set([casa, casa.replaceAll('\\', '/'), casa.replaceAll('\\', '\\\\')])) r = r.replace(new RegExp(c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '~');
  return r;
}
export function anota(texto: string): void {
  if (!arquivo) return;
  try {
    const l = existsSync(arquivo) ? readFileSync(arquivo, 'utf8').split('\n').filter(Boolean) : [];
    writeFileSync(arquivo, [...l, `${new Date().toLocaleString('sv-SE')} ${semNome(texto)}`].slice(-LINHAS).join('\n') + '\n');
  } catch (e) { console.error('diario', (e as Error).message); }
}
