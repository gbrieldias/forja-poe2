// Um diário curto do que o próprio programa fez: abriu, fechou e por quê. Nada do jogo, da build nem da pessoa entra aqui.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const LINHAS = 200;
let arquivo = '';
export const abreDiario = (a: string): void => { arquivo = a; };
export function anota(texto: string): void {
  if (!arquivo) return;
  try {
    const l = existsSync(arquivo) ? readFileSync(arquivo, 'utf8').split('\n').filter(Boolean) : [];
    writeFileSync(arquivo, [...l, `${new Date().toLocaleString('sv-SE')} ${texto}`].slice(-LINHAS).join('\n') + '\n');
  } catch (e) { console.error('diario', (e as Error).message); }
}
