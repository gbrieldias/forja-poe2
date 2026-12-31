import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import type { Registro } from '../../../../shared/tipos';
import { NumPipe, PctPipe, QuandoPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Icone } from '../shared/icone';
import { doTexto, type Identidade } from '../../../../shared/identidade';
import { Moeda } from '../shared/arte';
import { NomePeca, SeloTela } from '../shared/pecas';
import { RouterLink } from '@angular/router';
import { ColOrdem, Ordem } from '../shared/tabela';
import { fino } from './preco-partes';

@Component({
  selector: 'f-historico', changeDetection: ChangeDetectionStrategy.OnPush, imports: [RouterLink, NumPipe, QuandoPipe, PctPipe, SeloTela, Icone, ColOrdem, Moeda, NomePeca],
  template: `<div class="pag"><div class="topo"><div><h1>Histórico</h1><p>Peças guardadas em Comparar peça.</p></div><label class="lin"><input type="checkbox" [checked]="fav()" (change)="fav.set(!fav())">Só favoritas</label>
      @if (l().length) { @if (limpa()) { <button class="bt perigo" (click)="apaga(null)">Apagar mesmo</button><button class="leve" (click)="limpa.set(false)">Não</button> } @else { <button class="bt" (click)="limpa.set(true)">Apagar as não favoritas</button> } }</div>
    <section class="quadro">@if (vis().length) { <div class="rolagem"><table class="zebra num"><thead><tr><th class="fino"></th><th fOrd="nome" [ordem]="ordem">Peça</th><th fOrd="onde" [ordem]="ordem">Onde</th><th fOrd="build" [ordem]="ordem">Build</th><th fOrd="dps" [ordem]="ordem" [numero]="true">DPS depois</th><th fOrd="pct" [ordem]="ordem" [numero]="true">Diferença</th><th>Resultado</th><th class="n">Preço</th><th fOrd="quando" [ordem]="ordem" [numero]="true">Quando</th><th class="fino"></th></tr></thead><tbody>
      @for (h of vis(); track h.id) { <tr><td><button class="leve so" [attr.aria-pressed]="h.favorito" [attr.aria-label]="h.favorito ? 'Tirar dos favoritos' : 'Favoritar'" (click)="muda('historico.favorita', h.id)"><f-icone [n]="h.favorito ? 'estrela' : 'estrela-vazia'" [t]="16" /></button></td><td><f-nome-peca [p]="arte(h)" [nome]="h.nome" [sob]="h.base === h.nome ? '' : h.base" [t]="40" /></td><td>{{ rotulo(h.slot) }}</td><td>{{ h.perfil }}<div class="aux">{{ h.skill }}</div></td><td class="n">{{ h.depois | num }}</td><td class="n" [class]="tom(h.pontos ?? h.pct)">{{ h.pontos ?? h.pct | pct }}@if (h.objetivo) { <div class="aux">{{ h.objetivo }}</div> }</td><td><f-selo [selo]="h.selo" [nome]="h.seloNome" /></td><td class="n">@if (h.preco; as p) { <f-moeda [n]="p[1]" [v]="fino(p[0])" [so]="true" [t]="20" /> } @else { <span class="fraco">sem preço</span> }</td><td class="aux n">{{ h.quando | quando }}</td><td><button class="leve so" aria-label="Apagar" title="Apagar" (click)="muda('historico.apaga', h.id)"><f-icone n="lixo" [t]="15" /></button></td></tr> }</tbody></table></div> }
      @else { <div class="vazio"><p>{{ fav() ? 'Nenhuma peça favorita. Clique na estrela de uma peça para marcar.' : 'Nenhuma peça guardada. Em Comparar peça, use "Guardar no histórico".' }}</p>@if (!fav()) { <a class="bt" routerLink="/comparar">Comparar uma peça</a> }</div> }</section></div>`,
})
export class Historico {
  protected readonly loja = inject(Loja);
  protected readonly l = signal<Registro[]>([]);
  protected readonly fav = signal(false);
  protected readonly limpa = signal(false);
  protected readonly ordem = new Ordem<Registro>({ nome: (h) => h.nome, onde: (h) => rotulo(h.slot), build: (h) => h.perfil, dps: (h) => h.depois, pct: (h) => h.pontos ?? h.pct, quando: (h) => h.quando }, 'quando');
  protected readonly vis = computed(() => this.ordem.poe(this.l().filter((h) => !this.fav() || h.favorito)));
  protected readonly rotulo = rotulo;
  protected readonly tom = tom;
  protected readonly fino = fino;
  /** O histórico guarda o nome como aparece na tela; quem diz o que a peça é, para a imagem, é o texto dela. */
  protected arte(h: Registro): Identidade { return doTexto(h.raw) ?? { nome: h.nome, base: h.base, rar: h.rar }; }
  constructor() { void this.le(); }
  private async le(): Promise<void> { const l = await this.loja.tenta('historico.lista', null); if (l) this.l.set(l); }
  protected async muda(n: 'historico.favorita' | 'historico.apaga', id: string): Promise<void> { await this.loja.tenta(n, { id }); await this.le(); }
  protected async apaga(id: null): Promise<void> { this.limpa.set(false); await this.loja.tenta('historico.apaga', { id }); await this.le(); }
}
