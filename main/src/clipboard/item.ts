// De onde vem o item que a pessoa quer analisar. Só é lido quando ela aperta uma tecla ou clica num botão.
import { clipboard, nativeImage } from 'electron';
import { PAGINA_MAX } from '../../../shared/constantes';
import { colaNoChat, copiaNoJogo, vezDaCopia } from '../game/janela-jogo';
import { Vigia } from './vigia';

const LIMITE = 20_000;
/** Todo item copiado do jogo tem as divisórias "--------"; no resto o texto muda com o idioma. */
export const pareceItem = (t: string): boolean => t.length < LIMITE && /^-{8}$/m.test(t.replace(/\r/g, '')) && t.split('\n').length > 3;
async function copiado(): Promise<string> {
  const t = await clipboard.readText();
  return pareceItem(t) ? t : '';
}
/** A página de anúncios que a pessoa copiou. O que é item e o que não é, quem diz é o motor. */
export async function pagina(): Promise<string> { const t = await clipboard.readText(); return t.length <= PAGINA_MAX && t.trim().split('\n').length > 3 ? t : ''; }
let usada = -1, mandando = false;
/** Texto copiado depois da última leitura; o que já foi usado não vale para outra peça. */
export async function novo(): Promise<string> {
  const v = vezDaCopia();
  if (v === usada) return '';
  const t = await copiado();
  if (t) usada = v;
  return t;
}
/** Um texto da própria Forja, que a pessoa mandou copiar. */
/** A imagem copiada, como um print do Windows, em BGRA. Só quando a pessoa cola na Forja. */
export async function imagem(): Promise<{ l: number; a: number; px: Uint8Array } | null> {
  for (const i of await clipboard.read()) {
    const tipo = i.types.find((t) => t === 'image/png') ?? i.types.find((t) => t.startsWith('image/'));
    if (!tipo) continue;
    const n = nativeImage.createFromBuffer(Buffer.from(await ((await i.getType(tipo)) as Blob).arrayBuffer())), t = n.getSize(1);
    if (!n.isEmpty()) return { l: t.width, a: t.height, px: n.toBitmap() };
  }
  return null;
}
export async function poe(t: string): Promise<void> { await clipboard.writeText(t); }
export const vezAgora = vezDaCopia;
export const jaVisto = (): void => { usada = vezDaCopia(); };
/** A cópia que a pessoa fez com Ctrl+C, com o jogo na frente. */
export const vigia = new Vigia(vezDaCopia, (v) => mandando || v === usada, copiado);
export async function pelaTecla(): Promise<string> {
  const antes = vezDaCopia();
  if (!copiaNoJogo()) return '';
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 25));
    if (vezDaCopia() !== antes) return novo();
  }
  return '';
}
/** Escreve um comando no chat do jogo. O que a pessoa tinha copiado volta logo depois. */
export async function comando(texto: string): Promise<boolean> {
  if (mandando) return false;
  mandando = true;
  try {
    const antes = await clipboard.read().catch(() => []);
    await clipboard.writeText(texto);
    const foi = await colaNoChat(), minha = vezDaCopia();
    // o jogo cola depois da tecla: devolver já trocaria o texto no meio
    await new Promise((r) => setTimeout(r, 600));
    if (vezDaCopia() === minha) { if (antes.length) await clipboard.write(antes).catch(() => clipboard.clear()); else clipboard.clear(); usada = vezDaCopia(); }
    return foi;
  } finally { mandando = false; }
}
