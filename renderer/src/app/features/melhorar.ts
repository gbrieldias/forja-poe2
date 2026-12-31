import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { dentroDe, parteDe } from '../../../../shared/andamento';
import { reserva, rotulo } from '../../../../shared/constantes';
import { diagnostica } from '../../../../shared/diagnostico';
import { medida, medidasDe, pontos } from '../../../../shared/objetivos';
import { aconselha, indica, primeiro, type Conselho, type Indicacao, type Oferta } from '../../../../shared/recomenda';
import type { AnaliseSlot, Efeito, Medida, Medidas, Peca, PlanoBusca, LinhaMinha } from '../../../../shared/tipos';
import { entre, num, NumPipe, pct, PctPipe, sinal, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { CURTO, Melhoria, principalDe } from '../core/melhoria';
import { Arte, EscolheMoeda } from '../shared/arte';
import { Barra } from '../shared/barra';
import { CotacaoTela } from '../shared/cotacao';
import { Icone } from '../shared/icone';
import { EscolheObjetivo, Modo } from '../shared/objetivo';
import { Incompleta, Falta, Item } from '../shared/pecas';
import { DetalhesAnalise, Diagnostico, Planos, Precisa, Primeiro, QuadroConselho, Restricoes } from './melhorar-partes';
import { LojaOrdem } from '../core/ordem';
import { Indicacoes } from './indicacoes';
import { OrdemTrocaTela } from './ordem-troca';
import { PedeAtributos } from './melhorar-pede';
import { Resist } from './resist';
import { Resultados } from './resultados';
import { TraderTela } from './trader';
import type { Achado } from '../../../../shared/diagnostico';
import { conselhoDoPlano } from '../../../../shared/explica';
import { Conselheiro, FUNDO } from '../core/conselheiro';
import { Corrige, Degraus, DetalhesConselho, PlanosCompra, Presas } from './conselheiro';

type Moeda = 'divine' | 'exalted' | 'chaos';
/** Um modo por pergunta: o que fazer, o que fazer nesta peça, e o que exatamente procurar. */
type ModoTela = 'pob' | 'forja' | 'peca' | 'corrigir' | 'avancada';
/** Os modos que olham a build inteira. */
const INTEIRA: ModoTela[] = ['forja', 'corrigir'];
@Component({
  selector: 'f-melhorar', changeDetection: ChangeDetectionStrategy.OnPush, imports: [NgTemplateOutlet, CotacaoTela, Indicacoes, NumPipe, Barra, Corrige, Degraus, DetalhesConselho, PlanosCompra, Presas, DetalhesAnalise, Diagnostico, Planos, Precisa, Primeiro, QuadroConselho, Resist, Restricoes, Incompleta, Arte, EscolheMoeda, Falta, Icone, EscolheObjetivo, Item, Modo, OrdemTrocaTela, PctPipe, PedeAtributos, Resultados, TraderTela],
  template: `<div class="pag">
    <div class="topo"><div><h1>Melhorar equipamento</h1><p>@if (loja.conta(); as c) { @if (c.dps > 0) { Os ganhos são contra {{ loja.cenario() }}. } @else { Esta build não tem habilidade de dano, então só as defesas e os atributos entram na conta. } } @else { {{ loja.e().calculando || 'Sem conta nesta build.' }} }</p></div><f-cotacao />@if (modo() !== 'pob' && modo() !== 'forja') { <f-modo /> }</div><f-incompleta />
    @if (loja.e().perfil) { <nav class="abas" role="tablist" aria-label="O que fazer">@for (x of modos; track x[0]) { <button role="tab" [attr.aria-selected]="modo() === x[0]" [class.menor]="$index > 1" [title]="x[2]" (click)="vaiPara(x[0])">{{ x[1] }}</button> }</nav> }
    @if (loja.e().perfil && modo() === 'pob') { <f-trader [slot]="slot()" /> }
    @else if (loja.e().perfil) {
      @if (modo() === 'forja') { <div class="pergunta"><h2>O que melhorar agora</h2><p class="fraco">Até três trocas que dão um bom resultado pelo menor preço.</p></div> } @else { <section class="quadro alvo">
        @if (todas()) { <f-arte class="caixinha" [gema]="gema()" [t]="92" /><div class="diz"><h2>Todas as peças</h2><p>O que mais compensa trocar nesta build</p></div> }
        @else { <f-arte class="caixinha" [peca]="atual()" [t]="92" /><div class="diz"><h2 [class]="atual()?.rar ?? ''">{{ atual()?.nomePt ?? 'Nada equipado' }}</h2><p>{{ ficha() }}</p></div> }
        @if (loja.conta(); as c) { @let p = principal()!; <div class="dps num"><span class="sob">{{ p.id === 'dps' ? 'DPS no jogo' : p.nome }}</span><strong>{{ p.id === 'dps' ? (loja.dps() | num) : p.valor(c) }}</strong>@if (p.id === 'dps' && loja.naLuta(); as v) { <span class="aux" title="Com o que você marcou em Variáveis do dano. É o número que as comparações usam.">Na luta, {{ v | num }}</span> }@if (loja.skill(); as s) { <span class="aux">{{ $any(s).pt }}{{ loja.rage() ? ', Rage ' + loja.rageNoJogo() + ' de ' + loja.rage()!.max : '' }}</span> } @else if (c.dps > 0) { <span class="aux">Ataque básico</span> }</div> }
      </section> }
      <section class="compra">
        <div class="pede" [class.curto]="modo() === 'forja'">
          @if (modo() !== 'forja') { <div class="rot peca1">Peça<button type="button" class="escolhe" popovertarget="quais" aria-haspopup="true"><span class="corta">{{ todas() ? 'Todas as peças' : rotulo(aberto()) }}</span></button>
            <div popover id="quais" class="solto surge espacos" role="group" aria-label="Peça para melhorar" #quais><button [attr.aria-pressed]="todas()" (click)="todas.set(true); inteira() || modo.set('forja'); quais.hidePopover()"><span class="tudo"><f-icone n="melhorar" [t]="18" /></span><span><b>Todas as peças</b><small>o que mais compensa</small></span></button>
              @for (e of usados(); track e.slot) { <button [attr.aria-pressed]="!todas() && e.slot === aberto()" (click)="abre(e.slot); quais.hidePopover()"><f-arte class="caixinha" [peca]="e.p" [t]="36" /><span><small>{{ rotulo(e.slot) }}</small><b class="corta" [class]="e.rar">{{ e.nome }}</b></span></button> }</div></div> }
          <f-objetivo parte="lista" (monta)="pesos.set(true); filtra.set(true)" />
          <div class="rot teto">Orçamento<span class="fila"><input type="number" min="0" placeholder="sem limite" aria-label="Preço máximo" [value]="f().teto || ''" (change)="m.muda({ teto: entre($any($event.target).value, 0, 1000000, 0) }); $any($event.target).value = f().teto || ''"><f-escolhe-moeda [opcoes]="moedas" [valor]="f().moeda" (muda)="m.muda({ moeda: $any($event) })" /></span></div>
          @if (modo() === 'forja') {} @else if (todas()) { @let melhor = primeira(); <button class="bt prim busca" [disabled]="!!loja.ocupado() || !melhor" [title]="melhor ? 'Abre a peça que mais vale trocar, com a pesquisa pronta' : ordem1()?.fazendo() ? 'Descobrindo qual peça mais vale trocar' : 'Nenhuma rara vale a pena agora'" (click)="abre(melhor!.slot)"><f-icone n="lupa" [t]="17" /><span class="corta">Melhorar{{ melhor ? ': ' + melhor!.lugar.toLowerCase() : ' a primeira da lista' }}</span></button> }
          @else if (principalBusca(); as p) { <div class="duas"><button class="bt prim busca" [disabled]="!!loja.ocupado()" [title]="p.plano.porque" (click)="abrePlano(p.slot, p.plano)"><f-icone n="lupa" [t]="17" /><span class="corta">Buscar melhorias</span></button>@if (m.direto()) { <button class="bt site" [disabled]="!!loja.ocupado()" title="Abre a lista de anúncios numa janela" (click)="abrePlano(p.slot, p.plano, true)"><f-icone n="abre" [t]="15" /><span class="corta">Ver no mercado</span></button> }</div> }
          @else { <button class="bt prim busca" disabled [title]="fazendo() ? 'A Forja ainda está calculando o que procurar' : 'Nenhuma rara possível melhora a build com estas escolhas'"><f-icone n="lupa" [t]="17" /><span class="corta">Buscar melhorias</span></button> }
        </div>
        <details class="filtros" [open]="filtra()" (toggle)="filtra.set($any($event.target).open)"><summary><b>Filtros avançados</b><span class="aux">{{ resumoFiltros() }}</span></summary>
          <div class="dentro">
            <div class="mais"><label class="rot">Ganho mínimo<span class="fila"><input type="number" class="min" min="0" step="1" [value]="f().ganho" (change)="m.muda({ ganho: entre($any($event.target).value, 0, 1000, 3) }); $any($event.target).value = f().ganho">%</span></label>
              @if (!loja.simples()) { <label class="rot">Nível máximo para usar<input type="number" min="1" max="100" [value]="nivelMax()" (change)="nivelMax.set(entre($any($event.target).value, 1, 100, nivel())); $any($event.target).value = nivelMax()"></label> }
              @if (!todas()) { @if (!loja.simples()) { <label class="rot">Nível do item, mínimo<input type="number" min="0" max="100" placeholder="tanto faz" [value]="lugar().ilvl || ''" (change)="m.mudaLugar(aberto(), { ilvl: entre($any($event.target).value, 0, 100, 0) }); $any($event.target).value = lugar().ilvl || ''"></label> }
                <label class="lin"><input type="checkbox" [checked]="lugar().semCorrompido" (change)="m.mudaLugar(aberto(), { semCorrompido: !lugar().semCorrompido })">Sem corrompidos</label> }
              <span class="cresce"></span>@if (m.mexido()) { <button class="leve" title="Volta preço, atributos exigidos e o resto ao que a Forja sugere para esta build" (click)="m.recomendados()">Filtros recomendados</button> }</div>
            <f-resist />
            <f-restricoes />
            @if (bloqueio(); as x) { <p class="aux">{{ x }}</p> }
            <f-objetivo parte="pesos" [(aberto)]="pesos" />
          </div></details>
        @if (modo() === 'avancada') { @if (!todas()) { <f-pede-atributos [slot]="aberto()" [agora]="analise()" /> } }
        @else if (exigidos(); as x) { <p class="aux">Você exige atributos em: {{ x.texto }}. Peça sem eles não aparece aqui. <button class="leve entra" (click)="mudaExigidos(x.slot)">Mudar na Pesquisa avançada</button></p> }
        <p class="aux" role="status">{{ modo() === 'forja' && !errou() && loja.conta() ? '' : situacao() }}@if (errou() && !fazendo()) { <button class="leve entra" (click)="denovo()">Tentar de novo</button> }</p>
        @let ba = barraAnalise(); @let bb = barraBusca();
        <f-barra [ativo]="!!ba" [texto]="ba?.texto ?? ''" [feito]="ba?.feito ?? null" [de]="ba?.de ?? 0" [ate]="ba?.ate ?? 1" [chave]="ba?.chave ?? ''" [parou]="errou() || !loja.conta() || !!loja.e().calculando || !!falta().length" />
        <div class="buscando"><f-barra [ativo]="!!bb" [texto]="bb?.texto ?? ''" [feito]="bb?.feito ?? null" [de]="bb?.de ?? 0" [ate]="bb?.ate ?? 1" [chave]="'busca' + m.vezes() + !!bb?.calcula" [parou]="m.parou() || m.busca().etapa === 'parada'">@if (bb?.calcula && ajudam(); as n) { <b class="ganho"> {{ n === 1 ? '1 melhora' : n + ' melhoram' }}</b> }</f-barra>@if (bb?.calcula) { <button class="bt" (click)="loja.tenta('melhora.para', null)">Parar</button> }</div>
        @if (m.busca(); as b) {
          @if (!bb && (b.achados || b.velhos)) { <p class="aux" role="status">{{ balanco() }}</p>@if (temMais(); as p) { <div class="fila"><button class="bt" [disabled]="!!loja.ocupado()" title="Os próximos anúncios da mesma pesquisa" (click)="m.abre(p, 'mais')">Trazer mais</button><button class="bt" [disabled]="!!loja.ocupado()" (click)="m.abre(p, 'site')">Ver no mercado</button></div> }
            @if (b.semOrdem && b.achados && !m.pesquisa()?.porPreco) { <p class="aux alerta">Estes anúncios vieram dos mais baratos, e não das melhores peças. @if (m.direto()) { Clique em <b>Ver no mercado</b> e, na janela, } @else { No site, } clique em <b>Sum</b> em qualquer anúncio, role a lista e traga de novo.</p> } }
          @if (b.fora.length) { <details class="fora"><summary>{{ b.fora.length === 1 ? '1 peça ficou' : b.fora.length + ' peças ficaram' }} fora da conta</summary>@for (x of b.fora.slice(0, 30); track $index) { <p class="aux">{{ x.nome || 'Sem nome' }}: {{ x.porque }}</p> }</details> }
            }
            @if (esperando() && m.direto()) { @if (!loja.ocupado()) { <div class="faixa passo"><span class="cresce"><b>Nenhum anúncio veio desta pesquisa.</b> Tire um atributo obrigatório ou aumente o preço máximo. Se preferir olhar a lista você mesmo, abra a busca no mercado e clique em <b>Trazer para a Forja</b>.</span><button class="bt" (click)="m.abre(m.pesquisa()!, 'site')">Ver no mercado</button></div> } }
            @else if (esperando()) { <div class="faixa passo"><span class="cresce"><b>Falta trazer os anúncios.</b> @if (loja.aj().mercadoEm === 'navegador') { No navegador, espere a lista abrir, clique em <b>Sum</b> em qualquer anúncio para as melhores virem primeiro, role até onde quiser, aperte <b>Ctrl+A</b> e depois <b>Ctrl+C</b>. } @else { Na janela do mercado, espere a lista abrir, clique em <b>Sum</b> em qualquer anúncio para as melhores virem primeiro, role até onde quiser e clique em <b>Trazer para a Forja</b>. } Todos são calculados de uma vez e aparecem aqui.</span>@if (loja.aj().mercadoEm === 'navegador') { <button class="bt" (click)="copiado()">Já copiei</button> }</div> }
        @if (todas() && modo() !== 'forja' && guardadas().length) { <p class="aux">As armas do conjunto que {{ loja.skill() ? 'esta habilidade' : 'o seu ataque' }} não usa ficam de fora. Para vê-las, escolha a arma em Peça.</p> }
        @if (!todas() && analise() && !analise()!.usada) { <p class="faixa">Esta arma é do conjunto que {{ loja.skill() ? 'a habilidade escolhida' : 'o seu ataque' }} não usa, então quase nada nela muda a conta. Para melhorar esta arma, escolha no Resumo uma habilidade que a use.</p> }
        @if (modo() === 'forja') {
          @if (c.fazendo() === 'monta') { <div class="anda"><f-barra [ativo]="true" [texto]="'Comparando compras' + (c.anda()?.de ? ': ' + c.anda()!.feitas + ' de ' + c.anda()!.de + ' combinações' : '') + '.'" [feito]="c.anda()?.de ? c.anda()!.feitas / c.anda()!.de : null" /><button class="bt" title="Fica com a melhor combinação encontrada até agora" (click)="c.para()">Parar</button></div> }
          @if (c.teto() == null) { <p class="faixa">Sem cotação não dá para comparar o seu orçamento com os preços. Escolha Divine Orb no orçamento ou tente mais tarde.</p> }
          @if (indicadas().length || analisando()) { @if (indicadas().length && analisando()) { <p class="aux">Resultado parcial: a ordem pode mudar até a análise terminar.</p> }<f-indicacoes [l]="indicadas()" [esperando]="analisando()" (abre)="verIndicada($event)" /> }
          @else if (loja.conta() && !errou()) { <section class="quadro vazio"><h2>Nenhuma melhoria relevante encontrada{{ f().teto ? ' dentro do seu orçamento' : '' }}.</h2><p>As suas peças já estão boas para o que você pediu. Dá para aumentar o orçamento, mudar o objetivo ou procurar uma peça específica no Upgrader.</p><button class="bt" (click)="vaiPara('pob')">Abrir o Upgrader</button></section> }
          @if (exigidos() == null && indicadas().length && !analisando()) { <p class="aux">Só entram peças que mantêm as suas resistências marcadas, os atributos que as gemas pedem e o Espírito.</p> }
        }
        <ng-template #resto>
        @if (todas() && inteira() && modo() !== 'corrigir') {
          <div class="ajuste"><div class="fila" role="radiogroup" aria-label="Quanto a Forja procura"><b>Análise</b>@for (x of fundos; track x[0]) { <button class="bt" role="radio" [attr.aria-checked]="c.fundo() === x[0]" [title]="x[1].diz" (click)="c.fundo.set(x[0])">{{ x[1].nome }}</button> }</div>
            <div class="fila trava" role="group" aria-label="Peças em que a Forja não mexe"><b>Não trocar</b>@for (s of lugaresTodos(); track s) { <button class="chip" [attr.aria-pressed]="c.travadas().includes(s)" (click)="c.trava(s)">{{ rotulo(s) }}</button> }</div></div>
          @if (montado()?.parado) { <p class="aux">Você parou antes do fim: {{ montado()!.calculados === 1 ? 'só um conjunto foi calculado' : 'estes são os melhores entre os ' + (montado()!.calculados | num) + ' conjuntos já calculados' }}. <button class="leve entra" (click)="c.montado.set(null)">Calcular tudo</button></p> }
        }
        @if (c.fazendo() === 'compensa') { <p class="aux" role="status">{{ c.anda()?.texto || 'Calculando o que falta repor.' }} <button class="leve entra" (click)="c.para()">Parar</button></p> }
        @if (modo() !== 'corrigir' && conselho(); as c) { <f-conselho [conselho]="c" [peca]="pecaDe(c)" /> }
        @if (todas() && modo() === 'forja' && montado(); as r) {
          @if (r.planos.length) { <f-planos-compra [l]="r.planos" [degrau]="true" titulo="Planos de compra" (abre)="verPeca($event)" /> }
          @else if (f().teto) { <section class="quadro"><header><h2>Nada para comprar por esse preço ainda</h2></header><p>{{ semPlano(r) }}</p></section> }
          @if (r.escolhas.length || r.porTamanho.length > 1 || r.degraus.length > 1) { <details class="mao contas"><summary>Comparar outras compras: uma, duas ou três peças, e até onde vale gastar</summary><div class="dentro2">
            @if (r.porTamanho.length > 1) { <f-planos-compra [l]="r.porTamanho" titulo="Uma, duas ou três peças" [degrau]="true" (abre)="verPeca($event)" /> }@if (r.escolhas.length) { <f-planos-compra [l]="r.escolhas" titulo="Se você prefere um lado" (abre)="verPeca($event)" /> }@if (r.degraus.length > 1) { <f-degraus [l]="r.degraus" /> }</div></details> }
          @if (r.presas.length) { <f-presas [l]="r.presas" (procura)="reponha($event)" (busca)="buscaDaqui($event)" /> } }
        @if (todas() && inteira() && falhou(); as x) { <p class="faixa" role="alert"><span class="cresce"><b>A conta dos planos não saiu.</b> {{ x.porque }}</span><button class="bt" (click)="c.falhou.set(null)">Tentar de novo</button></p> }
        @if (todas() && modo() === 'forja' && f().teto && !falta().length && c.teto() != null && !c.opcoes().length) { <section class="quadro"><header><h2>Nada para comprar por esse preço ainda</h2></header><p>{{ semPlano({ opcoes: 0, reprovados: 0 }) }}</p></section> }
        @if (modo() === 'corrigir') { <f-corrige [l]="achados()" [lugares]="lugaresTodos()" [parado]="fazendo()" [passos]="todosPassos()" [falha]="semPassos()" (denovo)="medeDeNovo()" (corrige)="corrige($event)" (busca)="buscaDaqui($event)" /> }
        @if (modo() === 'forja') { <f-primeiro [l]="ordem()" [faltam]="faltam()" (abre)="abre($event)" (busca)="buscaDaqui($event)" /> }
        @if (modo() === 'forja') {<details class="mao"><summary>Runas para trocar já, e a ordem rápida pelo seu momento nos mapas</summary><f-ordem-troca (abre)="abre($event)" (procura)="abre($event.slot)" /></details><f-diagnostico [l]="achados()" /> }
        @if (!todas() && analise(); as a) { <f-precisa [a]="a" /> }
        @if (modo() !== 'corrigir') { <div #lista><f-resultados [lugares]="lugares()" [doPlano]="doPlano()" [mais]="nosPlanos()" [abre]="pecaVista()" /></div> }
        @if (todas() && inteira() && montado(); as r) { <details class="mao tecnico"><summary>Detalhes técnicos do conselho</summary><f-detalhes-conselho [r]="r" [lugares]="lugaresTodos()" /></details> }
        </ng-template>
        @if (modo() === 'forja') { <details class="mao tudo-junto" [open]="completa()" (toggle)="completa.set($any($event.target).open)"><summary>Ver a análise completa</summary>@if (completa()) { <div class="dentro2"><ng-container [ngTemplateOutlet]="resto" /></div> }</details> } @else { <ng-container [ngTemplateOutlet]="resto" /> }
        @if (modo() !== 'forja') { <details class="mao"><summary>Trazer uma peça à mão</summary>
          <div class="fila cola"><textarea #t rows="2" spellcheck="false" placeholder="Cole aqui a página de anúncios, um anúncio ou uma peça copiada no jogo" aria-label="Texto da peça ou dos anúncios" (paste)="cola(t)"></textarea><button class="bt" (click)="copiado()">Usar o que copiei</button></div>
          <p class="aux">No jogo, na loja do vendedor ou no baú: ponha o mouse em cima da peça e aperte <b>{{ loja.aj().teclas.comparar || 'a tecla de comparar' }}</b>.</p></details> }
        <details class="mao"><summary>De onde vêm as peças e os preços</summary><p class="aux prosa">Peça que derruba uma resistência marcada abaixo do mínimo nunca é recomendada. Únicos: preço médio do poe.ninja{{ loja.e().mercado ? ' na liga ' + loja.e().mercado!.liga : '' }}, calculados com o valor do meio de cada atributo que varia. Raras: a GGG não libera a lista de anúncios para outros programas, então ela só vem quando você manda, um clique por vez.</p></details>
      </section>
      <div class="obra">
          @if (!todas()) {
          @if (atual(); as p) { <section class="quadro uso"><header><h2>Em uso</h2></header><f-item [peca]="p" />
            @if (minhas(); as l) { @if (l.length) { <div class="mantem" role="group" aria-label="O que a peça nova precisa manter"><div class="fila"><b class="cresce">Manter na peça nova</b>@if (podem().length > 1) { <button class="leve" (click)="mantemTudo()">{{ mantidas().length === podem().length ? 'Não manter nada' : 'Manter tudo' }}</button> }</div>
              @for (x of l; track $index) { <label class="lin" [class.fraco]="!x.id" [title]="x.id ? '' : 'O site não tem um filtro só para esta linha'"><input type="checkbox" [disabled]="!x.id" [checked]="mantidas().includes(x.id)" (change)="mantemEsta(x.id)"><span>{{ x.pt }}</span></label> }
              <p class="aux">A busca só traz peças que também tenham o que você marcar, com qualquer valor. Quanto mais linhas, menos anúncios. As runas ficam de fora: você põe as suas na peça nova.</p></div> } }</section> }
          <div class="lado">
            @if (analise(); as a) { <f-planos [a]="a" [filtros]="modo() === 'avancada'" (procura)="abrePlano(a.slot, $event)" (site)="abrePlano(a.slot, $event, true)" /> } @else { <section class="quadro"><p class="fraco" role="status">{{ fazendo() ? 'Testando cada atributo possível nesta build, um por um.' : 'Sem conta nesta build.' }}</p></section> }
            <p class="aux acha">{{ m.direto() ? 'Buscar traz os anúncios para cá. Ver no mercado abre a lista numa janela.' : loja.aj().mercadoEm === 'janela' ? 'A busca abre numa janela da Forja.' : 'A busca abre no navegador.' }}{{ exige().size ? ' Atributos obrigatórios: ' + exige().size + '.' : '' }}{{ mantidas().length ? ' Linhas mantidas da sua: ' + mantidas().length + '.' : '' }}@if (loja.aj().mercadoEm === 'janela') { O site só mostra os anúncios para quem entrou na conta. <button class="leve entra" title="A senha é digitada no site, e a Forja não a vê" (click)="loja.tenta('mercado.entra', null)">Entrar na conta</button> }</p></div>
          @if (modo() === 'avancada' && analise(); as a) { <f-detalhes-analise class="largo" [a]="a" /> } }
          @if (modo() === 'avancada') { <section class="quadro largo"><header><h2>Ganhos fora das peças</h2><button class="bt" [disabled]="!!loja.ocupado()" (click)="passos()"><f-icone n="calcula" [t]="14" />Calcular</button></header>
            @if (proximos(); as l) { <table class="num zebra"><thead><tr><th>Aumento</th><th class="n">Ganho</th>@for (m of colunas(); track m.id) { <th class="n">{{ curtoDe(m.id) }}</th> }</tr></thead><tbody>@for (x of l; track $index) { <tr><td>{{ x.pt || x.t }}</td><td class="n" [class]="tom(ganho(x.v))"><b>{{ ganho(x.v) | pct }}</b></td>@for (m of colunas(); track m.id) { <td class="n" [class]="tom(x.v[m.id] ?? 0)">{{ mostra(m.id, x.v) }}</td> }</tr> } @empty { <tr><td class="fraco">Nenhum destes aumentos melhora o objetivo escolhido.</td></tr> }</tbody></table> } @else { <p class="fraco">Quanto renderia um pouco mais de cada coisa: nível de habilidade, tipos de dano, velocidade, vida, defesas e atributos.</p> }</section> }
      </div>
    } @else { <f-falta /> }</div>`,
  styles: `.pergunta { display: grid; gap: 2px; h2 { font-size: 18px; } } .abas .menor { font-size: 13px; color: var(--apagado); } .abas .menor:nth-child(3) { margin-left: auto; } .ajuste { display: flex; flex-wrap: wrap; gap: 8px 26px; b { font-weight: 500; color: var(--texto-2); } [role='radio'][aria-checked='true'] { background: var(--marcado); border-color: var(--borda-ouro); color: var(--destaque); } .fila { gap: 6px; flex-wrap: wrap; } } .chip { padding: 3px 10px; min-height: 28px; border: 1px solid var(--linha-2); border-radius: 6px; background: none; color: var(--fraco); font-size: 13px; &:hover { border-color: var(--linha-3); color: var(--texto); } &[aria-pressed='true'] { background: var(--marcado); border-color: var(--borda-ouro); color: var(--destaque); text-decoration: line-through; } }
    .dentro2 { display: grid; gap: 12px; margin-top: 10px; }
    .mantem { display: grid; gap: 4px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--linha); b { color: var(--titulo); font-weight: 600; } .lin { align-items: flex-start; } } .obra { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); align-items: start; } .largo { grid-column: 1 / -1; } .lado { display: grid; gap: 12px; min-width: 0; } .uso { order: 1; } @container (min-width: 1000px) { .obra { grid-template-columns: 340px minmax(0, 1fr); } .uso { order: 0; } }
    .alvo { display: flex; align-items: center; gap: 20px; padding: 10px 24px 10px 12px; h2 { font-size: 20px; font-weight: 700; line-height: 1.25; &.UNIQUE { color: var(--unico); } &.RARE { color: var(--raro); } &.MAGIC { color: var(--magico); } } } .diz { flex: 1; min-width: 0; p { color: var(--texto-2); font-size: 15px; } }
    .dps { display: grid; padding-left: 28px; border-left: 1px solid var(--linha-3); min-width: 190px; strong { font-size: 30px; font-weight: 700; line-height: 1.15; color: var(--titulo); } } @container (max-width: 640px) { .alvo { gap: 12px; padding-right: 12px; } .dps { min-width: 0; padding-left: 12px; strong { font-size: 22px; } } }
    .compra { display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); } .pede { display: grid; gap: 10px 12px; align-items: end; grid-template-columns: repeat(2, minmax(0, 1fr)); > * { min-width: 0; } .escolhe, .busca, input, ::ng-deep select, ::ng-deep .abre { min-height: 38px; } .teto .fila { flex-wrap: nowrap; input { width: 96px; flex: none; } f-escolhe-moeda { flex: 1; } } }
    .pede.curto { max-width: 760px; } @container (min-width: 900px) { .pede:not(.curto) { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr) minmax(250px, 1.1fr) minmax(200px, 1.45fr); } } .busca { font-size: 15px; } .duas { display: flex; flex-wrap: wrap; gap: 8px; .bt { min-height: 38px; } .busca { flex: 1 1 160px; } .site { flex: 1 1 130px; } }
    .escolhe { display: flex; align-items: center; width: 100%; padding: 3px 28px 3px 11px; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--campo) var(--seta) right 9px center no-repeat; color: var(--texto); font-size: 14px; text-align: left; &:hover { border-color: var(--linha-3); } }
    .espacos { margin: 4px 0; padding: 5px; color: var(--texto); position-area: bottom span-right; position-try-fallbacks: flip-block; width: max(anchor-size(width), 290px); max-height: min(560px, 60vh); overflow: auto; &:popover-open { display: grid; gap: 1px; } button { display: flex; align-items: center; gap: 11px; min-width: 0; padding: 4px 10px 4px 5px; border: 0; border-radius: 6px; background: none; text-align: left; color: var(--fraco); &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); box-shadow: inset 0 0 0 1px var(--borda-ouro); } > span { display: grid; min-width: 0; line-height: 1.25; } small { font-size: 11.5px; } b { font-weight: 500; font-size: 14px; &:not([class*='U'], [class*='R'], [class*='M']) { color: var(--titulo); } } } } .tudo { width: 36px; height: 36px; display: grid !important; place-items: center; flex: none; color: var(--ouro); }
    .filtros { border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-2); > summary { display: flex; align-items: center; gap: 12px; padding: 7px 12px; list-style: none; cursor: pointer; border-radius: var(--raio); b { font-weight: 500; color: var(--destaque); white-space: nowrap; } .aux { min-width: 0; } &::before { content: ''; width: 7px; height: 7px; margin: 0 2px; border: solid var(--ouro); border-width: 0 1.5px 1.5px 0; transform: rotate(-45deg); flex: none; } &:hover { background: rgb(255 255 255 / .03); } } &[open] > summary::before { transform: rotate(45deg); } }
    .dentro { display: grid; gap: 10px; padding: 6px 14px 12px; } .mais { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: end; input[type='number'] { width: 112px; } .min { width: 72px !important; } .lin { min-height: 32px; } }
    .papel { min-height: 26px; padding: 0 26px 0 8px; font-size: 12.5px; width: 124px; color: var(--fraco); } .conta { padding: 14px 0; } .acha details { margin-top: 12px; } summary { cursor: pointer; color: var(--fraco); padding: 4px 0; &:hover { color: var(--texto); } } .cola { margin: 8px 0 6px; align-items: stretch; textarea { flex: 1; min-width: 240px; } } .pecas { margin: 6px 0; padding-left: 18px; list-style: disc; color: var(--explicito); }
    .quem { min-width: 130px; } textarea { min-height: 52px; } .entra { padding: 0 4px; color: var(--ouro-claro); }
    .anda, .buscando { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; } .buscando:not(:has(.trilho)) { display: none; }`,
})
export class Melhorar {
  protected readonly loja = inject(Loja);
  readonly slot = input('');
  protected readonly rotulo = rotulo; protected readonly tom = tom; protected readonly entre = entre;
  protected readonly modos: [ModoTela, string, string][] = [['pob', 'Upgrader', 'Escolha uma peça e veja as melhores à venda para a sua build'], ['forja', 'Conselheiro', 'O que trocar primeiro, gastando menos'], ['peca', 'Melhorar uma peça', 'O que uma peça precisa ter e o que há para comprar'], ['corrigir', 'Corrigir minha build', 'O que está fraco, faltando ou sobrando, e onde resolver'], ['avancada', 'Pesquisa avançada', 'Escolha os atributos que a peça precisa ter, e veja pesos, restrições e contas']];
  protected readonly modo = linkedSignal<ModoTela>(() => { this.slot(); return 'pob'; });
  protected vaiPara(x: ModoTela): void { this.modo.set(x); if (x === 'pob') return; this.todas.set(INTEIRA.includes(x)); if (!INTEIRA.includes(x) && !this.escolheu) { const p = this.ordem()[0]; if (p?.vale) this.aberto.set(p.slot); } }
  /** a pessoa já escolheu uma peça: trocar de aba não muda a escolha */
  private escolheu = false;
  protected readonly moedas: [Moeda, string][] = [['divine', 'Divine Orb'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb']];
  protected readonly m = inject(Melhoria);
  protected readonly f = this.m.filtros;
  protected readonly lugar = computed(() => this.m.lugar(this.aberto()));
  protected readonly nivel = computed(() => this.loja.nivel());
  /** filtros e pesos abertos: cada um lembra só enquanto a tela está aberta */
  protected readonly filtra = signal(false); protected readonly pesos = signal(false);
  protected readonly principal = computed(() => { const c = this.loja.conta(); return c ? principalDe(this.loja.objetivo(), c) : null; });
  protected readonly gema = computed(() => { const s = this.loja.skill(); return s ? { nome: s.gema || s.nome, suporte: false } : null; });
  protected readonly ficha = computed(() => { const p = this.atual(); return [rotulo(this.aberto()), p && p.basePt !== p.nomePt ? p.basePt : '', p?.ilvl ? `nível do item ${p.ilvl}` : p?.nivelReq ? `pede nível ${p.nivelReq}` : ''].filter(Boolean).join(', '); });
  /** Fechados, os filtros continuam dizendo o que está valendo. */
  protected readonly resumoFiltros = computed(() => {
    const l = this.resist().filter((r) => r.min != null), por = [...new Set(l.map((r) => r.min))], n = this.exige().size;
    return [`ganho de ${this.f().ganho}% ou mais`, !l.length ? 'nenhuma resistência protegida' : 'resistências: ' + por.map((v) => `${l.filter((r) => r.min === v).map((r) => r.nome.toLowerCase()).join(', ')} em ${v}% ou mais`).join('; '), !this.todas() && n ? `${n} ${n === 1 ? 'atributo obrigatório' : 'atributos obrigatórios'}` : ''].filter(Boolean).join('; ');
  });
  protected readonly nivelMax = linkedSignal(() => this.nivel());
  protected ganho(v: Medidas): number { return pontos(v, this.loja.objetivo()); }
  /** Uma medida só já é o próprio ganho. No modo avançado, dano e EHP aparecem sempre. */
  protected readonly colunas = computed(() => { const l = medidasDe(this.loja.objetivo()), so = l.length > 1 ? l.slice(0, 4) : []; return [...so, ...(this.loja.simples() ? [] : (['dps', 'ehp'] as Medida[]).filter((id) => !l.some((m) => m.id === id)).map(medida))].slice(0, 5); });
  protected curtoDe(id: Medida): string { return CURTO[id] ?? medida(id).nome; }
  protected mostra(id: Medida, v: Medidas): string { const x = v[id] ?? 0; return Math.abs(x) < 0.05 ? '' : medida(id).escala === 'pontos' ? sinal(x) : pct(x); }
  protected readonly usados = this.m.usados;
  protected readonly aberto = linkedSignal(() => this.slot() || this.primeiro());
  /** As linhas da peça aberta, para escolher o que a nova precisa manter. */
  private readonly lidas = signal<{ chave: string; l: LinhaMinha[] } | null>(null);
  private readonly chaveM = computed(() => (this.todas() || !this.atual() ? '' : JSON.stringify([this.loja.e().perfil?.id, this.aberto(), this.atual()])));
  protected readonly minhas = computed(() => (this.lidas()?.chave === this.chaveM() ? this.lidas()!.l : null));
  protected readonly podem = computed(() => [...new Set((this.minhas() ?? []).flatMap((x) => (x.id ? [x.id] : [])))]);
  protected readonly mantidas = computed(() => { const l = this.m.mantem(this.aberto()); return this.podem().filter((x) => l.includes(x)); });
  protected mantemEsta(id: string): void { const l = this.mantidas(); this.m.mudaMantem(this.aberto(), l.includes(id) ? l.filter((x) => x !== id) : [...l, id]); }
  protected mantemTudo(): void { this.m.mudaMantem(this.aberto(), this.mantidas().length === this.podem().length ? [] : this.podem()); }
  private readonly primeiro = computed(() => (this.usados()[0]?.slot ?? 'Weapon 1'));
  protected readonly atual = computed((): Peca | null => this.loja.resumo()?.pecas[this.aberto()] ?? null);
  protected readonly exige = computed(() => new Set(this.lugar().exige));
  protected readonly todas = linkedSignal(() => !this.slot());
  /** Armas do conjunto que a habilidade não usa: só entram na conta quando a pessoa escolhe uma delas. */
  protected readonly guardadas = computed(() => this.usados().map((x) => x.slot).filter((s) => reserva(s, this.loja.conta()?.conjunto)));
  protected readonly lugaresTodos = computed(() => this.usados().map((x) => x.slot).filter((s) => !this.guardadas().includes(s)), { equal: (a, b) => a.join() === b.join() });
  protected readonly lugares = computed(() => (this.todas() ? this.lugaresTodos() : [this.aberto()]), { equal: (a, b) => a.join() === b.join() });
  /** Abriu a pesquisa e ainda não trouxe nada de lá. */
  protected readonly esperando = computed(() => { const p = this.m.pesquisa(), b = this.m.busca(); return !!p && this.lugares().includes(p.slot) && !b.itens.some((x) => x.slot === p.slot) && b.etapa !== 'lendo' && b.etapa !== 'calculando'; });
  protected readonly ajudam = computed(() => { const l = this.lugares(); return this.m.todos().filter((k) => !k.media && l.includes(k.slot) && k.ganho > 0.05 && !k.c.op[0].veredito.quebra.length && !k.troca).length; });
  protected readonly balanco = computed(() => {
    const b = this.m.busca(), l = this.lugares(), n = this.m.todos().filter((k) => !k.media && l.includes(k.slot)).length, a = this.ajudam();
    return `${b.etapa === 'parada' ? `Você parou em ${b.feitos} de ${b.achados}. ` : ''}${num(n)} ${n === 1 ? 'anúncio calculado' : 'anúncios calculados'} na sua build${n ? `, ${a === 0 ? 'e nenhum melhora' : a === 1 ? '1 melhora' : `${num(a)} melhoram`}` : ''}.${b.repetidos ? ` ${b.repetidos === 1 ? '1 repetido' : `${num(b.repetidos)} repetidos`} não ${b.repetidos === 1 ? 'entrou' : 'entraram'} de novo.` : ''}`;
  });
  protected readonly falta = computed(() => this.lugares().filter((x) => !this.pronta(x)));
  protected readonly resist = this.m.linhasResist;
  /** O que uma restrição custa, quando foi medido. */
  protected readonly bloqueio = computed(() => {
    const a = this.todas() ? null : this.analise(); if (!a) return '';
    const m = a.melhor?.ganho ?? 0, l = a.exige.filter((x) => x.falta > 0);
    if (!l.length) return 'As outras peças já seguram estes mínimos, então a pesquisa não precisa exigir nada.';
    return `Por causa disso a pesquisa já exige: ${l.map((x) => `${x.nome.toLowerCase()} ${num(Math.ceil(x.falta))}${x.un}`).join(', ')}.${a.semRestricao != null && a.semRestricao - m >= 1 ? ` Sem essas exigências, a melhor rara possível daria ${pct(a.semRestricao)} em vez de ${pct(m)}.` : ''}`;
  });
  /** a build de que a medida já foi pedida: um aviso qualquer no meio não pede de novo */
  private pedido = '';
  /** por que a medida não veio; vazio enquanto ela anda */
  protected readonly semPassos = signal('');
  private readonly tentativa = signal(0);
  protected medeDeNovo(): void { this.pedido = ''; this.semPassos.set(''); this.tentativa.update((n) => n + 1); }
  private readonly medidos = signal<{ de: string; l: Efeito[] } | null>(null);
  /** de que conta são os ganhos fora das peças */
  private readonly deConta = computed(() => { const c = this.loja.conta(); return JSON.stringify([this.loja.e().perfil?.id, c?.skill, c?.dps, c?.ficha['Life'], c?.ficha['TotalEHP'], this.loja.objetivo().pesos.ambush ? c?.ambush?.total ?? 0 : null]); });
  private readonly inj = inject(Injector);
  /** A ordem pelo momento nos mapas custa uma conta à parte: só é pedida onde aparece. Nas três indicações do Conselheiro ela não entra. */
  protected readonly ordem1 = signal<LojaOrdem | null>(null);
  private readonly primeiraDe = computed(() => { const o = this.ordem1(); return o?.fixo() ? o.fixa() : o?.o(); });
  /** a da análise completa; enquanto ela não chega, a da ordem rápida */
  protected readonly primeira = computed((): { slot: string; lugar: string } | null => { const p = this.ordem()[0]; return p?.vale ? { slot: p.slot, lugar: rotulo(p.slot) } : this.faltam() ? (this.primeiraDe()?.pecas.find((x) => x.vale) ?? null) : null; });
  protected readonly situacao = computed(() => {
    const l = this.lugares(), f = l.map((x) => this.m.feitas()[x]).filter((x) => !!x), falta = this.falta().length, soma = (k: 'testados' | 'quebram' | 'resist' | 'semPreco') => f.reduce((s, x) => s + x[k], 0), t = soma('testados');
    if (!this.loja.conta()) return this.loja.e().calculando || 'Sem conta nesta build.';
    if (falta) return l.length > 1 ? `Calculando na sua build: ${l.length - falta + 1} de ${l.length}, ${rotulo(this.falta()[0])}.` : 'Calculando o que melhora esta peça na sua build.';
    const e = f.find((x) => x.erro)?.erro; if (e) return e;
    const us = l.flatMap((x) => this.m.unicos()[x] ?? []), tr = us.filter((k) => this.m.troca(k.c)).length, n = us.length - tr, q = soma('quebram'), z = soma('resist'), s = soma('semPreco');
    if (!this.m.regras().unicos) return 'Únicos escondidos, como você pediu.';
    return `${num(t)} ${l.length > 1 ? 'trocas por únicos calculadas' : 'únicos calculados'} na sua build, ${n === 0 ? 'e nenhum melhora' + (this.f().teto ? ' por esse preço' : '') : n === 1 ? '1 melhora' : num(n) + ' melhoram'}.${tr ? ` ${tr === 1 ? '1 só melhora' : num(tr) + ' só melhoram'} um lado e ${tr === 1 ? 'piora' : 'pioram'} o outro.` : ''}${q ? ` Fora da lista: ${num(q)} que dariam ganho mas deixam algo sem funcionar, como falta de atributo.` : ''}${z ? ` ${num(z)} ${z === 1 ? 'daria ganho, mas derruba' : 'dariam ganho, mas derrubam'} uma resistência abaixo do mínimo.` : ''}${s ? ` ${num(s)} sem preço na liga.` : ''}`;
  });
  protected readonly analise = computed(() => { const s = this.aberto(), f = this.m.feitas()[s]; return f?.a && f.chave.startsWith(this.base(s)) ? f.a : null; });
  /** a análise, os únicos e os anúncios de cada peça, na ordem em que vale gastar */
  protected readonly ordem = computed(() => primeiro(this.lugaresTodos().flatMap((s) => { const f = this.m.feitas()[s]; return f?.a && f.chave.startsWith(this.base(s)) ? [{ a: f.a, ofertas: this.ofertas(s) }] : []; }), this.f().ganho, this.loja.aj().regua));
  private ofertas(s: string): Oferta[] { const t = this.f().teto, max = t > 0 ? this.m.emDivine([t, this.f().moeda, '']) : null; return this.m.todos().filter((k) => k.slot === s && (max == null || k.divine == null || k.divine <= max * 1.0001)).map((k) => this.m.oferta(k)); }
  protected readonly faltam = computed(() => { const n = this.falta().length; return this.fazendo() && n ? `Calculando: ${n === 1 ? 'falta 1 peça' : `faltam ${n} peças`}.` : ''; });
  protected readonly achados = computed(() => { const c = this.loja.conta(); return c ? diagnostica(c, this.m.resist()) : []; });
  // ---------- conselheiro ----------
  protected readonly c = inject(Conselheiro);
  protected readonly fundos = Object.entries(FUNDO) as [keyof typeof FUNDO, (typeof FUNDO)['rapida']][];
  protected readonly inteira = computed(() => INTEIRA.includes(this.modo()));
  private readonly chaveC = computed(() => this.c.chave(this.base('')));
  protected readonly falhou = computed(() => (this.c.falhou()?.chave === this.chaveC() ? this.c.falhou() : null));
  protected readonly montado = computed(() => (this.c.montado()?.chave === this.chaveC() ? this.c.montado()!.r : null));
  private readonly idDe = (i: string): string[] => { const x = this.c.cand(i); return x ? [x.k.id] : []; };
  protected readonly doPlano = computed(() => (this.todas() ? (this.montado()?.planos.find((x) => x.nome === 'recomendado')?.ids ?? []).flatMap(this.idDe) : []));
  protected readonly nosPlanos = computed(() => { const r = this.todas() ? this.montado() : null; return r ? [...new Set([...r.planos, ...r.escolhas, ...r.porTamanho].flatMap((x) => x.ids).flatMap(this.idDe))] : []; });
  protected readonly pecaVista = signal<{ id: string } | null>(null);
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');
  /** Até três trocas para fazer agora. O plano recomendado manda; enquanto ele não sai, valem as peças já analisadas. */
  protected readonly indicadas = computed(() => {
    const p = this.montado()?.planos.find((x) => x.nome === 'recomendado') ?? this.montado()?.planos[0], so = new Map(p?.parcelas.map((x) => [x.id, x.quebraSozinha.length > 0]));
    const l = (p ? (p.passos.length === p.ids.length ? p.passos : p.ids) : []).flatMap((id) => { const x = this.c.cand(id); return x ? [{ oferta: { ...this.m.oferta(x.k), id, slot: x.slot }, aviso: so.get(id) ? 'Só funciona junto com as outras desta lista.' : '' }] : []; });
    return indica(l, this.ordem(), this.f().ganho);
  });
  /** ainda falta analisar alguma peça, ou comparar as compras */
  protected readonly analisando = computed(() => !!this.loja.conta() && !this.errou() && (this.falta().length > 0 || this.c.fazendo() === 'monta'));
  protected readonly completa = signal(false);
  protected verIndicada(x: Indicacao): void { const k = x.id ? this.c.cand(x.id)?.k : null; this.abre(x.slot); if (k) this.verPeca(k.id); }
  protected verPeca(id: string): void { this.completa.set(true); this.pecaVista.set({ id }); setTimeout(() => this.lista()?.nativeElement.scrollIntoView({ block: 'start', behavior: this.loja.aj().animar ? 'smooth' : 'auto' })); }
  /** Uma pesquisa por clique, sem sair do conselho: os anúncios chegam e os planos são refeitos com eles. */
  protected async buscaDaqui(x: { slot: string; plano: PlanoBusca }): Promise<void> { await this.m.abre({ slot: x.slot, link: x.plano.link, ...(x.plano.id === 'custo' ? { porPreco: true } : {}) }, 'busca'); }
  /** primeiro os espaços que mais rendem, depois os outros */
  private onde(fora: string): string[] { return [...new Set([...this.ordem().map((x) => x.slot), ...this.lugaresTodos()])].filter((s) => s !== fora); }
  protected reponha(x: { de: string; slot: string; raw: string }): void { void this.c.compensa(x.de, { peca: { slot: x.slot, raw: x.raw }, pede: {}, lugares: this.onde(x.slot) }); }
  protected corrige(a: Achado): void { const pede = Object.fromEntries((a.pede ?? []).flatMap((x) => { const k = /^pseudo_total_(fire|cold|lightning|chaos)_resistance$/.exec(x.id)?.[1]; return k ? [[k, x.min]] : []; })); void this.c.compensa(a.id, { peca: null, pede, lugares: this.onde('') }); }
  protected semPlano(r: { opcoes: number; reprovados: number }): string { const f = this.f(); return `${r.opcoes ? `Nenhuma das ${num(r.opcoes)} peças com preço, sozinha ou junto de outra, chega ao ganho mínimo de ${num(f.ganho, 1)}%${f.teto > 0 ? ' dentro do seu limite' : ''}.` : 'Nenhum único com preço melhora esta build, e ainda não há anúncios para comparar.'} Traga anúncios das peças de baixo, uma busca por clique, e os planos são refeitos com eles.`; }
  protected readonly todosPassos = computed(() => (this.medidos()?.de === this.deConta() ? this.medidos()!.l.map((x) => ({ ...x, g: this.ganho(x.v) })) : null));
  /** a peça que ainda merece a análise completa, conforme a profundidade; só depois de os planos saírem */
  private readonly funda = computed(() => {
    const n = FUNDO[this.c.fundo()].completas, feita = (s: string) => this.m.feitas()[s]?.chave === `${this.base(s)}+`; if (!this.todas() || this.modo() !== 'forja' || this.c.fazendo() || (this.c.opcoes().length && !this.montado()) || this.falta().length || this.lugaresTodos().filter(feita).length >= n) return '';
    return this.ordem().find((x) => x.vale && !feita(x.slot))?.slot ?? '';
  });
  protected readonly conselho = computed((): Conselho | null => {
    const doPlano = this.todas() && this.montado() ? conselhoDoPlano(this.montado()!, this.c.nome) : null; if (doPlano) return doPlano;
    const o = this.ordem(), p = this.todas() ? o[0] : null, slot = this.todas() ? p?.slot : this.aberto(), f = this.f();
    // a de todas as peças só aparece com todas calculadas: antes disso a primeira da lista ainda pode mudar
    if (!slot || (this.todas() && this.falta().length)) return null;
    const a = this.todas() ? this.m.analise(slot) : this.analise(), l = this.ofertas(slot);
    if (!a) return null;
    const c = aconselha(a, l, { ganho: f.ganho, teto: f.teto > 0 ? ` por até ${num(f.teto)} ${f.moeda}` : '', regua: this.loja.aj().regua, outro: o[0]?.vale ? o[0] : null });
    return c && this.todas() && c.tipo === 'nada' ? { ...c, titulo: 'Nenhuma peça tem melhora significativa agora', texto: `Com ganho mínimo de ${num(f.ganho, 1)}%${f.teto > 0 ? ` e até ${num(f.teto)} ${f.moeda}` : ''}, nem as raras possíveis nem os únicos à venda passam das peças em uso. Aumente o preço, baixe o ganho mínimo ou troque o objetivo.` } : c;
  });
  protected pecaDe(c: Conselho): Peca | null { const k = c.id ? this.c.cand(c.id)?.k ?? this.m.todos().find((x) => x.id === c.id) : null; return k?.c.item ?? this.m.peca(this.todas() ? this.ordem()[0]?.slot ?? '' : this.aberto()); }
  /** o botão de cima abre a pesquisa recomendada da peça aberta, ou da que mais vale trocar */
  protected readonly principalBusca = computed(() => { const slot = this.todas() ? this.ordem().find((p) => p.vale && this.m.analise(p.slot)?.planos.length)?.slot : this.aberto(), plano = slot ? (this.todas() ? this.m.analise(slot) : this.analise())?.planos[0] : null; return slot && plano ? { slot, plano } : null; });
  protected readonly fazendo = signal(false);
  /** quantas peças faltavam quando esta leva de contas começou: refazer uma só enche a barra inteira */
  private readonly leva = signal(0);
  /** Escolhidos na Pesquisa avançada, valem nas outras abas: aqui a tela lembra disso. */
  protected readonly exigidos = computed(() => { const l = this.lugares().flatMap((slot) => { const n = this.m.lugar(slot).exige.length; return n ? [{ slot, n }] : []; }); return l.length ? { slot: l[0].slot, texto: l.map((x) => `${rotulo(x.slot).toLowerCase()} (${x.n})`).join(', ') } : null; });
  protected mudaExigidos(slot: string): void { this.abre(slot); this.modo.set('avancada'); }
  private vivo = true;
  /** As escolhas que mudam o resultado de um lugar. Os nomes dos atributos vêm prontos da análise, então o idioma também conta. */
  private base(slot: string): string { const c = this.loja.conta(); return JSON.stringify([this.loja.e().perfil?.id, slot, c?.skill, c?.dps, c?.ambush?.total, c?.ficha['Life'], c?.ficha['TotalEHP'], this.loja.objetivo(), this.m.resist(), this.m.regras(), this.nivelMax(), this.f().teto, this.f().moeda, this.f().ganho, this.m.lugar(slot), this.m.mantem(slot), this.loja.aj().itensEm]); }
  /** Na peça aberta a análise precisa ser a completa; em todas as peças, a rápida, que já diz onde vale gastar. */
  private pronta(slot: string): boolean { const k = this.m.feitas()[slot]?.chave, b = this.base(slot); return k === `${b}+` || (this.todas() && k === b); }
  /** Abriu a tela, a conta começa sozinha. Se uma escolha muda no meio, a última vale. */
  constructor() {
    inject(DestroyRef).onDestroy(() => { this.vivo = false; if (this.fazendo()) void this.loja.pede('melhora.cancela', null); });
    effect(() => { const chave = this.chaveM(), slot = this.aberto(); if (chave && this.modo() !== 'pob') untracked(() => void this.loja.pede('melhora.minhas', { slot }).then((l) => this.lidas.set({ chave, l })).catch(() => undefined)); });
    // a build mudou: com a tela aberta, os anúncios são calculados de novo sozinhos
    effect(() => { const b = this.m.busca(); if (b.velhos && b.etapa !== 'lendo' && b.etapa !== 'calculando' && b.etapa !== 'parada' && this.loja.conta() && !this.loja.e().calculando) untracked(() => void this.loja.tenta('melhora.refaz', null)); });
    // em Todas as peças, o que trocar primeiro sai antes: os dois usam a mesma fila
    effect(() => { if (this.modo() !== 'pob' && (this.modo() !== 'forja' || this.completa())) untracked(() => this.ordem1.set(this.inj.get(LojaOrdem))); });
    effect(() => { if (this.modo() === 'pob' || (this.todas() && this.ordem1()?.fazendo())) return; if (this.loja.conta() && !this.loja.e().calculando && (this.falta().length || this.funda())) untracked(() => void this.calcula()); });
    // com todas as peças calculadas, os conjuntos saem sozinhos: são contas daqui, sem nada pedido fora
    effect(() => {
      const chave = this.chaveC(), b = this.m.busca(); if (this.modo() === 'pob' || !this.todas() || !this.inteira() || !this.loja.conta() || this.loja.e().calculando || this.falta().length || b.etapa === 'lendo' || b.etapa === 'calculando' || this.c.fazendo() === 'compensa' || this.c.teto() == null || !this.c.opcoes().length || this.c.montado()?.chave === chave || this.c.falhou()?.chave === chave) return;
      untracked(() => { if (this.c.indo !== chave) void this.c.monta(chave); });
    });
    // do que a build vive: medido uma vez, ao abrir Corrigir minha build
    effect(() => { this.tentativa(); const de = this.deConta(); if (this.modo() !== 'corrigir' || !this.loja.conta() || this.loja.e().calculando || this.medidos()?.de === de || this.pedido === de) return; this.pedido = de; untracked(() => { this.semPassos.set(''); void this.loja.pede('melhora.passos', null).then((l) => this.medidos.set({ de, l }), (e: Error) => { if (this.pedido === de) this.semPassos.set(e.message === 'Parado.' ? 'A medição foi interrompida.' : e.message); }); }); });
  }
  protected async calcula(): Promise<void> {
    if (this.fazendo()) return;
    this.fazendo.set(true); this.leva.set(this.falta().length);
    try { const proxima = () => this.falta()[0] || this.funda(); for (let slot = proxima(); slot && this.vivo && this.loja.conta() && !this.loja.e().calculando && !(this.todas() && this.ordem1()?.fazendo()); slot = proxima()) await this.mede(slot); }
    finally { this.fazendo.set(false); this.m.etapa.set(null); this.m.trecho.set(null); }
  }
  /** Quanto falta da análise. Em Todas as peças, cada uma enche a sua parte da mesma barra. */
  protected readonly barraAnalise = computed(() => {
    const l = this.lugares(), falta = this.falta().length, n = Math.max(1, this.todas() ? l.length : falta, falta), t = this.m.trecho(), e = this.m.etapa(), chave = `${l.join()}|${l[0] ? this.base(l[0]) : ''}`;
    if (!this.fazendo() && this.todas() && this.ordem1()?.fazendo() && falta) return { texto: 'Analisando sua build.', feito: null as number | null, de: (n - falta) / n, ate: (n - falta + 0.5) / n, chave };
    if (!this.fazendo() || !t) return null;
    const da = e?.slot === t.slot ? e : null, p = parteDe(t.parte, this.todas()), x = dentroDe(da ?? { de: 0, ate: 1 }, p.de, p.ate), texto = `${rotulo(t.slot)}: ${(da ?? t).texto}`;
    return this.todas() && falta ? { texto: `Analisando sua build: ${rotulo(t.slot).toLowerCase()}, peça ${n - falta + 1} de ${n}.`, feito: (n - falta) / n as number | null, ...dentroDe(x, (n - falta) / n, (n - falta + 1) / n), chave } : { texto, feito: null, ...x, chave: this.todas() ? `${t.slot}|${chave}` : chave };
  });
  /** Primeiro a busca no site, sem número, porque o tempo dela é do site; depois a conta de cada anúncio, que dá para contar. */
  protected readonly barraBusca = computed(() => {
    const s = this.m.site(), b = this.m.busca(), conta = b.etapa === 'lendo' || b.etapa === 'calculando';
    if (conta && b.achados) return { texto: `Calculando cada peça na sua build: ${b.feitos} de ${b.achados}.`, feito: b.feitos / b.achados as number | null, de: b.feitos / b.achados, ate: 1, calcula: true };
    if (s) return { texto: s.texto, feito: null, de: s.de, ate: s.ate, calcula: false };
    return conta ? { texto: 'Separando os anúncios copiados.', feito: null, de: 0, ate: 0.05, calcula: true } : null;
  });
  /** Primeiro a análise rápida e os únicos, que já respondem quase tudo; depois, só na peça aberta, o resto das estratégias. */
  private async mede(slot: string): Promise<void> {
    const base = this.base(slot), nivel = this.nivelMax(), { teto, moeda } = this.f(), valeAinda = () => this.vivo && this.base(slot) === base && this.lugares().includes(slot);
    let erro = '';
    const pega = (completa: boolean) => this.loja.pede('melhora.analisa', { slot, nivel, completa, ...(completa && this.todas() && this.c.fundo() === 'profunda' ? { fundo: true } : {}) }).catch((e: Error) => { erro = e.message; return null; });
    const f = this.m.feitas()[slot], ja = f?.chave === base ? f : null;
    if (!ja) {
      this.m.comeca(slot, 'Preparando a conta.', 'rapida');
      const a = await pega(false); if (!valeAinda()) return;
      this.m.comeca(slot, 'Calculando os únicos com preço conhecido.', 'unicos');
      const r = this.m.regras().unicos ? await this.loja.pede('melhora.compras', { slot, teto, moeda, nivel }).catch((e: Error) => { erro ||= e.message; return null; }) : null; if (!valeAinda()) return;
      this.m.guardaUnicos(slot, r?.itens ?? [], r?.presas ?? []);
      this.m.feitas.update((x) => ({ ...x, [slot]: { chave: base, testados: r?.testados ?? 0, quebram: r?.quebram ?? 0, resist: r?.resist ?? 0, semPreco: r?.semPreco ?? 0, erro, a } }));
      if (!a || this.todas()) { if (!a && !this.todas()) this.fecha(slot, `${base}+`); return; }
    }
    this.m.comeca(slot, 'Procurando as melhores pesquisas.', ja ? 'depois' : 'completa');
    const c = await pega(true); if (!valeAinda()) return;
    this.fecha(slot, `${base}+`, c, erro);
  }
  private fecha(slot: string, chave: string, a: AnaliseSlot | null = null, erro = ''): void { this.m.feitas.update((f) => ({ ...f, [slot]: { ...f[slot], chave, ...(a ? { a } : {}), erro: f[slot].erro || erro } })); }
  protected readonly errou = computed(() => this.lugares().some((x) => this.m.feitas()[x]?.erro));
  protected denovo(): void { this.m.feitas.update((f) => Object.fromEntries(Object.entries(f).filter(([, x]) => !x.erro))); }
  protected abre(slot: string): void { if (this.fazendo() && slot !== this.m.trecho()?.slot) void this.loja.pede('melhora.cancela', null); this.escolheu = true; this.aberto.set(slot); this.todas.set(false); if (this.inteira()) this.modo.set('peca'); }
  protected async passos(): Promise<void> { const de = this.deConta(), l = await this.loja.tenta('melhora.passos', null, 'Calculando'); if (l) this.medidos.set({ de, l }); }
  protected readonly proximos = computed(() => (this.medidos()?.de === this.deConta() ? this.medidos()!.l : null)?.map((x) => ({ x, p: this.ganho(x.v) })).filter((y) => y.p > 0.05).sort((a, b) => b.p - a.p).slice(0, 14).map((y) => y.x) ?? null);
  /** `site`: a pessoa quer olhar a lista na janela do mercado. A mais barata que já resolve fica na ordem do preço. */
  protected async abrePlano(slot: string, p: PlanoBusca, site = false): Promise<void> { if (this.todas()) this.abre(slot); await this.m.abre({ slot, link: p.link, ...(p.id === 'custo' ? { porPreco: true } : {}) }, site ? 'site' : 'busca'); }
  /** a pesquisa de onde vieram os anúncios desta peça, para continuar de onde parou */
  protected readonly temMais = computed(() => { const p = this.m.pesquisa(); return this.m.direto() && p && this.lugares().includes(p.slot) && this.m.busca().itens.some((x) => x.slot === p.slot) ? p : null; });
  /** Em "Todas as peças", cada uma vai para o lugar em que mais melhora. */
  protected async copiado(): Promise<void> { const r = await this.loja.tenta('item.copiado', null); if (r === '') this.loja.diz('Não há anúncio nem peça na área de transferência. Copie com Ctrl+C e tente de novo.', 'perda'); else if (typeof r === 'string') await this.m.traz(r, this.todas() ? '' : this.aberto()); }
  protected cola(t: HTMLTextAreaElement): void { setTimeout(() => { const x = t.value; t.value = ''; if (x.trim()) void this.m.traz(x, this.todas() ? '' : this.aberto()); }); }
}
