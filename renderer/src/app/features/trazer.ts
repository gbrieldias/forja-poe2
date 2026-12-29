import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Api, ArquivoPob } from '../../../../shared/tipos';
import { QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';

/** Entrada da minha build: texto colado ou arquivo salvo no Path of Building. */
@Component({
  selector: 'f-trazer', changeDetection: ChangeDetectionStrategy.OnPush, imports: [QuandoPipe],
  template: `
    <label class="rot">Link ou código da build
      <textarea #t rows="3" spellcheck="false" placeholder="Cole aqui" (keydown.control.enter)="cola(t)"></textarea></label>
    <div><button class="bt" [class.prim]="!guia()" [disabled]="!!loja.ocupado()" (click)="cola(t)">Carregar build</button></div>
    @if (guia(); as g) { <section class="fases" aria-live="polite"><h3>{{ g.nome }}</h3><p class="aux">O guia tem {{ g.fases!.length }} fases. Qual delas vira a sua build?</p>
      <ul class="linhas">@for (f of g.fases; track f.i) { <li><span class="cresce corta">{{ f.titulo || 'Fase ' + (f.i + 1) }}</span>@if (f.nivel) { <span class="aux num">nível {{ f.nivel }}</span> }<button class="bt" [disabled]="!!loja.ocupado()" (click)="fase(f.i)">Usar</button></li> }</ul></section> }
    @if (arquivos().length) {
      <h3>Salvas no Path of Building deste PC</h3>
      <ul class="linhas">@for (a of arquivos().slice(0, todas() ? 200 : 5); track a.caminho) { <li><span class="cresce nm" [title]="a.caminho"><b class="corta">{{ a.nome }}</b>@if (a.classe) { <small class="aux">{{ a.asc || a.classe }}{{ a.nivel ? ', nível ' + a.nivel : '' }}</small> }</span><span class="aux num">{{ a.quando | quando }}</span><button class="bt" [disabled]="!!loja.ocupado()" (click)="usa(a)">Usar</button></li> }</ul>
      @if (arquivos().length > 5 && !todas()) { <button class="leve" (click)="todas.set(true)">Mostrar as {{ arquivos().length }}</button> }
    } @else if (lida()) { <p class="fraco">Nenhuma build salva pelo Path of Building na pasta padrão.</p> }
    <button class="leve" (click)="pasta()">Escolher outra pasta</button>`,
  styles: ':host { display: grid; gap: 12px; justify-items: stretch; } .leve { justify-self: start; padding-left: 0; } .nm { display: grid; } .fases { padding: 10px 12px; border: 1px solid var(--ouro); border-radius: var(--raio); h3 { margin: 0; } ul { max-height: 260px; overflow: auto; } }',
})
export class Trazer {
  protected readonly loja = inject(Loja);
  private readonly rota = inject(Router);
  protected readonly arquivos = signal<ArquivoPob[]>([]);
  protected readonly todas = signal(false);
  constructor() { void this.loja.pede('build.arquivos', null).then((a) => { this.arquivos.set(a); this.lida.set(true); }, (e: Error) => { this.lida.set(true); this.loja.diz(e.message, 'perda'); }); }
  protected readonly lida = signal(false);
  protected async pasta(): Promise<void> { if (await this.loja.tenta('ajustes.pastaPob', null)) this.arquivos.set(await this.loja.pede('build.arquivos', null)); }
  protected async cola(t: HTMLTextAreaElement): Promise<void> {
    if (!t.value.trim()) return this.loja.diz('Cole um código ou um link antes.', 'perda');
    this.guia.set(null);
    const r = await this.loja.tenta('build.importa', { texto: t.value }, 'Trazendo a build', (x) => (x.fases ? '' : `Build ${x.nome} carregada.`));
    if (!r) return;
    t.value = '';
    if (r.fases) { this.guia.set(r); setTimeout(() => document.querySelector('f-trazer .fases')?.scrollIntoView({ block: 'nearest' })); } else void this.rota.navigateByUrl('/resumo');
  }
  /** um guia com várias fases: espera a pessoa dizer qual */
  protected readonly guia = signal<Api['build.importa']['r'] | null>(null);
  protected async fase(i: number): Promise<void> { if (await this.loja.tenta('build.fase', { i }, 'Abrindo a build', (r) => `Build ${r.nome} carregada.`)) void this.rota.navigateByUrl('/resumo'); }
  protected async usa(a: ArquivoPob): Promise<void> { if (await this.loja.tenta('build.arquivo', { caminho: a.caminho }, 'Abrindo a build', (r) => `Build ${r.nome} carregada.`)) void this.rota.navigateByUrl('/resumo'); }
}
