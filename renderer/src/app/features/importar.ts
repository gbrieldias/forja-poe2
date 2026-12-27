// Trazer uma build pronta de uma vez: de onde ela pode vir, com o caminho de cada lugar, ao lado do lugar de colar.
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Loja } from '../core/loja';
import { Icone } from '../shared/icone';
import { Trazer } from './trazer';

/** Os nomes entre aspas são os botões do próprio Path of Building (dados/pob, ImportTab.lua). */
const PASSOS: { nome: string; faz: string[]; ajuda: string[]; site?: string }[] = [
  { nome: 'Entenda por que isso é preciso', faz: ['O jogo não entrega o personagem inteiro para outros programas, e a empresa não está aceitando pedidos novos de acesso.', 'O Path of Building é um programa gratuito que já tem esse acesso. Ele lê o seu personagem com a sua autorização e guarda tudo numa build.', 'A Forja lê essa build: peças, gemas, passivas e joias, de uma vez só. É a forma mais rápida e a que menos deixa passar.'], ajuda: ['Se não quiser instalar outro programa, volte e escolha "Usar os meus itens, um a um".'] },
  { nome: 'Instale o Path of Building', faz: ['Abra o site oficial e baixe a versão de Path of Exile 2. Existe outra, para o primeiro jogo: ela não serve.', 'Instale e abra. Se você já tem, vá direto para o próximo passo.'], ajuda: ['A Forja não instala nem abre o Path of Building por você.', 'Programa certo: o título da janela mostra "Path of Building (PoE2)".'], site: 'https://pathofbuilding.community' },
  { nome: 'Traga o personagem para ele', faz: ['Crie uma build nova e clique em "Import/Export Build", no alto à esquerda.', 'Clique em "Authorize with Path of Exile". O navegador abre a página oficial do jogo: entre lá e autorize.', 'De volta ao programa, clique em "Start", escolha a liga e o personagem.', 'Clique em "Passive Tree and Jewels" e depois em "Items and Skills".'], ajuda: ['A sua senha fica só na página oficial. A Forja não vê nem pede.', 'O personagem não aparece: entre no jogo com ele uma vez e saia para a seleção de personagens. Depois tente de novo.', 'A autorização venceu: clique em "Authorize with Path of Exile" outra vez.'] },
  { nome: 'Traga a build para a Forja', faz: ['O melhor jeito: clique em "Save" no Path of Building e dê um nome. A build aparece na lista ao lado: clique em Usar.', 'O outro jeito: ainda em "Import/Export Build", clique em "Generate" e depois em "Copy". Volte aqui, cole o código e clique em Carregar build.'], ajuda: ['Pelo arquivo salvo, a Forja percebe sozinha quando você atualiza no Path of Building. Pelo código, ela não sabe de onde ele veio.', 'A build salva não aparece na lista: confira a pasta com "Escolher outra pasta".', '"Esse código não abriu": copie de novo pelo botão "Copy". Selecionar com o mouse costuma cortar o texto.'] },
  { nome: 'Depois de jogar', faz: ['Trocou de peça ou subiu de nível? No Path of Building, clique de novo em "Items and Skills" ou "Passive Tree and Jewels" e em "Save".', 'A Forja mostra um aviso no alto quando a build muda. Um clique atualiza.'], ajuda: ['Para a Forja atualizar sem perguntar, ligue "Trazer sozinho as peças que eu equipar" em Ajustes.'] },
];
@Component({
  selector: 'f-passo-pob', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone],
  template: `@let p = passos[i()];
    <section class="quadro"><header><h2>Pelo Path of Building, passo a passo</h2><span class="aux num">{{ i() + 1 }} de {{ passos.length }}</span></header>
      <ol class="nav">@for (x of passos; track x.nome; let k = $index) { <li><button [attr.aria-current]="k === i() ? 'step' : null" [class.foi]="k < i()" (click)="vai(k)"><i class="num">@if (k < i()) { <f-icone n="certo" [t]="12" /> } @else { {{ k + 1 }} }</i>{{ x.nome }}</button>
        @if (k === i()) { <div class="faz"><ul>@for (t of p.faz; track t) { <li>{{ t }}</li> }</ul>
          @if (p.site; as s) { <button class="bt" (click)="loja.tenta('abre', { url: s })"><f-icone n="abre" [t]="14" />Abrir o site oficial</button> }
          @if (ajuda()) { <ul class="aj">@for (t of p.ajuda; track t) { <li>{{ t }}</li> }</ul> }
          <div class="fila">@if (k) { <button class="bt" (click)="vai(k - 1)">Voltar</button> }@if (k < passos.length - 1) { <button class="bt prim" (click)="vai(k + 1)">Próximo</button> }<button class="leve" [attr.aria-expanded]="ajuda()" (click)="ajuda.set(!ajuda())">{{ ajuda() ? 'Esconder a ajuda' : 'Preciso de ajuda' }}</button></div></div> }</li> }</ol></section>`,
  styles: `.nav > li > button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 36px; padding: 4px; background: none; border: 0; text-align: left; color: var(--texto-2); border-radius: 4px; &:hover { background: var(--passa); } &[aria-current] { color: var(--titulo); font-weight: 600; } &.foi { color: var(--fraco); }
    i { width: 22px; height: 22px; flex: none; display: grid; place-items: center; border: 1px solid var(--linha-2); border-radius: 50%; font-style: normal; font-size: 12px; } &[aria-current] i { background: var(--ouro); border-color: var(--ouro); color: var(--sobre-ouro); } &.foi i { color: var(--ganho); border-color: var(--ganho); } }
    .faz { display: grid; gap: 10px; justify-items: start; margin: 2px 0 10px 14px; padding-left: 22px; border-left: 1px solid var(--linha-2); } .faz ul { display: grid; gap: 6px; max-width: 66ch; } .aj { padding: 8px 12px; background: var(--fundo-2); border: 1px solid var(--linha); border-radius: 4px; color: var(--fraco); }`,
})
export class PassoPob {
  protected readonly loja = inject(Loja); protected readonly passos = PASSOS;
  protected readonly i = signal(0); protected readonly ajuda = signal(false);
  protected vai(k: number): void { this.i.set(k); this.ajuda.set(false); }
}
type De = 'ninja' | 'pob' | 'maxroll' | 'mobalytics' | 'outro';
const DE: { id: De; nome: string; faz: string[]; nota: string }[] = [
  { id: 'ninja', nome: 'poe.ninja', faz: ['Abra a página do seu personagem no poe.ninja, no navegador.', 'Copie o endereço da página.', 'Cole no campo desta página e clique em Carregar build.'], nota: 'Só vale para quem aparece lá: o perfil da conta precisa estar público. Depois, a Forja busca as mudanças sozinha.' },
  { id: 'pob', nome: 'Path of Building', faz: [], nota: '' },
  { id: 'maxroll', nome: 'Maxroll', faz: ['Abra o guia ou o planner no Maxroll, no navegador.', 'Copie o endereço da página.', 'Cole no campo desta página, clique em Carregar build e escolha a fase.'], nota: 'As peças são as do autor do guia, não as suas. Serve para simular e comparar.' },
  { id: 'mobalytics', nome: 'Mobalytics', faz: ['Abra o guia no Mobalytics, no navegador.', 'Copie o endereço da página.', 'Cole no campo desta página e clique em Carregar build. O guia abre numa janela por alguns segundos, e a Forja lê a build dele.'], nota: 'As peças são as do autor do guia, não as suas. O guia não diz o valor exato de cada atributo nem o nível das gemas: a Forja usa o que ele mostra e avisa o que ficou de fora.' },
  { id: 'outro', nome: 'Outros', faz: ['Servem os links do pobb.in, do pastebin e do poe2db que levam a uma build.', 'Também serve o código do Path of Building que alguém mandou para você.', 'Cole no campo desta página e clique em Carregar build.'], nota: 'Builds do primeiro Path of Exile não servem.' },
];
@Component({
  selector: 'f-importar', changeDetection: ChangeDetectionStrategy.OnPush, imports: [PassoPob, Trazer, RouterLink],
  template: `<div class="pag"><div class="topo"><div><h1>Importar uma build pronta</h1><p>Peças, habilidades, suportes e passivas vêm de uma vez.</p></div></div>
    <div class="col2 igual"><div class="pilha">
      <section class="quadro"><header><h2>De onde ela vem?</h2></header>
        <div class="espacos" role="group" aria-label="De onde vem a build">@for (d of de; track d.id) { <button class="bt" [attr.aria-pressed]="d.id === qual()" (click)="qual.set(d.id)">{{ d.nome }}</button> }</div>
        @if (d().faz.length) { <ol class="como">@for (t of d().faz; track t) { <li>{{ t }}</li> }</ol><p class="aux prosa">{{ d().nota }}</p> }</section>
      @if (qual() === 'pob') { <f-passo-pob /> }
    </div>
    <section class="quadro"><header><h2>Colar ou escolher</h2></header><f-trazer /><hr><a class="leve sem" routerLink="/montar">Prefiro usar os meus itens, um a um</a></section></div></div>`,
  styles: `.espacos { display: flex; flex-wrap: wrap; gap: 6px; } [aria-pressed=true] { border-color: var(--ouro); background: var(--marcado); color: var(--titulo); } .como { display: grid; gap: 6px; margin: 14px 0 10px; padding-left: 20px; list-style: decimal; max-width: 62ch; } .sem { padding-left: 0; }`,
})
export class Importar {
  protected readonly de = DE; protected readonly qual = signal<De>('ninja');
  protected readonly d = computed(() => DE.find((x) => x.id === this.qual())!);
}
