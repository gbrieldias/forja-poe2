import { ChangeDetectionStrategy, Component, inject, input, output, signal, type OnDestroy } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import type { Registrado } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { Icone } from './icone';

type Linha = { id: number; tom: 'ganho' | 'perda' | 'fraco'; texto: string };
/** Recebe o que a pessoa copiou no jogo. Vale o Ctrl+V em qualquer lugar da tela, e só ele: a área de transferência nunca é lida sozinha. */
@Component({
  selector: 'f-registro', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone],
  template: `
    <section class="quadro"><header><h2>{{ modo() === 'peca' ? 'Registrar uma peça' : 'Registrar uma habilidade' }}</h2>@if (slot()) { <span class="marca cobre">vai para {{ rotulo(slot()) }}</span> }</header>
      <ol class="como"><li>No jogo, passe o mouse {{ modo() === 'peca' ? 'na peça que você usa' : 'na gema' }} e aperte <kbd>Ctrl</kbd> <kbd>C</kbd>.</li><li>Volte para cá e aperte <kbd>Ctrl</kbd> <kbd>V</kbd>.</li></ol>
      <textarea rows="2" spellcheck="false" [placeholder]="indo() ? 'Lendo…' : 'Ctrl+V aqui, ou em qualquer lugar desta tela'" aria-label="Texto copiado do jogo" [value]="''" (input)="digita($event)"></textarea>
      <p class="aux">Sem sair do jogo: aperte {{ loja.aj().teclas.vestir }} com o mouse em cima {{ modo() === 'peca' ? 'da peça' : 'da gema' }}. {{ loja.aj().copia ? 'A Forja copia e registra.' : 'Copie com Ctrl+C antes.' }}</p>
      @if (escolhe(); as e) { <div class="qual"><p>{{ e.nome }} serve em mais de um lugar. Onde ela está?</p><div class="fila">@for (l of e.lugares; track l.slot) { <button class="bt" [attr.data-slot]="l.slot" (click)="poe(e.raw, l.slot)">{{ rotulo(l.slot) }}{{ l.perto ? ' perto de ' + l.perto : '' }}@if (l.atual) { <small class="aux">no lugar de {{ l.atual }}</small> }</button> }<button class="leve" (click)="escolhe.set(null)">Cancelar</button></div></div> }
      @if (linhas().length) { <ul class="linhas" aria-live="polite">@for (l of linhas(); track l.id) { <li [class]="l.tom"><f-icone [n]="l.tom === 'ganho' ? 'certo' : 'aviso'" [t]="14" /><span>{{ l.texto }}</span></li> }</ul> }
    </section>`,
  styles: `.como { display: grid; gap: 3px; margin-bottom: 8px; padding-left: 18px; list-style: decimal; } kbd { font: inherit; font-size: 12px; padding: 0 5px; border: 1px solid var(--linha-2); border-radius: 4px; background: var(--elevado); } .aux { margin: 6px 0; } .qual { display: grid; gap: 8px; padding: 8px 10px; margin: 6px 0; background: var(--marcado); border: 1px solid var(--cobre-escuro); border-radius: 4px; } .linhas > * { min-height: 26px; }`,
  host: { '(document:paste)': 'cola($event)' },
})
export class Registro implements OnDestroy {
  protected readonly loja = inject(Loja);
  protected readonly rotulo = rotulo;
  readonly modo = input<'peca' | 'gema'>('peca');
  readonly slot = input('');
  readonly feito = output<Registrado>();
  protected readonly indo = signal(0); protected readonly linhas = signal<Linha[]>([]); protected readonly escolhe = signal<Extract<Registrado, { tipo: 'escolhe' }> | null>(null);
  private fila: Promise<void> = Promise.resolve(); private n = 0; private vivo = true;
  ngOnDestroy(): void { this.vivo = false; }
  protected cola(e: ClipboardEvent): void {
    const a = e.target as HTMLElement, t = e.clipboardData?.getData('text/plain') ?? '';
    // campo de busca ou de nome continua colando como sempre
    if (!t.trim() || (/^(INPUT|SELECT)$/.test(a.tagName) && t.length < 60)) return;
    e.preventDefault();
    this.poe(t, this.slot());
  }
  protected digita(e: Event): void { const c = e.target as HTMLTextAreaElement, t = c.value; if (t.includes('\n')) { c.value = ''; this.poe(t, this.slot()); } }
  /** Uma de cada vez, na ordem em que foram coladas. */
  protected poe(texto: string, slot: string): void {
    this.escolhe.set(null);
    this.indo.update((v) => v + 1);
    this.fila = this.fila.then(async () => {
      try {
        if (!this.vivo) return;
        const r = await this.loja.pede('jogo.registra', { texto: texto.slice(0, 20_000), ...(slot ? { slot } : {}) });
        if (r.tipo === 'escolhe') this.escolhe.set(r);
        else { this.diz('ganho', r.tipo === 'gema' ? (r.suporte ? `${r.nome} é um suporte.` : `${r.nome} registrada.`) : `${r.nome}: ${r.slot.startsWith('Jewel ') ? 'num encaixe de joia da árvore' : rotulo(r.slot).toLowerCase()}${r.antes && r.antes !== r.nome ? `, no lugar de ${r.antes}` : ''}.`); this.feito.emit(r); }
      } catch (e) { this.diz('perda', (e as Error).message); } finally { this.indo.update((v) => v - 1); }
    });
  }
  diz(tom: Linha['tom'], texto: string): void { this.linhas.update((l) => [{ id: ++this.n, tom, texto }, ...l].slice(0, 5)); }
}
