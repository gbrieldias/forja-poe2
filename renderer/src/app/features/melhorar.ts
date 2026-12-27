import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { reserva, rotulo } from '../../../../shared/constantes';
import { MEDIDAS, medida, medidasDe, pontos } from '../../../../shared/objetivos';
import { RESISTENCIAS } from '../../../../shared/veredito';
import type { Alvo, Efeito, Medida, Medidas, Peca, Rende, LinhaMinha } from '../../../../shared/tipos';
import { entre, num, pct, PctPipe, sinal, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { CURTO, dpsDe, Melhoria, principalDe } from '../core/melhoria';
import { Arte, EscolheMoeda } from '../shared/arte';
import { Icone } from '../shared/icone';
import { EscolheObjetivo, Modo } from '../shared/objetivo';
import { Incompleta, Falta, Item } from '../shared/pecas';
import { ColOrdem, Ordem } from '../shared/tabela';
import { Resultados } from './resultados';

type Moeda = 'divine' | 'exalted' | 'chaos';
@Component({
  selector: 'f-melhorar', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Incompleta, Arte, ColOrdem, EscolheMoeda, Falta, Icone, EscolheObjetivo, Item, Modo, PctPipe, Resultados],
  template: `<div class="pag">
    <div class="topo"><div><h1>Melhorar uma peça</h1><p>@if (loja.conta(); as c) { @if (c.dps > 0) { Os ganhos são contra {{ loja.cenario() }}. } @else { Esta build não tem habilidade de dano, então só as defesas e os atributos entram na conta. } } @else { {{ loja.e().calculando || 'Sem conta nesta build.' }} }</p></div><f-modo /></div><f-incompleta />
    @if (loja.e().perfil) {
      <section class="quadro alvo">
        @if (todas()) { <f-arte class="caixinha" [gema]="gema()" [t]="92" /><div class="diz"><h2>Todas as peças</h2><p>O que mais compensa trocar nesta build</p></div> }
        @else { <f-arte class="caixinha" [peca]="atual()" [t]="92" /><div class="diz"><h2 [class]="atual()?.rar ?? ''">{{ atual()?.nomePt ?? 'Nada equipado' }}</h2><p>{{ ficha() }}</p></div> }
        @if (loja.conta(); as c) { @let p = principal()!; <div class="dps num"><span class="sob">{{ p.id === 'dps' ? 'DPS no jogo' : p.nome }}</span><strong>{{ p.valor(c) }}</strong>@if (loja.skill(); as s) { <span class="aux">{{ $any(s).pt }}{{ loja.rage() ? ', Rage ' + loja.rage()!.atual + ' de ' + loja.rage()!.max : '' }}</span> } @else if (c.dps > 0) { <span class="aux">Ataque básico</span> }</div> }
      </section>
      <section class="compra">
        <div class="pede">
          <div class="rot peca1">Peça<button type="button" class="escolhe" popovertarget="quais" aria-haspopup="true"><span class="corta">{{ todas() ? 'Todas as peças' : rotulo(aberto()) }}</span></button>
            <div popover id="quais" class="solto surge espacos" role="group" aria-label="Peça para melhorar" #quais><button [attr.aria-pressed]="todas()" (click)="todas.set(true); quais.hidePopover()"><span class="tudo"><f-icone n="melhorar" [t]="18" /></span><span><b>Todas as peças</b><small>o que mais compensa</small></span></button>
              @for (e of usados(); track e.slot) { <button [attr.aria-pressed]="!todas() && e.slot === aberto()" (click)="abre(e.slot); quais.hidePopover()"><f-arte class="caixinha" [peca]="e.p" [t]="36" /><span><small>{{ rotulo(e.slot) }}</small><b class="corta" [class]="e.rar">{{ e.nome }}</b></span></button> }</div></div>
          <f-objetivo parte="lista" (monta)="pesos.set(true); filtra.set(true)" />
          <div class="rot teto">Pagar até<span class="fila"><input type="number" min="0" placeholder="sem limite" aria-label="Preço máximo" [value]="f().teto || ''" (change)="m.muda({ teto: entre($any($event.target).value, 0, 1000000, 0) }); $any($event.target).value = f().teto || ''"><f-escolhe-moeda [opcoes]="moedas" [valor]="f().moeda" (muda)="m.muda({ moeda: $any($event) })" /></span></div>
          @if (!todas()) { <button class="bt prim busca" [disabled]="!!loja.ocupado() || !atual()?.categoria || !loja.conta()" (click)="procura(aberto())"><f-icone n="lupa" [t]="17" />Buscar melhorias</button> }
          @else { @let melhor = onde()[0]; <button class="bt prim busca" [disabled]="!!loja.ocupado() || !melhor?.vale" [title]="melhor?.vale ? 'Abre a pesquisa da peça que mais vale trocar' : fazendo() ? 'Descobrindo qual peça mais vale trocar' : 'Nenhuma rara vale a pena agora'" (click)="procura(melhor!.slot)"><f-icone n="lupa" [t]="17" /><span class="corta">Buscar melhorias{{ melhor?.vale ? ': ' + rotulo(melhor!.slot).toLowerCase() : '' }}</span></button> }
        </div>
        <details class="filtros" [open]="filtra()" (toggle)="filtra.set($any($event.target).open)"><summary><b>Filtros avançados</b><span class="aux">{{ resumoFiltros() }}</span></summary>
          <div class="dentro">
            <div class="mais"><label class="rot">Ganho mínimo<span class="fila"><input type="number" class="min" min="0" step="1" [value]="f().ganho" (change)="m.muda({ ganho: entre($any($event.target).value, 0, 1000, 3) }); $any($event.target).value = f().ganho">%</span></label>
              @if (!loja.simples()) { <label class="rot">Nível máximo para usar<input type="number" min="1" max="100" [value]="nivelMax()" (change)="nivelMax.set(entre($any($event.target).value, 1, 100, nivel())); $any($event.target).value = nivelMax()"></label> }
              @if (!todas()) { @if (!loja.simples()) { <label class="rot">Nível do item, mínimo<input type="number" min="0" max="100" placeholder="tanto faz" [value]="lugar().ilvl || ''" (change)="m.mudaLugar(aberto(), { ilvl: entre($any($event.target).value, 0, 100, 0) }); $any($event.target).value = lugar().ilvl || ''"></label> }
                <label class="lin"><input type="checkbox" [checked]="lugar().semCorrompido" (change)="m.mudaLugar(aberto(), { semCorrompido: !lugar().semCorrompido })">Sem corrompidos</label> }
              <span class="cresce"></span>@if (m.mexido()) { <button class="leve" title="Volta preço, atributos exigidos e o resto ao que a Forja sugere para esta build" (click)="m.recomendados()">Filtros recomendados</button> }</div>
            <div class="resist" role="group" aria-label="Resistências que a troca não pode derrubar"><b>Não diminuir as resistências abaixo de</b>
              @for (r of resist(); track r.id) { <span class="fila"><label class="lin"><input type="checkbox" [checked]="r.min != null" (change)="m.mudaResist(r.id, r.min == null ? r.sugere : null)">{{ r.nome }}</label><input type="number" min="-60" max="90" [attr.aria-label]="'Mínimo de resistência a ' + r.nome.toLowerCase()" [disabled]="r.min == null" [value]="r.min ?? r.sugere" (change)="m.mudaResist(r.id, entre($any($event.target).value, -60, 90, r.min ?? r.sugere)); $any($event.target).value = r.min ?? r.sugere"><span class="aux num" [class.alerta]="r.min != null && r.tem < r.min">%, hoje {{ r.tem }}%</span></span> }</div>
            @if (pedeResist(); as x) { <p class="aux">{{ x }}</p> }
            <f-objetivo parte="pesos" [(aberto)]="pesos" />
          </div></details>
        <p class="aux" role="status">{{ situacao() }}@if (errou() && !fazendo()) { <button class="leve entra" (click)="denovo()">Tentar de novo</button> }</p>
        @if (m.busca(); as b) {
          @if (b.etapa === 'lendo' || b.etapa === 'calculando') { <div class="anda" role="status"><span>{{ b.etapa === 'lendo' ? 'Separando os anúncios copiados.' : 'Calculando cada peça na sua build: ' + b.feitos + ' de ' + b.achados + '.' }}@if (ajudam(); as n) { <b class="ganho"> {{ n === 1 ? '1 melhora' : n + ' melhoram' }}</b> }</span><progress [max]="b.achados || 1" [value]="b.feitos"></progress><button class="bt" (click)="loja.tenta('melhora.para', null)">Parar</button></div> }
          @else if (b.achados || b.velhos) { <p class="aux" role="status">{{ balanco() }}</p>@if (b.semOrdem && b.achados) { <p class="aux alerta">Estes anúncios não vieram na ordem das melhores peças. No site, clique em <b>Sum</b> em qualquer anúncio, role a lista e traga de novo.</p> } }
          @if (b.fora.length) { <details class="fora"><summary>{{ b.fora.length === 1 ? '1 peça ficou' : b.fora.length + ' peças ficaram' }} fora da conta</summary>@for (x of b.fora.slice(0, 30); track $index) { <p class="aux">{{ x.nome || 'Sem nome' }}: {{ x.porque }}</p> }</details> }
            }
            @if (esperando()) { <div class="faixa passo"><span class="cresce"><b>Falta trazer os anúncios.</b> @if (loja.aj().mercadoEm === 'navegador') { No navegador, espere a lista abrir, clique em <b>Sum</b> em qualquer anúncio para as melhores virem primeiro, role até onde quiser, aperte <b>Ctrl+A</b> e depois <b>Ctrl+C</b>. } @else { Na janela do mercado, espere a lista abrir, clique em <b>Sum</b> em qualquer anúncio para as melhores virem primeiro, role até onde quiser e clique em <b>Trazer para a Forja</b>. } Todos são calculados de uma vez e aparecem aqui.</span>@if (loja.aj().mercadoEm === 'navegador') { <button class="bt" (click)="copiado()">Já copiei</button> }</div> }
        @if (todas() && guardadas().length) { <p class="aux">As armas do conjunto que {{ loja.skill() ? 'esta habilidade' : 'o seu ataque' }} não usa ficam de fora. Para vê-las, escolha a arma em Peça.</p> }
        <f-resultados [lugares]="lugares()" />
        <details class="mao"><summary>Trazer uma peça à mão</summary>
          <div class="fila cola"><textarea #t rows="2" spellcheck="false" placeholder="Cole aqui a página de anúncios, um anúncio ou uma peça copiada no jogo" aria-label="Texto da peça ou dos anúncios" (paste)="cola(t)"></textarea><button class="bt" (click)="copiado()">Usar o que copiei</button></div>
          <p class="aux">No jogo, na loja do vendedor ou no baú: ponha o mouse em cima da peça e aperte <b>{{ loja.aj().teclas.comparar || 'a tecla de comparar' }}</b>.</p></details>
        <details class="mao"><summary>De onde vêm as peças e os preços</summary><p class="aux prosa">Peça que derruba uma resistência marcada abaixo do mínimo nunca é recomendada. Únicos: preço médio do poe.ninja{{ loja.e().mercado ? ' na liga ' + loja.e().mercado!.liga : '' }}, calculados com o valor do meio de cada atributo que varia. Raras: a GGG não libera a lista de anúncios para outros programas, então ela só vem quando você manda, um clique por vez.</p></details>
      </section>
      <div class="obra">
          @if (todas()) {
            <section class="quadro largo onde"><header><h2>Onde vale procurar uma rara</h2></header>
              <table class="num zebra"><thead><tr><th>Peça</th><th>O mínimo que já resolve</th><th class="n">Ganho</th><th class="fino"></th></tr></thead><tbody>@for (o of onde(); track o.slot) { <tr><td class="quem">{{ rotulo(o.slot) }}</td><td [class.fraco]="!o.vale">{{ o.vale ? textoDe(o.a) : semVale(o.a) }}</td><td class="n" [class]="tom(o.a.ganho)"><b>{{ o.a.ganho | pct }}</b></td><td class="fino"><button class="leve" (click)="abre(o.slot)">Detalhes</button><button class="bt" [class.prim]="o.vale" [disabled]="!!loja.ocupado()" (click)="procura(o.slot)">Buscar</button></td></tr> } @empty { <tr><td colspan="4" class="fraco">{{ fazendo() ? 'Calculando.' : 'Nenhuma peça para comparar.' }}</td></tr> }</tbody></table>
              <p class="aux">Cada linha é uma rara montada e calculada inteira nesta build, com o menor valor do melhor tier que o seu nível permite. Quanto menos atributos, mais fácil de achar e mais barata.</p></section>
          } @else {
          @if (atual(); as p) { <section class="quadro uso"><header><h2>Em uso</h2></header><f-item [peca]="p" />
            @if (minhas(); as l) { @if (l.length) { <div class="mantem" role="group" aria-label="O que a peça nova precisa manter"><div class="fila"><b class="cresce">Manter na peça nova</b>@if (podem().length > 1) { <button class="leve" (click)="mantemTudo()">{{ mantidas().length === podem().length ? 'Não manter nada' : 'Manter tudo' }}</button> }</div>
              @for (x of l; track $index) { <label class="lin" [class.fraco]="!x.id" [title]="x.id ? '' : 'O site não tem um filtro só para esta linha'"><input type="checkbox" [disabled]="!x.id" [checked]="mantidas().includes(x.id)" (change)="mantemEsta(x.id)"><span>{{ x.pt }}</span></label> }
              <p class="aux">A busca só traz peças que também tenham o que você marcar, com qualquer valor. Quanto mais linhas, menos anúncios. As runas ficam de fora: você põe as suas na peça nova.</p></div> } }</section> }
          <section class="quadro acha">
            <header><h2>O que a rara precisa ter</h2></header>
            @if (alvo(); as a) {
              @if (a.ganho >= ganhoMin() && !troca(a) && !a.c.op[0].veredito.quebra.length) { <p>Com estes atributos ela já dá <b class="ganho num">{{ a.ganho | pct }}</b>. {{ vai(a) }}</p>
                <ul class="pecas">@for (x of a.linhas; track $index) { <li>{{ x.pt || x.t }}</li> }</ul>@if (a.resist.length) { <p class="aux">A resistência é o que ela precisa trazer para nenhuma marcada cair abaixo do mínimo. A pesquisa no site já exige isso.</p> }@for (q of a.c.op[0].veredito.alertas; track q) { <p class="alerta">{{ q }}</p> } }
              @else { <p class="faixa">Não vale procurar rara aqui. {{ semVale(a) }}. O resultado seria {{ a.ganho | pct }}.</p> }
            } @else if (!fazendo()) { <p class="fraco">{{ loja.conta() ? 'Nenhum atributo desta peça melhora o objetivo escolhido.' : 'Sem conta nesta build.' }}</p> }
            <p class="aux">A busca abre {{ loja.aj().mercadoEm === 'janela' ? 'numa janela da Forja' : 'no navegador' }} só as peças que devem ganhar {{ ganhoMin() }}% ou mais da sua.{{ exige().size ? ' Atributos obrigatórios: ' + exige().size + '.' : '' }}{{ mantidas().length ? ' Linhas mantidas da sua: ' + mantidas().length + '.' : '' }}@if (loja.aj().mercadoEm === 'janela') { O site só mostra os anúncios para quem entrou na conta. <button class="leve entra" title="A senha é digitada no site, e a Forja não a vê" (click)="loja.tenta('mercado.entra', null)">Entrar na conta</button> }</p>
            <details [open]="!loja.simples()"><summary>Quanto rende cada atributo</summary>
            @if (vista(); as l) {
              <table class="num zebra"><thead><tr><th fOrd="nome" [ordem]="ordemR">Atributo num valor médio do nível {{ nivel() }}</th><th fOrd="ganho" [ordem]="ordemR" [numero]="true">Ganho</th>@for (m of colunas(); track m.id) { <th [fOrd]="m.id" [ordem]="ordemR" [numero]="true">{{ curtoDe(m.id) }}</th> }<th class="fino">Na busca</th></tr></thead><tbody>@for (r of ordemR.poe(l).slice(0, tudo() ? 200 : 10); track $index) { <tr><td>{{ r.pt || r.t }}@if (!loja.simples() && resto(r.v); as x) { <div class="aux">{{ x }}</div> }</td><td class="n" [class]="tom(ganho(r.v))"><b>{{ ganho(r.v) | pct }}</b></td>@for (m of colunas(); track m.id) { <td class="n" [class]="tom(r.v[m.id] ?? 0)">{{ mostra(m.id, r.v) }}</td> }
                <td class="fino">@if (r.ids.length === 1) { <select class="papel" [class.ouro]="papel(r) === 'exige'" [attr.aria-label]="'Na busca: ' + (r.pt || r.t)" (change)="marca(r, $any($event.target).value)"><option value="conta" [selected]="papel(r) === 'conta'">{{ ganho(r.v) > 0.1 ? 'conta pontos' : 'não rende' }}</option><option value="exige" [selected]="papel(r) === 'exige'">obrigatório</option><option value="fora" [selected]="papel(r) === 'fora'">ignorar</option></select> } @else { <span class="aux" title="O site não tem um filtro só para este atributo">sem filtro</span> }</td></tr> } @empty { <tr><td colspan="8" class="fraco">Nenhum atributo desta peça melhora o objetivo escolhido.{{ aberto().startsWith('Weapon') ? ' Se a habilidade usa o outro conjunto de armas, escolha a arma dele.' : '' }}</td></tr> }</tbody></table>
              @if (l.length > 10) { <button class="leve" (click)="tudo.set(!tudo())">{{ tudo() ? 'Mostrar só os primeiros' : 'Mostrar os ' + l.length }}</button> }
            } @else { <p class="fraco conta" role="status">{{ fazendo() ? 'Testando cada atributo possível nesta build, um por um.' : 'Sem conta nesta build.' }}</p> }</details>
          </section> }
          @if (!loja.simples()) { <section class="quadro largo"><header><h2>Ganhos fora das peças</h2><button class="bt" [disabled]="!!loja.ocupado()" (click)="passos()"><f-icone n="calcula" [t]="14" />Calcular</button></header>
            @if (proximos(); as l) { <table class="num zebra"><thead><tr><th>Aumento</th><th class="n">Ganho</th>@for (m of colunas(); track m.id) { <th class="n">{{ curtoDe(m.id) }}</th> }</tr></thead><tbody>@for (x of l; track $index) { <tr><td>{{ x.pt || x.t }}</td><td class="n" [class]="tom(ganho(x.v))"><b>{{ ganho(x.v) | pct }}</b></td>@for (m of colunas(); track m.id) { <td class="n" [class]="tom(x.v[m.id] ?? 0)">{{ mostra(m.id, x.v) }}</td> }</tr> } @empty { <tr><td class="fraco">Nenhum destes aumentos melhora o objetivo escolhido.</td></tr> }</tbody></table> } @else { <p class="fraco">Quanto renderia um pouco mais de cada coisa: nível de habilidade, tipos de dano, velocidade, vida, defesas e atributos.</p> }</section> }
      </div>
    } @else { <f-falta /> }</div>`,
  styles: `.mantem { display: grid; gap: 4px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--linha); b { color: var(--titulo); font-weight: 600; } .lin { align-items: flex-start; } } .obra { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); align-items: start; } .largo { grid-column: 1 / -1; } .uso { order: 1; } @container (min-width: 1000px) { .obra { grid-template-columns: 340px minmax(0, 1fr); } .uso { order: 0; } }
    .alvo { display: flex; align-items: center; gap: 20px; padding: 10px 24px 10px 12px; h2 { font-size: 20px; font-weight: 700; line-height: 1.25; &.UNIQUE { color: var(--unico); } &.RARE { color: var(--raro); } &.MAGIC { color: var(--magico); } } } .diz { flex: 1; min-width: 0; p { color: var(--texto-2); font-size: 15px; } }
    .dps { display: grid; padding-left: 28px; border-left: 1px solid var(--linha-3); min-width: 190px; strong { font-size: 30px; font-weight: 700; line-height: 1.15; color: var(--titulo); } } @container (max-width: 640px) { .alvo { gap: 12px; padding-right: 12px; } .dps { min-width: 0; padding-left: 12px; strong { font-size: 22px; } } }
    .compra { display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); } .pede { display: grid; gap: 10px 12px; align-items: end; grid-template-columns: repeat(2, minmax(0, 1fr)); > * { min-width: 0; } .escolhe, .busca, input, ::ng-deep select, ::ng-deep .abre { min-height: 38px; } .teto .fila { flex-wrap: nowrap; input { width: 96px; flex: none; } f-escolhe-moeda { flex: 1; } } }
    @container (min-width: 900px) { .pede { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr) minmax(250px, 1.2fr) minmax(200px, 1fr); } } .busca { font-size: 15px; }
    .escolhe { display: flex; align-items: center; width: 100%; padding: 3px 28px 3px 11px; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--campo) var(--seta) right 9px center no-repeat; color: var(--texto); font-size: 14px; text-align: left; &:hover { border-color: var(--linha-3); } }
    .espacos { margin: 4px 0; padding: 5px; color: var(--texto); position-area: bottom span-right; position-try-fallbacks: flip-block; width: max(anchor-size(width), 290px); max-height: min(560px, 60vh); overflow: auto; &:popover-open { display: grid; gap: 1px; } button { display: flex; align-items: center; gap: 11px; min-width: 0; padding: 4px 10px 4px 5px; border: 0; border-radius: 6px; background: none; text-align: left; color: var(--fraco); &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); box-shadow: inset 0 0 0 1px var(--borda-ouro); } > span { display: grid; min-width: 0; line-height: 1.25; } small { font-size: 11.5px; } b { font-weight: 500; font-size: 14px; &:not([class*='U'], [class*='R'], [class*='M']) { color: var(--titulo); } } } } .tudo { width: 36px; height: 36px; display: grid !important; place-items: center; flex: none; color: var(--ouro); }
    .filtros { border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-2); > summary { display: flex; align-items: center; gap: 12px; padding: 7px 12px; list-style: none; cursor: pointer; border-radius: var(--raio); b { font-weight: 500; color: var(--destaque); white-space: nowrap; } .aux { min-width: 0; } &::before { content: ''; width: 7px; height: 7px; margin: 0 2px; border: solid var(--ouro); border-width: 0 1.5px 1.5px 0; transform: rotate(-45deg); flex: none; } &:hover { background: rgb(255 255 255 / .03); } } &[open] > summary::before { transform: rotate(45deg); } }
    .dentro { display: grid; gap: 10px; padding: 6px 14px 12px; } .mais { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: end; input[type='number'] { width: 112px; } .min { width: 72px !important; } .lin { min-height: 32px; } }
    .resist { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; b { font-weight: 500; color: var(--texto-2); } .fila { gap: 6px; flex-wrap: nowrap; } input[type='number'] { width: 58px; min-height: 28px; } } .papel { min-height: 26px; padding: 0 26px 0 8px; font-size: 12.5px; width: 124px; color: var(--fraco); } .conta { padding: 14px 0; } .acha details { margin-top: 12px; } summary { cursor: pointer; color: var(--fraco); padding: 4px 0; &:hover { color: var(--texto); } } .cola { margin: 8px 0 6px; align-items: stretch; textarea { flex: 1; min-width: 240px; } } .pecas { margin: 6px 0; padding-left: 18px; list-style: disc; color: var(--explicito); }
    .quem { min-width: 130px; } textarea { min-height: 52px; } .entra { padding: 0 4px; color: var(--ouro-claro); }
    .anda { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; > span { min-width: 220px; } progress { flex: 1; min-width: 120px; } }`,
})
export class Melhorar {
  protected readonly loja = inject(Loja);
  readonly slot = input('');
  protected readonly rotulo = rotulo; protected readonly tom = tom; protected readonly entre = entre;
  protected readonly moedas: [Moeda, string][] = [['divine', 'Divine Orb'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb']];
  protected readonly m = inject(Melhoria);
  protected readonly f = this.m.filtros;
  protected readonly lugar = computed(() => this.m.lugar(this.aberto()));
  protected readonly nivel = computed(() => this.loja.nivel());
  /** filtros e pesos abertos: cada um lembra só enquanto a tela está aberta */
  protected readonly filtra = signal(false); protected readonly pesos = signal(false);
  protected readonly principal = computed(() => { const c = this.loja.conta(); return c ? principalDe(this.loja.objetivo(), c) : null; });
  protected readonly gema = computed(() => { const s = this.loja.skill(); return s ? { nome: s.gema || s.nome, suporte: false } : null; });
  protected readonly ficha = computed(() => { const p = this.atual(); return [rotulo(this.aberto()), p && p.basePt !== p.nomePt ? p.basePt : '', p?.ilvl ? `item nível ${p.ilvl}` : p?.nivelReq ? `pede nível ${p.nivelReq}` : ''].filter(Boolean).join(', '); });
  /** Fechados, os filtros continuam dizendo o que está valendo. */
  protected readonly resumoFiltros = computed(() => {
    const l = this.resist().filter((r) => r.min != null), por = [...new Set(l.map((r) => r.min))], n = this.exige().size;
    return [`ganho de ${this.f().ganho}% ou mais`, !l.length ? 'nenhuma resistência protegida' : 'resistências: ' + por.map((v) => `${l.filter((r) => r.min === v).map((r) => r.nome.toLowerCase()).join(', ')} em ${v}% ou mais`).join('; '), !this.todas() && n ? `${n} ${n === 1 ? 'atributo obrigatório' : 'atributos obrigatórios'}` : ''].filter(Boolean).join('; ');
  });
  protected readonly nivelMax = linkedSignal(() => this.nivel());
  protected readonly ordemR = new Ordem<Rende>({ nome: (r) => r.pt || r.t, ganho: (r) => this.ganho(r.v), ...Object.fromEntries(MEDIDAS.map((m) => [m.id, (r: Rende) => r.v[m.id] ?? 0])) }, 'ganho');
  protected ganho(v: Medidas): number { return pontos(v, this.loja.objetivo()); }
  /** Uma medida só já é o próprio ganho. No modo avançado, dano e EHP aparecem sempre. */
  protected readonly colunas = computed(() => { const l = medidasDe(this.loja.objetivo()), so = l.length > 1 ? l.slice(0, 4) : []; return [...so, ...(this.loja.simples() ? [] : (['dps', 'ehp'] as Medida[]).filter((id) => !l.some((m) => m.id === id)).map(medida))].slice(0, 5); });
  protected curtoDe(id: Medida): string { return CURTO[id] ?? medida(id).nome; }
  protected mostra(id: Medida, v: Medidas): string { const x = v[id] ?? 0; return Math.abs(x) < 0.05 ? '' : medida(id).escala === 'pontos' ? sinal(x) : pct(x); }
  /** As outras coisas que o atributo muda, além das colunas. */
  protected resto(v: Medidas): string { const c = new Set<string>(this.colunas().map((m) => m.id)); return (Object.entries(v) as [Medida, number][]).filter(([k, x]) => !c.has(k) && Math.abs(x) >= 0.05 && k !== 'outras').sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4).map(([k, x]) => `${CURTO[k] ?? medida(k).nome} ${medida(k).escala === 'pontos' ? sinal(x) : pct(x)}`).join(', '); }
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
  private readonly rende = signal<{ chave: string; l: Rende[] } | null>(null);
  private readonly chave = computed(() => [this.loja.e().perfil?.id, this.aberto(), this.loja.conta()?.dps ?? 0, this.loja.conta()?.ficha['Life'] ?? 0, this.loja.conta()?.ficha['TotalEHP'] ?? 0].join());
  /** o dano das outras habilidades só é medido quando o objetivo pede */
  private readonly chaveR = computed(() => `${this.chave()},${!!this.loja.objetivo().pesos.outras},${this.loja.objetivo().pesos.ambush ? this.loja.conta()?.ambush?.total ?? 0 : ''}`);
  protected readonly lista = computed(() => (this.rende()?.chave === this.chaveR() ? this.rende()!.l : null));
  /** No modo simples só entra o que ajuda o objetivo; no avançado, tudo que mexe em alguma conta. */
  protected readonly vista = computed(() => { const l = this.lista(); return l && this.loja.simples() ? l.filter((r) => this.ganho(r.v) > 0.05) : l; });
  protected readonly exige = computed(() => new Set(this.lugar().exige));
  protected readonly fora = computed(() => new Set(this.lugar().fora));
  protected readonly ganhoMin = computed(() => this.f().ganho);
  protected readonly todas = linkedSignal(() => !this.slot());
  protected readonly alvo = computed(() => { const f = this.m.feitas()[this.aberto()]; return f?.chave === this.chaveDe(this.aberto()) ? f.alvo : null; });
  /** Armas do conjunto que a habilidade não usa: só entram na conta quando a pessoa escolhe uma delas. */
  protected readonly guardadas = computed(() => this.usados().map((x) => x.slot).filter((s) => reserva(s, this.loja.conta()?.conjunto)));
  protected readonly lugares = computed(() => (this.todas() ? this.usados().map((x) => x.slot).filter((s) => !this.guardadas().includes(s)) : [this.aberto()]), { equal: (a, b) => a.join() === b.join() });
  /** Abriu a pesquisa e ainda não trouxe nada de lá. */
  protected readonly esperando = computed(() => { const p = this.m.pesquisa(), b = this.m.busca(); return !!p && this.lugares().includes(p.slot) && !b.itens.some((x) => x.slot === p.slot) && b.etapa !== 'lendo' && b.etapa !== 'calculando'; });
  protected readonly ajudam = computed(() => { const l = this.lugares(); return this.m.todos().filter((k) => !k.media && l.includes(k.slot) && k.ganho > 0.05 && !k.c.op[0].veredito.quebra.length && !k.troca).length; });
  protected readonly balanco = computed(() => {
    const b = this.m.busca(), l = this.lugares(), n = this.m.todos().filter((k) => !k.media && l.includes(k.slot)).length, a = this.ajudam();
    return `${b.etapa === 'parada' ? `Você parou em ${b.feitos} de ${b.achados}. ` : ''}${num(n)} ${n === 1 ? 'anúncio calculado' : 'anúncios calculados'} na sua build${n ? `, ${a === 0 ? 'e nenhum melhora' : a === 1 ? '1 melhora' : `${num(a)} melhoram`}` : ''}.${b.repetidos ? ` ${b.repetidos === 1 ? '1 repetido' : `${num(b.repetidos)} repetidos`} não ${b.repetidos === 1 ? 'entrou' : 'entraram'} de novo.` : ''}`;
  });
  private readonly falta = computed(() => this.lugares().filter((x) => this.m.feitas()[x]?.chave !== this.chaveDe(x)));
  protected readonly tudo = signal(false);
  /** O caos começa no que a build já tem: quase nenhuma chega aos 75% dele, e o que se quer é não perder. */
  protected readonly resist = computed(() => { const f = this.loja.conta()?.ficha ?? {}, m = this.m.resist(); return RESISTENCIAS.map(([k, , id]) => { const tem = Math.round(f[k] ?? 0); return { id, nome: { fire: 'Fogo', cold: 'Frio', lightning: 'Raio', chaos: 'Caos' }[id], tem, min: m[id], sugere: id === 'chaos' ? Math.min(75, tem) : this.loja.aj().regua.res_min }; }); });
  protected readonly pedeResist = computed(() => {
    const a = this.alvo(); if (this.todas() || !a) return '';
    if (a.resist.length) return `Para isso, a pesquisa no site já exige que a peça nova tenha: ${a.resist.map((r) => `${r.nome} ${r.min}%`).join(', ')}.`;
    return Object.values(this.m.resist()).some((x) => x != null) ? 'As outras peças já seguram estes mínimos, então a pesquisa não precisa exigir resistência.' : '';
  });
  private readonly medidos = signal<{ de: string; l: Efeito[] } | null>(null);
  /** de que conta são os ganhos fora das peças */
  private readonly deConta = computed(() => { const c = this.loja.conta(); return JSON.stringify([this.loja.e().perfil?.id, c?.skill, c?.dps, c?.ficha['Life'], c?.ficha['TotalEHP'], this.loja.objetivo().pesos.ambush ? c?.ambush?.total ?? 0 : null]); });
  protected troca(a: Alvo): string { return this.m.troca(a.c); }
  /** Quanto menos atributos bons ela pede, mais fácil é achar. */
  protected readonly onde = computed(() => this.lugares().flatMap((slot) => { const f = this.m.feitas()[slot]; return f?.alvo && f.chave === this.chaveDe(slot) ? [{ slot, a: f.alvo, vale: f.alvo.ganho >= this.ganhoMin() && !f.alvo.c.op[0].veredito.quebra.length && !this.troca(f.alvo) }] : []; }).sort((a, b) => Number(b.vale) - Number(a.vale) || (a.vale ? a.a.linhas.length - b.a.linhas.length : 0) || b.a.ganho - a.a.ganho));
  protected textoDe(a: Alvo): string { return a.linhas.map((x) => x.pt || x.t).join(', '); }
  protected vai(a: Alvo): string { const [x, y] = [a.c.antes, a.c.op[0].novo], e = (c: typeof x) => c.ficha['TotalEHP'] ?? 0, d = (t: string, p: number, q: number) => (num(p) === num(q) ? `${t} igual` : `${t} de ${num(p)} para ${num(q)}`); return `${d('DPS no jogo', dpsDe(x), dpsDe(y))}, ${d('EHP', e(x), e(y))}.`; }
  protected semVale(a: Alvo): string { const t = this.troca(a); return a.c.op[0].veredito.quebra[0] ?? (a.ganho <= 0 ? `Nem com ${a.linhas.length} atributos no melhor tier: a sua já é melhor` : t && a.ganho >= this.ganhoMin() ? `Só trocando: ${t}` : `Com ${a.linhas.length} atributos no melhor tier, ainda não chega a ${this.ganhoMin()}%`); }
  protected readonly situacao = computed(() => {
    const l = this.lugares(), f = l.map((x) => this.m.feitas()[x]).filter((x) => !!x), falta = this.falta().length, soma = (k: 'testados' | 'quebram' | 'resist' | 'semPreco') => f.reduce((s, x) => s + x[k], 0), t = soma('testados');
    if (!this.loja.conta()) return this.loja.e().calculando || 'Sem conta nesta build.';
    if (falta) return l.length > 1 ? `Calculando na sua build: ${l.length - falta + 1} de ${l.length}, ${rotulo(this.falta()[0])}.` : 'Calculando os únicos à venda na sua build.';
    const e = f.find((x) => x.erro)?.erro; if (e) return e;
    const us = l.flatMap((x) => this.m.unicos()[x] ?? []), tr = us.filter((k) => this.m.troca(k.c)).length, n = us.length - tr, q = soma('quebram'), z = soma('resist'), s = soma('semPreco');
    return `${num(t)} ${l.length > 1 ? 'trocas por únicos calculadas' : 'únicos calculados'} na sua build, ${n === 0 ? 'e nenhum melhora' + (this.f().teto ? ' por esse preço' : '') : n === 1 ? '1 melhora' : num(n) + ' melhoram'}.${tr ? ` ${tr === 1 ? '1 só melhora' : num(tr) + ' só melhoram'} um lado e ${tr === 1 ? 'piora' : 'pioram'} o outro.` : ''}${q ? ` Fora da lista: ${num(q)} que dariam ganho mas deixam algo sem funcionar, como falta de atributo.` : ''}${z ? ` ${num(z)} ${z === 1 ? 'daria ganho, mas derruba' : 'dariam ganho, mas derrubam'} uma resistência abaixo do mínimo.` : ''}${s ? ` ${num(s)} sem preço na liga.` : ''}`;
  });
  protected readonly fazendo = signal(false);
  private vivo = true;
  /** As escolhas que mudam o resultado de um lugar. */
  private chaveDe(slot: string): string { const c = this.loja.conta(); return JSON.stringify([this.loja.e().perfil?.id, slot, c?.dps, c?.ambush?.total, c?.ficha['Life'], c?.ficha['TotalEHP'], this.loja.objetivo(), this.m.resist(), this.nivelMax(), this.f().teto, this.f().moeda, this.f().ganho, this.m.lugar(slot).exige, this.m.lugar(slot).fora, this.m.mantem(slot)]); }
  /** Abriu a tela, a conta começa sozinha. Se uma escolha muda no meio, a última vale. */
  constructor() {
    inject(DestroyRef).onDestroy(() => { this.vivo = false; });
    effect(() => { const chave = this.chaveM(), slot = this.aberto(); if (chave) untracked(() => void this.loja.pede('melhora.minhas', { slot }).then((l) => this.lidas.set({ chave, l })).catch(() => undefined)); });
    // a build mudou: com a tela aberta, os anúncios são calculados de novo sozinhos
    effect(() => { const b = this.m.busca(); if (b.velhos && b.etapa !== 'lendo' && b.etapa !== 'calculando' && b.etapa !== 'parada' && this.loja.conta() && !this.loja.e().calculando) untracked(() => void this.loja.tenta('melhora.refaz', null)); });
    effect(() => { if (this.loja.conta() && !this.loja.e().calculando && (this.falta().length || (!this.todas() && !this.lista()))) untracked(() => void this.calcula()); });
  }
  private tentou = '';
  protected async calcula(): Promise<void> {
    if (this.fazendo()) return;
    this.fazendo.set(true);
    try {
      while (this.vivo && this.loja.conta() && !this.loja.e().calculando) {
        const chaveR = this.chaveR();
        if (!this.todas() && !this.lista() && this.tentou !== chaveR) {
          this.tentou = chaveR;
          const l = await this.loja.tenta('melhora.rende', { slot: this.aberto(), nivel: this.nivel() });
          if (l) this.rende.set({ chave: chaveR, l });
          continue;
        }
        const slot = this.falta()[0];
        if (!slot) break;
        await this.mede(slot);
      }
    } finally { this.fazendo.set(false); }
  }
  private async mede(slot: string): Promise<void> {
    const chave = this.chaveDe(slot), nivel = this.nivelMax(), { teto, moeda, ganho } = this.f(), { exige, fora } = this.m.lugar(slot);
    let erro = '';
    const alvo = await this.loja.pede('melhora.alvo', { slot, nivel, ganho, exige, fora }).catch((e: Error) => { erro = e.message; return null; });
    if (this.chaveDe(slot) !== chave) return;
    const r = await this.loja.pede('melhora.compras', { slot, teto, moeda, nivel }).catch((e: Error) => { erro = e.message; return null; });
    if (this.chaveDe(slot) !== chave) return;
    this.m.unicos.update((u) => ({ ...u, [slot]: r?.itens ?? [] }));
    this.m.feitas.update((f) => ({ ...f, [slot]: { chave, testados: r?.testados ?? 0, quebram: r?.quebram ?? 0, resist: r?.resist ?? 0, semPreco: r?.semPreco ?? 0, erro, alvo: alvo ?? null } }));
  }
  protected readonly errou = computed(() => this.lugares().some((x) => this.m.feitas()[x]?.erro));
  protected denovo(): void { this.m.feitas.update((f) => Object.fromEntries(Object.entries(f).filter(([, x]) => !x.erro))); }
  protected abre(slot: string): void { this.aberto.set(slot); this.todas.set(false); }
  protected papel(r: Rende): 'conta' | 'exige' | 'fora' { return this.exige().has(r.ids[0]) ? 'exige' : this.fora().has(r.ids[0]) ? 'fora' : 'conta'; }
  protected async passos(): Promise<void> { const de = this.deConta(), l = await this.loja.tenta('melhora.passos', null, 'Calculando'); if (l) this.medidos.set({ de, l }); }
  protected readonly proximos = computed(() => (this.medidos()?.de === this.deConta() ? this.medidos()!.l : null)?.map((x) => ({ x, p: this.ganho(x.v) })).filter((y) => y.p > 0.05).sort((a, b) => b.p - a.p).slice(0, 14).map((y) => y.x) ?? null);
  protected marca(r: Rende, como: 'conta' | 'exige' | 'fora'): void {
    const id = r.ids[0], sem = (l: string[]) => l.filter((x) => x !== id), l = this.lugar();
    this.m.mudaLugar(this.aberto(), { exige: como === 'exige' ? [...sem(l.exige), id].slice(-12) : sem(l.exige), fora: como === 'fora' ? [...sem(l.fora), id].slice(-80) : sem(l.fora) });
  }
  protected async procura(slot: string): Promise<void> {
    const categoria = this.loja.resumo()?.pecas[slot]?.categoria, l = this.m.lugar(slot), f = this.f();
    if (!categoria) return this.loja.diz('O site não tem uma categoria para esta peça.', 'perda');
    const r = await this.loja.tenta('melhora.busca', { slot, categoria, teto: f.teto, moeda: f.moeda, nivel: this.nivelMax(), objetivo: this.loja.objetivo(), liga: this.loja.e().mercado?.liga ?? (this.loja.aj().liga || 'Standard'), ilvl_min: l.ilvl, sem_corrompido: l.semCorrompido, exige: l.exige, fora: l.fora, ganho: f.ganho }, 'Preparando a pesquisa');
    if (!r) return;
    this.m.pesquisa.set({ slot, link: r.link });
    if (this.todas()) this.abre(slot);
    await this.loja.tenta('mercado.abre', { url: r.link, para: 'melhorar', slot });
  }
  /** Em "Todas as peças", cada uma vai para o lugar em que mais melhora. */
  protected async copiado(): Promise<void> { const r = await this.loja.tenta('item.copiado', null); if (r === '') this.loja.diz('Não há anúncio nem peça na área de transferência. Copie com Ctrl+C e tente de novo.', 'perda'); else if (typeof r === 'string') await this.m.traz(r, this.todas() ? '' : this.aberto()); }
  protected cola(t: HTMLTextAreaElement): void { setTimeout(() => { const x = t.value; t.value = ''; if (x.trim()) void this.m.traz(x, this.todas() ? '' : this.aberto()); }); }
}
