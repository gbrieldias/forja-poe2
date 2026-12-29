import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ESPACOS, rotulo } from '../../../../shared/constantes';
import { Loja } from '../core/loja';
import { Avaliacao } from '../shared/avaliacao';
import { Copiados } from '../shared/copiados';
import { Icone } from '../shared/icone';
import { EscolheObjetivo, Modo } from '../shared/objetivo';
import { Incompleta, Falta } from '../shared/pecas';
import { VistaWaystone } from '../shared/waystone';
import type { AvisoMapa } from '../../../../shared/waystone';

@Component({
  selector: 'f-comparar', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Incompleta, VistaWaystone, Avaliacao, Copiados, EscolheObjetivo, Falta, Icone, Modo],
  template: `<div class="pag"><div class="topo"><div><h1>Comparar peça</h1><p>Um item novo contra o que está em uso.</p></div><f-modo /></div><f-incompleta />
    @if (loja.e().perfil) {
      <div class="col2 lado">
        <section class="quadro ent"><header><h2>Item</h2></header><textarea #t [rows]="texto() ? 6 : 12" spellcheck="false" placeholder="No jogo, aperte Ctrl+C em cima do item e cole aqui. Também vale o texto de um anúncio do site, selecionado com o mouse" aria-label="Item copiado" (paste)="cola($event, t)"></textarea>
          <label class="rot">Comparar com<select #s (change)="onde.set(s.value)"><option value="">todos os espaços onde couber</option>@for (e of espacos; track e) { <option [value]="e" [selected]="e === (onde() ?? slot())">{{ rotulo(e) }}</option> }</select></label>
          <f-objetivo />
          <div class="fila"><button class="bt prim" [disabled]="!!loja.ocupado()" (click)="void vai(t.value)">Comparar</button><button class="bt" [disabled]="!!loja.ocupado()" (click)="pega(t)"><f-icone n="importa" [t]="14" />Usar o que copiei</button></div>
          @if (loja.vistos().length) { <hr><h3>Copiados no jogo</h3><f-copiados (escolhe)="t.value = $event; void vai($event)" /> }</section>
        @if (mapa(); as m) { <section class="quadro"><f-waystone [aviso]="m" /></section> }
        @else if (texto(); as x) { <f-avaliacao [texto]="x" [slots]="slots()" [vez]="vez()" /> }
        @else { <section class="quadro"><div class="vazio"><p>Cole uma peça ou uma Waystone. Na peça, o resultado aparece aqui em três partes: quanto o item vale, quanto ele ajuda esta build e o que ainda dá para fazer nele. A build só muda quando você mandar.</p><p>Dentro do jogo é mais rápido: {{ loja.aj().aoCopiar ? 'aperte Ctrl+C em cima do item e a resposta já aparece.' : 'mouse em cima do item e ' + (loja.aj().teclas.comparar || 'a tecla de comparar') + '.' }}</p></div></section> }
      </div>
    } @else { <f-falta /> }</div>`,
  styles: '.ent { display: grid; gap: 10px; > header { margin-bottom: 0; } }',
})
export class Comparar {
  protected readonly loja = inject(Loja);
  readonly slot = input('');
  protected readonly onde = signal<string | null>(null);
  protected readonly mapa = signal<AvisoMapa | null>(null);
  protected readonly texto = signal(''); protected readonly vez = signal(0);
  protected readonly slots = computed(() => { const s = this.onde() ?? this.slot(); return s ? [s] : undefined; });
  protected readonly espacos = ESPACOS;
  protected readonly rotulo = rotulo;
  /** O que se cola toma o lugar do que estava: dois itens juntos não são um item. */
  protected cola(e: ClipboardEvent, t: HTMLTextAreaElement): void { const x = e.clipboardData?.getData('text') ?? ''; if (!x.trim()) return; e.preventDefault(); t.value = x; void this.vai(x); }
  protected async pega(t: HTMLTextAreaElement): Promise<void> { const x = await this.loja.tenta('item.copiado', null); if (typeof x === 'string' && x) { t.value = x; await this.vai(x); } else this.loja.diz('A última coisa copiada não é um item do jogo.', 'perda'); }
  protected async vai(texto: string): Promise<void> {
    if (!texto.trim()) return this.loja.diz('Cole um item antes.', 'perda');
    if (texto.length > 20_000) return this.loja.diz('Isso parece a página inteira de anúncios. Para avaliar todos de uma vez, use Melhorar equipamento.', 'perda');
    // Waystone não se veste: em vez de comparar, mostra o que ela faz com a build
    const m = await this.loja.tenta('item.waystone', { texto: texto.trim() }, 'Lendo o item');
    // sem resposta útil o `tenta` devolve true; null é erro, que já está escrito na tela
    const w = m && typeof m === 'object' ? m : null;
    this.mapa.set(w); this.texto.set(w || !m ? '' : texto.trim()); if (!w && m) this.vez.update((n) => n + 1);
  }
}
