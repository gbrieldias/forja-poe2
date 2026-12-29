import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NumPipe, PctPipe, SinalPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { Icone } from '../shared/icone';
import { SeletorFase } from '../shared/pecas';

export const SITE = { pob: 'Path of Building', ninja: 'poe.ninja', mobalytics: 'Mobalytics', maxroll: 'Maxroll' };
@Component({
  selector: 'f-referencia', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Icone, SeletorFase, NumPipe, PctPipe, SinalPipe, RouterLink],
  template: `
    <div class="pag">
      <div class="topo"><div><h1>Build de referência</h1><p>Serve para comparar. Não altera a sua build.</p></div></div>
      <div class="col2">
        <div class="pilha">
          @if (loja.e().referencia; as r) {
            <section class="quadro">
              <header><h2 class="quem"><f-arte [classe]="r.ascendencia || r.classe" [l]="56" [a]="44" />{{ r.nome }}</h2>@if (r.origem.url) { <button class="leve" (click)="loja.tenta('abre', { url: r.origem.url })"><f-icone n="abre" [t]="14" />Abrir a página</button> }</header>
              <div class="fila"><f-fase />@if (loja.e().faseSugerida != null) { @let s = loja.e().faseSugerida!; @if (s !== loja.e().fase) { <button class="bt" (click)="loja.tenta('ref.fase', { i: s })">Ir para a do nível {{ loja.nivel() }}</button> } }</div>
              @if (loja.fase(); as f) {
                <div class="dois"><dl class="par"><dt>Classe</dt><dd>{{ r.ascendencia || r.classe }}</dd><dt>De onde veio</dt><dd>{{ site[r.origem.tipo] }}</dd><dt>Fases</dt><dd>{{ r.fases.length }}</dd></dl>
                  <dl class="par"><dt>Habilidades</dt><dd>{{ f.grupos.length }}</dd><dt>Peças</dt><dd>{{ f.pecas.length }}</dd><dt>Passivas</dt><dd>{{ f.passivas?.nos?.length ?? 0 }}</dd></dl></div>
                @if (f.calcula) {
                  @if (loja.e().resumoFase?.conta; as c) { <table class="num"><thead><tr><th></th><th class="n">Referência</th><th class="n">Sua build</th><th class="n">Diferença</th></tr></thead><tbody>
                    @for (l of lado(); track l[0]) { <tr><td class="fraco">{{ l[0] }}</td><td class="n">{{ l[1] | num }}</td><td class="n">{{ l[2] | num }}</td><td class="n" [class]="tom(l[2] - l[1])">{{ l[1] ? ((l[2] / l[1] - 1) * 100 | pct: 0) : (l[2] - l[1] | sinal: 0) }}</td></tr> }</tbody></table> }
                  <div class="fila"><button class="bt" [class.prim]="!loja.e().resumoFase" [disabled]="loja.e().calculandoFase" (click)="loja.tenta('ref.calcula', null)"><f-icone n="calcula" [t]="14" />{{ loja.e().calculandoFase ? 'Calculando…' : 'Calcular o dano desta fase' }}</button><button class="bt" [disabled]="!!loja.ocupado()" (click)="loja.tenta('ref.usa', null, 'Copiando', $any(usou))">Copiar para as minhas builds</button></div>
                } @else { <p class="aux prosa">O Path of Building não conseguiu montar esta fase, então aqui não há dano. Gemas, peças e passivas dá para comparar. Se você guardou este guia numa versão antiga da Forja, cole o link de novo.</p> }
                @if (f.avisos.length) { <details class="alerta"><summary>{{ f.avisos.length === 1 ? 'Uma coisa do guia ficou' : f.avisos.length + ' coisas do guia ficaram' }} de fora da conta</summary><ul>@for (a of f.avisos; track a) { <li>{{ a }}</li> }</ul></details> }
              }
              <div class="fila ir"><a class="leve" routerLink="/diferencas"><f-icone n="diferencas" />Diferenças</a><a class="leve" routerLink="/progressao"><f-icone n="progressao" />Fases</a><a class="leve" routerLink="/arvore"><f-icone n="arvore" />Árvore</a></div>
            </section>
          }
          <section class="quadro">
            <header><h2>Guardadas</h2></header>
            <table><tbody>@for (r of loja.e().referencias; track r.id) {
              <tr><td class="fino"><input type="radio" name="r" [id]="r.id" [attr.aria-label]="'Seguir ' + r.nome" [checked]="r.id === loja.e().referencia?.id" (change)="loja.tenta('ref.escolhe', { id: r.id })"></td><td><label [for]="r.id">{{ r.nome }}</label></td><td class="fraco fino">{{ site[r.tipo] }}</td><td class="fraco fino num">{{ r.fases === 1 ? '1 fase' : r.fases + ' fases' }}</td>
                <td class="fino">@if (apaga() === r.id) { <button class="bt perigo" (click)="tira(r.id)">Apagar mesmo</button><button class="leve" (click)="apaga.set('')">Não</button> } @else { <button class="leve so" [attr.aria-label]="'Apagar ' + r.nome" title="Apagar" (click)="apaga.set(r.id)"><f-icone n="lixo" [t]="15" /></button> }</td></tr>
            } @empty { <tr><td class="fraco">Nenhuma ainda. Cole um link ao lado para começar.</td></tr> }</tbody></table>
          </section>
        </div>
        <section class="quadro">
          <header><h2>Seguir uma build</h2></header>
          <div class="traz"><label class="rot">Link ou código<textarea #t rows="4" spellcheck="false" placeholder="https://mobalytics.gg/poe-2/builds/…" (keydown.control.enter)="traz(t)"></textarea></label>
          <div><button class="bt prim" [disabled]="!!loja.ocupado()" (click)="traz(t)">Seguir esta build</button></div>
          <dl class="par aux"><dt>Mobalytics</dt><dd>guia, com todas as fases. Abre uma janela com a página, lê e fecha</dd><dt>Maxroll</dt><dd>guia ou planner, com todas as fases</dd><dt>poe.ninja</dt><dd>personagem público</dd><dt>pobb.in, pastebin, poe2db</dt><dd>build do Path of Building</dd><dt>Código colado</dt><dd>as fases são as que o autor salvou dentro dele</dd></dl></div>
        </section>
      </div>
    </div>`,
  styles: `.quem { display: flex; align-items: center; gap: 10px; } .traz .par { grid-template-columns: max-content minmax(0, 1fr); dd { text-align: left; } } .traz { display: grid; gap: 10px; } .dois { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 28px; margin: 8px 0; } details { margin-top: 10px; li { padding: 2px 0 2px 14px; } } table + .fila { margin-top: 10px; } .ir { margin: 10px -8px -4px; padding-top: 6px; border-top: 1px solid var(--linha); } summary { cursor: pointer; }`,
})
export class Referencia {
  protected readonly loja = inject(Loja);
  protected readonly site = SITE;
  protected readonly tom = tom;
  protected readonly apaga = signal('');
  protected readonly lado = computed((): [string, number, number][] => { const r = this.loja.e().resumoFase?.conta, m = this.loja.conta(); return !r || !m ? [] : [['Dano por segundo', r.jogo?.dps ?? r.dps, (m.jogo?.dps ?? m.dps) / (m.jogo?.fator ?? 1)], ...([['Vida', 'Life'], ['Escudo de energia', 'EnergyShield'], ['Vida efetiva (EHP)', 'TotalEHP'], ['Mana', 'Mana']] as const).map(([n, k]): [string, number, number] => [n, r.ficha[k], m.ficha[k]])]; });
  protected readonly usou = (r: { nome: string }): string => `${r.nome} agora é a sua build ativa.`;
  protected async traz(t: HTMLTextAreaElement): Promise<void> {
    if (!t.value.trim()) return this.loja.diz('Cole um link ou um código antes.', 'perda');
    if (await this.loja.tenta('ref.importa', { texto: t.value }, 'Trazendo a referência', (r) => `Agora você segue ${r.nome}.`)) t.value = '';
  }
  protected tira(id: string): void { this.apaga.set(''); void this.loja.tenta('ref.apaga', { id }, '', () => 'Referência apagada.'); }
}
