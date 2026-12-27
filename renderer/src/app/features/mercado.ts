import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { BarraMercado } from '../../../../shared/tipos';
import { Icone } from '../shared/icone';

/** A barra no alto da janela do mercado. O site fica embaixo, numa área isolada: esta tela não o alcança. */
@Component({
  selector: 'f-mercado', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone],
  template: `@let x = b();
    <button class="leve so" title="Voltar" aria-label="Voltar" [disabled]="!x?.volta" (click)="anda('volta')"><f-icone n="oeste" [t]="16" /></button>
    <button class="leve" (click)="anda('recarrega')">Recarregar</button>
    <span class="corta cresce" role="status" [class]="x?.tom ?? ''">@if (x?.texto) { {{ x!.texto }} } @else if (x?.carregando) { Abrindo o site. } @else if (x?.entrar) { Entre na sua conta para ver os anúncios. A senha é digitada no site, e a Forja não a vê. } @else if (x?.lista && x?.pontos) { <b>Clique em "Sum"</b> em qualquer anúncio: as melhores vêm primeiro. Depois role a lista e traga. } @else if (x?.lista) { Espere a lista abrir e role até onde quiser. Só vem o que já apareceu na página. }</span>
    @if (x?.tom === 'ganho') { <button class="bt" (click)="ver()">Ver na Forja</button> } @else { <span class="aux corta">{{ x?.site }}</span> }
    <button class="bt prim" [disabled]="!x?.lista || !!x?.trazendo" title="O mesmo que Ctrl+A e Ctrl+C na lista" (click)="traz()">Trazer para a Forja</button>`,
  styles: `:host { position: fixed; inset: 0 0 auto; height: 46px; display: flex; align-items: center; gap: 8px; padding: 0 10px; background: var(--fundo-2); border-bottom: 1px solid var(--linha); } .cresce { flex: 1; min-width: 0; margin-left: 6px; color: var(--texto-2); &.ganho { color: var(--ganho); } &.perda { color: var(--perda); } } .aux { max-width: 200px; } button { flex: none; }`,
})
export class Mercado {
  protected readonly b = signal<BarraMercado | null>(null);
  constructor() {
    window.forja.ouve('mercado', (v) => this.b.set(v));
    void window.forja.pede('mercado.barra', null).then((v) => { if (!this.b()) this.b.set(v); });
  }
  protected traz(): void { void window.forja.pede('mercado.traz', null).catch(() => undefined); }
  protected ver(): void { void window.forja.pede('mercado.ver', null).catch(() => undefined); }
  protected anda(o: 'volta' | 'recarrega'): void { void window.forja.pede('mercado.anda', { o }).catch(() => undefined); }
}
