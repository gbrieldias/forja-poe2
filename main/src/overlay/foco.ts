// Os painéis no jogo não pegam o foco ao abrir. Um campo ou uma lista precisa dele: só então, e só enquanto a pessoa usa, o teclado vai para o painel.
import { BrowserWindow } from 'electron';
import { jogo } from '../game/janela-jogo';

const numero = (w: BrowserWindow): number => { const b = w.getNativeWindowHandle(); return b.length === 8 ? Number(b.readBigInt64LE()) : b.readInt32LE(); };
const deitado = (w: BrowserWindow): void => { w.setFocusable(false); w.setSkipTaskbar(true); };
let dona: BrowserWindow | null = null;
// as janelas comuns da Forja aceitam o teclado; o que é dela e não está entre essas é painel deitado ou a lista aberta de um campo dele
jogo.pedaco = (j) => !BrowserWindow.getAllWindows().some((w) => !w.isDestroyed() && w !== dona && w.isFocusable() && numero(w) === j);

/** A pessoa clicou num campo do painel. Para o resto da Forja, o jogo continua na frente. */
export function pega(w: BrowserWindow | null): boolean {
  if (!w || w.isDestroyed() || !w.isVisible()) return false;
  if (dona === w && w.isFocused()) return true;
  dona = w;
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
  if (tinha) jogo.volta();
  larga(w);
  return tinha;
}
/** O painel perdeu o foco por conta própria: a pessoa clicou no jogo ou foi para outro programa. */
export function larga(w: BrowserWindow): void {
  if (dona !== w) return;
  dona = null;
  if (!w.isDestroyed()) deitado(w);
  // a troca de janela ainda está acontecendo: só depois dela o painel deixa de valer como jogo
  setTimeout(() => { if (!dona) { jogo.nossa = 0; if (!w.isDestroyed() && w.isFocused()) jogo.volta(); jogo.confere(); } }, 60);
}
