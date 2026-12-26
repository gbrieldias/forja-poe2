import { computed, inject, Injectable, signal } from '@angular/core';
import type { EstadoMapas, MapaFeito } from '../../../../shared/tipos';
import { Loja } from './loja';

/** 5:07, ou 1:02:33 a partir de uma hora. */
export const relogio = (s: number): string => { const t = Math.max(0, Math.round(s)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, r = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`; };
/** O que o registro do jogo conta sobre os mapas, para as três telas e o painel por cima do jogo. */
@Injectable({ providedIn: 'root' })
export class LojaMapas {
  private readonly loja = inject(Loja);
  readonly e = signal<EstadoMapas | null>(null);
  readonly agora = signal(Date.now() / 1000);
  readonly aqui = computed(() => this.e()?.lista.find((m) => m.dentro) ?? null);
  readonly proxima = computed(() => { const r = this.e()?.rota; return r?.paradas.find((p) => p.id === r.proxima) ?? null; });
  constructor() {
    window.forja.ouve('mapas', (m) => this.e.set(m));
    void this.loja.pede('mapas.estado', null).then((m) => this.e.set(m), (x: Error) => this.loja.diz(x.message, 'perda'));
    // só o relógio do mapa aberto precisa andar
    setInterval(() => { if (this.aqui()?.desde != null && !document.hidden) this.agora.set(Date.now() / 1000); }, 1000);
  }
  tempo(m: MapaFeito): number { return m.tempo + (m.desde != null ? Math.max(0, this.agora() - m.desde) : 0); }
  liga(): void { void this.loja.tenta('ajustes.muda', { registro: true }); }
}
