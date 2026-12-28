// Os painéis no jogo não pegam o foco ao abrir. Um campo ou uma lista precisa dele: só então, e só enquanto a pessoa usa, o teclado vai para o painel.
import { BrowserWindow } from 'electron';
import { jogo } from '../game/janela-jogo';

const numero = (w: BrowserWindow): number => { const b = w.getNativeWindowHandle(); return b.length === 8 ? Number(b.readBigInt64LE()) : b.readInt32LE(); };
const deitado = (w: BrowserWindow): void => { w.setFocusable(false); w.setSkipTaskbar(true); };
let dona: BrowserWindow | null = null, vez = 0;
// as janelas comuns da Forja aceitam o teclado; o que é dela e não está entre essas é painel deitado ou a lista aberta de um campo dele
jogo.pedaco = (j) => !BrowserWindow.getAllWindows().some((w) => !w.isDestroyed() && w !== dona && w.isFocusable() && numero(w) === j);

/** A pessoa clicou num campo do painel. Para o resto da Forja, o jogo continua na frente. */
export function pega(w: BrowserWindow | null): boolean {
  if (!w || w.isDestroyed() || !w.isVisible()) return false;
  if (dona === w && w.isFocused()) return true;
  dona = w;
  vez++;
  jogo.nossa = numero(w);
  w.setFocusable(true);
  w.setSkipTaskbar(true);
  w.focus();
  return w.isFocused();
}
/** Terminou de mexer: o teclado volta para o jogo. Devolve se havia o que devolver. */
export function devolve(): boolean {
  const w = dona;
  if (!w || w.isDestroyed()) { dona = null; jogo.nossa = 0; return false; }
  const tinha = w.isFocused();
  // com o jogo na frente de novo, o painel perde o foco e o "larga" termina o serviço
  if (tinha) { const n = vez; jogo.volta(); setTimeout(() => { if (n === vez) larga(w); }, 400); } else larga(w);
  return tinha;
}
/** O painel perdeu o foco por conta própria: a pessoa clicou no jogo ou foi para outro programa. */
export function larga(w: BrowserWindow): void {
  if (dona !== w) return;
  dona = null;
  // a troca de janela ainda está acontecendo. Mexer no painel antes de ela terminar faz o Windows pôr outra janela na frente, e o painel sumia
  setTimeout(() => {
    if (dona !== w && !w.isDestroyed()) { deitado(w); if (w.isVisible()) { w.setAlwaysOnTop(true, 'screen-saver'); w.moveTop(); } }
    if (!dona) { jogo.nossa = 0; jogo.confere(); }
  }, 60);
}
