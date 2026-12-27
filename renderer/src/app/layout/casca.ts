import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CENARIOS } from '../../../../shared/constantes';
import type { Cenario, MudouPob } from '../../../../shared/tipos';
import { escalaTela, NumPipe, QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { VersaoNova } from '../core/versao';
import { DicaTela } from '../shared/dica';
import { Icone } from '../shared/icone';

const MENU: { nome: string; itens: string[][] }[] = [
  { nome: 'Minha build', itens: [['resumo', 'Resumo'], ['montar', 'Meu personagem', 'lapis'], ['equipamento', 'Equipamento'], ['gemas', 'Habilidades'], ['arvore', 'Árvore passiva'], ['numeros', 'Números'], ['builds', 'Builds salvas']] },
  { nome: 'Guia que eu sigo', itens: [['referencia', 'Referência'], ['diferencas', 'Diferenças'], ['progressao', 'Fases']] },
  { nome: 'Itens', itens: [['comparar', 'Comparar peça'], ['melhorar', 'Melhorar uma peça'], ['craft', 'Craft'], ['currency', 'Currency'], ['precos', 'Preços e moedas'], ['historico', 'Histórico']] },
  { nome: 'Mapas', itens: [['tempos', 'Tempo por mapa'], ['atlas', 'Atlas'], ['rota', 'Rota do Atlas']] },
  { nome: 'Programa', itens: [['overlay', 'Painéis no jogo'], ['ajustes', 'Ajustes'], ['sobre', 'Sobre']] },
];
@Component({
  selector: 'f-casca', changeDetection: ChangeDetectionStrategy.OnPush, imports: [DicaTela, RouterOutlet, RouterLink, RouterLinkActive, Icone, NumPipe, QuandoPipe],
  host: { '[class.anima]': '!loja.pronto() || loja.aj().animar', '[class.curto]': 'curto()' },
  template: `
    <header class="barra">
      <span class="marca-f"><img src="/arte/marca/forja-48.png" alt="" width="20" height="20"><b>Forja PoE2</b></span>
      @if (loja.pronto()) {
        @let e = loja.e(); @let c = loja.conta();
        @if (e.perfil) {
          <select class="s1" aria-label="Build ativa" title="Build ativa" (change)="loja.tenta('build.escolhe', { id: $any($event.target).value })">@for (p of e.perfis; track p.id) { <option [value]="p.id" [selected]="p.id === e.perfil.id">{{ p.nome }}</option> }</select>
          <select class="s2" aria-label="Habilidade calculada" title="Habilidade calculada" [disabled]="!e.resumo" (change)="ajusta({ skill: $any($event.target).value || null })">
            <option value="" [selected]="!e.perfil.skill">{{ e.perfil.skill || !loja.skill() ? 'Habilidade automática' : 'Automática: ' + loja.skill()!.pt }}</option>
            @for (s of e.resumo?.skills ?? []; track s.id) { <option [value]="s.id" [selected]="e.perfil.skill === s.id">{{ s.pt }}</option> }</select>
          <select class="s3" aria-label="Contra quem" title="Contra quem" (change)="ajusta({ cenario: $any($event.target).value })">@for (x of cenarios; track x.id) { <option [value]="x.id" [selected]="e.perfil.cenario === x.id">{{ x.nome }}</option> }</select>
          @if (e.calculando) { <span class="conta"><i class="gira"></i><span class="corta">{{ e.calculando }}</span><button class="leve" (click)="loja.tenta('motor.para', null)">Parar</button></span> }
          @else if (c) { <span class="conta num"><span [title]="'O número da tela do jogo. Contra ' + loja.cenario() + ': ' + (c.dps | num)"><b class="ouro">{{ loja.dps() | num }}</b> DPS@if (loja.rage(); as g) { <span [class.alerta]="!g.atual"> com Rage {{ g.atual }}/{{ g.max }}</span> }</span><span class="mais1"><b>{{ c.ficha['Life'] | num }}</b> vida</span><span class="mais1" title="Quanto dano a build aguenta num golpe só"><b>{{ c.ficha['TotalEHP'] | num }}</b> EHP</span></span> }
        } @else { <span class="fraco">Nenhuma build carregada</span> }
      }
      <span class="puxa"></span>
      <button class="j" aria-label="Minimizar" (click)="faz('minimiza')"><f-icone n="minimiza" [t]="14" /></button>
      <button class="j" [attr.aria-label]="max() ? 'Restaurar' : 'Maximizar'" (click)="faz('maximiza')"><f-icone [n]="max() ? 'restaura' : 'maximiza'" [t]="13" /></button>
      <button class="j x" aria-label="Fechar" (click)="faz('fecha')"><f-icone n="fecha" [t]="15" /></button>
    </header>
    <nav aria-label="Menu">
      <div class="rola">
        @for (g of menu; track g.nome) {
          <p>{{ g.nome }}</p>
          @for (i of g.itens; track i[0]) { <a [routerLink]="'/' + i[0]" routerLinkActive="aqui" ariaCurrentWhenActive="page" [title]="curto() ? i[1] : ''" [attr.aria-label]="i[1]"><f-icone [n]="i[2] ?? i[0]" [t]="17" /><span>{{ i[1] }}</span></a> }
        }
      </div>
      @if (loja.pronto()) { <div class="pe" [title]="motor()"><i [class]="loja.e().erro ? 'perda' : loja.resumo() ? 'ganho' : 'fraco'"></i><span class="corta">{{ motor() }}</span></div> }
      @if (versao.chamada(); as x) { <a class="versao num" routerLink="/ajustes" [class.tem]="versao.e()?.etapa === 'tem'" [title]="curto() ? x : 'Versão e atualização, em Ajustes'" [attr.aria-label]="x"><f-icone n="renova" [t]="15" /><span>{{ x }}</span></a> }
      <button class="encolhe" [title]="curto() ? 'Abrir o menu' : ''" [attr.aria-label]="curto() ? 'Abrir o menu' : 'Encolher o menu'" (click)="loja.tenta('ajustes.muda', { menuCurto: !curto() })"><f-icone n="menu" [t]="17" /><span>Encolher</span></button>
    </nav>
    <main #corpo>
      @if (loja.pronto()) {
        @if (loja.e().jogo.estorvo; as x) { <p class="faixa">{{ x }}</p> }
        @if (loja.e().erro; as x) { <div class="faixa perda erro"><span>{{ x }}</span>@if (loja.e().perfil) { <button class="bt" [disabled]="!!loja.e().calculando" (click)="ajusta({})">Calcular de novo</button> }</div> }
        @if (loja.e().mudouPob; as m) { <div class="faixa muda"><span class="cresce">@if (m.certa) { <b>Uma atualização da sua build está disponível.</b> O arquivo {{ m.nome }} mudou no Path of Building {{ m.quando | quando }}. } @else { <b>{{ m.nome }}</b>, no Path of Building, é da mesma classe e mais nova que a sua. É a mesma build? }</span><button class="bt brasa" [disabled]="!!loja.ocupado()" (click)="traz(m)">{{ m.certa ? 'Atualizar agora' : 'É ela, atualizar' }}</button><button class="bt" (click)="loja.tenta('build.naoLiga', { caminho: m.caminho })">{{ m.certa ? 'Ignorar' : 'Não é' }}</button></div> }
        <router-outlet (activate)="corpo.scrollTop = 0; mostraItem()" />
      }
    </main>
    @if (loja.pronto()) { <f-dica /> }
    @if (loja.ocupado(); as o) { <div class="recado" role="status"><i class="gira"></i>{{ o }}</div> }
    @else if (loja.recado(); as r) { <div class="recado" [class]="r.tom" role="status"><span>{{ r.texto }}</span><button class="leve so" aria-label="Fechar aviso" (click)="loja.recado.set(null)"><f-icone n="fecha" [t]="13" /></button></div> }`,
  styles: `
    :host { display: grid; grid-template: 40px minmax(0, 1fr) / 196px minmax(0, 1fr); height: 100%; background: var(--fundo); }
    :host(.curto) { grid-template-columns: 52px minmax(0, 1fr); nav { p { height: 1px; margin: 7px 10px; padding: 0; background: var(--linha); font-size: 0; &:first-child { display: none; } } a span, .encolhe span, .pe span { display: none; } a, .encolhe, .pe { justify-content: center; padding-inline: 0; } } }
    .barra { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; background: var(--fundo-2); border-bottom: 1px solid var(--linha); -webkit-app-region: drag; container-type: inline-size;
      select, button { -webkit-app-region: no-drag; } select { min-height: 28px; font-size: 13px; } .s1 { width: 210px; } .s2 { width: 190px; } .s3 { width: 128px; } .puxa { margin-left: auto; }
      .j { width: 44px; height: 39px; border: 0; background: none; color: var(--fraco); display: grid; place-items: center; &:hover { background: var(--elevado); color: var(--titulo); } &.x { margin-left: -8px; &:hover { background: #b0382b; color: #fff; } } } .j + .j { margin-left: -8px; } }
    .marca-f { width: 186px; flex: none; display: flex; align-items: center; gap: 9px; padding-left: 14px; color: var(--titulo); }
    :host(.curto) .marca-f { width: auto; padding: 0 6px 0 16px; }
    .conta { display: flex; align-items: center; gap: 14px; margin-left: 8px; color: var(--fraco); font-size: 13px; white-space: nowrap; min-width: 0; b { font-size: 15px; color: var(--titulo); &.ouro { color: var(--cobre-claro); } } }
    @container (max-width: 1120px) { .mais1 { display: none; } .s1 { width: 170px !important; } .s2 { width: 150px !important; } .marca-f b { display: none; } .marca-f { width: auto; } }
    .gira { width: 13px; height: 13px; flex: none; border: 2px solid var(--cobre-claro); border-right-color: transparent; border-radius: 50%; animation: gira .9s linear infinite; } @keyframes gira { to { transform: rotate(360deg); } }
    nav { display: flex; flex-direction: column; background: var(--fundo-2); border-right: 1px solid var(--linha); min-height: 0;
      .rola { overflow: auto; flex: 1; padding: 6px 8px 8px; }
      p { padding: 11px 8px 3px; color: var(--apagado); font-size: 12px; white-space: nowrap; }
      a, .encolhe { display: flex; align-items: center; gap: 10px; min-height: 31px; margin: 1px 0; padding: 0 9px; border-radius: var(--raio); color: var(--texto-2); text-decoration: none; white-space: nowrap; outline-offset: -2px; f-icone { color: var(--fraco); }
        &:hover { color: var(--titulo); background: var(--elevado); } }
      a.aqui { color: var(--titulo); background: var(--marcado); f-icone { color: var(--cobre-claro); } } }
    .versao { margin: 2px 8px 0 !important; min-height: 28px !important; font-size: 12.5px; color: var(--fraco) !important; &.tem { color: var(--cobre-claro) !important; background: var(--marcado); font-weight: 600; f-icone { color: var(--cobre-claro) !important; } } }
    .encolhe { margin: 0 8px 8px !important; border: 0; background: none; color: var(--fraco) !important; }
    .pe { display: flex; align-items: center; gap: 9px; padding: 7px 18px 5px; border-top: 1px solid var(--linha); color: var(--fraco); font-size: 12px; i { width: 7px; height: 7px; margin: 0 4px; border-radius: 50%; background: currentColor; flex: none; } }
    .muda { background: var(--marcado) !important; border-color: var(--cobre) !important; color: var(--texto) !important; .bt { flex: none; } } main { overflow: auto; min-width: 0; > .faixa { margin: 12px 18px 0; } } .erro { display: flex; align-items: center; justify-content: space-between; gap: 14px; button { flex: none; } }
    .recado { position: fixed; right: 18px; bottom: 18px; max-width: 460px; display: flex; gap: 10px; align-items: center; padding: 8px 12px; background: var(--elevado); border: 1px solid var(--cobre); border-radius: var(--raio); z-index: 9; &.perda { border-color: var(--perda); background: #331b17; } &.ganho { border-color: #4f9a5e; background: #1c2a1e; } }`,
})
export class Casca {
  /** Em janela baixa o menu rola: o item da tela aberta nunca fica escondido. */
  protected mostraItem(): void { setTimeout(() => document.querySelector('nav a.aqui')?.scrollIntoView({ block: 'nearest' })); }
  protected readonly loja = inject(Loja);
  protected readonly versao = inject(VersaoNova);
  protected readonly menu = MENU;
  protected readonly cenarios = CENARIOS;
  protected readonly max = signal(false);
  protected readonly curto = computed(() => this.loja.pronto() && this.loja.aj().menuCurto);
  protected readonly motor = computed(() => { const e = this.loja.e(); return e.erro ? 'Path of Building com erro' : e.calculando ? 'Path of Building calculando' : e.motorVersao ? `Path of Building ${e.motorVersao.pob}` : 'Path of Building parado'; });
  constructor() {
    const r = inject(Router);
    window.forja.ouve('maximizada', (v) => this.max.set(v));
    window.forja.ouve('rota', (v) => void r.navigateByUrl('/' + v));
    const largura = signal(innerWidth);
    addEventListener('resize', () => largura.set(innerWidth));
    effect(() => { if (this.loja.pronto()) document.documentElement.style.zoom = String(this.loja.aj().zoom || escalaTela(largura())); });
  }
  protected traz(m: MudouPob): void { void (m.certa ? this.loja.tenta('build.atualiza', null, 'Atualizando a build', (r) => r.texto) : this.loja.tenta('build.liga', { caminho: m.caminho }, 'Atualizando a build', (r) => r.texto)); }
  protected ajusta(a: { skill?: string | null; cenario?: Cenario }): void { void this.loja.tenta('build.ajusta', a); }
  protected faz(o: 'minimiza' | 'maximiza' | 'fecha'): void { void this.loja.pede('janela.faz', { o }); }
}
