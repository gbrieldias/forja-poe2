// Uma foto da janela do jogo, pelo mesmo recurso do Windows que os programas de gravação usam. Fica só na memória.
import { desktopCapturer, nativeImage } from 'electron';
import type { Foto } from './icones-tela';
import type { Quadro } from './janela-jogo';

export async function fotoDaJanela(janela: number, moldura: Quadro, area: Quadro): Promise<Foto | null> {
  const l = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: moldura.l, height: moldura.a } });
  const i = l.find((x) => Number(x.id.split(':')[1]) === janela)?.thumbnail;
  if (!i || i.isEmpty()) return null;
  const t = i.getSize(1), k = t.height / moldura.a, x = Math.max(0, Math.round((area.x - moldura.x) * k)), y = Math.max(0, Math.round((area.y - moldura.y) * k));
  const c = i.crop({ x, y, width: Math.min(t.width - x, Math.round(area.l * k)), height: Math.min(t.height - y, Math.round(area.a * k)) }), m = c.getSize(1);
  return { l: m.width, a: m.height, px: c.toBitmap({ scaleFactor: 1 }) };
}
/** Um quadrado da foto, para a pessoa ver o que ficou em dúvida. */
export function recorte(f: Foto): (onde: [number, number, number]) => string {
  const i = nativeImage.createFromBitmap(Buffer.from(f.px), { width: f.l, height: f.a });
  return ([x, y, l]) => i.crop({ x, y, width: l, height: l }).toDataURL();
}
