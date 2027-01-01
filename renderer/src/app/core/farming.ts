import { computed, inject, Injectable, signal } from '@angular/core';
import { aconselha, dicas, faltaSaber, type BuildConselho, type EntradaConselho } from '../../../../shared/conselho-farm';
import { gargalo } from '../../../../shared/farm';
import { andamento, passoDe, velho, type AcaoJornada, type GuiasPassos } from '../../../../shared/jornada';
import type { AcaoFarming, EstadoFarming, GuiasFarm, LeituraAtlas, PedidoSessao } from '../../../../shared/tipos';
import { LojaAgora } from './agora';
import { Loja } from './loja';
import { LojaMapas } from './mapas';

/** Os guias, em que passo a pessoa está e o que a Forja sugere: a mesma conta na tela e no quadro do jogo. */
@Injectable({ providedIn: 'root' })
export class LojaFarming {
  private readonly loja = inject(Loja);
  private readonly m = inject(LojaMapas);
  private readonly ag = inject(LojaAgora);
  readonly e = signal<EstadoFarming | null>(null);
  readonly passos = signal<GuiasPassos | null>(null);
  readonly farms = signal<GuiasFarm | null>(null);
  readonly atlas = signal<LeituraAtlas | null>(null);
  readonly falhou = signal('');
  private readonly agora = signal(Date.now() / 1000);
  constructor() {
    window.forja.ouve('farming', (v) => this.e.set(v));
    window.forja.ouve('atlas', (v) => this.atlas.set(v));
    this.traz();
    setInterval(() => this.agora.set(Date.now() / 1000), 60_000);
  }
  traz(): void {
    this.falhou.set('');
    void Promise.all([this.loja.pede('farming.estado', null), this.loja.pede('mapas.passos', null), this.loja.pede('mapas.farms', null), this.loja.pede('atlas.estado', null)]).then(([e, p, f, a]) => { this.e.set(e); this.passos.set(p); this.farms.set(f); this.atlas.set(a); }, (x: Error) => this.falhou.set(x.message));
  }
  /** a jornada do farm escolhido, com o texto do passo */
  readonly aqui = computed(() => {
    const j = this.e()?.jornada, g = j && this.passos()?.guias[j.farm], f = j && this.farms()?.farms.find((x) => x.id === j.farm);
    if (!j || !g || !f || j.estado === 'parada') return null;
    const i = passoDe(j, g);
    return { j, g, nome: f.nome, i, p: g.passos[i], a: andamento(j, g) };
  });
  readonly validade = computed(() => { const p = this.passos(); return p ? velho(p, new Date(this.agora() * 1000)) : ''; });
  private readonly entrada = computed<EntradaConselho | null>(() => {
    const e = this.e(), f = this.farms(), p = this.passos(), m = this.m.e(), b = this.ag.build(), c = this.loja.conta();
    if (!e || !f || !p) return null;
    const build: BuildConselho | null = b && c ? { ...b, dps: c.dps, passo: c.ficha['EffectiveMovementSpeedMod'] ?? 1, vida: c.ficha['Life'] ?? 0 } : null;
    return {
      farms: f.farms, passos: p.guias, atual: this.loja.aj().farm.id, pref: e.pref, build, sessoes: e.sessoes.filter((s) => s.ate !== null && s.personagem === e.personagem && s.liga === e.liga), agora: this.agora(), vista: this.atlas()?.vista ?? null,
      atlas: { tem: m?.atlas.principal.tem ?? 0, de: m?.atlas.principal.de ?? 75, missao: !!m?.ligado && m.rota.paradas.some((x) => !x.mao && !x.feita), ligas: Object.fromEntries((m?.rota.ligas ?? []).map((x) => [x.nome, x.tem])) },
      gargalo: (m && gargalo(m.lista, b, m.farm.raridade)?.id) || null,
    };
  });
  /** a resposta muda com a conta da build: antes dela, não há conselho */
  readonly espera = computed(() => { const e = this.loja.e(); return !!e.perfil && !e.erro && !this.loja.conta(); });
  readonly conselhos = computed(() => { const x = this.entrada(); return x ? aconselha(x) : []; });
  readonly falta = computed(() => { const x = this.entrada(); return x ? faltaSaber(x) : []; });
  readonly dicas = computed(() => { const x = this.entrada(); return x ? dicas({ ...x, validade: this.validade() }, new Set(this.e()?.vistas)) : []; });
  anda(o: AcaoJornada, id?: string): void { const j = this.e()?.jornada; if (j) void this.loja.tenta('farming.anda', { farm: j.farm, nivel: j.nivel, o, ...(id ? { id } : {}) }); }
  faz(a: AcaoFarming): void { void this.loja.tenta('farming.faz', a); }
  sessao(p: PedidoSessao): Promise<unknown> { return this.loja.tenta('farming.sessao', p); }
}
