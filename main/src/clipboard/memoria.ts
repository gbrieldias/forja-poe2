import { clipboard, ClipboardItem } from 'electron';

/**
 * Guarda o que a pessoa tinha copiado e dá a função que o devolve. O conteúdo é lido já: o Electron não aceita regravar o que ele mesmo leu,
 * e depois que a Forja escreve não há mais de onde tirar. Fica só na memória, pelo tempo de uma tecla.
 */
export async function guarda(): Promise<() => Promise<void>> {
  const itens: Record<string, Blob>[] = [];
  for (const i of await clipboard.read().catch(() => [])) {
    const m: Record<string, Blob> = {};
    for (const t of i.types.filter((x) => /^(text|image)\//.test(x))) { const b = await i.getType(t).catch(() => null); if (b instanceof Blob) m[t] = b; }
    if (Object.keys(m).length) itens.push(m);
  }
  return async () => { if (itens.length) await clipboard.write(itens.map((m) => new ClipboardItem(m))); else clipboard.clear(); };
}
