// Janela pequena por cima da tela, e a lista com campo de busca que vive dentro dela.
import { ChangeDetectionStrategy, Component, computed, ElementRef, input, output, signal, viewChild, type AfterViewInit } from '@angular/core';
import { Icone } from './icone';

/** Existir na tela é estar aberta. Esc, o X e o clique fora fecham sem fazer mais nada. */
@Component({
  selector: 'f-janelinha', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone],
  template: `<dialog #d [attr.aria-label]="titulo()" (close)="fecha.emit()" (mousedown)="fora($event, d)">
    <header><div><h2>{{ titulo() }}</h2>@if (sub()) { <p class="corta">{{ sub() }}</p> }</div><button type="button" class="leve so" aria-label="Fechar" title="Fechar" (click)="d.close()"><f-icone n="fecha" [t]="15" /></button></header>
    <div class="corpo"><ng-content /></div><footer><ng-content select="[rodape]" /></footer></dialog>`,
  styles: `dialog { --alto: calc(100vh / var(--zoom, 1)); width: min(480px, calc(100vw / var(--zoom, 1) - 32px)); max-width: none; max-height: calc(var(--alto) - 48px); margin: auto; padding: 0; border: 1px solid var(--linha-3); border-radius: var(--raio-2); background: #1a1c21; color: var(--texto); box-shadow: var(--sombra-alta); overflow: hidden; -webkit-app-region: no-drag;
      &[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; } &::backdrop { background: rgb(8 9 11 / .66); } }
    header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 8px 10px 18px; border-bottom: 1px solid var(--linha-2); background: var(--g-topo); div { min-width: 0; } h2 { font-size: 16px; } p { font-size: 13px; color: var(--fraco); } }
    .corpo { overflow: auto; padding: 14px 18px; scrollbar-gutter: stable; } footer { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 12px 18px; border-top: 1px solid var(--linha-2); }`,
})
export class Janelinha implements AfterViewInit {
  readonly titulo = input.required<string>(); readonly sub = input(''); readonly fecha = output<void>();
  private readonly d = viewChild.required<ElementRef<HTMLDialogElement>>('d');
  ngAfterViewInit(): void { this.d().nativeElement.showModal(); }
  protected fora(e: MouseEvent, d: HTMLDialogElement): void { if (e.target === d) d.close(); }
}

export interface OpcaoLista { id: string; t: string; /** como está no jogo em inglês, também procurável */ en?: string }
const solto = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
let quantas = 0;
/** Lista longa: um botão que abre a busca. As palavras valem em qualquer ordem, em português ou em inglês. */
@Component({
  selector: 'f-acha', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone],
  template: `<button #b type="button" class="bt abre" [disabled]="parado()" [attr.popovertarget]="id" aria-haspopup="listbox"><f-icone n="mais" [t]="14" />{{ rotulo() }}</button>
    <div popover class="solto" [id]="id" #p (toggle)="abriu($event, i)">
      <input #i type="text" [placeholder]="dica()" [attr.aria-label]="dica()" role="combobox" aria-expanded="true" [attr.aria-controls]="id + '-l'" [attr.aria-activedescendant]="id + '-' + onde()" [value]="texto()" (input)="texto.set(i.value); onde.set(0)" (keydown)="tecla($event, p)">
      <div class="lista" role="listbox" [id]="id + '-l'" #l>@for (o of vis(); track o.id; let n = $index) { <button type="button" role="option" tabindex="-1" [id]="id + '-' + n" [attr.aria-selected]="n === onde()" [title]="o.en && o.en !== o.t ? o.en : ''" (click)="pega(o, p)">{{ o.t }}</button> } @empty { <p class="fraco">Nada com esse nome.</p> }</div>
      @if (achados().length > vis().length) { <p class="aux">Mais {{ achados().length - vis().length }}. Escreva para encontrar.</p> }</div>`,
  styles: `:host { display: inline-block; } [popover] { margin: 4px 0; padding: 8px; color: var(--texto); position-area: bottom span-right; position-try-fallbacks: flip-block; width: min(440px, 90vw); background: var(--lista); &:popover-open { display: grid; gap: 6px; } } input { width: 100%; }
    .lista { display: grid; max-height: 260px; overflow: auto; button { padding: 5px 8px; border: 0; border-radius: 5px; background: none; text-align: left; line-height: 1.3; &:hover { background: var(--passa); } &[aria-selected='true'] { background: var(--marcado); } } } p { padding: 2px 8px; }`,
})
export class Acha {
  readonly opcoes = input.required<OpcaoLista[]>(); readonly rotulo = input.required<string>(); readonly dica = input('Escreva para encontrar'); readonly parado = input(false); readonly escolhe = output<OpcaoLista>();
  protected readonly id = `acha-${++quantas}`; protected readonly texto = signal(''); protected readonly onde = signal(0);
  private readonly l = viewChild.required<ElementRef<HTMLElement>>('l');
  private readonly chaves = computed(() => this.opcoes().map((o) => solto(`${o.t} ${o.en ?? ''}`)));
  protected readonly achados = computed(() => { const p = solto(this.texto()).split(/\s+/).filter(Boolean), c = this.chaves(); return this.opcoes().filter((_, i) => p.every((x) => c[i].includes(x))); });
  protected readonly vis = computed(() => this.achados().slice(0, 80));
  protected abriu(e: Event, i: HTMLInputElement): void { if ((e as ToggleEvent).newState === 'open') { this.texto.set(''); this.onde.set(0); i.focus(); } }
  protected pega(o: OpcaoLista, p: HTMLElement): void { p.hidePopover(); this.escolhe.emit(o); }
  protected tecla(e: KeyboardEvent, p: HTMLElement): void {
    const n = this.vis().length, d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    // Esc fecha a lista, e não a janela em volta
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); p.hidePopover(); return; }
    if (e.key === 'Enter') { e.preventDefault(); const o = this.vis()[this.onde()]; if (o) this.pega(o, p); return; }
    if (!d || !n) return;
    e.preventDefault(); this.onde.set((this.onde() + d + n) % n);
    this.l().nativeElement.children[this.onde()]?.scrollIntoView({ block: 'nearest' });
  }
}
