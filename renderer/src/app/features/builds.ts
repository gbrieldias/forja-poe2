import { ChangeDetectionStrategy, Component, inject, Pipe, type PipeTransform, signal } from '@angular/core';
import { ESPACOS, rotulo } from '../../../../shared/constantes';
import { RouterLink } from '@angular/router';
import { QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { Icone } from '../shared/icone';
import { SeletorConjuntos } from './resumo';
import { Trazer } from './trazer';

/** "peça nova em Weapon 1" vira "peça nova em Arma". */
@Pipe({ name: 'espacos' })
class EspacosPipe implements PipeTransform { transform(t: string): string { const s = [...ESPACOS].sort((a, b) => b.length - a.length).find((x) => t.endsWith(' em ' + x)) ?? / em (Jewel \d+|(?:Flask|Charm|Arm|Leg|Prospero's Coin) \d|.+ Jewel Socket \d)$/.exec(t)?.[1]; return s ? t.slice(0, -s.length) + rotulo(s) : t; } }

@Component({
  selector: 'f-builds', changeDetection: ChangeDetectionStrategy.OnPush, imports: [RouterLink, Arte, Trazer, Icone, QuandoPipe, SeletorConjuntos, EspacosPipe],
  template: `
    <div class="pag">
      <div class="topo"><div><h1>Builds salvas</h1><p>A build marcada é usada em todas as comparações.</p></div></div>
      <div class="col2">
        <div class="pilha">
          <section class="quadro"><table><thead><tr><th class="fino"></th><th>Build</th><th>De onde veio</th><th></th></tr></thead><tbody>
            @for (b of loja.e().perfis; track b.id) {
              <tr><td class="fino"><input type="radio" name="b" [id]="b.id" [attr.aria-label]="'Usar ' + b.nome" [checked]="b.id === loja.e().perfil?.id" (change)="loja.tenta('build.escolhe', { id: b.id })"></td>
                <td>@if (muda() === b.id) { <span class="fila"><input #n class="cresce" [value]="b.nome" maxlength="60" aria-label="Nome da build" (keydown.enter)="nome(b.id, n.value)" (keydown.escape)="muda.set('')"><button class="bt" (click)="nome(b.id, n.value)">Guardar</button></span> } @else { <label [for]="b.id">{{ b.nome }}</label> }</td>
                <td class="fraco">{{ b.detalhe }}</td>
                <td class="fino">@if (apaga() === b.id) { <button class="bt perigo" (click)="tira(b.id)">Apagar mesmo</button><button class="leve" (click)="apaga.set('')">Não</button> } @else { <button class="leve so" title="Renomear" [attr.aria-label]="'Renomear ' + b.nome" (click)="muda.set(b.id)"><f-icone n="lapis" [t]="15" /></button><button class="leve so" [attr.aria-label]="'Apagar ' + b.nome" title="Apagar" (click)="apaga.set(b.id)"><f-icone n="lixo" [t]="15" /></button> }</td></tr>
            } @empty { <tr><td colspan="4" class="fraco">Nenhuma build salva. Importe a primeira ao lado.</td></tr> }</tbody></table></section>
          @if (loja.e().perfil; as p) {
            <section class="quadro">
              <header><h2 class="quem">@if (loja.resumo(); as r) { <f-arte [classe]="r.asc || r.classe" [t]="44" /> }{{ p.nome }}</h2><span class="aux num">Última vez: {{ p.atualizado | quando }}</span></header>
              @if (p.origem.tipo === 'jogo') { <p class="fraco prosa">Montada na Forja. Nível e passivas vêm do registro do jogo; peças e habilidades, do que você copia.</p> }
              @else if (p.origem.tipo === 'guia') { <p class="fraco prosa">Veio de um guia: as peças são as do autor. Para pegar a versão nova dele, importe o link outra vez.</p> }
              @else if (p.origem.tipo === 'codigo') { <p class="fraco prosa">Importada por código. Para atualizar, copie o código novo no Path of Building (Generate e Copy) e clique em Atualizar agora. Se ela estiver salva num arquivo, a Forja avisa quando ele mudar.</p> }
              @else { <p class="fraco prosa">{{ p.origem.tipo === 'ninja' ? 'Atualiza pelo poe.ninja quando você volta ao jogo, no máximo a cada dez minutos. O próprio poe.ninja leva um tempo para ver a troca.' : 'Atualiza assim que você salva a build no programa de onde ela veio.' }}</p> }
              <div class="fila">
                @if (p.origem.tipo !== 'guia') { <button class="bt" [disabled]="!!loja.ocupado()" (click)="loja.tenta('build.atualiza', null, 'Buscando o personagem', $any(diz))"><f-icone n="renova" [t]="14" />Atualizar agora</button> }
                @if (p.jogo) { <a class="bt" routerLink="/montar"><f-icone n="lapis" [t]="14" />Completar ou corrigir</a> }
                <button class="bt" (click)="copia()"><f-icone n="copia" [t]="14" />Copiar código</button></div>
              <f-conjuntos />
              @if (p.mudancas.length) { <h3>Mudanças</h3>
                <table><tbody>@for (m of p.mudancas.slice().reverse().slice(0, 8); track m.quando; let i = $index) { <tr><td>{{ m.texto | espacos }}</td><td class="aux num fino">{{ m.quando | quando }}</td><td class="fino">@if (i === 0) { <button class="leve" (click)="loja.tenta('build.desfaz', null, '', $any(diz))"><f-icone n="desfaz" [t]="14" />Desfazer</button> }</td></tr> }</tbody></table> }
            </section>
          }
        </div>
        <section class="quadro"><header><h2>Adicionar build</h2><a class="leve" routerLink="/importar">Como fazer</a></header><f-trazer /><hr><a class="bt" routerLink="/montar" [queryParams]="{ passo: 'quem' }">Montar com os meus itens, um a um</a></section>
      </div>
    </div>`,
  styles: `.quem { display: flex; align-items: center; gap: 10px; } .fila { margin: 10px 0; } td .fila { margin: 0; } td.fino { text-align: right; } h3 { margin: 12px 0 2px; }`,
})
export class Builds {
  protected readonly loja = inject(Loja);
  protected readonly muda = signal('');
  protected readonly apaga = signal('');
  protected readonly diz = (r: { texto: string }): string => r.texto;
  protected nome(id: string, nome: string): void { this.muda.set(''); if (nome.trim()) void this.loja.tenta('build.renomeia', { id, nome: nome.trim().slice(0, 60) }); }
  protected tira(id: string): void { this.apaga.set(''); void this.loja.tenta('build.apaga', { id }, '', () => 'Build apagada.'); }
  protected async copia(): Promise<void> { const c = await this.loja.tenta('build.codigo', null); if (c) await this.loja.copia(c, 'Código copiado. Ele abre nos programas de build que aceitam importar por código, como o Path of Building.'); }
}
