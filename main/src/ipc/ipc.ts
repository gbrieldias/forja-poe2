import { ipcMain } from 'electron';
import type { Api, Nome } from '../../../shared/tipos';
import { ehPedido, valida } from '../../../shared/validadores';
import { BASE } from '../windows/comum';

export type Atende = { [N in Nome]: (a: Api[N]['a']) => Api[N]['r'] | Promise<Api[N]['r']> | void | Promise<void> };
/** Uma porta só: confere de qual tela veio, se o pedido existe e se os dados fazem sentido. */
export function liga(atende: Atende): void {
  ipcMain.handle('pede', async (e, nome: unknown, args: unknown) => {
    try {
      if (!e.senderFrame?.url.startsWith(BASE) || e.senderFrame.parent) throw new Error('Pedido de origem desconhecida.');
      if (!ehPedido(nome)) throw new Error('Pedido desconhecido.');
      const f = atende[nome] as (a: unknown) => unknown;
      return { ok: (await f(valida(nome, args ?? null))) ?? null };
    } catch (x) { return { erro: x instanceof Error ? x.message : String(x) }; }
  });
}
