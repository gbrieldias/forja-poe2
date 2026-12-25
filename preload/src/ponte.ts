// Única ligação entre as telas e o programa: pedir algo da lista e ouvir avisos.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { Ponte } from '../../shared/tipos';

const EVENTOS = ['estado', 'cena', 'rota', 'arvore', 'maximizada', 'melhoria', 'anuncios', 'mercado', 'versao'];
const ponte: Ponte = {
  async pede(nome, args) {
    const r = (await ipcRenderer.invoke('pede', nome, args)) as { ok?: never; erro?: string };
    if (r.erro != null) throw new Error(r.erro);
    return r.ok as never;
  },
  ouve(evento, f) {
    if (!EVENTOS.includes(evento)) return () => undefined;
    const g = (_: IpcRendererEvent, nome: string, v: unknown) => { if (nome === evento) f(v as never); };
    ipcRenderer.on('evento', g);
    return () => ipcRenderer.removeListener('evento', g);
  },
};
contextBridge.exposeInMainWorld('forja', ponte);
