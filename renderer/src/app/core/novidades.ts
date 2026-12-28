import { inject, Injectable, signal } from '@angular/core';
import type { Novidades } from '../../../../shared/novidades';
import { Loja } from './loja';

/** "O que há de novo?": abre sozinha uma vez depois de cada atualização, e pelo botão em Ajustes. */
@Injectable({ providedIn: 'root' })
export class NovidadesTela {
  private readonly loja = inject(Loja);
  readonly l = signal<Novidades | null>(null);
  readonly aberta = signal(false);
  constructor() { void this.loja.pede('novidades', null).then((l) => { this.l.set(l); if (l.abre) this.aberta.set(true); }, () => undefined); }
  abre(): void { if (this.l()?.versoes.length) this.aberta.set(true); }
  /** Só conta como vista depois que a pessoa fecha. */
  fecha(): void { this.aberta.set(false); if (this.l()?.abre) void this.loja.pede('novidades.vista', null).then((l) => this.l.set(l), () => undefined); }
}
