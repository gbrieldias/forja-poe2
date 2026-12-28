// Um pedaço da foto que o ajudante tirou da janela do jogo, para a pessoa ver o que ficou em dúvida. Fica só na memória.
import { nativeImage } from 'electron';
import type { Foto } from './icones-tela';

export function recorte(f: Foto): (onde: [number, number, number]) => string {
  const i = nativeImage.createFromBitmap(Buffer.from(f.px), { width: f.l, height: f.a });
  return ([x, y, l]) => i.crop({ x, y, width: l, height: l }).toDataURL();
}
