import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NovidadesTela } from '../core/novidades';
import { Icone } from '../shared/icone';
import { NotasVersao } from '../shared/notas';
import { abrindo } from './abertura';

/** Janela "O que há de novo?": versões de um lado, notas da escolhida do outro. */
@Component({
  selector: 'f-novidades', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone, NotasVersao],
  template: `<dialog #d aria-labelledby="novidades-t" (close)="t.fecha()" (click)="fora($event, d)">
    @if (t.aberta() && nota(); as n) {
      <header><h2 id="novidades-t">O que há de novo?</h2><button class="leve so" aria-label="Fechar as novidades" (click)="d.close()"><f-icone n="fecha" [t]="15" /></button></header>
      <nav aria-label="Versões">@for (v of t.l()!.versoes; track v.versao) { <button class="num" [attr.aria-pressed]="v.versao === n.versao" [attr.aria-label]="'Versão ' + v.versao + ', ' + v.data + (v.nova ? ', nova' : '')" (click)="escolhida.set(v.versao); corpo.scrollTop = 0"><b>{{ v.versao }}</b><span>{{ v.data }}</span>@if (v.nova) { <i class="nova" title="Você ainda não viu"></i> }</button> }</nav>
      <div class="corpo" #corpo tabindex="0" aria-label="Notas da versão"><div class="titulo"><h1 class="num">Versão {{ n.versao }}</h1><span class="fraco num">{{ n.data }}</span>@if (n.versao === t.l()!.atual) { <span class="marca ganho">Em uso</span> }</div><f-notas [n]="n" /></div>
      <footer><span class="aux">Para rever depois, vá em Ajustes, no quadro Versão.</span><button class="bt prim" autofocus (click)="d.close()">Entendi</button></footer>
    }</dialog>`,
  styles: `dialog { --alto: calc(100vh / var(--zoom, 1)); width: min(860px, calc(100vw / var(--zoom, 1) - 48px)); height: min(660px, var(--alto) - 124px); max-width: none; max-height: none; margin: auto; padding: 0; border: 1px solid var(--linha-3); border-radius: var(--raio-2); background: #1a1c21; color: var(--texto); box-shadow: var(--sombra-alta); overflow: hidden; -webkit-app-region: no-drag;
      &[open] { display: grid; grid-template: auto minmax(0, 1fr) auto / 178px minmax(0, 1fr); } &::backdrop { background: rgb(8 9 11 / .66); } }
    header, footer { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; } header { padding: 11px 10px 11px 18px; border-bottom: 1px solid var(--linha-2); background: var(--g-topo); } footer { padding: 11px 14px 11px 18px; border-top: 1px solid var(--linha-2); }
    nav { overflow: auto; padding: 8px; border-right: 1px solid var(--linha); background: var(--menu); display: grid; align-content: start; gap: 2px;
      button { display: flex; align-items: center; gap: 9px; min-height: 34px; padding: 0 10px; border: 0; border-radius: var(--raio); background: none; color: var(--fraco); font-size: 12px; text-align: left; outline-offset: -2px; b { font-size: 14px; color: var(--texto-2); min-width: 38px; } &:hover { background: rgb(255 255 255 / .055); } &[aria-pressed='true'] { background: var(--marcado); b { color: var(--titulo); } } } }
    .nova { width: 7px; height: 7px; margin-left: auto; border-radius: 50%; background: var(--ouro); }
    .corpo { overflow: auto; padding: 18px 24px 24px; outline-offset: -3px; } .titulo { display: flex; align-items: baseline; gap: 12px; margin-bottom: 8px; }`,
})
export class NovidadesJanela {
  protected readonly t = inject(NovidadesTela);
  protected readonly escolhida = signal('');
  protected readonly nota = computed(() => { const l = this.t.l()?.versoes; return l?.find((v) => v.versao === this.escolhida()) ?? l?.[0]; });
  /** Clique fora da janela fecha. Não devolve nada: no Angular, devolver false cancela o clique, e o que abre e fecha ali dentro para de funcionar. */
  protected fora(e: MouseEvent, d: HTMLDialogElement): void { if (e.target === d) d.close(); }
  private readonly d = viewChild.required<ElementRef<HTMLDialogElement>>('d');
  constructor() { effect(() => { const d = this.d().nativeElement; if (this.t.aberta() && !abrindo() && !d.open) { this.escolhida.set(''); queueMicrotask(() => { if (!d.open) d.showModal(); }); } }); }
}
