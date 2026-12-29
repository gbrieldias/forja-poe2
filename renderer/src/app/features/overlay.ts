import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ACOES, AJUSTES, IDIOMAS } from '../../../../shared/constantes';
import { arrumaTecla } from '../../../../shared/teclas';
import type { Acao, Ajustes as Aj } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { Icone } from '../shared/icone';
import { Regua } from '../shared/regua';

/** Tudo que aparece por cima do jogo: teclas, painel e leitura do item. */
@Component({
  selector: 'f-overlay', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone, Regua],
  template: `<div class="pag">@let a = loja.aj();
    <div class="topo"><div><h1>Painéis no jogo</h1><p>{{ loja.e().jogo.aberto ? 'O jogo está aberto.' : 'O jogo está fechado.' }} As teclas só valem com ele na frente.</p></div>
      <label class="lin"><input type="checkbox" [checked]="a.painel" (change)="muda({ painel: !a.painel })">Usar os painéis no jogo</label></div>
    <div class="col2 igual">
      <section class="quadro"><header><h2>Teclas</h2><button class="leve" (click)="padrao()">Voltar ao padrão</button></header>
        <table><tbody>@for (x of acoes; track x.id) { <tr><td>{{ x.nome }}@if (ruim(x.id); as r) { <div class="alerta aux">{{ r }}</div> }</td><td class="fino"><button class="bt tecla num" [class.ligado]="grava() === x.id" [attr.aria-label]="'Tecla para ' + x.nome" (click)="grava.set(x.id)" (keydown)="aperta(x.id, $event)" (blur)="grava.set('')">{{ grava() === x.id ? 'Aperte a tecla' : a.teclas[x.id] || 'Sem tecla' }}</button></td></tr> }</tbody></table>
        <p class="aux">Clique numa tecla e aperte a nova. Backspace deixa sem tecla.</p>
        <label class="lin"><input type="checkbox" [checked]="a.segura" (change)="muda({ segura: !a.segura })">Não deixar o atalho chegar ao jogo</label>
        <p class="aux">Ligado, o D de Ctrl+D não faz o personagem andar. A Forja só segura as combinações desta lista, só com o jogo na frente, e não guarda nenhuma tecla.</p></section>
      <div class="pilha">
        <section class="quadro grade"><header><h2>Painel</h2><button class="bt" (click)="loja.tenta('painel.mostra', { acao: 'build' })"><f-icone n="overlay" [t]="14" />Ver agora</button></header>
          <span>Tamanho</span><span class="grupo"><button [attr.aria-pressed]="a.modoPainel === 'completo'" (click)="muda({ modoPainel: 'completo' })">Completo</button><button [attr.aria-pressed]="a.modoPainel === 'compacto'" (click)="muda({ modoPainel: 'compacto' })">Compacto</button></span>
          <span>Transparência</span><f-regua nome="Transparência do painel" [ate]="70" zero="Sólido" [v]="a.aparencia.painel" (muda)="muda({ aparencia: { painel: $event, janela: a.aparencia.janela, vidro: a.aparencia.vidro, efeitos: a.aparencia.efeitos, sombras: a.aparencia.sombras } })" />
          <span>Posição</span><div class="fila"><label class="lin"><input type="checkbox" [checked]="a.preso" (change)="muda({ preso: !a.preso })">Preso no lugar</label><button class="leve" (click)="muda({ lugar })">Voltar à posição inicial</button></div>
          <p class="aux">Solto, você arrasta pelo título e puxa pela borda, e ele desvia do item embaixo do mouse. Preso, abre sempre no mesmo lugar e do mesmo tamanho.</p></section>
        <section class="quadro grade"><header><h2>O que fazer agora</h2></header>
          <label class="lin tudo"><input type="checkbox" [checked]="a.agora.abre" (change)="muda({ agora: { abre: !a.agora.abre, mini: a.agora.mini, x: a.agora.x, y: a.agora.y } })">Abrir sozinho com o jogo</label>
          <span>Tamanho</span><span class="grupo"><button [attr.aria-pressed]="!a.agora.mini" (click)="muda({ agora: { abre: a.agora.abre, mini: false, x: a.agora.x, y: a.agora.y } })">Completo</button><button [attr.aria-pressed]="a.agora.mini" (click)="muda({ agora: { abre: a.agora.abre, mini: true, x: a.agora.x, y: a.agora.y } })">Só uma linha</button></span>
          <span>Posição</span><button class="leve ini rente" (click)="muda({ agora: { abre: a.agora.abre, mini: a.agora.mini, x: canto.x, y: canto.y } })">Voltar ao canto inicial</button>
          <p class="aux">Um quadro pequeno no canto do jogo, com o passo de agora e os avisos. O clique passa por ele: só o cabeçalho e os botões recebem o mouse. O X tira até o jogo abrir de novo{{ a.teclas.agora ? ', e ' + a.teclas.agora + ' mostra ou tira na hora' : '' }}. A transparência é a do painel.</p></section>
        <section class="quadro grade"><header><h2>Leitura do item</h2></header>
          <span>Jogo instalado em</span><select aria-label="Idioma em que o jogo está instalado" (change)="muda({ idioma: $any($event.target).value })">@for (i of idiomas; track i.id) { <option [value]="i.id" [selected]="i.id === a.idioma">{{ i.nome }}</option> }</select>
          <span>Mostrar itens em</span><select aria-label="Idioma em que os itens aparecem" (change)="muda({ itensEm: $any($event.target).value })"><option value="en" [selected]="a.itensEm === 'en'">Inglês</option><option value="pt" [selected]="a.itensEm === 'pt'">Português</option></select>
          <label class="lin tudo"><input type="checkbox" [checked]="a.aoCopiar" (change)="muda({ aoCopiar: !a.aoCopiar })">Comparar sozinho quando eu copiar um item no jogo</label>
          <p class="aux">Ctrl+C em cima do item, com o jogo na frente, já abre a resposta. O quadro sai sozinho em 20 segundos, ou no X, e fica enquanto o mouse estiver nele. A Forja só lê a cópia que você faz dentro do jogo.</p>
          <label class="lin tudo"><input type="checkbox" [checked]="a.copia" (change)="muda({ copia: !a.copia })">A tecla também copia o item por mim</label>
          <p class="aux">Desligado, a Forja usa o item que você copiou com Ctrl+C e, sem cópia nova, uma foto da janela do jogo, que não é gravada. Ligado, cada toque seu envia um único Ctrl+C ao jogo. Fora isso, o programa só envia ao jogo o comando de ir para o hideout, quando você aperta a tecla dele.</p></section>
      </div>
    </div></div>`,
  styles: `.tecla { min-width: 140px; } td { padding-block: 3px; } td + td { padding-right: 0; } .grade { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 10px 12px; align-items: center; > header, > p, > .tudo { grid-column: 1 / -1; } > header { margin-bottom: 0; } > .grupo, > select, > .ini { justify-self: start; } }`,
})
export class Overlay {
  protected readonly loja = inject(Loja);
  protected readonly acoes = ACOES;
  protected readonly idiomas = IDIOMAS;
  protected readonly lugar = AJUSTES.lugar;
  protected readonly canto = AJUSTES.agora;
  protected readonly grava = signal<Acao | ''>('');
  protected muda(a: Partial<Aj>): void { void this.loja.tenta('ajustes.muda', a); }
  protected padrao(): void { this.muda({ teclas: AJUSTES.teclas }); }
  protected ruim(a: Acao): string {
    const t = this.loja.aj().teclas;
    if (t[a] && ACOES.some((x) => x.id !== a && t[x.id] === t[a])) return 'repetida: escolha outra';
    return this.loja.e().teclasRuins.includes(a) && t[a] ? 'outro programa já usa' : '';
  }
  protected aperta(a: Acao, e: KeyboardEvent): void {
    if (this.grava() !== a) return;
    e.preventDefault();
    if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
    if (e.key === 'Escape') return this.grava.set('');
    const k = e.code.replace(/^Key|^Digit/, ''), t = e.key === 'Backspace' ? '' : arrumaTecla([e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+'));
    if (t === null) return this.loja.diz('Essa não dá. Use F1 a F24, ou letra e número com Ctrl ou Alt. Ctrl+C e Alt+F4 ficam livres.', 'perda');
    this.grava.set('');
    this.muda({ teclas: { ...this.loja.aj().teclas, [a]: t } });
  }
}
