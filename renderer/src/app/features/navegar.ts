import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CERTA, ESTADOS, MECANICAS, mecanicasDe, type Correcao, type EstadoNo, type Mecanica, type Pedido } from '../../../../shared/atlas-rota';
import { CLASSES, TIPO_FONTE, VISOES, type Visao } from '../../../../shared/estrategias';
import type { Rota } from '../../../../shared/navegador';
import { LojaNav } from '../core/nav';
import { quando } from '../core/formato';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { Abrindo } from '../shared/abrindo';
import { AtlasInteiro } from '../shared/atlas-inteiro';
import { Icone } from '../shared/icone';
import { ObjetivoNav } from '../shared/objetivo-nav';
import { RotaAtlas } from '../shared/rota-atlas';

/** A última leitura do Atlas, parada: objetivo, rota, motivos, outras rotas e correções. Nada aqui muda o jogo. */
@Component({
  selector: 'f-navegar', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Abrindo, AtlasInteiro, Icone, ObjetivoNav, RotaAtlas, RouterLink],
  template: `<div class="pag"><div class="topo"><div><h1>Navegação do Atlas</h1><p>A Forja lê o Atlas pela tela, junta as leituras e mostra por quais mapas ir.</p></div>
      <div class="fila"><button class="bt" [disabled]="lendo()" (click)="le('copiada')">Usar print copiado</button><button class="bt" [disabled]="lendo()" (click)="le('arquivo')">Abrir imagem</button>@if (l()) { <button class="bt" (click)="loja.tenta('atlas.esquece', null)" title="Apaga as leituras deste personagem nesta liga e começa de novo">Apagar as leituras</button> }</div></div>
    @if (!nav.base()) { <f-abrindo [erro]="nav.falhou()" (denovo)="nav.traz()">Abrindo as estratégias…</f-abrindo> } @else {
    <f-objetivo-nav (mudou)="olha.set(null)" />
    @if (lendo()) { <div class="faixa"><i class="gira"></i><span>Procurando os mapas e as linhas na imagem…</span></div> }
    <div class="duas" [class.sem]="!d()">
      <div class="pilha">
      @if (d(); as d) {
        <section class="quadro mapa"><div class="fila"><div class="grupo" role="group" aria-label="O que mostrar"><button [attr.aria-pressed]="!inteiro()" (click)="ve.set('foto')">Última tela</button><button [attr.aria-pressed]="inteiro()" (click)="ve.set('mapa')">Mapa junto</button></div><span class="aux">{{ juntas() }}</span></div>
          @if (d.l.solta) { <p class="alerta">Esta tela não encaixou nas leituras anteriores, e a rota usa só ela. Leia de novo com parte da região anterior à vista e o mesmo zoom.</p> }
          @if (inteiro()) { <f-atlas-inteiro [chao]="d.chao" [plano]="d.inteiro" [lugar]="d.l.lugar" [outra]="comparadaChao()" [sel]="sel()" (escolhe)="sel.set($event)" /> } @else { <div class="tela" [style.aspect-ratio]="d.foto.l + ' / ' + d.foto.a">@if (img(); as u) { <img [src]="u" alt="Imagem do Atlas" draggable="false"> }
            <f-rota-atlas [foto]="d.foto" [plano]="d.p" [inteira]="true" [vezes]="1.45" [outra]="comparada()" [tudo]="tudo()" [clica]="true" [sel]="sel()" [fora]="d.fora" [ang]="d.lado?.ang ?? null" (escolhe)="sel.set($event)" /></div> }
          <p class="aux">Lido {{ quando(d.l.quando * 1000) }}. {{ inteiro() ? 'O mapa junto guarda só posições, estados e mecânicas.' : img() ? 'A imagem fica só na memória e é apagada em 15 minutos.' : 'A imagem já foi apagada; ficaram só as posições.' }} Clique em um mapa para ir até ele ou corrigir a leitura.</p></section>
        @if (d.p.outras.length) { <section class="quadro"><header><h2>Comparar rotas</h2></header><div class="rola"><table><thead><tr><th>Rota</th><th class="n">Mapas</th><th class="n">Alvos</th><th class="n">Com risco</th><th class="n">Ícones dourados</th><th>No caminho</th><th></th></tr></thead><tbody>
            <tr class="esta"><td><b>Recomendada</b><small>{{ prioridade() }}</small></td><td class="n">{{ d.p.rota.conta.mapas }}</td><td class="n">{{ d.p.rota.conta.alvos }}</td><td class="n">{{ d.p.rota.conta.risco }}</td><td class="n">{{ d.p.rota.conta.ouro }}</td><td>{{ traz(d.p.rota) }}</td><td></td></tr>
            @for (o of d.p.outras; track o.id) { <tr><td><b>{{ o.nome }}</b><small>{{ maiuscula(o.muda) }}</small></td><td class="n">{{ o.rota.conta.mapas }}</td><td class="n">{{ o.rota.conta.alvos }}</td><td class="n">{{ o.rota.conta.risco }}</td><td class="n">{{ o.rota.conta.ouro }}</td><td>{{ traz(o.rota) }}</td><td><div class="fila"><button class="bt" [attr.aria-pressed]="olha() === o.id" (click)="olha.set(olha() === o.id ? null : o.id)">Ver na imagem</button><button class="bt" (click)="olha.set(null); nav.muda({ prioridade: o.id })">Usar esta</button></div></td></tr> }</tbody></table></div>
            <p class="aux">Alvo é o mapa que o objetivo procura. Com risco: chefe ou área corrompida. A rota comparada aparece tracejada na imagem.</p></section> }
        @if (d.p.guardados.length) { <section class="quadro"><header><h2>O que vale deixar para depois</h2></header><ul class="guarda">@for (g of guardados(); track g.motivo) { <li><b>{{ g.motivo }}</b>@if (g.n > 1) { <span class="aux num">{{ g.n }} mapas</span> }<p class="fraco">{{ g.porque }}</p></li> }</ul></section> }
      } @else if (!lendo()) { <section class="quadro inicio"><h2>Como ler o seu Atlas</h2><ol class="como"><li><b class="num">1</b>No jogo, abra o Atlas no Map Device e deixe na tela a parte que interessa. Feche o bate-papo: ele tapa mapas e confunde a leitura.</li><li><b class="num">2</b>Aperte {{ loja.aj().teclas.atlas || 'a tecla da Navegação do Atlas, que está sem atalho em Ajustes' }}. É uma foto por toque, só da janela do jogo.</li><li><b class="num">3</b>Siga a seta. O desenho some quando você clica ou anda pelo Atlas. Depois de fazer um mapa, leia de novo.</li><li><b class="num">4</b>Para a rota alcançar mais longe, ande com o Atlas e leia de novo, sem mudar o zoom e deixando à vista pelo menos um terço da tela anterior. A Forja junta as leituras.</li></ol>
          <p class="aux">Prefere não ter nada por cima do jogo? Tire um print com Windows + Shift + S e use "Usar print copiado". A leitura é feita no seu PC, e a imagem não é gravada nem enviada.</p></section> }
        <div class="col2">
          @if (progresso().length) { <section class="quadro"><header><h2>Progressão do Atlas</h2><a class="bt" routerLink="/rota">Abrir a Rota do Atlas</a></header><ul class="prog">@for (p of progresso(); track p.id) { <li [class]="p.como"><i [attr.title]="p.diz"></i><div><b>{{ p.nome }}</b><span class="aux">{{ p.diz }}</span>@if (p.como === 'agora') { <p>{{ p.texto }}</p> }</div></li> }</ul><p class="aux">A conclusão vem do registro do jogo ou da sua marca. Entrar num mapa não conta.</p></section> }
          @if (passivas(); as x) { <section class="quadro"><header><h2>Atlas para este objetivo</h2><a class="bt" routerLink="/atlas">Ver passivas recomendadas</a></header>
            @if (x.prox; as n) { <p>Próxima: <b class="ouro">{{ n.nome }}</b>. {{ frase(n.porque) }}</p> }<ul class="pas">@for (a of x.l; track a.nome) { <li [class.tem]="a.tem"><f-icone [n]="a.tem ? 'certo' : 'mais'" [t]="13" />{{ a.nome }}</li> }</ul>
            <p class="aux">{{ x.l.length ? x.tem + ' de ' + x.l.length + ' já pegas, pelo registro do jogo. ' : '' }}A Forja só mostra: quem gasta os pontos é você.</p></section> }
        </div>
      </div>
      <div class="pilha">
        @if (d(); as d) {
          <section class="quadro"><header><h2>Rota</h2></header>
            @if (d.p.rota.passos[0]; as um) { <button class="um" (click)="sel.set(um.no)"><span class="aux">Próximo mapa</span><b>{{ um.motivo }}</b>@if (d.lado; as q) { <span class="aux">Fora da última tela, {{ q.nome }}</span> }</button> }
            <p>{{ d.p.rota.ganho }}</p>
            @for (a of d.p.rota.avisos; track a) { <p class="alerta">{{ a }}</p> }
            @if (d.p.rota.passos.length > 1) { <ol>@for (p of d.p.rota.passos.slice(1); track p.no) { <li [class.alvo]="p.destino"><button class="leve" (click)="sel.set(p.no)"><i></i><b class="num">{{ $index + 2 }}</b><span>{{ p.motivo }}@if (d.fora.has(p.no)) { <small>Fora da última tela</small> }</span></button></li> }</ol> }
            @if (d.l.pedido.destino != null) { <button class="bt" (click)="nav.pede({ destino: null })">Tirar o destino escolhido</button> }</section>
          @if (d.p.rota.ok && (d.p.rota.porque.length || d.p.regras.length)) { <section class="quadro"><header><h2>Por que esta rota?</h2></header><ul class="por">@for (x of d.p.rota.porque; track x) { <li>{{ x }}</li> }</ul>
            @if (d.p.regras.length) { <details><summary>Em que ela se baseia</summary><ul class="fon">@for (r of d.p.regras; track r.id) { <li><p>{{ r.porque }}</p>@for (f of fontes(r.fontes); track f.nome) { <span class="aux">{{ tipoFonte[f.tipo] }}: <button class="leve liga" (click)="loja.tenta('abre', { url: f.url })">{{ f.nome }}</button>, patch {{ f.patch }}</span> }</li> }</ul></details> }</section> }
          @if (no(); as n) { <section class="quadro"><header><h2>Mapa escolhido</h2><button class="bt prim" (click)="nav.pede({ destino: sel() })">Ir até ele</button></header>
              <p>{{ classes[d.p.classes[sel()!]] }}</p><p class="aux">Lido como {{ estados[n.lido.estado].toLowerCase() }}@if (n.lido.nota < 0.75) { , com pouca certeza}. Se estiver errado, corrija: vale só na Forja.</p>
              <div class="grupo" role="group" aria-label="Estado">@for (e of listaEstados; track e) { <button [attr.aria-pressed]="n.agora.estado === e" (click)="muda({ estado: e })">{{ estados[e] }}</button> }</div>
              <label class="lin"><input type="checkbox" [checked]="!!d.l.corr[sel()!]?.evita" (change)="muda({ evita: $any($event.target).checked })">Não passar por este mapa agora</label>
              <div class="mecs">@for (m of mecs; track m[0]) { <button class="bt" [attr.aria-pressed]="n.mec.includes(m[0])" (click)="troca(m[0], n.mec.includes(m[0]))">{{ m[1] }}</button> }</div>
              @if (d.l.corr[sel()!]) { <button class="leve" (click)="desfaz()">Voltar ao que foi lido</button> }</section> }
        }
        @if (nav.dicas().length) { <section class="quadro"><header><h2>Para este objetivo</h2></header><ul class="por">@for (x of nav.dicas(); track x.t) { <li>{{ x.t }}</li> }</ul>@if (guia(); as g) { <button class="bt prim" (click)="inicia(g.id)">{{ g.anda ? 'Continuar o passo a passo' : 'Iniciar estratégia' }}</button> }<p class="aux">Escrito para o patch {{ nav.base()!.patch }}. {{ nav.validade() }}</p></section> }
        <section class="quadro"><header><h2>No jogo</h2></header><div class="grupo" role="group" aria-label="Como a rota aparece">@for (v of visoes; track v[0]) { <button [attr.aria-pressed]="v[0] === nav.vista().visao" (click)="nav.mudaVista({ visao: v[0] })">{{ v[1].nome }}</button> }</div><p class="aux">{{ visao() }}</p>
          @if (nav.vista().visao === 'equilibrada') { <label class="rot">Mapas à frente<select (change)="nav.mudaVista({ frente: $any(+$any($event.target).value) })">@for (n of [3, 4, 5]; track n) { <option [value]="n" [selected]="n === nav.vista().frente">{{ n }}</option> }</select></label> }</section>
        @if (d(); as d) { <section class="quadro"><header><h2>O que foi lido</h2><label class="lin"><input type="checkbox" [checked]="tudo()" (change)="tudo.set($any($event.target).checked)">Mostrar na imagem</label></header>
            <label class="lin"><input type="checkbox" [checked]="nav.vista().junta" (change)="nav.mudaVista({ junta: $any($event.target).checked })">Usar também as leituras anteriores</label>
            <dl><dt>Leituras juntas</dt><dd class="num">{{ d.l.junto.leituras }}</dd><dt>Mapas</dt><dd class="num">{{ d.foto.nos.length }}</dd>@for (e of listaEstados; track e) { <dt>{{ estados[e] }}</dt><dd class="num">{{ conta().por[e] ?? 0 }}</dd> }<dt>Conexões certas</dt><dd class="num">{{ conta().certas }}</dd><dt>Conexões duvidosas</dt><dd class="num">{{ d.foto.arestas.length - conta().certas }}</dd></dl>
            @if (tudo()) { <p class="aux">Linha azul: conexão certa. Vermelha tracejada: duvidosa, só usada quando não há outra e com aviso.</p>
              <details><summary>Diagnóstico</summary><dl><dt>Zoom do Atlas</dt><dd class="num">{{ d.foto.zoom.toFixed(2) }}</dd><dt>Conexões recusadas</dt><dd class="num">{{ d.l.foto.ms['recusadas'] ?? 0 }}</dd>@for (t of tempos; track t[0]) { <dt>{{ t[1] }}</dt><dd class="num">{{ ms(d.l.foto.ms[t[0]]) }}</dd> }</dl></details> }</section> }
      </div></div> }</div>`,
  styles: `.duas { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); } @container (min-width: 980px) { .duas { grid-template-columns: minmax(0, 1fr) 340px; } } .quadro { display: grid; gap: 9px; align-content: start; p { margin: 0; } > header { margin-bottom: 0; } }
    .tela { position: relative; width: 100%; background: var(--campo); border-radius: var(--raio); overflow: hidden; img { width: 100%; height: 100%; display: block; } } .mecs { display: flex; flex-wrap: wrap; gap: 5px; .bt { min-height: 27px; padding: 1px 9px; font-size: 12.5px; } }
    .um { display: grid; gap: 1px; text-align: left; padding: 7px 11px; background: var(--marcado); border: 1px solid var(--borda-ouro); border-radius: var(--raio); b { font-size: 16px; color: var(--ouro-claro); } } ol { display: grid; gap: 1px; .leve { width: 100%; text-align: left; gap: 9px; } b { color: var(--ouro); min-width: 16px; } i { width: 8px; height: 8px; border-radius: 50%; border: 1.5px solid var(--ouro-medio); flex: none; } .alvo i { border-radius: 1px; transform: rotate(45deg); background: var(--ouro); } .alvo span { color: var(--texto); } }
    .como { gap: 8px; li { display: flex; gap: 10px; } } .por { display: grid; gap: 7px; } .fon { display: grid; gap: 9px; margin-top: 8px; li { display: grid; gap: 2px; } .liga { display: inline; padding: 0; color: var(--ouro-claro); } } summary { cursor: pointer; color: var(--texto-2); font-size: 13px; }
    small { display: block; color: var(--fraco); } .rola { overflow-x: auto; } .esta b { color: var(--ouro-claro); } td .fila { flex-wrap: nowrap; justify-content: flex-end; } .guarda { display: grid; gap: 8px; .aux { margin-left: 8px; } }
    .prog { display: grid; li { display: grid; grid-template-columns: 14px 1fr; gap: 11px; padding-bottom: 9px; position: relative; } li:not(:last-child)::before { content: ''; position: absolute; left: 6px; top: 18px; bottom: -4px; width: 1.5px; background: var(--linha-3); } i { width: 13px; height: 13px; margin-top: 4px; border-radius: 50%; border: 1.5px solid var(--linha-3); } .feito i { background: var(--ouro-escuro); border-color: var(--ouro-escuro); } .agora i { border: 4px solid var(--ouro-claro); } .agora b { color: var(--ouro-claro); } .feito b, .falta b { font-weight: 400; } .aux { display: block; } }
    .pas { display: flex; flex-wrap: wrap; gap: 5px 14px; li { display: inline-flex; align-items: center; gap: 6px; } .tem { color: var(--fraco); f-icone { color: var(--ouro); } } } dl { display: grid; grid-template-columns: 1fr auto; gap: 3px 12px; dt { color: var(--fraco); } } .inicio { max-width: 720px; } .grupo { flex-wrap: wrap; }`,
})
export class Navegar {
  protected readonly loja = inject(Loja);
  protected readonly nav = inject(LojaNav);
  private readonly m = inject(LojaMapas);
  private readonly r = inject(Router);
  protected readonly l = this.nav.fa.atlas;
  protected readonly lendo = signal(false); protected readonly tudo = signal(false);
  protected readonly sel = signal<number | null>(null);
  /** a rota que está sendo comparada na imagem */
  protected readonly olha = signal<string | null>(null);
  protected readonly img = signal('');
  protected readonly quando = quando; protected readonly estados = ESTADOS; protected readonly classes = CLASSES; protected readonly tipoFonte = TIPO_FONTE;
  protected readonly listaEstados = Object.keys(ESTADOS) as EstadoNo[];
  protected readonly visoes = Object.entries(VISOES) as [Visao, { nome: string; d: string }][];
  protected readonly mecs = (Object.entries(MECANICAS) as [Mecanica, string][]).filter(([k]) => k !== 'outro');
  protected readonly tempos = [['preparo', 'Preparar a imagem'], ['tracos', 'Achar os traços'], ['mapas', 'Achar os mapas'], ['icones', 'Reconhecer as mecânicas'], ['conexoes', 'Ligar os mapas'], ['total', 'Tempo total']];
  protected readonly d = this.nav.plano;
  protected readonly visao = computed(() => VISOES[this.nav.vista().visao].d);
  protected readonly prioridade = computed(() => ({ equilibrado: 'Equilibrada', rapido: 'Mais rápida', economico: 'Mais econômica', lucrativo: 'Mais oportunidades', seguro: 'Mais segura', progressao: 'Maior progressão' })[this.nav.perfil().prioridade]);
  protected readonly comparada = computed(() => this.d()?.p.outras.find((o) => o.id === this.olha())?.rota ?? null);
  protected readonly comparadaChao = computed(() => this.d()?.inteiro.outras.find((o) => o.id === this.olha())?.rota ?? null);
  /** sem a imagem, o mapa junto diz mais do que posições no escuro */
  protected readonly ve = signal<'foto' | 'mapa' | null>(null);
  protected readonly inteiro = computed(() => (this.ve() ?? (this.img() || this.l()?.imagem ? 'foto' : 'mapa')) === 'mapa');
  protected readonly juntas = computed(() => { const j = this.l()?.junto; return !j ? '' : j.leituras === 1 ? `Uma leitura, ${j.nos.length} mapas. Ande um pouco com o Atlas e leia de novo para juntar.` : `${j.leituras} leituras juntas, ${j.nos.length} mapas.`; });
  protected readonly conta = computed(() => { const d = this.d(), por: Partial<Record<EstadoNo, number>> = {}; for (const n of d?.foto.nos ?? []) por[n.estado] = (por[n.estado] ?? 0) + 1; return { por, certas: d?.foto.arestas.filter((e) => e.nota >= CERTA).length ?? 0 }; });
  protected readonly guardados = computed(() => { const o = new Map<string, { motivo: string; porque: string; n: number }>(); for (const g of this.d()?.p.guardados ?? []) { const x = o.get(g.motivo); if (x) x.n++; else o.set(g.motivo, { motivo: g.motivo, porque: g.porque, n: 1 }); } return [...o.values()]; });
  protected readonly no = computed(() => { const i = this.sel(), d = this.d(); return i == null || !d?.foto.nos[i] ? null : { agora: d.foto.nos[i], lido: d.l.junto.nos[i], mec: mecanicasDe(d.foto.nos[i]) }; });
  /** As paradas da Rota do Atlas em volta de onde a pessoa está: as duas últimas feitas, a atual e as três seguintes. */
  protected readonly progresso = computed(() => {
    const m = this.m.e(), p = m?.rota.paradas ?? [];
    if (this.nav.objetivo()?.grupo !== 'progressao' || !p.length) return [];
    const i = p.findIndex((x) => x.id === m!.rota.proxima), a = i < 0 ? p.length : i;
    return p.slice(Math.max(0, a - 2), a + 4).map((x) => ({ id: x.id, nome: x.pt || x.nome, texto: x.texto, como: x.feita ? 'feito' : x.id === m!.rota.proxima ? 'agora' : 'falta', diz: x.feita ? 'Concluído' : x.id === m!.rota.proxima ? 'Em andamento' : x.tier ? `Por fazer, a partir do T${x.tier}` : 'Por fazer' }));
  });
  /** As passivas que o guia do farm pede ou, na progressão, as próximas da Rota do Atlas. Só nomes que já estão nos guias. */
  protected readonly passivas = computed(() => {
    const o = this.nav.objetivo(), m = this.m.e(), f = o?.farm && this.nav.fa.farms()?.farms.find((x) => x.id === o.farm);
    if (!o || !m) return null;
    const tem = new Set(m.atlas.notaveis), falta = new Set(m.atlas.rumo.map((x) => x.nome));
    if (f) {
      const vistas = new Set<string>(), nucleo = m.atlas.nucleo[f.liga]?.nomes ?? [];
      // da árvore da liga, só as que a Forja sabe dizer se a pessoa tem
      const l = [...f.atlas, ...f.ligaAtlas.filter((a) => falta.has(a.nome) || nucleo.includes(a.nome))].filter((a) => !vistas.has(a.nome) && !!vistas.add(a.nome)).map((a) => ({ nome: a.nome, porque: a.porque, tem: f.atlas.includes(a) ? tem.has(a.nome) : !falta.has(a.nome) }));
      return l.length ? { l, tem: l.filter((a) => a.tem).length, prox: l.find((a) => !a.tem) ?? null } : null;
    }
    const l = m.atlas.rumo.filter((x) => x.lado === 1 && x.aberto).slice(0, 4).map((x) => ({ nome: x.pt || x.nome, porque: x.porque, tem: false }));
    return o.grupo === 'progressao' && l.length ? { l: [], tem: 0, prox: l[0] } : null;
  });
  protected readonly guia = computed(() => { const id = this.nav.objetivo()?.farm; return id && this.nav.fa.passos()?.guias[id] ? { id, anda: this.nav.fa.aqui()?.j.farm === id } : null; });
  private readonly qual = computed(() => { const l = this.l(); return l ? `${l.id}|${l.imagem}` : ''; });
  constructor() {
    // imagem nova a cada leitura; resposta que chega depois de outra leitura é descartada
    effect(() => { const q = this.qual(); untracked(() => { this.sel.set(null); this.olha.set(null); if (!q.endsWith('true')) return this.img.set(''); void this.loja.pede('atlas.imagem', null).then((v) => { if (this.qual() === q) this.img.set(v?.url ?? ''); }, () => undefined); }); });
  }
  protected fontes(l: string[]) { const b = this.nav.base(); return b ? l.map((k) => b.fontes[k]) : []; }
  protected traz(r: Rota): string { return r.conta.mec.filter((x) => x.m !== 'especial').map((x) => `${MECANICAS[x.m]}: ${x.n}`).join(', ') || 'Só mapas comuns'; }
  protected frase(t: string): string { return /[.!?]$/.test(t) ? t : t + '.'; }
  protected maiuscula(t: string): string { return t.charAt(0).toUpperCase() + t.slice(1); }
  protected ms(v?: number): string { return v == null ? '-' : v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s` : `${Math.round(v)} ms`; }
  /** O farm passa a ser o escolhido e o passo a passo dele começa: só por este clique. */
  protected async inicia(farm: string): Promise<void> { const nivel = this.nav.nivel(); if (!this.guia()?.anda) { await this.loja.tenta('ajustes.muda', { farm: { id: farm, nivel } }); await this.loja.tenta('farming.anda', { farm, nivel, o: 'comeca' }); } void this.r.navigateByUrl('/passos'); }
  private manda(pedido: Pedido, corr: Record<number, Correcao>): void { void this.loja.tenta('atlas.ajusta', { pedido, corr }); }
  protected muda(c: Correcao): void { const l = this.l(), i = this.sel(); if (l && i != null) this.manda(l.pedido, { ...l.corr, [i]: { ...l.corr[i], ...c } }); }
  protected troca(m: Mecanica, tem: boolean): void { const c = this.l()?.corr[this.sel() ?? -1] ?? {}, sem = (x?: Mecanica[]) => (x ?? []).filter((y) => y !== m); this.muda(tem ? { poe: sem(c.poe), tira: [...sem(c.tira), m] } : { tira: sem(c.tira), poe: [...sem(c.poe), m] }); }
  protected desfaz(): void { const l = this.l(), i = this.sel(); if (!l || i == null) return; const { [i]: _, ...r } = l.corr; this.manda(l.pedido, r); }
  protected async le(de: 'copiada' | 'arquivo'): Promise<void> { this.lendo.set(true); await this.loja.tenta('atlas.le', { de }, '', (r) => (r ? `${r.mapas} mapas encontrados.` : '')); this.lendo.set(false); }
}
