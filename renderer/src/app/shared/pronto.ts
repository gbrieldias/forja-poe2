import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AvisoCraft } from '../../../../shared/pronto';

const TOM = { saiu: 'ganho', continue: 'ouro', semlugar: 'alerta', fechada: 'perda', confira: 'alerta' } as const, DIZ = { saiu: 'saiu', fraco: 'tier fraco', falta: 'falta' } as const;
/** Pare ou continue: o que a pessoa quer na peça e o que já está nela. */
@Component({
  selector: 'f-pronto', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let a = aviso();
    <header><h2 [class]="tom()">{{ a.titulo }}</h2><p>{{ a.texto }}</p></header>
    <ul>@for (v of a.alvos; track v.id) { <li><b [class]="v.estado === 'saiu' ? 'ganho' : v.estado === 'fraco' ? 'alerta' : 'fraco'">{{ diz[v.estado] }}</b><div><strong>{{ v.nome }}</strong><span class="num">{{ v.texto || 'quero T' + v.tier + ' ou melhor' }}</span>@if (v.estado === 'fraco') { <span class="num">quero T{{ v.tier }} ou melhor</span> }</div></li> }</ul>
    @if (a.livres; as l) { @if (a.selo !== 'saiu' && a.selo !== 'fechada') { <p class="num">Espaço livre: {{ l.Prefix }} de prefixo e {{ l.Suffix }} de sufixo.</p> } }
    @if (a.naoLidos.length && a.selo !== 'saiu') { <div class="alerta"><p>Não foi possível identificar de que modificador {{ a.naoLidos.length === 1 ? 'é esta linha' : 'são estas linhas' }}:</p>@for (x of a.naoLidos; track $index) { <p>{{ x }}</p> }</div> }
    <p class="aux">{{ a.nome }}{{ a.nome === a.base ? '' : ', ' + a.base }}. Sem chance de sair aqui: o jogo não publica os pesos.</p>`,
  styles: `:host { display: grid; gap: 10px; width: 100%; } h2 { font-size: 24px; line-height: 1.2; } li { display: grid; grid-template-columns: 76px 1fr; gap: 10px; padding: 7px 0; border-top: 1px solid var(--linha); strong { color: var(--titulo); } span { display: block; color: var(--texto-2); } }`,
})
export class VistaPronto { readonly aviso = input.required<AvisoCraft>(); protected readonly diz = DIZ; protected readonly tom = computed(() => TOM[this.aviso().selo]); }
