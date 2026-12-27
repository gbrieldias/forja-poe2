import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { nivelDe, NIVEIS, type Nivel } from '../../../../shared/constantes';
import type { Ajustes, Aparencia as Ap } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { Icone } from '../shared/icone';
import { Regua } from '../shared/regua';

/** Quanto brilho, vidro e movimento a Forja usa. Tudo muda na hora, na janela e no painel, e fica gravado neste PC. */
@Component({
  selector: 'f-aparencia', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone, Regua], host: { class: 'quadro' },
  template: `@let a = loja.aj(); @let x = a.aparencia;
    <header><h2>Aparência</h2><button class="bt" title="Abre o painel da build, para ver o vidro de verdade" (click)="loja.tenta('painel.mostra', { acao: 'build' })"><f-icone n="overlay" [t]="14" />Ver o painel</button><button class="leve" [disabled]="nivel() === 'equilibrado' && !a.zoom" (click)="padrao()">Voltar ao padrão</button></header>
    <div class="niveis" role="radiogroup" aria-label="Nível de efeitos">@for (n of niveis; track n.id) { <button role="radio" [attr.aria-checked]="nivel() === n.id" (click)="poe(n.id)"><b>{{ n.nome }}@if (n.id === 'equilibrado') { <span class="aux"> padrão</span> }</b><small>{{ n.diz }}</small></button> }</div>
    @if (!nivel()) { <p class="aux">Do seu jeito: os ajustes abaixo não são os de nenhum dos três níveis.</p> }
    <div class="itens">
      <span>Transparência da janela</span><f-regua nome="Transparência da janela" [ate]="30" zero="Sólida" [v]="x.janela" (anda)="vai({ janela: $event })" />
      <span>Transparência do painel no jogo</span><f-regua nome="Transparência do painel no jogo" [ate]="70" zero="Sólido" [v]="x.painel" (anda)="vai({ painel: $event })" />
      <span>Gradientes e reflexos</span><f-regua nome="Gradientes e reflexos" zero="Sem" [passo]="5" [v]="x.efeitos" (anda)="vai({ efeitos: $event })" />
      <span>Tamanho da interface</span><select aria-label="Tamanho da interface" (change)="muda({ zoom: +$any($event.target).value })">@for (z of zooms; track z[0]) { <option [value]="z[0]" [selected]="z[0] === a.zoom">{{ z[1] }}</option> }</select>
    </div>
    <div class="chaves">
      <label class="lin"><input type="checkbox" [disabled]="!loja.e().vidro" [checked]="x.vidro && loja.e().vidro" (change)="vai({ vidro: !x.vidro })">Vidro fosco</label>
      <label class="lin"><input type="checkbox" [checked]="x.sombras" (change)="vai({ sombras: !x.sombras })">Sombras</label>
      <label class="lin"><input type="checkbox" [checked]="a.animar" (change)="muda({ animar: !a.animar })">Animações</label>
      <label class="lin"><input type="checkbox" [checked]="a.menuCurto" (change)="muda({ menuCurto: !a.menuCurto })">Menu só com ícones</label></div>
    <p class="aux">{{ loja.e().vidro ? 'No vidro fosco, quem desfoca o que está atrás é o próprio Windows, e a força do desfoque é a dele. Só aparece onde há transparência. Desligado, a transparência é simples.' : 'Este Windows não desfoca o que está atrás da janela: é preciso o Windows 11 22H2 ou mais novo, com os efeitos de transparência ligados. Aqui a transparência é simples.' }}</p>`,
  styles: `:host { display: grid; gap: 12px; justify-items: stretch !important; container-type: inline-size; } header { margin-bottom: 0 !important; } .niveis { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); button { display: grid; gap: 3px; align-content: start; padding: 10px 13px; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--fundo-2); text-align: left; b { color: var(--titulo); font-size: 15px; .aux { font-weight: 400; } } small { color: var(--fraco); font-size: 12.5px; line-height: 1.35; } &:hover { border-color: var(--linha-3); } &[aria-checked='true'] { background: var(--marcado); border-color: var(--ouro); b { color: var(--ouro-claro); } } } }
    .itens { display: grid; grid-template-columns: minmax(150px, auto) minmax(0, 1fr); gap: 8px 18px; align-items: center; select { justify-self: start; min-width: 150px; } } @container (min-width: 900px) { .itens { grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr); } } .chaves { display: flex; flex-wrap: wrap; gap: 4px 26px; }`,
})
export class Aparencia {
  protected readonly loja = inject(Loja);
  protected readonly niveis = NIVEIS;
  protected readonly zooms: [number, string][] = [[0, 'Automático'], [0.9, '90%'], [1, '100%'], [1.1, '110%'], [1.25, '125%'], [1.5, '150%']];
  protected readonly nivel = computed(() => nivelDe(this.loja.aj().aparencia, this.loja.aj().animar));
  protected muda(a: Partial<Ajustes>): void { void this.loja.tenta('ajustes.muda', a); }
  private junto: Partial<Ap> = {}; private espera = 0;
  /** Enquanto arrasta, um pedido a cada instante basta: o último valor sempre vai. */
  protected vai(p: Partial<Ap>): void {
    this.junto = { ...this.junto, ...p };
    if (this.espera) return;
    this.espera = window.setTimeout(() => { const j = this.junto; this.espera = 0; this.junto = {}; this.muda({ aparencia: { ...this.loja.aj().aparencia, ...j } }); }, 40);
  }
  protected poe(id: Nivel): void { const n = NIVEIS.find((x) => x.id === id)!; this.muda({ aparencia: { ...n.a }, animar: n.animar }); }
  protected padrao(): void { const n = NIVEIS[1]; this.muda({ aparencia: { ...n.a }, animar: n.animar, zoom: 0 }); }
}
