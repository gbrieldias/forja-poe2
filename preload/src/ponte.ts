// Única ligação entre as telas e o programa: pedir algo da lista e ouvir avisos.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { Eventos, Ponte } from '../../shared/tipos';

// a lista inteira é conferida pelos tipos: aviso que falta aqui nunca chega à tela
const EVENTOS: Record<keyof Eventos, true> = { estado: true, contexto: true, cena: true, rota: true, arvore: true, maximizada: true, melhoria: true, analise: true, busca: true, trader: true, conselho: true, anuncios: true, copiados: true, mercado: true, versao: true, mapas: true, moedas: true, templo: true, marcas: true, atlas: true, farming: true };
const ponte: Ponte = {
  async pede(nome, args) {
    const r = (await ipcRenderer.invoke('pede', nome, args)) as { ok?: never; erro?: string };
    if (r.erro != null) throw new Error(r.erro);
    return r.ok as never;
  },
  ouve(evento, f) {
    if (!Object.hasOwn(EVENTOS, evento)) return () => undefined;
    const g = (_: IpcRendererEvent, nome: string, v: unknown) => { if (nome === evento) f(v as never); };
    ipcRenderer.on('evento', g);
    return () => ipcRenderer.removeListener('evento', g);
  },
};
contextBridge.exposeInMainWorld('forja', ponte);
