// Imagens do jogo na tela. Aqui só se diz qual é o item; quem acha, busca e guarda a imagem é main/src/imagens.
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { dica, type Identidade } from '../../../../shared/identidade';
import type { Gema } from '../../../../shared/tipos';
import { Loja } from '../core/loja';

const url = (tipo: string, q: Record<string, string>): string => `forja://app/arte-jogo/${tipo}?${new URLSearchParams(Object.entries(q).filter(([, v]) => v))}`;
export const urlPeca = (p: Identidade): string => url('item', { n: p.nome, b: p.base ?? '', r: p.rar ?? '', d: dica(p) });
export const urlPassiva = (id: number): string => url('passiva', { n: String(id) });
export const urlSala = (id: string): string => url('sala', { n: id });

/** Uma imagem do jogo numa caixa fixa, sempre inteira e na proporção dela. Sem imagem, fica só o contorno da caixa. */
@Component({
  selector: 'f-arte', changeDetection: ChangeDetectionStrategy.OnPush,
  // cada endereço tem o seu <img>: trocar o item nunca deixa a imagem do anterior enquanto a nova não chega
  template: `@for (u of certa(); track u) { <img [src]="u" alt="" loading="lazy" decoding="async" draggable="false" (load)="estado.set('veio')" (error)="estado.set('falta')"> }@if (diz() && estado() === 'falta') { <span>{{ diz() }}</span> }`,
  host: { 'aria-hidden': 'true', '[style.width.px]': 'l() || t()', '[style.height.px]': 'a() || t()', '[class.falta]': "estado() === 'falta'", '[attr.title]': "estado() === 'falta' && loja.aj().imagens ? 'Imagem indisponível' : null" },
  styles: `:host { display: inline-block; flex: none; position: relative; vertical-align: middle; } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
    :host(.caixinha) { background: var(--caixa); border-radius: 6px; box-shadow: inset 0 0 0 1px var(--linha-2); img { inset: 2px; width: calc(100% - 4px); height: calc(100% - 4px); } }
    :host(.falta) { border: 1px dashed var(--linha-2); border-radius: 3px; img { display: none; } } span { position: absolute; inset: 2px -4px; display: grid; place-items: center; overflow: hidden; font-size: 11px; line-height: 1.2; text-align: center; color: var(--texto-2); }`,
})
export class Arte {
  protected readonly loja = inject(Loja);
  readonly peca = input<Identidade | null>(null);
  readonly gema = input<Pick<Gema, 'nome' | 'suporte'> | null>(null);
  readonly passiva = input<number | null>(null);
  readonly classe = input('');
  /** sala do Vaal Temple, pelo id de dados/mapas/templo.json */
  readonly sala = input('');
  /** texto dentro da caixa quando não há imagem, para onde o nome não aparece ao lado */
  readonly diz = input('');
  /** lado da caixa; `l` e `a` para caixa que não é quadrada */
  readonly t = input(32); readonly l = input(0); readonly a = input(0);
  private readonly endereco = computed((): string => {
    const p = this.peca(), g = this.gema(), n = this.passiva(), c = this.classe(), s = this.sala();
    if (!this.loja.aj().imagens) return '';
    return p ? urlPeca(p) : g ? url('gema', { n: g.nome, s: g.suporte ? '1' : '' }) : n != null ? urlPassiva(n) : c ? url('classe', { n: c }) : s ? urlSala(s) : '';
  });
  protected readonly estado = linkedSignal((): 'indo' | 'veio' | 'falta' => (this.endereco() ? 'indo' : 'falta'));
  protected readonly certa = computed(() => (this.endereco() ? [this.endereco()] : []));
}

const SIGLA: Record<string, string> = { divine: 'Divine Orb', exalted: 'Exalted Orb', chaos: 'Chaos Orb' };
export const nomeMoeda = (n: string): string => SIGLA[n] ?? n;
/** Moeda: a imagem e o nome em inglês. Com `v`, a quantia na frente. */
@Component({
  selector: 'f-moeda', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte],
  template: `@if (v() != null) { <span>{{ v() }}</span> }<f-arte [peca]="{ nome: nome() }" [t]="t()" />@if (!so()) { <span>{{ nome() }}</span> }`,
  host: { class: 'num', '[title]': 'so() ? nome() : ""', '[attr.aria-label]': 'so() ? (v() ?? "") + " " + nome() : null' },
  styles: ':host { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; vertical-align: middle; }',
})
export class Moeda {
  /** nome em inglês, ou divine, exalted e chaos */
  readonly n = input.required<string>(); readonly v = input<string | number | null>(null); readonly t = input(20);
  /** só a imagem; o nome fica na dica */
  readonly so = input(false);
  protected readonly nome = computed(() => nomeMoeda(this.n()));
}
let quantas = 0;
/** Lista de moedas com a imagem ao lado do nome, que o <select> comum não mostra. O texto de cada opção pode citar mais de uma. */
@Component({
  selector: 'f-escolhe-moeda', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte],
  template: `<button type="button" class="abre" aria-haspopup="listbox" [attr.aria-label]="'Moeda: ' + texto()" [attr.popovertarget]="id">@for (m of figuras(valor()); track m) { <f-arte [peca]="{ nome: m }" [t]="20" /> }<span class="corta">{{ texto() }}</span></button>
    <div popover class="solto surge" [id]="id" role="listbox" aria-label="Moeda" #l>@for (o of opcoes(); track o[0]) { <button type="button" role="option" [attr.aria-selected]="o[0] === valor()" (click)="muda.emit(o[0]); l.hidePopover()">@for (m of figuras(o[0]); track m) { <f-arte [peca]="{ nome: m }" [t]="20" /> }{{ o[1] }}</button> }</div>`,
  styles: `:host { display: inline-block; min-width: 0; } .abre { display: flex; align-items: center; gap: 6px; width: 100%; min-height: 32px; padding: 3px 28px 3px 8px; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--campo) var(--seta) right 8px center no-repeat; text-align: left; &:hover { border-color: var(--linha-3); } }
    [popover] { margin: 3px 0; padding: 4px; color: var(--texto); position-area: bottom span-right; position-try-fallbacks: flip-block, flip-inline; min-width: anchor-size(width); } [popover]:popover-open { display: grid; }
    [role='option'] { display: flex; align-items: center; gap: 7px; min-height: 30px; padding: 2px 10px 2px 6px; border: 0; border-radius: 4px; background: none; text-align: left; white-space: nowrap; &:hover { background: var(--passa); } &[aria-selected='true'] { background: var(--marcado); color: var(--titulo); } }`,
})
export class EscolheMoeda {
  readonly opcoes = input.required<[string, string][]>(); readonly valor = input.required<string>(); readonly muda = output<string>();
  protected readonly id = `moeda-${++quantas}`;
  protected readonly texto = computed(() => this.opcoes().find((o) => o[0] === this.valor())?.[1] ?? '');
  /** "exalted_divine" são duas */
  protected figuras(v: string): string[] { return v.split('_').flatMap((x) => SIGLA[x] ?? []); }
}
