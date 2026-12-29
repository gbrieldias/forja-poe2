import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { leNotas } from '../../../../shared/novidades';
import type { Ajustes as Aj, InfoImagens } from '../../../../shared/tipos';
import { entre, NumPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { NovidadesTela } from '../core/novidades';
import { VersaoNova } from '../core/versao';
import { Icone } from '../shared/icone';
import { NotasVersao } from '../shared/notas';
import { Aparencia } from './aparencia';

@Component({
  selector: 'f-ajustes', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Aparencia, NumPipe, Icone, NotasVersao],
  template: `<div class="pag estreita"><div class="topo"><div><h1>Ajustes</h1><p>As teclas ficam em Painéis no jogo.</p></div></div>@let a = loja.aj();
    <f-aparencia />
    <div class="col2 igual">
      <div class="pilha">
        <section class="quadro"><header><h2>Versão {{ loja.e().versao }}</h2></header>
          @if (novidades.l()?.versoes?.length) { <button class="bt" (click)="novidades.abre()">O que há de novo?</button> }
          @if (versao.e(); as v) {
            @if (!v.publicada) { <p class="aux">A Forja ainda não foi publicada. Quando for, as versões novas aparecem aqui e no pé do menu.</p> }
            @else {
              @switch (v.etapa) {
                @case ('procurando') { <p class="aux" role="status">Procurando versão nova.</p> }
                @case ('tem') { <p role="status"><b class="ouro">A versão {{ v.nova }} saiu.</b> A Forja baixa, fecha e abre de novo sozinha. Suas builds e ajustes ficam como estão.</p>@if (notas(); as n) { <details class="mudou"><summary>O que há de novo na {{ v.nova }}</summary><div class="notas"><f-notas [n]="n" /></div></details> } @else if (v.notas) { <details class="aux"><summary>O que mudou</summary><p class="copia notas">{{ v.notas }}</p></details> } }
                @case ('baixando') { <p class="num" role="status">Baixando a versão {{ v.nova }}: {{ v.progresso * 100 | num }}%</p><progress max="1" [value]="v.progresso"></progress> }
                @case ('instalando') { <p role="status">Instalando. A Forja vai fechar e abrir de novo.</p> }
                @case ('erro') { <p class="perda" role="alert">{{ v.texto }}</p> }
                @case ('emdia') { <p class="aux" role="status">Você está na versão mais nova.</p> }
              }
              <label class="lin"><input type="checkbox" [checked]="a.versaoNova" (change)="muda({ versaoNova: !a.versaoNova })">Procurar versão nova ao abrir e a cada 10 minutos, e regras de farm a cada 6 horas</label>
              <div class="fila">@if (v.etapa === 'tem' || (v.etapa === 'erro' && v.nova)) { <button class="bt prim" [disabled]="v.tipo === 'dev'" (click)="versao.instala()">Atualizar agora</button> }<button class="bt" [disabled]="versao.ocupada()" (click)="versao.procura()">Procurar agora</button>@if (v.link) { <button class="leve" (click)="loja.tenta('abre', { url: v.link })">Ver no GitHub</button> }</div>
            }
          }</section>
        <section class="quadro"><header><h2>Personagem</h2></header>
          <label class="lin"><input type="checkbox" [checked]="a.atualiza" (change)="muda({ atualiza: !a.atualiza })">Trazer sozinho as peças que eu equipar</label><p class="aux">Pelo poe.ninja ou pelo Path of Building, conforme de onde veio a build. Desligado, a Forja só avisa quando a build muda no Path of Building.</p>
          <label class="lin"><input type="checkbox" [checked]="a.registro" (change)="muda({ registro: !a.registro })">Acompanhar meu personagem pelo registro do jogo</label>
          <p class="aux">O jogo grava um arquivo de texto, o Client.txt, que também tem o bate-papo. A Forja lê, com o jogo na frente, só as linhas de nível e de passivas, e não guarda nem envia nada. {{ a.registro ? loja.e().registro.texto : '' }}</p>
          <button class="bt" (click)="loja.tenta('ajustes.registro', null)">Escolher o arquivo</button> <button class="bt" (click)="loja.tenta('ajustes.pastaPob', null)">Pasta do Path of Building</button></section>
        <section class="quadro"><header><h2>Mercado oficial</h2>@if (loja.e().contaMercado) { <span class="marca ganho log"><f-icone n="certo" [t]="13" />Logado</span> } @else { <span class="marca">Desconectado</span> }</header>
          <label class="par2"><span>Abrir a pesquisa em</span><select (change)="muda({ mercadoEm: $any($event.target).value })"><option value="janela" [selected]="a.mercadoEm === 'janela'">Uma janela da Forja</option><option value="navegador" [selected]="a.mercadoEm === 'navegador'">Meu navegador</option></select></label>
          @if (a.mercadoEm === 'janela') { <label class="lin"><input type="checkbox" [checked]="a.trazSo" (change)="muda({ trazSo: !a.trazSo })">Trazer os anúncios sem abrir a janela do site</label> }
          <p class="aux">A janela mostra o próprio site do jogo e quem usa é você. A Forja abre a pesquisa pronta e só copia os anúncios quando você manda, uma vez por clique. Não compra nada e não vê a sua senha. {{ loja.e().contaMercado ? 'A sua conta está conectada. Só será preciso entrar de novo se o site desconectar você.' : 'O mercado só mostra os itens para quem entrou na conta do jogo. Você entra uma vez, na página oficial, e a janela lembra.' }}</p>
          <div class="fila">@if (loja.e().contaMercado) { <button class="bt" (click)="loja.tenta('mercado.entra', null)">Abrir o mercado</button> } @else { <button class="bt prim" (click)="loja.tenta('mercado.entra', null)">Entrar na conta</button> }
            <button class="bt" (click)="loja.tenta('mercado.esquece', null, '', esqueceu)">Sair do site e apagar os dados dele</button></div></section>
        <section class="quadro"><header><h2>Nomes do resultado</h2></header><p class="aux">Ganho mínimo de dano para cada nome aparecer numa comparação.</p>
          <div class="regua">@for (r of reguas; track r[0]) { <label class="rot">{{ r[1] }}<span class="fila"><input type="number" step="0.5" [value]="a.regua[r[0]]" (change)="regua(r[0], $any($event.target))">%</span></label> }</div></section>
      </div>
      <div class="pilha">
        <section class="quadro"><header><h2>Idioma</h2></header>
          <label class="par2"><span>Itens, habilidades e passivas</span><select (change)="muda({ itensEm: $any($event.target).value })"><option value="en" [selected]="a.itensEm === 'en'">Inglês, como no jogo</option><option value="pt" [selected]="a.itensEm === 'pt'">Português</option></select></label>
          <p class="aux">Vale para nomes e atributos em toda a Forja e nos painéis. Botões e menus ficam sempre em português.</p></section>
        <section class="quadro"><header><h2>Ao fechar a janela</h2></header>
          <label class="par2"><span>O X da janela</span><select (change)="muda({ aoFechar: $any($event.target).value })"><option value="bandeja" [selected]="a.aoFechar === 'bandeja'">Manter perto do relógio</option><option value="sair" [selected]="a.aoFechar === 'sair'">Encerrar a Forja</option></select></label>
          <p class="aux">Perto do relógio, as teclas e os painéis continuam funcionando no jogo. Para sair, clique com o botão direito no ícone.</p></section>
        <section class="quadro"><header><h2>Imagens do jogo</h2></header>
          <label class="lin"><input type="checkbox" [checked]="a.imagens" (change)="muda({ imagens: !a.imagens })">Mostrar as imagens de itens, habilidades e moedas</label>
          <p class="aux">As imagens são da Grinding Gear Games e não vêm no programa. Cada uma é baixada do RePoE ou do poe2db quando aparece pela primeira vez e fica guardada neste PC. As da árvore passiva vêm do Path of Building (73 MB), quando ela abre.</p>
          @if (im(); as i) { <p class="aux num">{{ i.guardadas | num }} guardadas, {{ i.ocupa / 1048576 | num: 1 }} MB de no máximo 120. Lista de {{ i.gerado.split('-').reverse().join('/') }}, da versão {{ i.versao }} do jogo.</p>
            @if (i.faltam.length) { <details class="aux"><summary>{{ i.faltam.length === 1 ? '1 nome sem imagem' : i.faltam.length + ' nomes sem imagem' }}</summary><p class="copia">{{ i.faltam.join(', ') }}</p></details> } }
          <div class="fila"><button class="bt" [disabled]="!!loja.ocupado()" (click)="imagens('imagens.atualiza')">Atualizar a lista</button><button class="bt" [disabled]="!!loja.ocupado()" (click)="imagens('imagens.limpa')">Apagar as guardadas</button></div></section>
        <section class="quadro"><header><h2>Memória</h2></header><label class="par2"><span>Desligar o Path of Building depois de parado, em minutos</span><input type="number" min="1" max="120" [value]="a.ociosoMin" (change)="ocioso($any($event.target))"></label><p class="aux">Libera memória. A conta seguinte leva alguns segundos a mais.</p></section>
      </div>
    </div></div>`,
  styles: `.log { display: inline-flex; align-items: center; gap: 5px; } .quadro { display: grid; gap: 8px; justify-items: start; > header { justify-self: stretch; margin-bottom: 0; } } .aux { max-width: 72ch; } .regua { display: flex; flex-wrap: wrap; gap: 12px; } .par2 { display: flex; align-items: center; gap: 12px; } .notas { max-height: 320px; overflow: auto; margin-top: 8px; padding-right: 10px; } p.notas { white-space: pre-line; } .mudou { justify-self: stretch; summary { cursor: pointer; } }`,
})
export class Ajustes {
  protected readonly loja = inject(Loja);
  protected readonly versao = inject(VersaoNova);
  protected readonly novidades = inject(NovidadesTela);
  /** as notas da versão que saiu; sem o formato do projeto, a tela mostra o texto como veio */
  protected readonly notas = computed(() => { const n = leNotas(this.versao.e()?.notas ?? ''); return n.secoes.length ? n : null; });
  protected readonly reguas: [keyof Aj['regua'], string][] = [['excelente', 'Excelente'], ['significativo', 'Significativo'], ['upgrade', 'Melhora'], ['marginal', 'Quase igual'], ['res_min', 'Resistência mínima, de início']];
  protected readonly im = signal<InfoImagens | null>(null);
  protected readonly esqueceu = (): string => 'Os dados do site foram apagados deste PC.';
  constructor() { void this.loja.pede('imagens.info', null).then((i) => this.im.set(i), () => undefined); }
  protected async imagens(n: 'imagens.atualiza' | 'imagens.limpa'): Promise<void> { const i = await this.loja.tenta(n, null, n === 'imagens.limpa' ? 'Apagando' : 'Buscando a lista', () => (n === 'imagens.limpa' ? 'Imagens apagadas. Elas voltam conforme aparecem na tela.' : 'A lista de imagens está em dia.')); if (i) this.im.set(i); }
  protected muda(a: Partial<Aj>): void { void this.loja.tenta('ajustes.muda', a); }
  /** Campo vazio ou fora do limite volta para um valor que vale, e o campo mostra qual. */
  protected ocioso(c: HTMLInputElement): void { const n = Math.round(entre(c.value, 1, 120, this.loja.aj().ociosoMin)); c.value = String(n); this.muda({ ociosoMin: n }); }
  protected regua(k: keyof Aj['regua'], c: HTMLInputElement): void { const n = k === 'res_min' ? entre(c.value, -60, 90, 75) : entre(c.value, 0, 1000, this.loja.aj().regua[k]); c.value = String(n); this.muda({ regua: { ...this.loja.aj().regua, [k]: n } }); }
}
