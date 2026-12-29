import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Moeda } from '../shared/arte';
import { Avaliacao } from '../shared/avaliacao';
import { Icone } from '../shared/icone';
import { Modo } from '../shared/objetivo';
import { ColOrdem, Ordem } from '../shared/tabela';
import { fino } from './preco-partes';
import { Vigias } from './vigias';

const DESTAQUE = ['divine', 'exalted', 'chaos', 'annul', 'regal', 'alch', 'vaal', 'greater-exalted-orb', 'perfect-exalted-orb', 'greater-chaos-orb', 'perfect-chaos-orb', 'mirror'];
/** Como quem joga chama as moedas, para o código que o poe.ninja usa. */
const SIGLAS: Record<string, string> = { div: 'divine', d: 'divine', ex: 'exalted', exa: 'exalted', exalt: 'exalted', c: 'chaos', ann: 'annul', alc: 'alch', alchemy: 'alch', trans: 'transmute', aug: 'aug', kalandra: 'mirror' };
@Component({
  selector: 'f-precos', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Moeda, ColOrdem, Avaliacao, Icone, Modo, QuandoPipe, Vigias],
  template: `<div class="pag"><div class="topo"><div><h1>Preços e moedas</h1><p>Moedas e únicos pelo poe.ninja. Para o resto, a busca no site oficial já preenchida.</p></div><f-modo /></div>
    <div class="col2">
      <div class="pilha">
        <section class="quadro ent"><header><h2>Preço de um item</h2></header><label class="rot">Item copiado do jogo<textarea #t rows="5" spellcheck="false" placeholder="Cole aqui qualquer item: arma, joia, waystone, gema, moeda" (paste)="cola($event, t)"></textarea></label><div><button class="bt prim" [disabled]="!!loja.ocupado()" (click)="ve(t.value)">Consultar preço</button></div></section>
        <f-vigias />
        @if (texto(); as x) { <f-avaliacao [texto]="x" [vez]="vez()" inicio="valor" /> }
      </div>
      <section class="quadro">
        <header><h2>Moedas</h2>
          @if (loja.e().mercado; as m) { <select aria-label="Liga" (change)="loja.tenta('ajustes.muda', { liga: $any($event.target).value })">@for (l of m.ligas; track l) { <option [value]="l" [selected]="l === m.liga">{{ l }}</option> }</select> }
          <button class="bt" [disabled]="!!loja.ocupado()" (click)="loja.tenta('mercado.atualiza', null, 'Buscando as cotações')"><f-icone n="renova" [t]="14" />Atualizar</button></header>
        @if (loja.e().mercadoErro; as x) { <p class="perda">{{ x }}</p> }
        @if (loja.e().mercado; as m) {
          <input #q placeholder="Nome ou sigla, como div, ex, alch" aria-label="Procurar moeda" (input)="busca.set(q.value)">
          <table class="num zebra"><thead><tr><th fOrd="nome" [ordem]="ordem">Moeda</th><th fOrd="vale" [ordem]="ordem" [numero]="true">Em Divine Orb</th><th fOrd="ex" [ordem]="ordem" [numero]="true">Em Exalted Orb</th></tr></thead><tbody>@for (l of moedas(); track l.id) { <tr><td><f-moeda [n]="l.nome" [t]="26" /></td><td class="n"><f-moeda n="divine" [v]="fino(1 / l.por)" [so]="true" /></td><td class="n"><f-moeda n="exalted" [v]="fino(l.ex)" [so]="true" /></td></tr> }</tbody></table>
          <p class="aux num">poe.ninja, {{ m.quando | quando }}</p>
        } @else { <p class="fraco">Aperte Atualizar para buscar as cotações.</p> }
      </section>
    </div></div>`,
  styles: '.ent { display: grid; gap: 10px; header { margin-bottom: 0; } } table { margin: 8px 0; } td { padding-block: 4px; } section > input { width: 100%; max-width: 320px; }',
})
export class Precos {
  protected readonly loja = inject(Loja);
  protected readonly busca = signal('');
  protected readonly fino = fino;
  protected readonly ordem = new Ordem<{ id: string; nome: string; por: number; ex: number }>({ nome: (x) => x.nome, vale: (x) => 1 / x.por, ex: (x) => x.ex }, 'vale');
  protected readonly texto = signal(''); protected readonly vez = signal(0);
  protected readonly moedas = computed(() => {
    const m = this.loja.e().mercado, q = this.busca().toLowerCase().trim();
    if (!m) return [];
    const ex = m.porDivine['exalted'];
    const l = Object.entries(m.porDivine).map(([id, por]) => ({ id, por, ex: ex ? ex / por : NaN, nome: m.nomes[id] ?? id }));
    if (!q) return this.ordem.poe(l.filter((x) => DESTAQUE.includes(x.id)));
    // a sigla conhecida vem primeiro, antes do que só tem aquelas letras no nome
    const sigla = SIGLAS[q] ?? q, certa = l.filter((x) => x.id === sigla);
    return [...certa, ...this.ordem.poe(l.filter((x) => x.id !== sigla && (x.nome.toLowerCase().includes(q) || x.id.includes(q))))];
  });
  constructor() { if (this.veio) { this.texto.set(this.veio); this.loja.paraPreco.set(''); } const m = this.loja.e().mercado; if (!m || Date.now() - m.quando > 3_600_000) void this.loja.tenta('mercado.atualiza', null); }
  protected readonly veio = this.loja.paraPreco();
  /** O que se cola toma o lugar do que estava: dois itens juntos não são um item. */
  protected cola(e: ClipboardEvent, t: HTMLTextAreaElement): void { const x = e.clipboardData?.getData('text') ?? ''; if (!x.trim()) return; e.preventDefault(); t.value = x; this.ve(x); }
  protected ve(texto: string): void {
    if (!texto.trim()) return this.loja.diz('Cole um item antes.', 'perda');
    if (texto.length > 20_000) return this.loja.diz('Isso parece a página inteira de anúncios. Para avaliar todos de uma vez, use Melhorar equipamento.', 'perda');
    this.texto.set(texto.trim()); this.vez.update((n) => n + 1);
  }
}
