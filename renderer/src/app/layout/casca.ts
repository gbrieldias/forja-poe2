import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CENARIOS } from '../../../../shared/constantes';
import type { Cenario, MudouPob } from '../../../../shared/tipos';
import { aparencia } from '../core/aparencia';
import { escalaTela, NumPipe, QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { VersaoNova } from '../core/versao';
import { DicaTela } from '../shared/dica';
import { Icone } from '../shared/icone';
import { NovidadesJanela } from './novidades';
import { Logo } from '../shared/logo';

const MENU: { nome: string; itens: string[][] }[] = [
  { nome: 'No jogo', itens: [['agora', 'O que fazer agora']] },
  { nome: 'Minha build', itens: [['resumo', 'Resumo'], ['montar', 'Meu personagem', 'lapis'], ['equipamento', 'Equipamento'], ['gemas', 'Habilidades'], ['arvore', 'Árvore passiva'], ['numeros', 'Números'], ['builds', 'Builds salvas']] },
  { nome: 'Guia', itens: [['referencia', 'Build de referência'], ['diferencas', 'Diferenças'], ['progressao', 'Fases']] },
  { nome: 'Itens', itens: [['comparar', 'Comparar peça'], ['melhorar', 'Melhorar equipamento'], ['runas', 'Runas'], ['craft', 'Craft'], ['currency', 'Currency'], ['precos', 'Preços e moedas'], ['historico', 'Histórico']] },
  { nome: 'Mapas', itens: [['farm', 'Escolher o farm', 'alvo'], ['passos', 'Passo a passo', 'ordem'], ['navegar', 'Navegação do Atlas', 'vai'], ['tempos', 'Tempo por mapa'], ['atlas', 'Atlas'], ['rota', 'Rota do Atlas'], ['genesis', 'Genesis Tree'], ['templo', 'Vaal Temple']] },
  { nome: 'Programa', itens: [['overlay', 'Painéis no jogo'], ['sobre', 'Sobre']] },
];
@Component({
  selector: 'f-casca', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Logo, DicaTela, NovidadesJanela, RouterOutlet, RouterLink, RouterLinkActive, Icone, NumPipe, QuandoPipe],
  host: { '[class.curto]': 'curto()' },
  template: `
    <header class="barra">
      <span class="logo" title="Forja PoE2"><f-logo [a]="28" /><f-icone n="bigorna" [t]="30" /></span>
      @if (loja.pronto()) {
        @let e = loja.e(); @let c = loja.conta();
        @if (e.perfil) {
          <select class="s1" aria-label="Build ativa" title="Build ativa" (change)="loja.tenta('build.escolhe', { id: $any($event.target).value })">@for (p of e.perfis; track p.id) { <option [value]="p.id" [selected]="p.id === e.perfil.id">{{ p.nome }}</option> }</select>
          <select class="s2" aria-label="Habilidade calculada" title="Habilidade calculada" [disabled]="!e.resumo" (change)="ajusta({ skill: $any($event.target).value || null })">
            <option value="" [selected]="!e.perfil.skill">{{ e.perfil.skill || !loja.skill() ? 'Habilidade automática' : 'Automática: ' + loja.skill()!.pt }}</option>
            @for (s of e.resumo?.skills ?? []; track s.id) { <option [value]="s.id" [selected]="e.perfil.skill === s.id">{{ s.pt }}</option> }</select>
          <select class="s3" aria-label="Contra quem" title="Contra quem" (change)="ajusta({ cenario: $any($event.target).value })">@for (x of cenarios; track x.id) { <option [value]="x.id" [selected]="e.perfil.cenario === x.id">{{ x.nome }}</option> }</select>
          @if (e.calculando) { <span class="conta"><i class="gira"></i><span class="corta">{{ e.calculando }}</span><button class="leve" (click)="loja.tenta('motor.para', null)">Parar</button></span> }
          @else if (c) { <span class="conta num"><span [title]="'O número do painel do jogo. ' + (loja.naLuta() ? 'Na luta, com o que você marcou em Variáveis do dano: ' + (loja.naLuta()! | num) + '. ' : '') + 'Contra ' + loja.cenario() + ': ' + (c.dps | num)"><b class="ouro">{{ loja.dps() | num }}</b> {{ loja.unidade() }}@if (loja.rageNoJogo(); as r) { <span> com Rage {{ r }}/{{ loja.rage()!.max }}</span> }@if (loja.naoBate(); as x) { <span class="alerta"> (jogo: {{ x.jogo | num }})</span> }</span><span class="mais1"><b>{{ c.ficha['Life'] | num }}</b> vida</span><span class="mais1" title="Vida efetiva: quanto dano a build aguenta com todas as defesas somadas"><b>{{ c.ficha['TotalEHP'] | num }}</b> EHP</span></span> }
        } @else { <span class="fraco">Nenhuma build carregada</span> }
      }
      <span class="puxa"></span>
      <button class="j" aria-label="Minimizar" (click)="faz('minimiza')"><f-icone n="minimiza" [t]="15" /></button>
      <button class="j" [attr.aria-label]="max() ? 'Restaurar' : 'Maximizar'" (click)="faz('maximiza')"><f-icone [n]="max() ? 'restaura' : 'maximiza'" [t]="13" /></button>
      <button class="j x" aria-label="Fechar" (click)="faz('fecha')"><f-icone n="fecha" [t]="15" /></button>
      @if (loja.trabalhando()) { <i class="correndo trabalha espera" aria-hidden="true"></i> }
    </header>
    <nav aria-label="Menu">
      <div class="rola">
        @for (g of menu; track g.nome) {
          <p>{{ g.nome }}</p>
          @for (i of g.itens; track i[0]) { <a [routerLink]="'/' + i[0]" routerLinkActive="aqui" ariaCurrentWhenActive="page" [title]="curto() ? i[1] : ''" [attr.aria-label]="i[1]"><f-icone [n]="i[2] ?? i[0]" [t]="18" /><span>{{ i[1] }}</span></a> }
        }
      </div>
      <div class="pe">
        <div class="rodape">
          <a routerLink="/ajustes" routerLinkActive="aqui" ariaCurrentWhenActive="page" [title]="curto() ? 'Ajustes' : ''" aria-label="Ajustes"><f-icone n="ajustes" [t]="18" /><span>Ajustes</span></a>
          <button class="encolhe" [title]="curto() ? 'Abrir o menu' : 'Encolher o menu'" [attr.aria-label]="curto() ? 'Abrir o menu' : 'Encolher o menu'" (click)="loja.tenta('ajustes.muda', { menuCurto: !curto() })"><f-icone n="menu" [t]="16" /></button></div>
        @if (versao.e(); as v) {
          <button class="versao num" [class.tem]="v.etapa === 'tem'" [disabled]="versao.ocupada()" [title]="versao.dica()" [attr.aria-label]="versao.chamada() + '. ' + versao.dica()" (click)="versao.toca()">
            <span class="sinal" aria-hidden="true">@switch (v.etapa) { @case ('tem') { <f-icone n="volta" [t]="17" /> } @case ('erro') { <f-icone n="aviso" [t]="16" class="perda" /> } @case ('emdia') { <i class="ganho"></i> } @case ('') { <i class="fraco"></i> } @default { <i class="gira"></i> } }</span><span class="corta">{{ versao.chamada() }}</span>
            @if (v.etapa === 'baixando') { <span class="barrinha" [style.width.%]="v.progresso * 100"></span> }</button> }
      </div>
    </nav>
    <main #corpo>
      @if (loja.pronto()) {
        @if (loja.e().jogo.estorvo; as x) { <p class="faixa">{{ x }}</p> }
        @if (loja.e().erro; as x) { <div class="faixa perda erro"><span>{{ x }}</span>@if (loja.e().perfil) { <button class="bt" [disabled]="!!loja.e().calculando" (click)="ajusta({})">Calcular de novo</button> }</div> }
        @if (loja.e().semGravar) { <p class="faixa perda" role="alert">Suas mudanças não estão sendo gravadas. Verifique o espaço no disco e a permissão da pasta de dados.</p> }
        @if (loja.e().mudouPob; as m) { <div class="faixa muda"><span class="cresce">@if (m.certa) { <b>Uma atualização da sua build está disponível.</b> O arquivo {{ m.nome }} mudou {{ m.quando | quando }}. } @else { <b>{{ m.nome }}</b>, salva no Path of Building, é da mesma classe e mais nova que a sua. É a mesma build? }</span><button class="bt prim" [disabled]="!!loja.ocupado()" (click)="traz(m)">{{ m.certa ? 'Atualizar agora' : 'É ela, atualizar' }}</button><button class="bt" (click)="loja.tenta('build.naoLiga', { caminho: m.caminho })">{{ m.certa ? 'Ignorar' : 'Não é' }}</button></div> }
        <router-outlet (activate)="corpo.scrollTop = 0; mostraItem()" />
} @else if (loja.semEstado(); as x) { <p class="faixa perda" role="alert">{{ x }} Feche a Forja e abra de novo.</p> }
    </main>
    @if (loja.pronto()) { <f-dica /><f-novidades /> }
    @if (loja.ocupado(); as o) { <div class="recado solto espera" role="status"><i class="gira"></i>{{ o }}</div> }
    @else if (loja.recado(); as r) { <div class="recado solto surge" [class]="r.tom" role="status"><span>{{ r.texto }}</span><button class="leve so" aria-label="Fechar aviso" (click)="loja.recado.set(null)"><f-icone n="fecha" [t]="13" /></button></div> }`,
  styles: `
    :host { display: grid; grid-template: 50px minmax(0, 1fr) / 208px minmax(0, 1fr); height: 100%; }
    :host(.curto) { grid-template-columns: 56px minmax(0, 1fr); nav { > * { scrollbar-width: none; } p { height: 1px; margin: 7px 10px; padding: 0; background: var(--linha-2); font-size: 0; &:first-child { display: none; } } a > span, .versao > .corta { display: none; } a, .versao { justify-content: center; padding-inline: 0; } .rodape { flex-direction: column; align-items: stretch; gap: 0; } .encolhe { margin: 0 auto; } } .logo f-logo { display: none; } .logo f-icone { display: inline-block; } .logo { width: auto; padding: 0 6px 0 13px; } }
    .barra { position: relative; grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; background: var(--g-topo); border-bottom: 1px solid var(--linha-2); box-shadow: var(--reflexo); -webkit-app-region: drag; container-type: inline-size;
      select, button { -webkit-app-region: no-drag; } select { min-height: 30px; font-size: 13px; } .s1 { width: 210px; } .s2 { width: 190px; } .s3 { width: 128px; } .puxa { margin-left: auto; }
      .j { width: 46px; height: 49px; border: 0; background: none; color: var(--texto-2); display: grid; place-items: center; &:hover { background: rgb(255 255 255 / .08); color: var(--titulo); } &:active { background: rgb(255 255 255 / .04); } &.x { margin-left: -8px; &:hover { background: #c4453f; color: #fff; } } } .j + .j { margin-left: -8px; } }
    .logo { width: 200px; padding-left: 20px; f-icone { display: none; } }
    .conta { display: flex; align-items: center; gap: 14px; margin-left: 8px; color: var(--fraco); font-size: 13px; white-space: nowrap; min-width: 0; b { font-size: 15px; color: var(--titulo); } }
    @container (max-width: 1120px) { .mais1 { display: none; } .s1 { width: 170px !important; } .s2 { width: 150px !important; } .logo f-logo { display: none; } .logo f-icone { display: inline-block; } .logo { width: auto; padding-right: 8px; } }
    .gira { color: var(--ouro); } .trabalha { position: absolute; left: 0; right: 0; bottom: -2px; height: 2px; z-index: 5; background: none; pointer-events: none; }
    nav { display: flex; flex-direction: column; background: var(--menu); border-right: 1px solid var(--linha); min-height: 0;
      .rola { overflow: auto; flex: 1; padding: 6px 8px 8px; }
      p { padding: 12px 11px 4px; color: var(--apagado); font-size: 12px; white-space: nowrap; }
      .rola a, .rodape > a { position: relative; display: flex; align-items: center; gap: 12px; min-height: 33px; margin: 1px 0; padding: 0 11px; border-radius: var(--raio); color: var(--texto-2); text-decoration: none; white-space: nowrap; outline-offset: -2px; f-icone { color: var(--fraco); }
        &:hover { color: var(--titulo); background: rgb(255 255 255 / .055); f-icone { color: var(--texto); } } }
      a.aqui { color: var(--titulo); background: var(--marcado) !important; border-radius: 3px var(--raio) var(--raio) 3px; f-icone { color: var(--ouro) !important; } &::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; border-radius: 2px; background: linear-gradient(180deg, var(--champanhe), var(--ouro-medio)); } } }
    .pe { margin: 0 8px; padding: 7px 0 6px; border-top: 1px solid var(--linha-2); }
    .versao { position: relative; display: flex; align-items: center; gap: 12px; width: 100%; min-height: 32px; margin: 1px 0; padding: 0 11px; border: 0; border-radius: var(--raio); background: none; color: var(--fraco); font-size: 13px; text-align: left; overflow: hidden; &:hover:not(:disabled) { color: var(--titulo); background: rgb(255 255 255 / .055); }
      &.tem { color: var(--ouro-claro); font-weight: 600; background: rgb(227 189 118 / .12); box-shadow: inset 0 0 0 1px var(--borda-ouro); f-icone { color: var(--ouro); } &:hover:not(:disabled) { color: var(--ouro-claro); background: rgb(227 189 118 / .22); } } }
    .sinal { width: 18px; height: 18px; flex: none; display: grid; place-items: center; > i:not(.gira) { width: 8px; height: 8px; border-radius: 50%; background: currentColor; } } .barrinha { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--ouro); }
    .rodape { display: flex; align-items: center; gap: 4px; > a { flex: 1; min-width: 0; } }
    .encolhe { width: 30px; height: 30px; display: grid; place-items: center; flex: none; border: 0; border-radius: var(--raio); background: none; color: var(--fraco); &:hover { color: var(--titulo); background: rgb(255 255 255 / .055); } }
    .muda { background: var(--marcado) !important; border-color: var(--borda-ouro) !important; color: var(--texto) !important; .bt { flex: none; } } main { overflow: auto; scrollbar-gutter: stable; min-width: 0; > .faixa { margin: 12px 18px 0; } } .erro { display: flex; align-items: center; justify-content: space-between; gap: 14px; button { flex: none; } }
    .recado { position: fixed; right: 18px; bottom: 18px; max-width: 460px; display: flex; gap: 10px; align-items: center; padding: 9px 14px; z-index: 9; &.perda { border-color: var(--perda-l); color: #ffcdd0; } &.ganho { border-color: var(--ganho-l); color: #ccf6da; } }`,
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
  constructor() {
    const r = inject(Router);
    aparencia('janela');
    window.forja.ouve('maximizada', (v) => this.max.set(v));
    window.forja.ouve('rota', (v) => void r.navigateByUrl('/' + v));
    const largura = signal(innerWidth);
    addEventListener('resize', () => largura.set(innerWidth));
    effect(() => { if (!this.loja.pronto()) return; const s = document.documentElement.style, z = String(this.loja.aj().zoom || escalaTela(largura())); s.zoom = z; s.setProperty('--zoom', z); });
  }
  protected traz(m: MudouPob): void { void (m.certa ? this.loja.tenta('build.atualiza', null, 'Atualizando a build', (r) => r.texto) : this.loja.tenta('build.liga', { caminho: m.caminho }, 'Atualizando a build', (r) => r.texto)); }
  protected ajusta(a: { skill?: string | null; cenario?: Cenario }): void { void this.loja.tenta('build.ajusta', a); }
  protected faz(o: 'minimiza' | 'maximiza' | 'fecha'): void { void this.loja.pede('janela.faz', { o }); }
}
