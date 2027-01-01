// O estado do programa: builds, referências, contas e ajustes. As janelas só mostram o que sai daqui.
import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { AJUSTES, CENARIOS, reserva, rotulo } from '../../../shared/constantes';
import { faseDoNivel, tituloFase } from '../../../shared/fases';
import { nomeObjetivo, OBJETIVO, PERDA, pontos, sacrifica, variacoes } from '../../../shared/objetivos';
import { valida } from '../../../shared/validadores';
import type { CopiaSalva, MotivoCopia, Nome, AchadoLog, Ajustes, Alvo, AnaliseSlot, Anuncio, Api, BaseCraft, Combate, Comparacao, Compensa, Compras, Conjunto, Conjuntos, Conta, Craft, DadosArvore, Estado, EstadoBusca, EstadoMapas, ExtrasDano, ExtrasJogo, Falta, FaltaResist, Fase, FiltrosMelhora, GemaLista, HabilidadeJogo, ItemLido, LeituraRage, LinhaBusca, LinhaMinha, Medida, Montado, Veredito, Medidas, Mercado, Momento, MudouPob, Objetivo, OficinaCraft, OrdemTroca, Peca, PecaOrdem, PecaRef, Perfil, Personagem, Preco, PrecosCopiados, PrecosUnicos, PrecosTela, Referencia, Registrado, Registro, Rende, Resumo, RunaOrdem, Runas, SkillLida, Sondado, Suportes, Vigia } from '../../../shared/tipos';
import { limpaAjustes } from '../../../shared/validadores';
import { compensa, ESFORCO, lugarDe as lugarNaTela, momento, NIVEL_ATRIBUTO, perdas, poeEmOrdem, runasEmOrdem } from '../../../shared/ordem';
import { julga, minimosResist, RESISTENCIAS } from '../../../shared/veredito';
import { pronto, type AvisoCraft } from '../../../shared/pronto';
import { exigencias, FILTROS, lugarDe, REGRAS, reposicao } from '../../../shared/otimiza';
import { julga as julgaMapa, leMods, type AvisoMapa, type ContaMapa } from '../../../shared/waystone';
import { grava, gravador, le } from '../database/arquivo';
import { anota } from '../database/registro';
import { PARADO, type Ajudante } from '../pob/ajudante';
import { codifica, comConjunto, comFase, conjuntos, decodifica, leBuild, marksDe, semMark } from '../pob/build-xml';
import { doPainel, fatorTela, gemaDoId, julgaPeloJogo, naTela, peloJogo, resumoNaTela, revisaTela } from '../../../shared/tela';
import { acertaNiveis, atributosIncertos, completude, maiorGema } from '../../../shared/completude';
import { extrasDe, mexeNosPontos, pertoDe, pontosDe, suportesDados, xmlDoJogo } from '../pob/build-nova';
import type { Premio, PremioLido } from '../../../shared/runas';
import { gemaDe, gemasEmIngles, listaGemas, nivelDaGema } from '../pob/gemas';
import { Motor, type ResumoBruto, type Sessao, type SkillSalva } from '../pob/motor';
import { daPessoa } from '../database/lugares';
import { abre as abrePacote, copias, empacota, fecha as fechaPacote, leCopia, perfilDeFora, perfilParaFora, repoe, salvaVidas } from '../database/copias';
import { mercado, precosDaTela, precosUnicos, precoTroca, precoUnico, todasAsTrocas, unicosDaLiga } from '../prices/mercado';
import { Moedas } from '../prices/moedas';
import { valores } from '../prices/premios';
import { leOficina } from './oficina';
import { Historia } from '../client-log/historia';
import { daBuild, type Subiu } from '../client-log/registro-jogo';
import { baixa } from '../services/rede';
import { confere, divideAtributos, perto, valor, type Tres } from '../../../shared/atributos-ficha';
import { junta, linhasDeBusca, semFiltro } from '../trade/atributos';
import { emDivine, estima, marcaDe, novosDaVigia, soma } from '../../../shared/anuncios';
import { ligaDoLink, parecidos, propsDaPeca, soEsta } from '../trade/busca';
import { categoria, marca, propsDeMapa } from '../trade/categorias';
import { codigoNinja, reconhece, type Fonte } from './fontes';
import { maxroll, type Montagem } from './maxroll';
import { PASSOS } from './passos';
import { analisa } from './analise';
import { monta, type Trocada } from './conselheiro';
import { Melhorias } from './melhorias';
import { Trader } from './trader';
import type { Marco } from '../../../shared/andamento';
import { Otimizador, type Sonda } from './otimizador';
import * as pob from './pasta-pob';
import * as eu from './personagem';

/** A Mark é decidida aqui, antes do motor: ele não conhece essa opção. */
const semId = (c?: Combate): Combate | undefined => { if (!c || !('mark' in c)) return c; const { mark: _m, ...r } = c; return r; };
interface Foto { quando: number; texto: string; codigo: string; pecas: Record<string, string>; nivel: number | null; skills: SkillSalva[]; skill?: string | null; jogo?: Personagem }
/** A build como estava quando a conta começou: trocar de build ou de habilidade no meio não mistura as duas. */
interface Vez { p: PerfilSalvo; s: Sessao }
interface PerfilSalvo extends Omit<Perfil, 'mudancas'> { codigo: string; recebida: string; skills: SkillSalva[]; mudancas: Foto[];
  /** arquivos do Path of Building que a pessoa disse que não são desta build */
  naoLiga?: string[] }
/** `codigos`: um por fase (Mobalytics), ou um só com todas as fases dentro (Path of Building). */
/** `nomes`: idioma em que os nomes foram gravados; sem ele, português */
/** `montagens`: o Maxroll traz os dados de cada fase, e o código do Path of Building é feito só quando alguém pede */
interface RefSalva extends Referencia { codigos: string[]; nomes?: 'en' | 'pt'; montagens?: Montagem[] }
interface Banco { formato: 1; perfis: PerfilSalvo[]; ativo: string | null; refs: { id: string; fase: number }[]; refAtiva: string | null; ajustes: Ajustes; historico: Registro[]; vigias: Vigia[]; mercado: Mercado | null; ultimoIdioma: string; revisao?: number; avisouBandeja?: boolean; antigosTrazidos?: boolean;
  /** a última notícia da janela do mercado: a conta estava conectada */
  contaMercado?: boolean;
  /** a última versão cujas novidades a pessoa viu */
  novidades?: string;
  /** a versão que fez a última cópia de segurança */
  versao?: string }

const NOVO = (): Banco => ({ formato: 1, perfis: [], ativo: null, refs: [], refAtiva: null, ajustes: structuredClone(AJUSTES), historico: [], vigias: [], mercado: null, ultimoIdioma: '', revisao: 5 });
const DEZ_MIN = 600_000;
/** O jogo abre até cinco encaixes de suporte numa habilidade. */
const MAX_SUPORTES = 5;

const seguro = (id: string) => /^[a-z0-9-]{8,60}$/.test(id);

/** Como o motor devolve uma comparação: só números, sem julgamento. */
type Cru = Omit<Comparacao, 'op'> & { op: (Omit<Comparacao['op'][number], 'veredito'> & { perde: string[] | object })[] };
/** Rage no máximo: segue o máximo da build mesmo que ele mude com uma peça. */
const CHEIA = 999;
/** Um dia entre uma cópia automática e outra. */
const UM_DIA = 20 * 3_600_000;
export interface Pastas { dados: string; usuario: string; /** o que pode ser baixado de novo; sem ela, fica junto com o resto */ cache?: string; documentos: string; versao: string }
export class Forja extends EventEmitter<{ muda: [Partial<Estado>]; ajustes: [Ajustes]; recado: [string, string]; melhoria: [Partial<EstadoBusca>]; analise: [{ slot: string; texto: string }]; moedas: [{ feitas: number; total: number }] }> {
  readonly b: Banco;
  /** todas as cotações saem daqui */
  readonly moedas: Moedas;
  private disco;
  private motor: Motor;
  /** a referência calcula à parte, para não tirar a sua build do motor */
  private motorRef: Motor;
  private ref: RefSalva | null = null;
  private refsLeves = new Map<string, Estado['referencias'][number]>();
  resumo: Resumo | null = null;
  private resumoFase: Resumo | null = null;
  private minha: Fase | null = null;
  private sets: Estado['conjuntos'] = null;
  private calculando = '';
  private calculandoFase = false;
  private erro = '';
  private mercadoErro = '';
  private vez = 0;
  private versoes: Estado['motorVersao'] = null;
  private arv: DadosArvore | null = null;
  private vistoNinja = 0;
  private subidas = new Map<string, Subiu>();
  private historia = new Historia();
  private mudouPob: MudouPob | null = null;
  readonly melhorias = new Melhorias<Cru>({
    separa: async (texto) => lista<ItemLido>((await this.motor.solto<{ l: unknown }>('anuncios', { texto })).l),
    calcula: async (texto, slot) => {
      const v = this.agora(), r = await this.pergunta<Cru>('comparar', { ...(await this.alvo(1, v)), texto, ...(slot ? { slots: [slot] } : {}) }, v), melhor = this.ordena(this.julgada(r).op, r.antes.conjunto)[0], op = lista<Cru['op'][number]>(r.op).find((o) => o.slot === melhor?.slot);
      return op ? { slot: op.slot, c: { ...r, op: [op] } } : null;
    },
    julga: (c, preco, nao) => ({ ...this.julgada(c), preco: preco ?? c.preco, naoCalculado: [...new Set([...lista<string>(c.naoCalculado), ...nao])] }),
    chave: () => { const p = this.perfil; return p ? createHash('sha1').update(JSON.stringify([p.id, this.sessao(p)])).digest('base64') : ''; },
    diz: (e) => this.emit('melhoria', e),
  });
  teclasRuins: Estado['teclasRuins'] = [];
  jogoEstado: Estado['jogo'] = { aberto: false, estorvo: '' };
  registro: Estado['registro'] = { ok: false, texto: '', nivel: null, personagem: '' };

  /** este Windows desfoca o que está atrás da janela; quem sabe é windows/vidro.ts */
  vidro = false;

  constructor(readonly p: Pastas, aj: Ajudante, ajRef: Ajudante) {
    super();
    const arq = path.join(p.usuario, 'forja.json'), lido = le<Partial<Banco>>(arq) ?? (existsSync(arq) ? (salvaVidas(p.usuario) as Partial<Banco> | null) : null);
    this.b = { ...NOVO(), ...(lido?.formato === 1 ? { ...lido, revisao: lido.revisao ?? 1 } : {}) };
    // quem abre a Forja pela primeira vez não atualizou nada: as novidades só aparecem na próxima versão
    const primeira = !existsSync(arq);
    if (primeira) this.b.novidades = p.versao;
    // arquivo estragado, ou de um formato que esta versão não conhece: a Forja começa vazia, mas o que havia nele fica guardado ao lado
    if (lido?.formato !== 1 && existsSync(arq)) { try { copyFileSync(arq, `${arq}.estragado`); } catch { /* sem espaço ou sem permissão */ } }
    for (const k of ['perfis', 'refs', 'historico', 'vigias'] as const) if (!Array.isArray(this.b[k])) this.b[k] = [];
    this.b.perfis = this.b.perfis.filter((x) => typeof x?.id === 'string' && typeof x.codigo === 'string');
    const limpo = limpaAjustes(this.b.ajustes) as Partial<Ajustes>;
    this.b.ajustes = { ...structuredClone(AJUSTES), ...limpo, teclas: { ...AJUSTES.teclas, ...limpo.teclas } };
    // até a 1.1 a árvore vinha de fábrica sem acompanhar o arrasto
    if (this.b.revisao === 1) { this.b.ajustes.arvore = { ...this.b.ajustes.arvore, acompanha: true }; this.b.revisao = 2; }
    // a 1.2 abre no modo simples; quem já usava continua vendo tudo o que via
    if (this.b.revisao === 2) { if (lido?.formato === 1) this.b.ajustes.modo = 'avancado'; this.b.revisao = 3; }
    // até a 0.4 a opacidade valia para o painel inteiro, com o texto junto; agora ela é só do fundo
    if (this.b.revisao === 3) { const o = (lido?.ajustes as { opacidade?: unknown } | undefined)?.opacidade; if (typeof o === 'number' && o >= 60 && o < 100) this.b.ajustes.aparencia = { ...this.b.ajustes.aparencia, painel: Math.round(100 - o) }; this.b.revisao = 4; }
    for (const x of this.b.perfis) x.objetivo ??= structuredClone(OBJETIVO);
    // até a 0.11 o de fábrica era o equilíbrio, sem ninguém ter escolhido; quem pôs mínimos ou outro objetivo fica com o que tem
    if (this.b.revisao === 4) { for (const x of this.b.perfis) if (x.objetivo.id === 'equilibrio' && !Object.keys(x.objetivo.minimos).length) x.objetivo = structuredClone(OBJETIVO); this.b.revisao = 5; }
    this.disco = gravador(arq, () => this.b, 300, (ruim) => { this.semGravar = ruim; this.diz('conta'); if (!ruim) return; anota('as mudanças não estão sendo gravadas: disco cheio, ou pasta sem permissão'); this.emit('recado', 'perda', 'Suas mudanças não estão sendo gravadas. Verifique o espaço no disco e a permissão da pasta de dados.'); });
    if (primeira) this.disco.marca();
    this.moedas = new Moedas(p.dados, p.usuario, () => this.aj.liga || this.ligaDeAgora, (feitas, total) => this.emit('moedas', { feitas, total }), undefined, () => { if (this.juntaCotacao()) { this.salva(); this.emit('muda', { mercado: this.b.mercado, mercadoErro: this.mercadoErro }); } }, p.cache);
    this.ligaDeAgora = this.b.mercado && !this.b.mercado.pedida ? this.b.mercado.liga : '';
    gemasEmIngles(this.aj.itensEm === 'en');
    this.motor = new Motor(aj);
    this.motorRef = new Motor(ajRef);
    for (const m of [this.motor, this.motorRef]) m.nomes(this.aj.itensEm === 'en');
    this.b.refs = this.b.refs.filter((r) => { const x = this.leRef(r.id); if (x) this.refsLeves.set(r.id, leve(x)); return !!x; });
    this.ref = this.b.refAtiva ? this.leRef(this.b.refAtiva) : null;
    this.releMinha();
    void this.nomeiaRef();
  }
  get aj(): Ajustes { return this.b.ajustes; }
  get perfil(): PerfilSalvo | null { return this.b.perfis.find((x) => x.id === this.b.ativo) ?? null; }
  get faseI(): number { return Math.min(this.b.refs.find((r) => r.id === this.b.refAtiva)?.fase ?? 0, Math.max(0, (this.ref?.fases.length ?? 1) - 1)); }
  get pastaPob(): string { return this.aj.pastaPob || pob.pasta(this.p.documentos); }
  get novidadesVistas(): string { return typeof this.b.novidades === 'string' ? this.b.novidades : ''; }
  viuNovidades(): void { this.b.novidades = this.p.versao; this.disco.marca(); this.disco.agora(); }
  fecha(): void { if (!this.trancado) this.disco.agora(); }

  // ---------- cópias de segurança ----------
  private trancado = false;
  private guardaCopia(motivo: MotivoCopia): void { this.disco.marca(); this.disco.agora(); empacota(this.p.usuario, daPessoa(this.p.usuario), this.p.usuario, motivo, Date.now(), this.p.versao); }
  copias(): CopiaSalva[] { return copias(this.p.usuario); }
  copia(): void { if (!this.b.perfis.length) throw new Error('Ainda não há personagens para copiar.'); this.guardaCopia('pedida'); }
  /** Uma por dia de uso e uma a cada versão nova. Sem personagem não há o que guardar. */
  copiaSozinha(): void {
    if (!this.b.perfis.length) return;
    const nova = this.b.versao !== this.p.versao, ultima = this.copias().find((c) => c.motivo === 'dia' || c.motivo === 'versao');
    if (!nova && ultima && Date.now() - ultima.quando < UM_DIA) return;
    try { this.guardaCopia(nova ? 'versao' : 'dia'); this.b.versao = this.p.versao; this.salva(); } catch (e) { anota(`cópia de segurança: ${(e as Error).message}`); }
  }
  /** Troca tudo pelo que está na cópia. Quem chama abre o programa de novo: daqui em diante nada mais é gravado. */
  restaura(arquivo: string): void {
    const p = leCopia(this.p.usuario, arquivo);
    if (this.b.perfis.length) this.guardaCopia('antes-de-restaurar');
    this.disco.para(); this.trancado = true;
    repoe(this.p.usuario, p);
  }
  exporta(ids: string[]): { dados: Buffer; quantos: number } {
    const l = this.b.perfis.filter((x) => !ids.length || ids.includes(x.id));
    if (!l.length) throw new Error('Não há personagens para exportar.');
    return { dados: fechaPacote('forja-personagens', { 'forja.json': JSON.stringify({ formato: 1, perfis: l.map((x) => perfilParaFora(x as unknown as Record<string, unknown>)) }) }, this.p.versao), quantos: l.length };
  }
  /** Personagens de um arquivo exportado, ou de uma cópia de segurança. O que já está aqui igual não entra de novo, e nada daqui é trocado. */
  importaArquivo(b: Uint8Array): { nomes: string[]; tinha: number } {
    const crus = lista<Record<string, unknown>>((JSON.parse(abrePacote(b).arquivos['forja.json'] ?? '{}') as { perfis?: unknown }).perfis), novos: PerfilSalvo[] = [];
    let tinha = 0;
    for (const x of crus.slice(0, 300)) {
      const f = perfilDeFora(x) as unknown as PerfilSalvo | null;
      if (!f) continue;
      try { decodifica(f.codigo); decodifica(f.recebida); } catch { continue; }
      // cada parte passa pela mesma regra dos pedidos das telas: a que não serve volta ao começo
      const serve = (n: Nome, a: unknown): boolean => { try { valida(n, a); return true; } catch { return false; } };
      if (!f.objetivo || !serve('build.ajusta', { objetivo: f.objetivo })) f.objetivo = structuredClone(OBJETIVO);
      if (f.combate && !serve('build.ajusta', { combate: f.combate })) delete f.combate;
      if (!serve('build.ajusta', { proprio: f.proprio })) f.proprio = {};
      if (f.filtros && !serve('melhora.filtros', { filtros: f.filtros })) delete f.filtros;
      if (f.jogo) try { completude(f.jogo, extrasDe(f.jogo, this.arvore(), pontosDe(this.p.dados), true), gemaDoId('')); } catch { delete f.jogo; f.origem = { tipo: 'codigo', ref: '' }; }
      const igual = (y: PerfilSalvo): boolean => y.codigo === f.codigo && y.nome === f.nome && JSON.stringify(y.pecas) === JSON.stringify(f.pecas);
      if (this.b.perfis.some(igual) || novos.some(igual)) { tinha++; continue; }
      novos.push({ ...f, id: randomUUID() });
    }
    if (!novos.length && !tinha) throw new Error('Este arquivo não tem nenhum personagem que a Forja consiga ler.');
    if (novos.length) {
      if (this.b.perfis.length) this.guardaCopia('antes-de-importar');
      this.b.perfis.push(...novos);
      this.salva();
      if (this.perfil) this.diz('perfis'); else this.troca(novos[0].id);
    }
    return { nomes: novos.map((x) => x.nome), tinha };
  }
  arvore(): DadosArvore {
    if (!this.arv) {
      this.arv = JSON.parse(readFileSync(path.join(this.p.dados, 'arvore.json'), 'utf8')) as DadosArvore;
      const en = this.aj.itensEm === 'en';
      for (const n of this.arv.nos) { const pts = n.a && n.f ? mexeNosPontos(n.f) : undefined; if (pts) n.pts = pts; if (en) { n.p = n.n; n.e = n.f ?? n.e; } delete n.f; }
    }
    return this.arv;
  }
  /** A árvore ocupa memória e quase não muda: some depois de entregue. */
  soltaArvore(): void { this.arv = null; }

  // ---------- o que as telas veem ----------
  estado(): Estado {
    return {
      versao: this.p.versao, motorVersao: this.versoes, ...this.parte('perfis', 'conta', 'refs', 'ref'),
      ajustes: this.aj, vigias: this.vigias(), teclasRuins: this.teclasRuins, mercado: this.b.mercado, mercadoErro: this.mercadoErro, jogo: this.jogoEstado, registro: this.registro, arvoreVersao: '1_0', vidro: this.vidro, falta: this.falta(), contaMercado: !!this.b.contaMercado, mudouPob: this.mudouPob,
    } as Estado;
  }
  private falta(): Falta[] | null { const j = this.perfil?.jogo; return j ? completude(j, extrasDe(j, this.arvore(), pontosDe(this.p.dados), true), gemaDoId(this.resumo?.usar ?? '')) : null; }
  private parte(...q: ('perfis' | 'conta' | 'refs' | 'ref')[]): Partial<Estado> {
    const r: Partial<Estado> = {}, p = this.perfil;
    if (q.includes('perfis')) {
      r.perfis = this.b.perfis.map((x) => ({ id: x.id, nome: x.nome, detalhe: { ninja: 'poe.ninja', arquivo: 'Path of Building', jogo: 'do jogo', codigo: 'código colado', guia: 'guia' }[x.origem.tipo] }));
      r.perfil = p && { id: p.id, nome: p.nome, origem: p.origem.tipo === 'codigo' ? { tipo: 'codigo', ref: '' } : p.origem, skill: p.skill, cenario: p.cenario, proprio: p.proprio, combate: p.combate, marks: this.vistaMark(p.codigo).marks, rageLida: p.rageLida, tela: p.tela, nivel: p.nivel, objetivo: p.objetivo, filtros: p.filtros, jogo: p.jogo, avisos: p.avisos, pecas: p.pecas, mudancas: p.mudancas.map((m) => ({ quando: m.quando, texto: m.texto })), atualizado: p.atualizado };
      r.falta = this.falta();
      r.minha = this.minha;
      r.conjuntos = this.sets;
    }
    if (q.includes('conta')) Object.assign(r, { resumo: this.resumo, calculando: this.calculando, erro: this.erro, semGravar: this.semGravar, minha: this.minha, faseSugerida: this.sugerida() } satisfies Partial<Estado>);
    if (q.includes('refs')) r.referencias = this.b.refs.map((x) => this.refsLeves.get(x.id)!).filter(Boolean);
    if (q.includes('ref')) {
      r.referencia = null;
      if (this.ref) { const { codigos: _, montagens: _m, ...x } = this.ref; r.referencia = x; }
      Object.assign(r, { fase: this.faseI, resumoFase: this.resumoFase, calculandoFase: this.calculandoFase, faseSugerida: this.sugerida() } satisfies Partial<Estado>);
    }
    return r;
  }
  private diz(...q: ('perfis' | 'conta' | 'refs' | 'ref')[]): void { this.emit('muda', this.parte(...q)); }
  private semGravar = false;
  marca(): void { this.salva(); }
  private salva(): void { this.disco.marca(); }
  nivel(): number | null { return this.registro.nivel ?? this.resumo?.nivel ?? this.perfil?.nivel ?? null; }
  private sugerida(): number | null { const n = this.nivel(); return this.ref && n != null ? faseDoNivel(this.ref.fases, n) : null; }

  // ---------- conta da minha build ----------
  private sessao(p: PerfilSalvo): Sessao {
    return { codigo: this.base(p.codigo), pecas: { ...p.pecas }, nivel: p.nivel, skills: structuredClone(this.porCima(p)), cenario: p.cenario, proprio: p.proprio, combate: semId(p.combate), manual: p.skill };
  }
  private semMarks = { de: '', fica: '', marks: [] as string[] };
  private vistaMark(codigo: string): typeof this.semMarks { if (this.semMarks.de !== codigo) this.semMarks = { de: codigo, fica: semMark(codigo), marks: marksDe(codigo) }; return this.semMarks; }
  /** Peça se compara pelo dano da habilidade em si, como no painel do jogo. A Mark é outra habilidade: o bônus dela não entra em conta nenhuma. */
  private base(codigo: string): string { return this.vistaMark(codigo).fica; }
  /** O que entra depois de a build abrir: habilidades lidas da tela e suportes das que vêm de peça. */
  private porCima(p: PerfilSalvo): SkillSalva[] { return p.jogo ? [...suportesDados(p.jogo).filter((x) => !p.skills.some((y) => y.en === x.en)), ...p.skills] : p.skills; }
  /** A pessoa copiou do jogo uma habilidade que uma peça ou passiva já concede: na conta só existe a concedida, com os suportes da cópia. */
  private copiada(p: PerfilSalvo, en: string): boolean { return !!p.jogo?.skills.some((x) => x.en === en && !x.dada) && !this.resumo?.skills.some((x) => x.gema === en && !x.fonte); }
  private releMinha(): void {
    const p = this.perfil;
    this.minha = this.sets = null;
    if (!p) return;
    try {
      const xml = decodifica(p.codigo), m = leBuild(xml).ativa;
      this.sets = conjuntos(xml);
      for (const s of this.porCima(p)) {
        if (s.id) {
          const g = m.grupos.filter((x) => x.ligado && x.gemas[0]?.nome === s.en)[Number(s.id.split('#').pop()) - 1];
          if (g) g.gemas = [...g.gemas.filter((x, i) => !i || !x.suporte), ...s.suportes.map((x) => g.gemas.find((y) => y.nome === x) ?? gemaDe(x, true))];
          continue;
        }
        const g = m.grupos.find((x) => x.gemas[0]?.nome === s.en);
        const n = { ...(g?.gemas[0] ?? gemaDe(s.en)), ...(s.base != null ? { nivel: s.base } : {}) };
        const sup = s.suportes.length ? s.suportes.map((x) => gemaDe(x, true)) : (g?.gemas.slice(1) ?? []);
        if (g) g.gemas = [n, ...sup]; else m.grupos.push({ rotulo: '', ligado: true, espaco: '', fonte: '', conjuntos: [1, 2, 3], gemas: [n, ...sup] });
      }
      // o que uma peça ou passiva concede só existe na conta: a build guardada não traz
      for (const s of this.resumo?.skills ?? []) {
        if (!s.fonte || !s.gema) continue;
        const minha = this.copiada(p, s.gema) && m.grupos.find((x) => !x.fonte && x.gemas[0]?.nome === s.gema);
        if (minha) { minha.concedida = true; continue; }
        const gemas = [{ ...gemaDe(s.gema), nivel: s.nivelGema || null, qualidade: s.qualidade }, ...lista<string>(s.suportes).map((x) => gemaDe(x, true))], conj = (s as { conjunto?: number }).conjunto;
        const g = m.grupos.find((x) => x.gemas[0]?.nome === s.gema && (x.fonte || p.jogo?.skills.some((y) => y.dada && y.en === s.gema)));
        if (g) { g.fonte ||= s.fonte; g.ligado = true; if (p.jogo) g.gemas = gemas; } else m.grupos.push({ rotulo: '', ligado: true, espaco: '', fonte: s.fonte, conjuntos: conj ? [conj] : [1, 2, 3], gemas });
      }
      this.minha = m;
    } catch (e) { this.erro = (e as Error).message; }
  }
  async calcula(): Promise<void> {
    const p = this.perfil, vez = ++this.vez;
    if (!p) { this.resumo = null; this.minha = null; this.calculando = ''; return this.diz('perfis', 'conta'); }
    Object.assign(this, { calculando: this.resumo ? 'Calculando seu DPS' : 'Carregando seu personagem', erro: '' });
    this.diz('conta');
    if (p.jogo && !p.skills.length) {
      const m = p.mudancas.at(-1), l = acertaNiveis(p.jogo, m && !/habilidade/i.test(m.texto) ? m.jogo : undefined);
      if (l.length) { for (const s of l) { p.jogo.skills[p.jogo.skills.findIndex((x) => x.en === s.en)] = s; if (p.tela?.[s.en]) p.tela[s.en].remede = true; } this.refaz(p); }
    }
    // nível lido do jogo que esperava uma peça: com as de agora pode fechar
    const esperava = !p.skills.length && !!p.jogo?.skills.some((s) => s.total);
    if (esperava) p.skills = p.jogo!.skills.filter((s) => s.total).map((s) => ({ en: s.en, nivel: s.total!, base: null, qualidade: null, suportes: [] }));
    try {
      const r = await this.motor.conta<ResumoBruto>(this.sessao(p), 'abrir');
      this.versoes ??= await this.motor.solto<{ pob: string; arvore: string }>('versao', {});
      if (vez !== this.vez) return;
      if (p.tela) p.tela = revisaTela(p.tela, r.skills, esperava ? p.skills.filter((s) => (r.bases?.[s.en] ?? 0) > 0).map((s) => s.en) : []);
      this.resumo = resumoNaTela(r, p.tela);
      if (r.bases) for (const s of p.skills) { const x = r.bases[s.en]; /* peça nenhuma tira nível: a gema nunca passa do que o jogo mostra */ if (x > 0) s.base = s.nivel != null ? Math.min(x, s.nivel) : x; }
      // habilidades lidas da tela: com o nível da gema descoberto, passam a ser do personagem
      if (p.jogo && p.skills.length) {
        if (r.notas?.length && !esperava) this.emit('recado', 'alerta', r.notas.join(' '));
        // gema acima do que o personagem usa também quer dizer que falta uma peça: a conta fica com o nível do jogo, e o bônus se separa quando ela entrar
        const teto = maiorGema(p.jogo.nivel), corr = new Set(p.jogo.skills.filter((s) => s.corr).map((s) => s.en)), espera = (s: SkillSalva) => s.nivel != null && ((r.bases?.[s.en] ?? 0) < 0 || (s.base != null && s.base > teto && !corr.has(s.en)));
        for (const s of p.skills) eu.poeSkill(p.jogo, { en: s.en, nivel: s.base ?? Math.abs(r.bases?.[s.en] ?? s.nivel ?? 1), de: 'foto', ...(espera(s) ? { total: s.nivel! } : s.base != null ? { exato: true } : {}), ...(!p.jogo.skills.some((x) => x.en === s.en && !x.dada) && this.minha?.grupos.some((g) => g.fonte && g.gemas[0]?.nome === s.en) ? { dada: true } : {}), ...(s.qualidade != null ? { qualidade: s.qualidade } : {}), ...(s.suportes.length ? { suportes: s.suportes } : {}) });
        p.skills = [];
        this.refaz(p);
      }
      if (r.notas?.length && p.skills.length) this.emit('recado', 'alerta', r.notas.join(' '));
      this.releMinha();
      if (this.minha) {
        const resto = this.minha.pecas.filter((x) => !(x.slot in r.pecas));
        this.minha.pecas = [...Object.entries(r.pecas).map(([slot, x]) => paraRef(slot, x)), ...resto];
        await this.traduz([{ ...this.minha, pecas: resto }]);
        // outra conta começou enquanto traduzia: quem avisa que terminou é ela
        if (vez !== this.vez) return;
      }
      this.salva();
    } catch (e) {
      if (vez !== this.vez) return;
      const m = (e as Error).message;
      this.erro = m === PARADO ? 'A conta foi interrompida.' : m;
      this.resumo = null;
    }
    this.calculando = '';
    this.emit('muda', { ...this.parte('perfis', 'conta'), motorVersao: this.versoes });
    this.nivelDoJogo();
    this.melhorias.reve();
  }
  private agora(): Vez {
    const p = this.perfil;
    if (!p) throw new Error('Carregue a sua build primeiro, em Builds salvas.');
    return { p, s: this.sessao(p) };
  }
  /** Pergunta ao motor sobre a build ativa. Se a pessoa abriu outra no meio, a resposta não serve mais. */
  private async pergunta<T>(op: string, a: Record<string, unknown> = {}, v = this.agora()): Promise<T> {
    const r = await this.motor.conta<T>(v.s, op, a);
    if (this.b.ativo !== v.p.id) throw new Error('Você abriu outra build antes de a conta terminar. Tente de novo.');
    if (op !== 'comparar' && op !== 'unicos') return r;
    // o antes e o depois partem do mesmo número, o que o jogo mostra
    const f = v.p.tela?.[gemaDoId(String(a['skill'] ?? ''))]?.fator, um = (c: Cru): Cru => {
      const op = lista<Cru['op'][number]>(c.op), vale = julgaPeloJogo(c.antes, op.map((o) => o.novo), v.p.cenario), poe = (x: Conta): Conta => (vale ? peloJogo(naTela(x, f)) : naTela(x, f));
      return { ...c, antes: poe(c.antes), op: op.map((o) => ({ ...o, novo: poe(o.novo) })) };
    };
    const x = r as unknown as Cru | Cru[];
    return (Array.isArray(x) ? x.map(um) : x?.antes ? um(x) : x) as unknown as T;
  }
  /** Habilidade da conta. Vazia numa build sem dano, como suporte ou personagem novo: aí só as defesas contam. */
  private async alvo(todas = this.perfil?.objetivo.pesos.outras, v = this.agora(), de?: string): Promise<{ skill: string; outras: string[]; ambush: boolean }> {
    // o resumo na tela pode ser o de antes da última escolha; este é o desta build, e quase sempre já está guardado
    const r = await this.pergunta<ResumoBruto>('abrir', {}, v), usar = de ?? r.usar ?? '';
    return { skill: usar, ambush: !!v.p.objetivo.pesos.ambush, outras: todas ? lista<Resumo['skills'][number]>(r.skills).filter((s) => s.dps > 0 && s.id !== usar).sort((a, b) => Number(b.id === r.usar) - Number(a.id === r.usar) || b.dps - a.dps).slice(0, 3).map((s) => s.id) : [] };
  }
  private async traduz(fs: Pick<Fase, 'pecas' | 'passivas'>[], em = this.aj.itensEm): Promise<void> {
    const pecas = fs.flatMap((f) => f.pecas), joias = fs.flatMap((f) => f.passivas?.joias ?? []);
    if (!pecas.length && !joias.length) return;
    if (em === 'en') { for (const x of pecas) { x.pt = x.linhas; x.basePt = x.base; } for (const x of joias) x.pt = x.linhas; return; }
    const linhas = [...new Set([...pecas, ...joias].flatMap((x) => x.linhas))], nomes = [...new Set(pecas.map((x) => x.base))];
    const t = await this.motor.solto<{ nomes: string[]; linhas: string[] }>('traduz', { nomes, linhas });
    const L = new Map(linhas.map((x, i) => [x, t.linhas[i]])), N = new Map(nomes.map((x, i) => [x, t.nomes[i]]));
    for (const x of pecas) { x.pt = x.linhas.map((l) => L.get(l) ?? l); x.basePt = N.get(x.base) ?? x.base; }
    for (const x of joias) x.pt = x.linhas.map((l) => L.get(l) ?? l);
  }

  /** A referência é gravada com os nomes prontos: se o idioma dos itens mudou, refaz. */
  private async nomeiaRef(): Promise<void> {
    if (this.nomeando) return;
    this.nomeando = true;
    try {
      // o idioma ou a referência pode mudar enquanto traduz: repete até estar certo
      for (let r = this.ref, quer = this.aj.itensEm; r && (r.nomes ?? 'pt') !== quer; r = this.ref, quer = this.aj.itensEm) {
        for (const g of r.fases.flatMap((f) => f.grupos)) for (const x of g.gemas) x.pt = gemaDe(x.nome).pt;
        await this.traduz(r.fases, quer);
        r.nomes = quer;
        if (quer !== this.aj.itensEm) continue;
        grava(this.arqRef(r.id), r);
        this.diz('ref');
      }
    } catch (e) { console.error('nomes', (e as Error).message); } finally { this.nomeando = false; }
  }
  private nomeando = false;
  /** O dano da referência só vale para o inimigo, a fase e o idioma em que foi calculado. */
  private vezRef = 0;
  private semFase(): void { this.vezRef++; this.resumoFase = null; this.calculandoFase = false; }

  // ---------- minhas builds ----------
  private async codigoDe(f: Fonte): Promise<string> {
    if (f.tipo === 'codigo') return f.texto;
    if (f.tipo === 'site') return (await baixa(f.url)).trim();
    if (f.tipo === 'ninja') return codigoNinja(f);
    throw new Error('Esse link é de um guia: importe de novo por ele.');
  }
  private async poe(codigo: string, nome: string, origem: Perfil['origem'], avisos: string[] = []): Promise<{ nome: string }> {
    const l = leBuild(decodifica(codigo));
    const ja = origem.tipo !== 'codigo' ? this.b.perfis.find((x) => x.origem.tipo === origem.tipo && x.origem.ref === origem.ref) : undefined;
    if (ja) { ja.avisos = avisos; if (ja.id !== this.b.ativo || !this.resumo) this.troca(ja.id); await this.recebe(ja, codigo, true); return { nome: ja.nome }; }
    const n = (nome || `${l.asc || l.classe}${l.principal ? `, ${l.principal}` : ''}`).slice(0, 60);
    const p: PerfilSalvo = { id: randomUUID(), nome: n, origem, skill: null, cenario: 'build', proprio: {}, nivel: null, objetivo: structuredClone(OBJETIVO), pecas: {}, mudancas: [], atualizado: Date.now(), avisos, codigo: codifica(decodifica(codigo)), recebida: '', skills: [] };
    p.recebida = p.codigo;
    this.b.perfis.push(p);
    this.troca(p.id);
    return { nome: n };
  }
  /** Perfis da versão 0.5. */
  traz(l: { nome: string; codigo: string; pecas?: Record<string, string>; origem?: string }[], ativo: number): void {
    for (const v of l) {
      try { decodifica(v.codigo); } catch { continue; }
      const o = v.origem ?? '';
      this.b.perfis.push({
        id: randomUUID(), nome: v.nome, origem: /poe\.ninja/.test(o) ? { tipo: 'ninja', ref: o } : /\.xml$/i.test(o) ? { tipo: 'arquivo', ref: o } : { tipo: 'codigo', ref: '' },
        skill: null, cenario: 'build', proprio: {}, nivel: null, objetivo: structuredClone(OBJETIVO), pecas: v.pecas ?? {}, mudancas: [], atualizado: Date.now(), codigo: v.codigo, recebida: v.codigo, skills: [],
      });
    }
    const a = this.b.perfis[ativo] ?? this.b.perfis[0];
    if (a) this.troca(a.id);
  }
  private troca(id: string | null): void {
    this.b.ativo = id;
    this.melhorias.tira(null);
    this.trader?.esquece();
    this.resumo = null;
    this.semFase();
    this.registro = { ...this.registro, nivel: null, personagem: '' };
    this.emit('muda', { registro: this.registro });
    this.mudouPob = null;
    this.releMinha();
    this.salva();
    this.diz('perfis', 'conta', 'ref');
    void this.calcula().then(() => this.verifica());
  }
  /** O guia que a pessoa acabou de trazer para ser a build dela, esperando a escolha da fase. */
  private esperaFase: Omit<RefSalva, 'id' | 'importada'> | null = null;
  async importa(texto: string, pagina: (url: string) => Promise<string> = async () => ''): Promise<Api['build.importa']['r']> {
    const f = reconhece(texto);
    this.esperaFase = null;
    if (f.tipo === 'mobalytics' || f.tipo === 'pagina' || f.tipo === 'maxroll') {
      const { r, fase } = await this.guia(f, pagina), servem = r.fases.map((x, i) => ({ i, titulo: x.titulo, nivel: x.nivel }));
      this.esperaFase = r;
      return fase != null || servem.length === 1 ? this.importaFase(fase ?? servem[0].i) : { nome: r.nome, fases: servem };
    }
    return this.poe(await this.codigoDe(f), f.tipo === 'ninja' ? f.personagem : '', f.tipo === 'ninja' ? { tipo: 'ninja', ref: f.url } : { tipo: 'codigo', ref: '' });
  }
  async importaFase(i: number): Promise<{ nome: string }> {
    const r = this.esperaFase;
    if (!r?.fases[i]) throw new Error('Cole o link do guia de novo.');
    const c = await this.monta(r, i);
    const x = await this.poe(c, r.fases.length > 1 && r.fases[i].titulo ? `${r.nome}, ${r.fases[i].titulo}` : r.nome, { tipo: 'guia', ref: `${r.origem.url}#${r.fases[i].id}` }, r.fases[i].avisos);
    this.esperaFase = null;
    return x;
  }
  async usaArquivo(c: string): Promise<{ nome: string }> {
    return this.poe(await pob.abre(this.pastaPob, c), path.basename(c).replace(/\.xml$/i, '').replace(/^Unnamed build$/i, ''), { tipo: 'arquivo', ref: path.resolve(c) });
  }
  escolhe(id: string): void { if (id !== this.b.ativo && this.b.perfis.some((p) => p.id === id)) this.troca(id); }
  apaga(id: string): void {
    this.b.perfis = this.b.perfis.filter((p) => p.id !== id);
    if (this.b.ativo === id) this.troca(this.b.perfis[0]?.id ?? null); else { this.salva(); this.diz('perfis'); }
  }
  renomeia(id: string, nome: string): void { const p = this.b.perfis.find((x) => x.id === id); if (p) p.nome = nome.trim() || p.nome; this.salva(); this.diz('perfis'); }

  /** Chegou uma cópia nova do personagem. Troca só o que mudou na origem: o que você marcou num espaço que continua igual fica. */
  private async recebe(p: PerfilSalvo, bruto: string, deNovo: boolean): Promise<string> {
    const novo = codifica(decodifica(bruto));
    if (novo === p.codigo || (novo === p.recebida && !deNovo)) { p.recebida = novo; p.atualizado = Date.now(); this.salva(); return ''; }
    const d = await this.motor.solto<{ espacos: string[]; nivel: boolean; skills: boolean }>('diferenca', { de: p.codigo, para: novo });
    // a mesma cópia pode chegar por dois caminhos: o aviso do arquivo e a volta à janela
    if (p.codigo === novo) return '';
    this.fotografa(p, 'personagem atualizado');
    p.codigo = p.recebida = novo;
    p.pecas = Object.fromEntries(Object.entries(p.pecas).filter(([k]) => !d.espacos.includes(k)));
    if (d.nivel) p.nivel = null;
    if (d.skills) p.skills = [];
    p.atualizado = Date.now();
    const t = [d.espacos.length ? `${d.espacos.length} ${d.espacos.length === 1 ? 'peça mudou' : 'peças mudaram'}` : '', d.nivel ? 'nível novo' : '', d.skills ? 'gemas novas' : ''].filter(Boolean).join(', ') || 'passivas ou ajustes mudaram';
    this.salva();
    if (p.id === this.b.ativo) { this.releMinha(); await this.calcula(); }
    return t;
  }
  async atualiza(): Promise<{ texto: string }> {
    const p = this.perfil;
    if (!p) throw new Error('Carregue uma build antes.');
    if (p.origem.tipo === 'jogo') { const t = await this.segueRegistro(true); return { texto: t ? `Personagem atualizado: ${t}.` : 'O registro do jogo não tem nada novo desse personagem.' }; }
    if (p.origem.tipo === 'codigo') {
      const t = (await this.copiado()).trim(), dica = 'No Path of Building, abra Import/Export Build, clique em Generate e em Copy. Depois clique em Atualizar aqui.';
      let l;
      try { l = leBuild(decodifica(t)); } catch { throw new Error(`Nenhum código do Path of Building foi copiado. ${dica}`); }
      if (this.resumo && l.classe !== this.resumo.classe) throw new Error(`O código copiado é de ${l.asc || l.classe}, e esta build é de ${this.resumo.asc || this.resumo.classe}. Para trazer como outra build, use Builds salvas.`);
      const r = await this.recebe(p, t, false);
      return { texto: r ? `Build atualizada: ${r}.` : 'Já está em dia com o código copiado.' };
    }
    if (p.origem.tipo === 'guia') throw new Error('Esta build veio de um guia. Para pegar a versão nova dele, importe o link outra vez.');
    const f = p.origem.tipo === 'ninja' ? reconhece(p.origem.ref) : null;
    const c = f?.tipo === 'ninja' ? await codigoNinja(f) : await pob.abre(this.pastaPob, p.origem.ref);
    this.vistoNinja = Date.now();
    const t = await this.recebe(p, c, false);
    void this.verifica();
    return { texto: t ? `Personagem atualizado: ${t}.` : 'Já está em dia.' };
  }
  /** Ao abrir o jogo ou o programa. O poe.ninja é consultado no máximo a cada dez minutos. */
  async atualizaSozinho(): Promise<void> {
    const p = this.perfil;
    if (!this.aj.atualiza || p?.origem.tipo !== 'ninja' || Date.now() - this.vistoNinja < DEZ_MIN) return;
    this.vistoNinja = Date.now();
    try { const r = await this.atualiza(); if (!r.texto.startsWith('Já')) this.emit('recado', 'ganho', r.texto); } catch (e) { console.error('atualizar', (e as Error).message); }
  }
  async arquivoMudou(c: string): Promise<void> {
    const p = this.b.perfis.find((x) => x.origem.tipo === 'arquivo' && x.origem.ref.toLowerCase() === path.resolve(c).toLowerCase());
    if (!p || !this.aj.atualiza) return this.verifica();
    try { const t = await this.recebe(p, await pob.abre(this.pastaPob, c), false); if (t && p.id === this.b.ativo) this.emit('recado', 'ganho', `Personagem atualizado: ${t}.`); } catch (e) { this.emit('recado', 'alerta', (e as Error).message); }
    // o aviso de antes já não vale
    await this.verifica();
  }
  /** O que a pessoa copiou por último; quem liga a área de transferência é o main.ts. */
  copiado: () => Promise<string> = async () => '';
  private verificando = false;
  /**
   * A build do Path of Building ficou mais nova que a daqui? Vale também para o que foi salvo com a Forja fechada. Com a atualização
   * automática ligada, traz; senão avisa, e quem clica é a pessoa. Build de código colado não sabe o arquivo dela: aí é só um palpite, pela classe.
   */
  async verifica(): Promise<void> {
    const p = this.perfil, diz = (m: MudouPob | null) => { if (JSON.stringify(m) !== JSON.stringify(this.mudouPob)) { this.mudouPob = m; this.emit('muda', { mudouPob: m }); } };
    if (this.verificando) return;
    if (!p || !['arquivo', 'codigo'].includes(p.origem.tipo)) return diz(null);
    this.verificando = true;
    try {
      const l = await pob.builds(this.pastaPob), meu = p.origem.ref.toLowerCase();
      if (p.origem.tipo === 'arquivo') {
        const a = l.find((x) => x.caminho.toLowerCase() === meu), novo = a && codifica(decodifica(await pob.abre(this.pastaPob, a.caminho)));
        if (!a || novo === p.recebida || novo === p.codigo || p.naoLiga?.includes(`${a.caminho} ${a.quando}`)) return diz(null);
        if (!this.aj.atualiza) return diz({ ...a, certa: true });
        const t = await this.recebe(p, novo!, false);
        if (t && p.id === this.b.ativo) this.emit('recado', 'ganho', `Personagem atualizado: ${t}.`);
        return diz(null);
      }
      const era = leBuild(decodifica(p.codigo)), donos = new Set(this.b.perfis.map((x) => x.origem.ref.toLowerCase()));
      for (const a of l.filter((x) => x.quando > p.atualizado && !p.naoLiga?.includes(x.caminho) && !donos.has(x.caminho.toLowerCase())).slice(0, 10)) {
        try { const x = await pob.abre(this.pastaPob, a.caminho), n = leBuild(x); if (n.classe === era.classe && n.asc === era.asc && codifica(x) !== p.codigo) return diz({ ...a, certa: false }); } catch { /* outro arquivo pode servir */ }
      }
      diz(null);
    } catch (e) { console.error('verificar', (e as Error).message); } finally { this.verificando = false; }
  }
  /** A pessoa disse que a build de código colado é este arquivo: a partir daqui ela se atualiza por ele. */
  async ligaPob(c: string): Promise<{ texto: string }> {
    const { p } = this.agora(), x = await pob.abre(this.pastaPob, c);
    p.origem = { tipo: 'arquivo', ref: path.resolve(c) };
    const t = await this.recebe(p, x, false);
    this.mudouPob = null;
    this.emit('muda', { ...this.parte('perfis'), mudouPob: null });
    return { texto: t ? `Build atualizada: ${t}.` : 'Build ligada ao arquivo.' };
  }
  naoLigaPob(c: string): void {
    const { p } = this.agora(), m = this.mudouPob;
    p.naoLiga = [...(p.naoLiga ?? []), m?.certa ? `${c} ${m.quando}` : c].slice(-50);
    this.mudouPob = null;
    this.salva();
    this.emit('muda', { mudouPob: null });
  }

  // ---------- personagem montado aqui, sem o Path of Building ----------
  /** O código que o motor abre é refeito a partir do personagem a cada mudança. */
  private refaz(p: PerfilSalvo): void { p.codigo = p.recebida = codifica(xmlDoJogo(p.jogo!, this.arvore(), pontosDe(this.p.dados)).xml); p.atualizado = Date.now(); }
  private jogo(): { p: PerfilSalvo; j: Personagem } { const p = this.perfil; if (!p?.jogo) throw new Error('Isso só vale para o personagem montado na Forja.'); return { p, j: p.jogo }; }
  private mudaJogo(texto: string, f: (j: Personagem) => void): Promise<void> {
    const { p, j } = this.jogo(), novo = structuredClone(j);
    f(novo);
    return this.muda(texto, () => { p.jogo = novo; this.refaz(p); });
  }
  /** o arquivo do registro: quem acha é o main.ts */
  arquivoLog: () => Promise<string> = async () => '';
  async achaPersonagens(): Promise<{ arquivo: string; lista: AchadoLog[] }> {
    const arquivo = await this.arquivoLog();
    if (!arquivo) return { arquivo: '', lista: [] };
    const d = this.arvore(), t = pontosDe(this.p.dados), l = await this.historia.personagens(arquivo);
    return { arquivo, lista: l.map((x) => eu.achado(x, d, t, this.b.perfis.find((y) => y.origem.tipo === 'jogo' && y.origem.ref === x.nome)?.id ?? '')) };
  }
  async criaDoJogo(nome: string): Promise<{ nome: string }> {
    const ja = this.b.perfis.find((x) => x.origem.tipo === 'jogo' && x.origem.ref === nome), a = await this.arquivoLog(), l = a ? (await this.historia.personagens(a)).find((x) => x.nome === nome) : undefined;
    if (ja) { this.escolhe(ja.id); await this.segueRegistro(true); return { nome: ja.nome }; }
    if (!l) throw new Error('Esse personagem não está mais no registro do jogo.');
    const r = this.guardaJogo(eu.doRegistro(l, this.arvore(), pontosDe(this.p.dados)));
    // a pessoa acabou de pedir para montar por ele: o acompanhamento liga junto, e a tela diz
    if (!this.aj.registro) this.mudaAjustes({ registro: true });
    return r;
  }
  criaMao(a: Api['jogo.criaMao']['a']): { nome: string } {
    const c = this.arvore().classes.find((x) => x.nome === a.classe);
    if (!c || (a.asc && !c.asc.some((x) => x.nome === a.asc))) throw new Error('Escolha a classe e a ascendência.');
    return this.guardaJogo(eu.novo(a.nome.trim() || a.asc || a.classe, a.classe, a.asc, Math.round(a.nivel)));
  }
  private guardaJogo(j: Personagem): { nome: string } {
    const p: PerfilSalvo = { id: randomUUID(), nome: j.nome.slice(0, 60), origem: { tipo: 'jogo', ref: j.nome }, jogo: j, skill: null, cenario: 'build', proprio: {}, nivel: null, objetivo: structuredClone(OBJETIVO), pecas: {}, mudancas: [], atualizado: 0, codigo: '', recebida: '', skills: [] };
    this.refaz(p);
    this.b.perfis.push(p);
    this.troca(p.id);
    return { nome: p.nome };
  }
  private seguindo = false;
  /** Aplica no personagem o que o jogo gravou de novo. `falha`: quem pediu quer saber por que não deu. */
  async segueRegistro(falha = false): Promise<string> {
    const p = this.perfil;
    if (!p?.jogo || this.seguindo) return '';
    this.seguindo = true;
    try {
      const a = await this.arquivoLog(), l = a ? (await this.historia.personagens(a)).find((x) => x.nome === p.origem.ref) : undefined;
      if (!l) { if (falha) throw new Error(a ? 'O registro do jogo não mostra esse personagem.' : 'O registro do jogo não foi encontrado. Escolha o arquivo Client.txt em Ajustes.'); return ''; }
      const novo = structuredClone(p.jogo), t = eu.segue(novo, l, this.arvore(), pontosDe(this.p.dados));
      if (!t || this.perfil !== p) return '';
      await this.muda(`pelo jogo: ${t}`, () => { p.jogo = novo; this.refaz(p); });
      return t;
    } catch (e) { if (falha) throw e; console.error('registro', (e as Error).message); return ''; } finally { this.seguindo = false; }
  }
  extras(): ExtrasJogo { return extrasDe(this.jogo().j, this.arvore(), pontosDe(this.p.dados), this.aj.itensEm === 'en'); }
  /** O jogo grava o clique antes de a pessoa confirmar: quem desistiu deixa pontos que ela não tem. */
  async esqueceSoltos(): Promise<void> { const f = new Set(this.extras().fora); await this.mudaJogo('pontos soltos do registro', (j) => { j.nos = j.nos.filter((n) => !f.has(n)); }); }
  async mudaExtras(a: Api['jogo.muda']['a']): Promise<void> {
    // conferir sem mudar nada não refaz a conta
    if (Object.keys(a).every((k) => k === 'bonusOk' || k === 'vazios')) { Object.assign(this.jogo().j, a); this.salva(); return this.diz('perfis'); }
    if (a.asc && !this.arvore().classes.find((c) => c.nome === this.jogo().j.classe)?.asc.some((x) => x.nome === a.asc)) throw new Error('Essa ascendência é de outra classe.');
    await this.mudaJogo(a.nivel != null ? `nível ${a.nivel}` : a.asc != null ? 'ascendência' : a.atributos ? 'pontos de atributo' : a.arma ? 'conjunto de armas na mão' : 'bônus e escolhas', (j) => { Object.assign(j, a); if (a.asc != null) { const deOutra = new Set(this.arvore().nos.filter((x) => x.a && x.a !== a.asc).map((x) => x.i)); j.nos = j.nos.filter((x) => !deOutra.has(x)); } });
  }
  /**
   * Uma peça ou gema que a pessoa copiou no jogo e colou aqui, dizendo que é dela. Só escolhe o lugar sozinha quando não há dúvida:
   * um lugar só, ou um único vazio entre os do conjunto de armas principal. Peça que a build não aceita é erro, não vira dado.
   */
  async registra(texto: string, slot?: string, de: 'copiado' | 'foto' = 'copiado'): Promise<Registrado> {
    const { p, j } = this.jogo();
    const g = slot ? null : await this.motor.solto<{ info: Peca; lido?: { gema: string | null; extras: Record<string, number> } }>('procuraveis', { texto }).catch(() => null), en = g?.lido?.gema;
    this.mesma(p);
    if (g && en) {
      const x = gemaDe(en);
      if (x.suporte) return { tipo: 'gema', en, nome: x.pt, suporte: true };
      await this.mudaJogo(`habilidade ${x.pt}`, (n) => eu.poeSkill(n, { en, nivel: Math.min(40, Math.max(1, nivelDaGema(texto) ?? g.lido?.extras['gem_level'] ?? 1)), exato: true, qualidade: g.info.q || 0, de, ...(g.info.corrompido ? { corr: true } : {}) }));
      return { tipo: 'gema', en, nome: x.pt, suporte: false };
    }
    const r = await this.pergunta<{ raw: string; slots: string[] | object; info: Peca }>('ler', { texto, todos: true }), l = lista<string>(r.slots), nome = r.info.nomePt;
    this.mesma(p);
    if (!l.length) throw new Error(r.info.tipo === 'Jewel' ? 'Nenhum encaixe de joia está marcado na sua árvore. Marque o encaixe em Árvore passiva e registre de novo.' : r.info.tipo === 'Quiver' ? 'A aljava precisa do arco. Registre o arco antes.' : 'Essa peça não entra em nenhum espaço do personagem. Se ela depende da arma, registre a arma antes.');
    const nomes = new Map((this.minha?.pecas ?? []).map((x) => [x.slot, x.nome])), joias = new Map((this.minha?.passivas?.joias ?? []).map((x) => [`Jewel ${x.no}`, x.nome])), atual = (s: string) => (j.pecas[s] ? (nomes.get(s) ?? joias.get(s) ?? 'ocupado') : '');
    if (slot && !l.includes(slot)) throw new Error('Essa peça não entra nesse espaço.');
    // joia que age em volta dela muda de efeito conforme o encaixe: aí quem diz é a pessoa
    const deRaio = /^Radius: |in Radius/m.test(r.raw);
    // a mesma peça copiada de novo não ocupa o segundo anel
    const igual = l.find((s) => j.pecas[s]?.raw === r.raw), comuns = l.filter((s) => !/Swap/.test(s)), livres = comuns.filter((s) => !j.pecas[s]);
    // com a arma principal já no lugar, a próxima pode ser da segunda mão ou do outro conjunto
    const segunda = livres[0] === 'Weapon 2' && (l.includes('Weapon 1 Swap') || !!j.pecas['Weapon 1 Swap']);
    const certo = slot ?? igual ?? (l.length === 1 ? l[0] : (livres.length === 1 && !segunda) || (livres.length && !deRaio && comuns.every((s) => /^(Charm|Jewel)/.test(s))) ? livres[0] : null);
    if (!certo) return { tipo: 'escolhe', nome, raw: texto, lugares: l.map((s) => ({ slot: s, atual: atual(s), ...(/^Jewel \d/.test(s) ? { perto: pertoDe(this.arvore(), Number(s.slice(6)), this.aj.itensEm === 'en') } : {}) })) };
    const antes = atual(certo);
    if (!j.pecas[certo] && !j.vazios?.includes(certo)) this.remede();
    if (j.pecas[certo]?.raw !== r.raw) await this.mudaJogo(`peça nova em ${certo}`, (n) => { n.pecas[certo] = { raw: r.raw, de, quando: Date.now() }; n.vazios = n.vazios?.filter((s) => s !== certo); });
    return { tipo: 'peca', slot: certo, nome, antes };
  }
  async poeSkills(l: HabilidadeJogo[]): Promise<void> { await this.mudaJogo('habilidades', (j) => { j.skills = l.map((s) => ({ ...s, suportes: [...new Set(s.suportes)] })); }); }
  async ponto(no: number, conjunto: Conjunto): Promise<{ texto: string }> {
    const { p, j } = this.jogo(), n = structuredClone(j), texto = eu.ponto(n, no, conjunto, this.arvore());
    void this.muda(texto, () => { p.jogo = n; this.refaz(p); });
    return { texto: `${texto}.` };
  }
  async partes(en: string): Promise<Api['jogo.partes']['r']> { return lista((await this.pergunta<{ l: unknown }>('partes', { en })).l); }
  async suportes(en: string): Promise<string[]> { return lista<string>((await this.pergunta<{ l: unknown }>('suportes', { en })).l); }
  gemas(): GemaLista[] { return listaGemas(this.p.dados); }

  private fotografa(p: PerfilSalvo, texto: string): void {
    p.mudancas.push({ ...(p.jogo ? { jogo: structuredClone(p.jogo) } : {}), quando: Date.now(), texto, codigo: p.codigo, pecas: { ...p.pecas }, nivel: p.nivel, skills: structuredClone(p.skills), skill: p.skill });
    if (p.mudancas.length > 20) p.mudancas.shift();
  }
  private muda(texto: string, f: (p: PerfilSalvo) => void): Promise<void> {
    const p = this.perfil;
    if (!p) throw new Error('Carregue uma build antes.');
    if (texto) this.fotografa(p, texto);
    f(p);
    this.salva();
    this.releMinha();
    this.diz('perfis');
    return this.calcula();
  }
  /** O que a pessoa escolheu em Melhorar uma peça. Não mexe em conta nenhuma. */
  filtros(f: FiltrosMelhora | null): void { const p = this.perfil; if (!p) return; const vale = () => JSON.stringify([p.filtros?.resist, p.filtros?.regras]), era = vale(), antes = JSON.stringify(p.filtros); if (f) p.filtros = f; else delete p.filtros; this.salva(); this.diz('perfis'); if (JSON.stringify(p.filtros) !== antes) this.paraAnalise(); if (era !== vale()) this.melhorias.reve(); }
  desfaz(): { texto: string } {
    const m = this.perfil?.mudancas.at(-1);
    if (!m) throw new Error('Não há nada para desfazer.');
    void this.muda('', (p) => { p.mudancas.pop(); Object.assign(p, { codigo: m.codigo, pecas: m.pecas, nivel: m.nivel, skills: m.skills }, m.jogo ? { jogo: m.jogo } : {}, m.skill !== undefined ? { skill: m.skill } : {}); });
    return { texto: `Desfeito: ${m.texto}.` };
  }
  ajusta(a: Api['build.ajusta']['a']): void {
    // o objetivo só muda como os números são julgados: não precisa refazer a conta
    if (a.objetivo) { const p = this.perfil; if (!p) throw new Error('Carregue uma build antes.'); p.objetivo = a.objetivo; this.salva(); this.diz('perfis'); this.melhorias.reve(); if (Object.keys(a).length === 1) return; }
    // o dano da referência foi feito contra o inimigo antigo: não serve mais para comparar
    if ((a.cenario && a.cenario !== this.perfil?.cenario) || a.proprio || a.combate) { this.semFase(); this.diz('ref'); }
    void this.muda(a.nivel !== undefined ? 'nível' : '', (p) => Object.assign(p, a));
  }
  /** Troca o conjunto do Path of Building que está valendo. O que a pessoa tinha trocado à mão naquele conjunto fica no Desfazer. */
  conjunto(tipo: keyof Conjuntos, i: number): void {
    const l = this.sets?.[tipo];
    if (!l?.[i]) throw new Error('Esse conjunto não existe mais na build.');
    if (l[i].ativo) return;
    void this.muda(`${{ gemas: 'gemas', pecas: 'peças', arvore: 'árvore' }[tipo]}: ${l[i].nome}`, (p) => { p.codigo = codifica(comConjunto(decodifica(p.codigo), tipo, i)); if (tipo === 'pecas') p.pecas = {}; if (tipo === 'gemas') { p.skills = []; p.skill = null; } });
  }
  veste(slot: string, raw: string): void {
    if (this.perfil?.jogo && !this.perfil.jogo.pecas[slot] && !this.perfil.jogo.vazios?.includes(slot)) this.remede();
    if (this.perfil?.jogo) return void this.mudaJogo(`peça nova em ${slot}`, (j) => { j.pecas[slot] = { raw, de: 'copiado', quando: Date.now() }; });
    void this.muda(`peça nova em ${slot}`, (p) => { p.pecas = { ...p.pecas, [slot]: raw }; });
  }
  larga(slot: string): void {
    if (this.perfil?.jogo) return void this.mudaJogo(`sem peça em ${slot}`, (j) => { delete j.pecas[slot]; });
    void this.muda(`peça da build em ${slot}`, (p) => { const { [slot]: _, ...r } = p.pecas; p.pecas = r; });
  }
  codigo(): string { const p = this.perfil; if (!p) throw new Error('Carregue uma build antes.'); return p.codigo; }
  /**
   * Acha a Rage pelo DPS que a tela do jogo mostra, e põe na conta quando ela explica o número. Só vale se a habilidade está
   * na build com o nível lido: com o nível errado, a diferença seria do nível.
   */
  async identifica(l: SkillLida[]): Promise<LeituraRage | null> {
    const v = l.filter((s) => !s.suporte && s.certeza >= 2 && s.valores['dps'] > 0 && s.valores['nivel'] > 0);
    if (!v.length || !this.perfil) return null;
    const p = this.perfil, r = await this.pergunta<LeituraRage & { nada?: boolean }>('rage', { skills: v.map((s) => ({ en: s.en, dps: s.valores['dps'], nivel: s.valores['nivel'] })) });
    if (r.nada) return null;
    const vale = r.rage;
    if (vale == null) return r;
    if (vale > 0 && vale < r.max) { const { rage: _, ...resto } = r; return { ...resto, talvez: vale }; }
    p.rageLida = { quando: Date.now(), rage: vale, max: r.max };
    const era = this.resumo?.estados?.find((x) => x.id === 'rage')?.atual;
    if (era !== vale) this.ajusta({ combate: { ...p.combate, rage: vale >= r.max ? CHEIA : vale } });
    else { this.salva(); this.diz('perfis'); }
    return r;
  }
  /** Depois de uma espera: o resultado é da build em que o pedido começou, nunca da que a pessoa abriu no meio. */
  private mesma(p: PerfilSalvo): void { if (this.perfil?.id !== p.id) throw new Error('Você abriu outra build. Tente de novo.'); }
  /** Os suportes que a build já tem numa habilidade. */
  suportesDe(en: string): string[] { return this.perfil?.jogo?.skills.find((s) => s.en === en)?.suportes ?? this.minha?.grupos.find((g) => g.gemas[0]?.nome === en)?.gemas.slice(1).map((g) => g.nome) ?? []; }
  /** A ficha do jogo diz quantos pontos de atributo foram para cada lado. Só fica se a conta refeita bater com a ficha. */
  async descobreAtributos(lida: Tres): Promise<{ texto: string }> {
    this.jogo();
    const conta = (): Tres => { const f = this.resumo?.conta?.ficha ?? {}; return { str: f['Str'] ?? 0, dex: f['Dex'] ?? 0, int: f['Int'] ?? 0 }; }, { total, ...tem } = this.extras().atributos, era = conta();
    if (!total) return { texto: confere(era, lida) ? 'Os atributos da conta já são os do jogo.' : 'Nenhum ponto de atributo na sua árvore. A diferença vem de uma peça ou de um bônus de missão que falta.' };
    const { p, j } = this.jogo(), volta = j.atributos, prova1 = async (atributos: Tres) => { await this.mudaExtras({ atributos }); this.mesma(p); };
    let r = divideAtributos(total, tem, era, lida);
    if (r) await prova1(r);
    if (!r || !confere(conta(), lida)) {
      // com aumento de Força, Destreza ou Inteligência na build, o ponto vale mais: uma conta de prova diz quanto
      const prova = perto(total, tem, era, lida);
      await prova1(prova);
      r = divideAtributos(total, tem, era, lida, valor(tem, era, prova, conta()));
      if (r) await prova1(r);
    }
    if (!r || !confere(conta(), lida)) {
      await this.mudaJogo('pontos de atributo como estavam', (n) => { n.atributos = volta; });
      return { texto: 'Os atributos do jogo não fecham com os da build, então nada mudou. Falta uma peça, um bônus de missão ou uma passiva.' };
    }
    return { texto: `Pontos de atributo descobertos: ${r.str} em Força, ${r.dex} em Destreza e ${r.int} em Inteligência. A conta bate com o jogo.` };
  }
  async aplicaSkills(l: SkillLida[]): Promise<{ texto: string }> {
    const v = l.filter((s) => !s.suporte && s.certeza >= 2), { p } = this.agora();
    if (!v.length) throw new Error('Nenhuma habilidade lida com certeza.');
    // a foto não mostra qual parte da habilidade a pessoa escolheu nem as gemas ligadas dentro dela: ficam as que a build já tinha
    const guardado = (en: string, suportes: number): Partial<SkillSalva> => { const s = this.perfil?.jogo?.skills.find((x) => x.en === en); return { ...(s?.dentro?.length && suportes ? { dentro: s.dentro } : {}), ...(s?.parte ? { parte: s.parte } : {}) }; };
    await this.muda(`${v.length} habilidades lidas`, (p) => {
      p.skills = [...p.skills.filter((x) => !v.some((s) => s.en === x.en && (!x.id || s.suportes.length))), ...v.map((s) => ({ en: s.en, nivel: s.valores['nivel'] ?? null, base: null, qualidade: s.valores['qualidade'] ?? null, suportes: s.suportes, ...guardado(s.en, s.suportes.length) }))];
    });
    this.mesma(p);
    const g = await this.identifica(l).catch((e: Error) => { console.error('rage', e.message); return null; });
    // a Rage lida refaz a conta: o DPS do jogo só se compara com a conta pronta
    if (g?.rage != null) await this.calcula();
    this.mesma(p);
    const telas = v.filter((s) => s.valores['dps'] > 0).sort((a, b) => b.valores['dps'] - a.valores['dps']).map((s) => this.prende(s.en, s.valores['dps']));
    if (telas.some(Boolean)) await this.muda('', () => undefined);
    return { texto: (v.length === 1 ? '1 habilidade aplicada na build.' : `${v.length} habilidades aplicadas na build.`) + (g?.rage != null ? ` Rage identificada: ${g.rage} de ${g.max}.` : '') + (telas.find(Boolean) ?? '') };
  }

  /** O DPS do painel do jogo vira o ponto de partida. Longe demais da conta, falta ou sobra algo na build, e a pessoa precisa saber. */
  private prende(en: string, dps: number): string {
    const p = this.perfil!, s = this.resumo?.skills.find((x) => x.gema === en && (x.jogo ?? 0) > 0), N = (x: number): string => Math.round(x).toLocaleString('pt-BR');
    if (!s) return '';
    const conta = doPainel(s) / (p.tela?.[en]?.fator ?? 1), un = s.painelUso ? 'dano por uso' : 'DPS', fator = fatorTela(dps, conta), luta = this.resumo?.usar === s.id ? this.resumo.conta?.jogo?.luta : 0, { [en]: _, ...resto } = p.tela ?? {};
    p.tela = { ...resto, [en]: { dps, fator: fator ?? 1, quando: Date.now(), ...(s.painel != null ? { painel: true as const } : {}), ...(fator ? {} : { longe: conta }) } };
    return fator ? ` ${s.pt} agora parte dos ${N(dps)} de ${un} que o jogo mostra.` : ` Em ${s.pt}, o jogo mostra ${N(dps)} de ${un} e a conta dá ${N(conta)}. É longe demais para usar: ${luta && fatorTela(dps, luta) ? 'o seu painel parece ter Rage ou cargas ativas. Diga em Resumo quais você tem.' : 'confira os suportes, o grau deles e as peças.'}`;
  }
  /** Peça registrada num espaço que a Forja não conhecia é, quase sempre, uma que já estava no corpo: o DPS lido do jogo já a contava. */
  private remede(): void { for (const t of Object.values(this.perfil?.tela ?? {})) t.remede = true; }
  /** O que a pessoa copiou à mão do painel do jogo: o nível e o DPS de uma habilidade. Faz o mesmo que a leitura da tela. */
  async doPainel({ en, nivel: digitado, qualidade, dps }: { en: string; nivel?: number; qualidade?: number; dps?: number | null }): Promise<{ texto: string }> {
    const p = this.agora().p, s = this.resumo?.skills.find((x) => x.gema === en);
    if (!s) throw new Error('Essa habilidade não está mais na build.');
    const nivel = digitado ?? s.nivel, outra = qualidade != null && qualidade !== s.qualidade;
    let texto = '';
    if (nivel !== s.nivel || outra) {
      // o DPS já copiado continua sendo o do jogo: com o nível certo, o ajuste dele é medido de novo
      if (p.tela?.[en]) p.tela[en].remede = true;
      await this.aplicaSkills([{ nome: s.pt, en, suporte: false, certeza: 3, valores: { nivel, ...(outra ? { qualidade } : {}) }, suportes: [] }]);
      this.mesma(p);
      const ficou = this.resumo?.skills.find((x) => x.gema === en)?.nivel;
      texto = ficou === nivel ? `${s.pt} no nível ${nivel}${outra ? ` e ${qualidade}% de qualidade` : ''}, como no jogo.` : `${s.pt} ficou no nível ${ficou ?? 'desconhecido'}, e o jogo mostra ${nivel}. Confira as peças que dão nível.`;
    }
    if (dps === null) { if (p.tela) delete p.tela[en]; texto = `${s.pt} voltou a usar a conta da Forja.`; }
    else if (dps != null) texto = `${texto} ${this.prende(en, dps) || ' Esta habilidade não tem DPS no painel do jogo.'}`.trim().replace(/ {2,}/g, ' ');
    if (dps !== undefined) await this.muda('', () => undefined);
    return { texto };
  }

  /**
   * O que o painel do jogo não mostra: a mesma habilidade contra cada inimigo. Parte do DPS que o jogo mostra e não mexe nele.
   */
  async extrasDano(): Promise<ExtrasDano> {
    const v = this.agora(), skill = this.resumo?.usar;
    if (!skill) throw new Error('Esta build não tem habilidade que causa dano.');
    const f = v.p.tela?.[gemaDoId(skill)]?.fator ?? 1, inimigos: ExtrasDano['inimigos'] = [], s = { ...v.s, manual: skill };
    for (const { id, nome } of CENARIOS) if (id !== 'build') {
      const r = await this.pergunta<ResumoBruto>('abrir', {}, { p: v.p, s: { ...s, cenario: id } });
      if (r.usar === skill && r.conta && r.conta.dps > 0) inimigos.push({ id, nome, dps: r.conta.dps * f });
    }
    return { skill, inimigos };
  }

  // ---------- builds de referência ----------
  private arqRef(id: string): string { return path.join(this.p.usuario, 'referencias', `${id}.json`); }
  private leRef(id: string): RefSalva | null { const r = seguro(id) ? le<RefSalva>(this.arqRef(id)) : null; return r && Array.isArray(r.fases) && r.fases.length ? r : null; }
  /** Um guia do Mobalytics ou do Maxroll, com o código do Path of Building de cada fase que deu para montar. */
  private async guia(f: Extract<Fonte, { tipo: 'mobalytics' | 'pagina' | 'maxroll' }>, pagina: (url: string) => Promise<string>): Promise<{ r: Omit<RefSalva, 'id' | 'importada'>; fase: number | null }> {
    if (f.tipo === 'maxroll') {
      const r = await maxroll(f, this.arvore(), this.p.dados);
      this.soltaArvore();
      r.fases.forEach((x, i) => { x.calcula = true; x.avisos = r.montagens[i].faltas; });
      return { r: { ...r, codigos: r.fases.map(() => '') }, fase: null };
    }
    const g = await this.motorRef.solto<{ nome: string; slug: string; classe: string; ascendencia: string; fases: { id: string; titulo: string; dados: unknown }[] }>('guia', { pagina: f.tipo === 'pagina' ? f.texto : await pagina(f.url) });
    const fases: Fase[] = [], codigos: string[] = [];
    for (const x of g.fases) {
      try {
        const m = await this.motorRef.solto<{ codigo: string; faltas: string[] | object; nivel: number }>('montar', { classe: g.classe, ascendencia: g.ascendencia, fase: x.dados });
        const l = leBuild(decodifica(m.codigo)).ativa, pist = tituloFase(x.titulo);
        fases.push({ ...l, id: x.id, ...pist, avisos: Array.isArray(m.faltas) ? m.faltas : [] });
        codigos.push(m.codigo);
      } catch (e) { console.error('fase', x.titulo, (e as Error).message); }
    }
    if (!fases.length) throw new Error('Não foi possível montar nenhuma fase desse guia.');
    const i = f.tipo === 'mobalytics' && f.fase ? fases.findIndex((x) => x.id === f.fase) : -1;
    return { r: { nome: g.nome, classe: g.classe, ascendencia: g.ascendencia, origem: { tipo: 'mobalytics', url: f.tipo === 'mobalytics' ? f.url : `https://mobalytics.gg/poe-2/builds/${g.slug}` }, notas: '', principal: fases[0].grupos[0]?.gemas[0]?.pt ?? '', fases, codigos }, fase: i < 0 ? null : i };
  }
  async importaRef(texto: string, pagina: (url: string) => Promise<string>): Promise<{ nome: string }> {
    const f = reconhece(texto), em = this.aj.itensEm;
    let r: Omit<RefSalva, 'id' | 'importada'>, fase = 0;
    if (f.tipo === 'mobalytics' || f.tipo === 'pagina' || f.tipo === 'maxroll') {
      const g = await this.guia(f, pagina);
      r = g.r; fase = g.fase ?? 0;
    } else {
      const c = codifica(decodifica(await this.codigoDe(f))), l = leBuild(decodifica(c));
      fase = Math.max(0, l.fases.findIndex((x) => JSON.stringify([x.grupos, x.passivas]) === JSON.stringify([l.ativa.grupos, l.ativa.passivas])));
      r = { nome: (f.tipo === 'ninja' ? f.personagem : '') || `${l.asc || l.classe}${l.principal ? `, ${l.principal}` : ''}`, classe: l.classe, ascendencia: l.asc, origem: { tipo: f.tipo === 'ninja' ? 'ninja' : 'pob', url: f.tipo === 'ninja' ? f.url : '' }, notas: l.notas, principal: l.principal, fases: l.fases, codigos: [c] };
    }
    await this.traduz(r.fases, em);
    const ja = r.origem.url ? this.b.refs.find((x) => this.refsLeves.has(x.id) && this.leRef(x.id)?.origem.url === r.origem.url) : undefined;
    const x: RefSalva = { ...r, nome: r.nome.slice(0, 80), id: ja?.id ?? randomUUID(), importada: Date.now(), nomes: em };
    grava(this.arqRef(x.id), x);
    this.refsLeves.set(x.id, leve(x));
    if (ja) ja.fase = fase; else this.b.refs.push({ id: x.id, fase });
    this.escolheRef(x.id);
    const s = this.sugerida();
    if (s != null && !fase) this.fase(s);
    return { nome: x.nome };
  }
  escolheRef(id: string): void {
    const r = this.leRef(id);
    if (!r) throw new Error('Essa referência não existe mais.');
    this.ref = r; this.b.refAtiva = id; this.semFase();
    this.salva(); this.diz('refs', 'ref');
    void this.nomeiaRef();
  }
  fase(i: number): void {
    const x = this.b.refs.find((r) => r.id === this.b.refAtiva);
    if (!x || !this.ref?.fases[i]) return;
    x.fase = i; this.semFase();
    this.salva(); this.diz('ref');
  }
  apagaRef(id: string): void {
    if (!this.refsLeves.has(id)) return;
    for (const a of [this.arqRef(id), this.arqRef(id) + '.bak']) if (existsSync(a)) unlinkSync(a);
    this.refsLeves.delete(id);
    this.b.refs = this.b.refs.filter((r) => r.id !== id);
    if (this.b.refAtiva === id) { this.b.refAtiva = this.b.refs[0]?.id ?? null; this.ref = this.b.refAtiva ? this.leRef(this.b.refAtiva) : null; this.semFase(); }
    this.salva(); this.diz('refs', 'ref');
  }
  /** O código do Path of Building de uma fase do guia. O do Maxroll é feito aqui, na primeira vez. */
  private async monta(r: Omit<RefSalva, 'id' | 'importada'>, i: number): Promise<string> {
    const x = r.montagens?.[i];
    if (!r.codigos[i] && x) {
      const m = await this.motorRef.solto<{ codigo: string; faltas: string[] | object }>('montar', { classe: r.classe, ascendencia: r.ascendencia, fase: x });
      r.codigos[i] = m.codigo;
      r.fases[i].avisos = [...x.faltas, ...(Array.isArray(m.faltas) ? m.faltas as string[] : [])];
    }
    return r.codigos[i] ?? '';
  }
  /** Código do Path of Building da fase escolhida; vazio quando a origem não permite calcular. */
  private async codigoFase(): Promise<string> {
    const r = this.ref, i = this.faseI, f = r?.fases[i];
    if (!r || !f?.calcula) return '';
    if (r.origem.tipo !== 'mobalytics' && r.origem.tipo !== 'maxroll') return codifica(comFase(decodifica(r.codigos[0]), Number(f.id) - 1));
    const novo = !r.codigos[i], c = await this.monta(r, i);
    if (novo && c) { grava(this.arqRef(r.id), r); if (this.ref === r) this.diz('ref'); }
    return c;
  }
  async calculaRef(): Promise<void> {
    const r0 = this.ref, i0 = this.faseI, c = await this.codigoFase();
    // a pessoa mudou de fase ou de guia enquanto esta era montada
    if (this.ref !== r0 || this.faseI !== i0) return;
    if (!c) throw new Error('Esta referência não traz os dados que o cálculo precisa. Dá para comparar gemas, peças e passivas, mas não o dano.');
    this.semFase();
    const vez = this.vezRef;
    this.calculandoFase = true;
    this.diz('ref');
    try {
      const p = this.perfil;
      const r = await this.motorRef.conta<Resumo>({ codigo: semMark(c), pecas: {}, nivel: null, skills: [], cenario: p?.cenario ?? 'build', proprio: p?.proprio ?? {}, combate: semId(p?.combate), manual: null }, 'abrir');
      if (vez === this.vezRef) this.resumoFase = r;
    } finally { if (vez === this.vezRef) { this.calculandoFase = false; this.diz('ref'); } }
  }
  async usaRef(): Promise<{ nome: string }> {
    const r = this.ref, i = this.faseI, c = await this.codigoFase();
    if (!r || !c) throw new Error('Esta referência não pode virar a sua build: faltam dados para o cálculo.');
    const g = r.origem.tipo === 'mobalytics' || r.origem.tipo === 'maxroll';
    return this.poe(c, r.nome, g ? { tipo: 'guia', ref: `${r.origem.url}#${r.fases[i].id}` } : { tipo: 'codigo', ref: '' }, r.fases[i].avisos);
  }

  // ---------- peças ----------
  async compara(a: Api['item.compara']['a']): Promise<Comparacao> {
    if (!a.texto && !a.raw) throw new Error('Falta o item.');
    const v = this.agora(), r = await this.pergunta<Cru>('comparar', { ...(await this.alvo(1, v)), ...a }, v), { op } = this.julgada(r);
    for (const o of op) if (/^Jewel \d/.test(o.slot)) o.perto = pertoDe(this.arvore(), Number(o.slot.slice(6)), this.aj.itensEm === 'en');
    // o modo de usar da joia, escrito embaixo dela, não é um atributo que faltou calcular
    const naoCalculado = lista<string>(r.naoCalculado).filter((x) => !/^(Insira-a em um encaixe de joia|Place into an allocated Jewel Socket)/i.test(x));
    return { ...r, naoCalculado, op: this.ordena(op, r.antes.conjunto) };
  }
  /** O melhor lugar para a peça vem primeiro. */
  private ordena(op: Comparacao['op'], conjunto?: number): Comparacao['op'] {
    const ruim = (x: (typeof op)[number]) => (x.veredito.selo === 'Incompativel' ? 2 : x.veredito.selo === 'Minimo' ? 1 : 0);
    return op.sort((x, y) => ruim(x) - ruim(y) || y.veredito.pontos - x.veredito.pontos || Number(reserva(x.slot, conjunto)) - Number(reserva(y.slot, conjunto)));
  }
  atual(slot: string): Promise<{ raw: string | null; info: Peca | null }> { return this.pergunta('atual', { slot }); }
  /** Quanto cada atributo da peça contribui: a conta com ela inteira contra a conta sem aquela linha. */
  async linhas(slot: string, raw: string): Promise<Api['item.linhas']['r']> {
    const v = this.agora(), r = await this.pergunta<Medidos<{ t: string; pt: string }>>('linhas', { ...(await this.alvo(undefined, v)), slot, item: raw }, v);
    return lista<Medido<{ t: string; pt: string }>>(r.l).map(({ muda, ...x }) => ({ ...x, v: variacoes(com(r.antes, muda), r.antes) })).filter((x) => Object.keys(x.v).length);
  }
  /** As runas da peça em uso e a troca que a pessoa quer ver. Nada entra na build: isso é um pedido à parte, com a peça já montada. */
  async runas(slot: string, runas: string[] | null): Promise<Runas> {
    const r = await this.pergunta<Omit<Runas, 'comp'> & { raw?: string }>('runas', { slot, ...(runas ? { runas } : {}) });
    const { raw, ...x } = r, atuais = lista<string>(r.atuais), muda = !!raw && JSON.stringify(runas) !== JSON.stringify(atuais);
    return { ...x, atuais, runas: runas ?? atuais, lugares: lista(r.lugares), semNome: lista(r.semNome), fora: lista(r.fora), l: lista<Runas['l'][number]>(r.l).map((y) => ({ ...y, linhas: lista(y.linhas) })), comp: muda ? semParadas(await this.compara({ raw, slots: [r.slot] })) : null };
  }
  async rendeRunas(slot: string, runas: string[], i: number): Promise<Api['runas.mede']['r']> {
    if (i >= runas.length) throw new Error('Esse encaixe não existe.');
    const v = this.agora(), r = await this.pergunta<Medidos<{ nome: string }>>('rendeRunas', { ...(await this.alvo(undefined, v)), slot, runas, i: i + 1 }, v);
    return lista<Medido<{ nome: string }>>(r.l).map(({ muda, ...x }) => ({ ...x, v: variacoes(r.antes, com(r.antes, muda)) }));
  }
  /** De quem é o dano da conta: a habilidade testada, quando ela causa dano; senão, a principal, que é quem recebe o efeito dela. */
  private async paraSuportes(alvo: string, de: string, v: Vez): Promise<string> {
    const r = await this.pergunta<ResumoBruto>('abrir', {}, v), l = lista<Resumo['skills'][number]>(r.skills), s = l.find((x) => x.id === alvo);
    if (!s) throw new Error('Essa habilidade não está mais na build. Escolha outra.');
    return l.find((x) => x.id === de)?.id ?? (s.dps > 0 ? alvo : (r.usar ?? ''));
  }
  /** Os suportes de uma habilidade e a troca que a pessoa quer ver. Nada entra na build: isso é `usaSuportes`. */
  async trocaSuportes(alvo: string, suportes: string[] | null, de: string): Promise<Suportes> {
    type R = Omit<Suportes, 'alvo' | 'de' | 'suportes' | 'teto' | 'troca'> & { antes?: Conta; novo?: Conta; perde?: string[] | object; nivelPersonagem?: number };
    if (suportes && new Set(suportes).size !== suportes.length) throw new Error('O mesmo suporte não entra duas vezes na mesma habilidade.');
    const v = this.agora(), skill = await this.paraSuportes(alvo, de, v), r = await this.pergunta<R>('trocaSuportes', { ...(await this.alvo(1, v, skill)), alvo, ...(suportes ? { suportes } : {}) }, v);
    const atuais = lista<string>(r.atuais), teto = Math.max(MAX_SUPORTES, atuais.length), { antes, novo } = r;
    if (suportes && suportes.length > teto) throw new Error(`Uma habilidade aceita no máximo ${teto} suportes.`);
    const muda = !!suportes && JSON.stringify([...suportes].sort()) !== JSON.stringify([...atuais].sort());
    return {
      alvo, de: skill, atuais, suportes: suportes ?? atuais, teto, limite: r.limite, fora: lista(r.fora), semEfeito: lista(r.semEfeito),
      l: lista<Suportes['l'][number]>(r.l).map((x) => { const g = gemaDe(x.nome, true); return { ...x, pt: g.pt, cor: g.cor, familias: lista(x.familias) }; }),
      // tirar um suporte não é um suporte que parou de funcionar: esses a tela diz pelo nome
      troca: muda && antes && novo ? { antes, novo, veredito: julga(antes, { ...novo, suportes: antes.suportes }, { nivelItem: 0, nivelPersonagem: r.nivelPersonagem ?? 0, perde: lista<string>(r.perde).map((x) => gemaDe(x).pt), regua: this.aj.regua, objetivo: v.p.objetivo, resist: v.p.filtros?.resist }) } : null,
    };
  }
  async rendeSuportes(alvo: string, suportes: string[], i: number, de: string): Promise<Api['suportes.mede']['r']> {
    if (i > suportes.length) throw new Error('Esse encaixe não existe.');
    const v = this.agora(), skill = await this.paraSuportes(alvo, de, v), r = await this.pergunta<Medidos<{ nome: string }>>('rendeSuportes', { ...(await this.alvo(undefined, v, skill)), alvo, suportes, i: i + 1 }, v);
    return lista<Medido<{ nome: string }>>(r.l).map(({ muda, ...x }) => ({ ...x, v: variacoes(r.antes, com(r.antes, muda)) }));
  }
  /** A troca passa a valer na build. Dá para desfazer. */
  async usaSuportes(alvo: string, suportes: string[]): Promise<void> {
    await this.trocaSuportes(alvo, suportes, '');
    const { p } = this.agora(), s = this.resumo?.skills.find((x) => x.id === alvo);
    if (!s) throw new Error('Essa habilidade não está mais na build. Escolha outra.');
    const en = s.gema, texto = `suportes de ${gemaDe(en).pt}`;
    if (!p.jogo) return void this.muda(texto, (q) => { q.skills = [...q.skills.filter((x) => x.id !== alvo), { en, id: alvo, nivel: null, base: null, qualidade: null, suportes }]; });
    // a mesma habilidade montada duas vezes: vale a da vez certa
    const dada = !!s.fonte && !this.copiada(p, en), vez = Number(alvo.split('#').pop()) - 1, tem = p.jogo.skills.flatMap((x, k) => (x.en === en && !!x.dada === dada ? [k] : [])), k = tem[s.fonte ? 0 : vez] ?? tem[0];
    void this.mudaJogo(texto, (j) => {
      if (k != null) j.skills[k].suportes = suportes;
      // a 0.7.3 guardava os suportes à parte da cópia, e valiam os guardados
      if (s.fonte && !dada) j.skills = j.skills.filter((x) => x.en !== en || !x.dada);
      else if (s.fonte) j.skills.push({ en, nivel: 1, qualidade: 0, suportes, conjunto: 0, de: 'mao', dada: true });
    });
  }
  /** Todos os atributos que cabem na peça, mesmo os que não mudam nada na build de agora. */
  private async rendeTudo(slot: string, nivel: number, sobre?: { raw: string; tipo: 'Prefix' | 'Suffix' }, v = this.agora()): Promise<Rende[]> {
    const r = await this.pergunta<Medidos<Omit<Rende, 'v'>>>('rende', { ...(await this.alvo(undefined, v)), slot, nivel, ...sobre }, v);
    return lista<Medido<Omit<Rende, 'v'>>>(r.l).map(({ muda, ...x }) => ({ ...x, v: variacoes(r.antes, com(r.antes, muda)) }));
  }
  async rende(slot: string, nivel: number, sobre?: { raw: string; tipo: 'Prefix' | 'Suffix' }): Promise<Rende[]> {
    return (await this.rendeTudo(slot, nivel, sobre)).filter((x) => Object.keys(x.v).length);
  }
  async passos(): Promise<Api['melhora.passos']['r']> {
    const v = this.agora(), r = await this.pergunta<Medidos<{ t: string; pt: string }>>('passos', { ...(await this.alvo(undefined, v)), passos: PASSOS }, v);
    return lista<Medido<{ t: string; pt: string }>>(r.l).map(({ muda, ...x }) => ({ ...x, v: variacoes(r.antes, com(r.antes, muda)) })).filter((x) => Object.keys(x.v).length);
  }
  /** As linhas da peça em uso, como o site as procura. As de runa não contam: quem compra põe as próprias. */
  private async daPeca(slot: string): Promise<LinhaBusca[]> {
    const raw = (await this.atual(slot)).raw;
    if (!raw) return [];
    const r = await this.motor.solto<{ info: Peca; linhas: { id: string; t: string }[] | object }>('procuraveis', { raw }), l = junta(lista<Peca['linhas'][number]>(r.info.linhas).filter((x) => x.k !== 'runa')), b = linhasDeBusca(l, lista(r.linhas), raw);
    return l.map((x) => b.find((y) => y.t === x.t) ?? { id: '', t: x.t, pt: x.pt, valor: null, origem: '', ids: [], marca: false });
  }
  async minhas(slot: string): Promise<LinhaMinha[]> { return (await this.daPeca(slot)).map((x) => ({ id: x.ids[0] ?? '', pt: x.pt || x.t })); }
  /** O que a pessoa quis manter. A peça mudou: vale só o que a de agora ainda tem. */
  private async mantidas(slot: string): Promise<LinhaBusca[]> {
    const m = this.perfil?.filtros?.mantem?.[slot];
    return m?.length ? (await this.daPeca(slot)).filter((x) => x.ids.length && m.includes(x.ids[0])) : [];
  }
  // ---------- melhorar uma peça ----------
  /** o que já foi medido na build de agora; muda a build, a habilidade ou o nível, começa de novo */
  private medido: { chave: string; ot: Otimizador; antes: Conta; prontas: Map<string, AnaliseSlot> } | null = null;
  private vezAnalise = 0;
  /** Tudo que dá para saber de um espaço sem consultar o mercado. A completa aproveita o que a rápida já mediu. */
  async analisa(a: Api['melhora.analisa']['a'], mais?: Record<string, number>): Promise<AnaliseSlot> {
    const vz = this.agora(), x = await this.alvo(undefined, vz), peca = this.resumo?.pecas[a.slot], vez = this.vezAnalise;
    if (!peca) throw new Error('Não há peça neste espaço para comparar.');
    const chave = JSON.stringify([vz.p.id, vz.s, x, a.nivel]), motor = <T>(op: string, q: Record<string, unknown>) => this.pergunta<T>(op, { ...x, ...q }, vz);
    const segue = () => { if (vez !== this.vezAnalise) throw new Error(PARADO); };
    if (this.medido?.chave !== chave) {
      const antes = (await motor<{ antes: Conta }>('varias', { slot: a.slot, l: [] })).antes;
      const mede = async (slot: string, raw: string): Promise<Sonda> => {
        const r = await motor<Medidos<Sondado>>('sonda', { slot, nivel: a.nivel, raw }), va = variacoes(antes, r.antes);
        return { antes: r.antes, l: lista<Medido<Sondado>>(r.l).map(({ muda, ...m }) => {
          const c = com(r.antes, muda), w = variacoes(antes, c), v: Medidas = {};
          for (const k of new Set([...Object.keys(va), ...Object.keys(w)]) as Set<Medida>) { const d = (w[k] ?? 0) - (va[k] ?? 0); if (Math.abs(d) > 1e-6) v[k] = d; }
          return { ...m, tiers: lista<Sondado['tiers'][number]>(m.tiers), v, c };
        }) };
      };
      this.medido = { chave, antes, ot: new Otimizador(mede), prontas: new Map() };
    }
    const m = this.medido, filtros = vz.p.filtros ?? FILTROS, liga = this.ligaAtual(), conjunto = this.resumo?.conta?.conjunto;
    const qual = (completa: boolean) => JSON.stringify([a.slot, completa, !!a.fundo && completa, vz.p.objetivo, { ...filtros, lugares: lugarDe(filtros, a.slot), mantem: filtros.mantem?.[a.slot] }, this.aj.regua.res_min, liga, this.aj.itensEm, mais]), feita = m.prontas.get(qual(true)) ?? m.prontas.get(qual(a.completa));
    if (feita) return feita;
    const raw = (await this.atual(a.slot)).raw ?? '', minhas = raw ? (await this.linhas(a.slot, raw)).map((l) => ({ t: l.t, pt: l.pt, v: l.v })) : [];
    const r = await analisa({ slot: a.slot, nivel: a.nivel, completa: a.completa, base: peca.base, categoria: peca.categoria ?? null, usada: !reserva(a.slot, conjunto), objetivo: vz.p.objetivo, filtros, resist: minimosResist(this.aj.regua, filtros.resist), liga, cot: this.cotacao(), linhas: await this.daPeca(a.slot), mantem: await this.mantidas(a.slot), minhas, mais, fundo: a.fundo }, {
      motor, segue, diz: (m) => { segue(); this.emit('analise', { slot: a.slot, ...m }); },
      compara: async (q) => this.julgada(await this.pergunta<Cru>('comparar', { ...(await this.alvo(1, vz)), raw: q, slots: [a.slot] }, vz)),
      traduz: async (l) => (this.aj.itensEm === 'en' || !l.length ? l : (await this.motor.solto<{ linhas: string[] }>('traduz', { nomes: [], linhas: l })).linhas),
    }, m.ot, m.antes);
    m.prontas.set(qual(a.completa), r);
    return r;
  }
  paraAnalise(): void { this.vezAnalise++; }
  // ---------- conselheiro ----------
  private vezConselho = 0;
  paraConselho(): void { this.vezConselho++; }
  /** Veste conjuntos de peças na build. Com `jogo`, o dano sai como na tela do jogo, e o antes e o depois partem do mesmo número. */
  private async vesteJuntas(l: { slot: string; raw: string }[][], jogo: boolean, vz: Vez): Promise<{ antes: Conta; l: (Trocada | null)[] }> {
    const x = await this.alvo(undefined, vz), r = await this.pergunta<{ antes: Conta; l: ({ erro?: string; muda: Muda; perde: unknown; nivelReq: number } & Pick<Conta, 'nivel' | 'suportes' | 'desligada' | 'cai' | 'jogo'>)[] }>('conjuntos', { ...x, l, ...(jogo ? { jogo } : {}) }, vz);
    const cs = lista<(typeof r.l)[number]>(r.l).map((y): Trocada | null => (y.erro ? null : { ...com(r.antes, y.muda), nivel: y.nivel, suportes: y.suportes, desligada: y.desligada, cai: y.cai, jogo: y.jogo, perde: lista<string>(y.perde), nivelReq: y.nivelReq }));
    if (!jogo) return { antes: r.antes, l: cs };
    const f = vz.p.tela?.[gemaDoId(x.skill)]?.fator, vale = julgaPeloJogo(r.antes, cs.filter((c) => !!c), vz.p.cenario), poe = <T extends Conta>(c: T): T => (vale ? peloJogo(naTela(c, f)) : naTela(c, f)) as T;
    return { antes: poe(r.antes), l: cs.map((c) => c && poe(c)) };
  }
  private julgaJunto(antes: Conta, c: Trocada): Veredito {
    return julga(antes, c, { nivelItem: c.nivelReq, nivelPersonagem: Math.max(this.nivel() ?? 100, this.resumo?.nivel ?? 1), perde: c.perde, regua: this.aj.regua, objetivo: this.perfil!.objetivo, incerto: atributosIncertos(this.falta()), resist: this.perfil?.filtros?.resist, regras: this.perfil?.filtros?.regras });
  }
  /** O melhor uso do dinheiro entre as peças que a pessoa já tem na Forja: até três trocas, cada conjunto calculado inteiro. */
  async conselho(a: Api['conselho.monta']['a']): Promise<Montado> {
    const vz = this.agora(), vez = ++this.vezConselho, o = vz.p.objetivo, filtros = vz.p.filtros ?? FILTROS;
    return monta({ ...a, objetivo: o, ganhoMin: filtros.ganho, exige: (antes) => exigencias(antes, antes, filtros.regras ?? REGRAS, minimosResist(this.aj.regua, filtros.resist), o) }, {
      veste: (l, jogo = false) => this.vesteJuntas(l, jogo, vz), julga: (x, c) => this.julgaJunto(x, c), parou: () => vez !== this.vezConselho, diz: (feitas, de) => { if (vez === this.vezConselho) this.emit('conselho', { feitas, de }); },
    });
  }
  /** Onde procurar o que falta: ou para uma peça reprovada poder entrar, ou para corrigir um ponto fraco. Cada lugar é montado e calculado junto com ela. */
  async compensa(a: Api['conselho.compensa']['a']): Promise<Compensa> {
    const vz = this.agora(), vez = ++this.vezConselho, o = vz.p.objetivo, filtros = vz.p.filtros ?? FILTROS, regras = filtros.regras ?? REGRAS; let mais = a.pede, falta: Compensa['falta'] = [];
    if (a.peca) {
      const r = await this.vesteJuntas([[a.peca]], false, vz), c = r.l[0]; if (!c) throw new Error('Não foi possível calcular essa peça.');
      const q = reposicao(exigencias(r.antes, r.antes, regras, minimosResist(this.aj.regua, filtros.resist), o), c);
      if (q.resto.length) return { falta: q.falta, lugares: [], semSaida: `Ela também derruba ${q.resto.join(' e ').toLowerCase()}, e isso nenhuma pesquisa sabe repor.` };
      if (!q.falta.length) return { falta: [], lugares: [], semSaida: 'O que reprova esta peça não é algo que outra troca reponha.' };
      ({ mais, falta } = q);
    } else falta = exigencias({ ficha: {}, of: {} } as Conta, { ficha: {}, of: {} } as Conta, REGRAS, { fire: null, cold: null, lightning: null, chaos: null }, { ...o, minimos: {} }, mais).filter((e) => e.id.startsWith('sobra:')).map((e) => ({ nome: e.nome.replace(' de sobra', ''), n: e.alvo, un: e.un }));
    const lugares: Compensa['lugares'] = [];
    for (const slot of a.lugares.filter((s) => s !== a.peca?.slot)) {
      if (vez !== this.vezConselho) break;
      this.emit('conselho', { feitas: lugares.length, de: a.lugares.length, texto: `Vendo se ${rotulo(slot).toLowerCase()} repõe o que falta.` });
      const s = await this.analisa({ slot, nivel: a.nivel, completa: false }, mais).catch((e: Error) => { if (e.message === PARADO) throw e; return null; }), raws = [s?.viavel?.raw, s?.melhor?.raw]; if (!s || !raws[0] || !raws[1]) continue;
      const r = await this.vesteJuntas(raws.map((raw) => [...(a.peca ? [a.peca] : []), { slot, raw: raw! }]), true, vz), [de, ate] = r.l.map((c) => (c ? this.julgaJunto(r.antes, c) : null)); if (!de || !ate) continue;
      lugares.push({ slot, de: de.pontos, ate: ate.pontos, quebra: ate.quebra, linhas: s.melhor!.linhas.slice(0, 4).map((x) => x.pt || x.t), plano: s.planos.find((x) => x.id === 'forja') ?? null });
    }
    lugares.sort((x, y) => Number(!!x.quebra.length) - Number(!!y.quebra.length) || y.ate - x.ate);
    return { falta, lugares, semSaida: lugares.some((x) => !x.quebra.length) ? '' : 'Nenhum dos espaços testados repõe tudo o que falta, nem com a melhor rara possível.' };
  }
  private julgada(r: Cru, objetivo: Objetivo = this.perfil!.objetivo): Comparacao {
    const incerto = atributosIncertos(this.falta());
    return { ...r, op: lista<Cru['op'][number]>(r.op).map((o) => ({ ...o, perde: lista<string>(o.perde), veredito: julga(r.antes, o.novo, { nivelItem: r.item.nivelReq, nivelPersonagem: r.nivelPersonagem, perde: lista(o.perde), regua: this.aj.regua, objetivo, incerto, resist: this.perfil?.filtros?.resist, regras: this.perfil?.filtros?.regras, unico: r.item.rar === 'UNIQUE', ...(o.atual && o.atual.base !== r.item.base ? { outraBase: r.item.basePt } : {}) }) })) };
  }
  /** Os únicos à venda que melhoram a build neste espaço: cada um é calculado inteiro antes de aparecer, e o que não melhora fica de fora. */
  async compras(a: Api['melhora.compras']['a']): Promise<Compras> {
    const vz = this.agora(), liga = await unicosDaLiga(this.ligaAtual()), t = a.moeda === 'divine' ? 1 : this.b.mercado?.porDivine[a.moeda];
    if (a.teto > 0 && !t) throw new Error('Ainda não há cotação dessa moeda. Escolha o limite em Divine Orb, ou atualize os preços.');
    if (!liga.nomes.length) throw new Error(`O poe.ninja não tem preço de únicos na liga ${this.ligaAtual()}. A liga se escolhe em Preços e moedas.`);
    const max = a.teto > 0 ? a.teto / t! : Infinity;
    const l = lista<Cru>(await this.pergunta<Cru[]>('unicos', { ...(await this.alvo(1, vz)), slot: a.slot, nivel: a.nivel, nomes: liga.nomes }, vz)), r: Compras = { itens: [], presas: [], testados: l.length, quebram: 0, resist: 0, semPreco: 0 };
    for (const x of l) {
      const c = this.julgada(x), v = c.op[0]?.veredito;
      if (!v || v.pontos < 0.1) continue;
      const media = liga.preco(c.item.nome, c.item.base), presa = v.quebra.length > 0;
      if (presa) { if (v.selo === 'Minimo' && v.resist) r.resist++; else r.quebram++; }
      // preço de outra base, ou da versão corrompida, não é o preço deste
      if (!media?.exata || media.corrompido) { if (!presa) r.semPreco++; continue; }
      if (presa) { if (media.divine <= max && !c.op[0].novo.desligada) r.presas.push({ c: { ...c, preco: [media.divine, 'divine', 'Divine Orb'] }, media }); continue; }
      if (media.divine <= max) r.itens.push({ c: { ...c, preco: [media.divine, 'divine', 'Divine Orb'] }, media });
    }
    r.itens.sort((x, y) => y.c.op[0].veredito.pontos - x.c.op[0].veredito.pontos);
    r.itens = r.itens.slice(0, 20);
    r.presas = r.presas.sort((x, y) => y.c.op[0].veredito.pontos - x.c.op[0].veredito.pontos).slice(0, 8);
    return r;
  }
  /**
   * A menor rara que já melhora a build: monta com os atributos que mais rendem, de dois até seis, e calcula cada uma inteira.
   * Os valores são os menores do melhor tier que o nível permite. Se nem com seis melhora, devolve essa mesma, com o ganho negativo à vista.
   * A resistência que a peça em uso segura vem antes de tudo: é o que falta quando o lugar fica com uma peça lisa.
   */
  async rara(a: { slot: string; nivel: number; ganho: number; exige: string[]; fora: string[] }, o: Objetivo = this.perfil!.objetivo, so?: [number, number]): Promise<Alvo | null> {
    const vz = this.agora(), lisa = (await this.pergunta<{ raw: string }>('lisa', { slot: a.slot }, vz)).raw, vistos = new Set<string>(), mantem = await this.mantidas(a.slot);
    // o implícito já vem com a base, e a habilidade concedida não ocupa lugar de prefixo nem de sufixo
    const ficam = mantem.filter((x) => !/^(implicit|enchant|skill)/.test(x.ids[0]));
    const testa = async (linhas: string[]) => this.julgada(await this.pergunta<Cru>('comparar', { ...(await this.alvo(1, vz)), raw: [lisa, ...ficam.map((x) => x.t), ...linhas].join('\n'), slots: [a.slot] }, vz), o);
    const todos = await this.rendeTudo(a.slot, a.nivel, undefined, vz), nua = await testa([]), depois = nua.op[0]?.novo.ficha, resist: FaltaResist[] = [], segura: { x: Rende; g: number; min: string }[] = [];
    if (!depois) return null;
    // cada linha mantida ocupa um lugar da peça e pontua na busca como qualquer outra; a que só existe em peças especiais não está na lista, e conta como sufixo
    const presas = ficam.map((x) => { const y = todos.find((t) => t.ids.length === 1 && t.ids[0] === x.id); if (y) vistos.add(y.familia); return { x, y, tipo: y?.tipo ?? 'Suffix' as const, g: y && !a.fora.includes(x.id) ? pontos(y.v, o) : 0 }; });
    const cabeP = Math.max(0, 3 - presas.filter((y) => y.tipo === 'Prefix').length), cabeS = Math.max(0, 3 - presas.filter((y) => y.tipo === 'Suffix').length);
    const minimos = minimosResist(this.aj.regua, this.perfil?.filtros?.resist);
    for (const [k, nome, id] of RESISTENCIAS) {
      if (minimos[id] == null) continue;
      const min = Math.ceil(Math.min(minimos[id], nua.antes.ficha[k] ?? 0) - (depois[k] ?? 0));
      if (min <= 0) continue;
      resist.push({ id, nome, min });
      const x = todos.find((y) => new RegExp(`^\\+\\d+% to ${id} Resistance$`, 'i').test(y.t));
      // nunca promete mais do que uma rolagem média do melhor tier dá
      if (x && !vistos.has(x.familia)) { segura.push({ x, g: pontos(x.v, o), min: x.t.replace(/\d+/, (v) => String(Math.min(Number(v), min))) }); vistos.add(x.familia); }
    }
    // o Espírito e os atributos que só a peça em uso segura: sem eles, a rara sugerida desligaria uma gema ou outra peça
    const antes = nua.antes.ficha, espirito: { x: Rende; g: number; min: string }[] = [], falta = (tem: string, pede: string): number => Math.ceil((depois[pede] ?? 0) - (depois[tem] ?? 0));
    const repoe = (re: RegExp, n: number, em: typeof espirito): void => { const x = n > 0 ? todos.find((y) => re.test(y.t)) : undefined; if (x && !vistos.has(x.familia)) { em.push({ x, g: pontos(x.v, o), min: x.t.replace(/\d+/, (v) => String(Math.min(Number(v), n))) }); vistos.add(x.familia); } };
    if ((antes['SpiritUnreserved'] ?? 0) >= 0) repoe(/^\+\d+ to Spirit$/, -(depois['SpiritUnreserved'] ?? 0), espirito);
    for (const [k, nome] of [['Str', 'Strength'], ['Dex', 'Dexterity'], ['Int', 'Intelligence']] as const) if ((antes[k] ?? 0) >= (antes[`Req${k}`] ?? 0)) repoe(new RegExp(`^\\+\\d+ to ${nome}$`), falta(k, `Req${k}`), segura);
    // bota sem a velocidade de movimento da que está em uso ninguém calça, e nenhum objetivo de dano ou defesa sente falta dela
    repoe(/^\d+% increased Movement Speed$/, Math.round(((antes['EffectiveMovementSpeedMod'] ?? 1) - (depois['EffectiveMovementSpeedMod'] ?? 1)) * 20) * 5, espirito);
    const l = todos.filter((x) => Object.keys(x.v).length).map((x) => ({ x, g: pontos(x.v, o), e: a.exige.includes(x.ids[0]) })).filter((y) => (y.e || y.g > 0.05) && !a.fora.includes(y.x.ids[0])).sort((p, q) => Number(q.e) - Number(p.e) || q.g - p.g).filter((y) => !vistos.has(y.x.familia) && vistos.add(y.x.familia));
    const linha = (y: { x: Rende; g: number }) => ({ ...y, min: y.x.min }), pre = [...espirito, ...l.filter((y) => y.x.tipo === 'Prefix').map(linha)], livres = l.filter((y) => y.x.tipo === 'Suffix'), pedidos = livres.filter((y) => y.e).map(linha);
    const suf = [...pedidos, ...segura, ...livres.filter((y) => !y.e).map(linha)], fixos = segura.length ? pedidos.length + segura.length : 0;
    let melhor: Alvo | null = null;
    for (const [p, s] of so ? [so] : [[1, 1], [2, 1], [2, 2], [3, 2], [3, 3]]) {
      const usa = [...pre.slice(0, Math.min(p, cabeP)), ...suf.slice(0, Math.min(cabeS, Math.max(s, fixos)))];
      if (!usa.length && !presas.length) return null;
      const c = await testa(usa.flatMap((y) => y.min.split(' / '))), v = c.op[0]?.veredito;
      if (!v) return null;
      melhor = { c, ganho: v.pontos, linhas: [...presas.map((y) => ({ t: y.x.t, pt: '', tipo: y.tipo })), ...usa.map((y) => ({ t: y.min, pt: '', tipo: y.x.tipo }))], resist };
      if (v.pontos >= a.ganho && !v.quebra.length && !sacrifica(v.medidas, o).length) break;
    }
    if (melhor) { const pt = this.aj.itensEm === 'en' ? melhor.linhas.map((x) => x.t) : (await this.motor.solto<{ linhas: string[] }>('traduz', { nomes: [], linhas: melhor.linhas.map((x) => x.t) })).linhas; melhor.linhas.forEach((x, i) => { x.pt = pt[i]; }); }
    return melhor;
  }
  private ordens = new Map<string, Promise<OrdemTroca | null>>();
  /** ordens que saíram com peça sem conta e já ganharam uma segunda chance: a peça que nunca mede não refaz tudo para sempre */
  private refeitas = new Set<string>();
  /** O que trocar primeiro. A mesma conta serve à janela e ao quadro do jogo: quem pede de novo com tudo igual recebe a pronta. */
  ordemTroca(mapas: EstadoMapas | null, fixo = false): Promise<OrdemTroca | null> {
    const p = this.perfil, c = this.resumo?.conta;
    if (!p || !c) return Promise.resolve(null);
    const minimos = minimosResist(this.aj.regua, p.filtros?.resist), m = momento({ ficha: c.ficha, nivel: this.resumo!.nivel, objetivo: p.objetivo, minimos, mapas: p.origem.tipo === 'guia' ? null : mapas, fixo });
    const chave = createHash('sha1').update(JSON.stringify([p.id, this.sessao(p), m.objetivo, minimos, p.filtros?.mantem, this.aj.itensEm, this.b.mercado?.quando])).digest('base64');
    const ja = this.ordens.get(chave);
    if (ja) return ja.then((r) => r && { ...r, momento: m });
    const r = this.fazOrdem(m, c.conjunto, () => { if (this.refeitas.has(chave)) return; if (this.refeitas.size > 50) this.refeitas.clear(); this.refeitas.add(chave); this.ordens.delete(chave); });
    this.ordens.set(chave, r);
    if (this.ordens.size > 4) this.ordens.delete(this.ordens.keys().next().value!);
    r.catch(() => { if (this.ordens.get(chave) === r) this.ordens.delete(chave); });
    return r;
  }
  private async fazOrdem(m: Momento, conjunto: number | undefined, esquece: () => void): Promise<OrdemTroca> {
    const pecas = this.resumo!.pecas, id = this.b.ativo, l: PecaOrdem[] = [], runas: RunaOrdem[] = [], nivel = Math.min(NIVEL_ATRIBUTO, this.resumo!.nivel);
    let falhas = 0;
    const precos = await this.trocas().catch(() => ({} as Record<string, number>));
    for (const [slot, peca] of Object.entries(pecas).filter(([s]) => !reserva(s, conjunto))) {
      if (this.b.ativo !== id) throw new Error(PARADO);
      // uma peça que o motor não consegue medir não derruba a ordem das outras; parar, sim
      const a = await this.rara({ slot, nivel, ganho: 0, exige: [], fora: [] }, m.objetivo, ESFORCO).catch((e: Error) => { if (e.message === PARADO) throw e; falhas++; return null; });
      const v = a?.c.op[0]?.veredito;
      const lugar = lugarNaTela(slot, peca.categoria ?? '');
      // sem nenhum atributo que ajude: também é uma resposta
      if (!a || !v) l.push({ slot, lugar, nome: peca.nomePt, ganho: 0, medidas: {}, linhas: [], perde: [], quebra: '', vale: false });
      else l.push({ slot, lugar, nome: peca.nomePt, ganho: a.ganho, medidas: v.medidas, linhas: a.linhas.map((x) => x.pt || x.t), perde: perdas(v.medidas, m.objetivo), quebra: v.quebra[0] ?? '', vale: compensa(a.ganho, v.medidas, m.objetivo) && !v.quebra.length });
      runas.push(...(await this.runasDaOrdem(slot, lugar, m.objetivo, precos).catch((e: Error) => { if (e.message === PARADO) throw e; return []; })));
    }
    if (this.b.ativo !== id) throw new Error(PARADO);
    if (falhas && falhas === l.length) throw new Error('Não foi possível calcular a ordem das trocas. Tente de novo.');
    // com alguma peça sem conta, a resposta vale agora, e da próxima vez é refeita, uma vez só
    if (falhas) esquece();
    return { momento: m, pecas: poeEmOrdem(l), runas: runasEmOrdem(runas) };
  }
  /** A melhor runa para cada encaixe da peça em uso, contra a que está nele. A que o jogo não deixa tirar, a de nível maior que o do personagem e a que passaria do limite ficam de fora. */
  private async runasDaOrdem(slot: string, lugar: string, o: Objetivo, precos: Record<string, number>): Promise<RunaOrdem[]> {
    const r = await this.runas(slot, null), l: RunaOrdem[] = [], por = new Map(r.l.map((x) => [x.nome, x])), usadas = [...r.atuais], nivel = this.resumo!.nivel;
    if (r.semNome.length) return [];
    for (const [i, sai] of r.atuais.entries()) {
      const de = por.get(sai);
      // runa com limite, presa ou que o Path of Building não mede: quem pôs tinha motivo
      if (sai !== 'None' && (!de || de.presa || de.limite || de.linhas.some((x) => !x.laco && !x.t))) continue;
      const cabe = (nome: string): boolean => { const x = por.get(nome); return !!x && !x.presa && !x.limite && x.nivel <= nivel && (!r.corrompido || !!x.naCorrompida); };
      const medidas = (await this.rendeRunas(slot, usadas, i)).map((x) => ({ ...x, g: pontos(x.v, o) })), agora = medidas.find((x) => x.nome === sai);
      if (sai !== 'None' && (!agora || agora.g < 0.05)) continue;
      const b = medidas.filter((x) => cabe(x.nome)).sort((x, y) => y.g - x.g)[0], ganho = (b?.g ?? 0) - (agora?.g ?? 0);
      if (!b || ganho <= 0 || b.nome === sai) continue;
      const v: Medidas = {}; for (const k of new Set([...Object.keys(b.v), ...Object.keys(agora?.v ?? {})]) as Set<Medida>) { const x = (b.v[k] ?? 0) - (agora?.v[k] ?? 0); if (Math.abs(x) >= 0.05) v[k] = x; }
      if (Object.entries(v).some(([k, x]) => (o.pesos[k as Medida] ?? 0) > 0 && x < -PERDA) || this.derruba(v)) continue;
      l.push({ slot, lugar, nome: b.nome, pt: por.get(b.nome)?.pt ?? '', sai: sai === 'None' ? '' : sai, saiPt: de?.pt ?? '', ganho, medidas: v, divine: precos[b.nome] ?? null });
      usadas[i] = b.nome;
    }
    return l;
  }
  /** A troca de runa tira resistência ou Espírito que faz falta? */
  private derruba(v: Medidas): boolean {
    const f = this.resumo!.conta!.ficha, m = minimosResist(this.aj.regua, this.perfil?.filtros?.resist);
    return RESISTENCIAS.some(([k, nome, id]) => m[id] != null && (v[nome as Medida] ?? 0) < 0 && (f[k] ?? 0) + (v[nome as Medida] ?? 0) < m[id]!) || (v.espirito ?? 0) < 0 || (v.forca ?? 0) < 0 || (v.destreza ?? 0) < 0 || (v.inteligencia ?? 0) < 0;
  }
  /** Só fatos da peça: não depende da build aberta. */
  async craft(raw: string): Promise<Craft> { const r = await this.motor.solto<Craft>('craft', { raw }); return { ...r, mods: lista(r.mods), duvida: lista<{ t: string; pt?: string }>(r.duvida as unknown).map((x) => x.pt || x.t) }; }
  /** O que os modificadores de uma Waystone fazem com a build aberta. null: o item não é uma Waystone. */
  async waystone(texto: string): Promise<AvisoMapa | null> {
    type Lido = { info: Peca; lido?: { extras: Partial<Record<string, number>>; identificado: boolean; falta?: unknown } };
    const r = await this.motor.solto<Lido>('procuraveis', { texto }).catch(() => null), base = r?.info.base ?? '';
    if (!r || !/^Waystone\b/.test(base)) return null;
    if (r.lido?.identificado === false) throw new Error('Esta Waystone não está identificada: os modificadores ainda não aparecem.');
    // o que o dicionário não conhece também tem de aparecer: sumir com ele faria o mapa parecer mais seguro.
    // Frase longa com ponto final é a explicação de como usar a Waystone
    const linhas = [...lista<{ t: string; pt?: string }>(r.info.linhas), ...lista<string>(r.lido?.falta).filter((t) => !/^.{60,}[.。]$/.test(t)).map((t) => ({ t }))], tier = r.lido?.extras['map_tier'] ?? Number(/\d+/.exec(base)?.[0] ?? 0);
    const o = { nome: r.info.nomePt || r.info.nome || base, tier: tier || null, corrompida: r.info.corrompido, linhas, nunca: this.aj.nunca }, { mods } = leMods(linhas);
    if (!this.perfil) return julgaMapa(o, null);
    const v = this.agora(), { skill } = await this.alvo(0, v);
    return julgaMapa(o, await this.pergunta<ContaMapa>('mapa', { skill, l: mods.map((m) => ({ id: m.id, k: m.k })) }, v).then((c) => ({ ...c, cada: lista(c.cada) })));
  }
  /** A peça que está sendo feita já tem o que a pessoa escolheu na tela de Craft? */
  async pronto(texto: string): Promise<AvisoCraft> {
    const m = this.aj.meta;
    if (!m?.alvos.length) throw new Error('Escolha primeiro o que você quer na peça: em Craft, abra a peça, clique no atributo e em "Avisar quando sair".');
    const { raw, info, lido } = await this.motor.solto<{ raw: string | null; info: Peca; lido?: { falta?: unknown } }>('procuraveis', /^-{8}/m.test(texto) ? { texto } : { raw: texto });
    if (!raw) throw new Error('Esta peça não aceita craft.');
    if (info.tipo !== m.tipo) throw new Error('A peça embaixo do mouse é de outro tipo. Os atributos escolhidos são de outra peça: troque-os na tela de Craft.');
    // a linha que o dicionário não conhece some da peça montada: sem contá-la aqui, pareceria haver espaço livre
    const c = await this.craft(raw), falta = lista<string>(lido?.falta).filter((x) => !/^.{60,}\.$/.test(x));
    return pronto(info.nomePt || info.nome, info.basePt || info.base, { ...c, duvida: [...(c.duvida ?? []), ...falta] }, m.alvos, m.precisa);
  }
  /** Do atributo desejado aos caminhos até ele, com o preço de agora. Sem internet os caminhos aparecem do mesmo jeito, sem custo. */
  async caminhos(a: Api['craft.caminhos']['a']): Promise<OficinaCraft> {
    const v = a.base ? null : this.agora(), m = this.b.mercado, x = a.raw || !v ? null : await this.alvo(undefined, v), cot = Object.entries(m?.porDivine ?? {}).flatMap(([id, q]) => (m!.nomes[id] && q > 0 ? [[m!.nomes[id], 1 / q] as const] : []));
    const precos = { ...(await this.trocas()), ...Object.fromEntries(cot) }, f = this.estado().referencia?.fases[this.estado().fase], guia = f?.pecas.find((p) => p.slot === a.slot)?.linhas ?? [];
    let raw = a.base ? `Rarity: NORMAL\n${a.base.replace(/\s+/g, ' ')}\nItem Level: 82` : a.raw;
    if (raw && !a.base && !/^Rarity: .+\n.*\n?.*\n(Implicits|Item Level|Unique ID)/m.test(raw)) raw = (await this.motor.solto<{ raw: string }>('procuraveis', { texto: raw })).raw ?? raw;
    const p = { ...a, raw, skill: x?.skill, precos, exalted: m?.porDivine['exalted'] ?? 0, guia: a.base ? [] : guia, medir: !raw }, r = await (v ? this.pergunta<{ l: string; nivel?: number; tipo: string }>('oficina', p, v) : this.motor.solto<{ l: string; nivel?: number; tipo: string }>('oficina', p));
    return { ...leOficina(r.l, r.nivel ?? null), tipo: r.tipo };
  }
  /** As bases de onde se pode começar do zero, uma para cada conjunto de modificadores que cai. */
  async basesDeCraft(): Promise<BaseCraft[]> { return lista((await this.motor.solto<{ bases: BaseCraft[] }>('oficina', { listar: true, slot: '', sai: [] })).bases); }
  /** O que melhoraria mais a build num espaço livre da peça. Um atributo do mesmo grupo não entra duas vezes. */
  async cabe(a: Api['item.cabe']['a']): Promise<Rende[]> {
    const tem = new Set((await this.craft(a.raw)).mods.map((m) => m.familia));
    return (await this.rende(a.slot, a.nivel, { raw: a.raw, tipo: a.tipo })).filter((x) => !tem.has(x.familia));
  }
  /** Se a cotação da liga escolhida ainda não chegou, vale a escolhida: a de antes levaria os preços para a liga errada. */
  ligaAtual(): string { const m = this.b.mercado, e = this.aj.liga; return (e && m && (m.pedida ?? m.liga) !== e ? e : m?.liga || e) || 'Standard'; }
  /** Quanto vale cada moeda em um Divine Orb; vazio sem preço. */
  cotacao(): Record<string, number> { return this.b.mercado?.porDivine ?? {}; }
  /** Preço e filtros de qualquer item. Não olha para a build: o valor de mercado é o mesmo para todo mundo. */
  async preco(texto: string): Promise<Preco> {
    const divine = (v: number, m: string) => { const t = this.b.mercado?.porDivine[m]; return m === 'divine' ? v : t ? v / t : null; };
    const base: Preco = { item: null, nome: '', pedido: null, pedidoDivine: null, moeda: null, media: null, mediaErro: '', props: [], linhas: [], numeros: [], raw: texto, classe: '', porBase: false, baseDeCraft: false, identificado: true, espelhado: false, santificado: false, naBuild: false, semFiltro: [] };
    const nomes = Object.entries(this.b.mercado?.nomes ?? {}), ls = texto.split(/\r?\n/).map((l) => l.trim());
    const cotada = (l: string[]) => { const m = nomes.find(([, n]) => l.includes(n)); return m ? { nome: m[1], divine: divine(1, m[0]) ?? 0 } : null; };
    // moeda que o poe.ninja cota não precisa do Path of Building
    const m = cotada(ls.slice(0, 5));
    if (m) return { ...base, nome: m.nome, moeda: m, classe: 'Moeda' };
    type Lido = { info: Peca; linhas: { id: string; t: string }[] | object; raw: string | null; foraDoPob?: boolean; lido?: { extras: Partial<Record<string, number>>; identificado: boolean; espelhado: boolean; santificado: boolean; falta?: unknown } };
    const r = await this.motor.solto<Lido>('procuraveis', /^-{8}/m.test(texto) ? { texto } : { raw: texto }).catch((e: Error) => e);
    // coisa nova que o catálogo ainda não tem, mas o poe.ninja já lista
    if (r instanceof Error) { const t = await this.trocado(ls.slice(0, 5)).catch((e: Error) => { throw new Error(`${r.message} Também não foi possível procurar o nome nos preços: ${e.message}`); }); if (!t) throw r; return { ...base, nome: t.nome, moeda: t, classe: 'Troca' }; }
    const p: Peca = { ...r.info, linhas: lista(r.info.linhas) }, c = categoria(p.classe), extras = { ...r.lido?.extras }, identificado = r.lido?.identificado ?? true;
    // o mercado procura pelo nível da gema, sem o que as peças de quem copiou somam
    if (extras['gem_level']) extras['gem_level'] = nivelDaGema(texto) ?? extras['gem_level'];
    let moeda: Preco['moeda'] = null;
    if (['troca', 'gema', 'mapa', 'outro'].includes(c.grupo) && p.rar !== 'UNIQUE') {
      moeda = cotada([p.base]);
      if (!moeda) try { moeda = await this.trocado([p.base], extras['gem_level'] ?? p.ilvl); } catch (e) { base.mediaErro = (e as Error).message; }
    }
    if (p.rar === 'UNIQUE' && identificado) { try { base.media = await precoUnico(this.ligaAtual(), p.categoria, p.nome, p.base, p.corrompido); } catch (e) { base.mediaErro = (e as Error).message; } }
    const nota = /(?:~(?:price|b\/o)|:)\s*([\d.,/]+)\s*(?:x\s*)?([a-z][a-z-]{2,40})\s*$/im.exec(ls.find((l) => l.includes('~')) ?? '');
    const v = nota ? Number(nota[1].replace(',', '.')) : NaN;
    const busca = linhasDeBusca(p.linhas, lista(r.linhas), texto);
    return {
      ...base, item: p, semFiltro: semFiltro(p.linhas, busca, lista<string>(r.lido?.falta), p.rar === 'UNIQUE'), nome: p.nomePt, moeda, raw: r.raw ?? texto, classe: c.nome, porBase: !!c.base, naBuild: !r.foraDoPob, identificado, espelhado: !!r.lido?.espelhado, santificado: !!r.lido?.santificado,
      ...marca(p, [...propsDaPeca(p), ...propsDeMapa(extras)], busca, extras, identificado),
      ...(nota && v > 0 ? { pedido: [v, nota[2], this.b.mercado?.nomes[nota[2]] ?? nota[2]] as Preco['pedido'], pedidoDivine: divine(v, nota[2]) } : {}),
    };
  }
  /** Todos os únicos com o preço da liga. O nome do modificador sai no idioma escolhido para os itens; sem o motor, fica em inglês. */
  async unicos(novo = false): Promise<PrecosUnicos> {
    // a cotação de Divine Orb vem junto, para a tela não misturar horas
    if (novo && Date.now() - this.vistoMercado > 60_000) await this.mercado().catch(() => undefined); else await this.mercadoVelho();
    const r = await precosUnicos(this.ligaAtual(), this.b.mercado?.porDivine['exalted'], novo), l = [...new Set(r.itens.flatMap((x) => x.mods.map((m) => m.t)))];
    if (this.aj.itensEm === 'en' || !l.length) return r;
    const t = await this.motor.solto<{ linhas: string[] }>('traduz', { nomes: [], linhas: l }).catch(() => null), pt = new Map(l.map((x, i) => [x, t?.linhas[i] || x]));
    return { ...r, itens: r.itens.map((x) => ({ ...x, mods: x.mods.map((m) => ({ ...m, pt: pt.get(m.t) ?? m.t })) })) };
  }
  /** O endereço da pesquisa que mostra só esta peça à venda, e o nome dela para a pessoa conferir. */
  async linkDaPeca(raw: string): Promise<{ url: string; nome: string }> {
    const p = await this.preco(raw), i = p.item;
    if (!i?.base) throw new Error('A Forja não reconheceu a base desta peça, e sem ela o site não a acha.');
    const fixa = (o: string) => (['rune', 'implicit', 'enchant'].includes(o) ? 1 : 0);
    // o site escreve as runas antes dos atributos da peça, sem dizer que são runas; "Bonded:" é sempre de runa, e o que vem acima dela também
    const runas = p.linhas.findLastIndex((l) => l.t.startsWith('Bonded:')), ordem = p.linhas.map((l, n) => ({ l, f: n <= runas ? 1 : fixa(l.origem) })).sort((a, b) => a.f - b.f);
    return { url: soEsta(this.ligaAtual(), i, ordem.map(({ l }) => ({ ids: l.ids, valor: l.valor }))), nome: i.nome };
  }
  async precoLink(a: Api['preco.link']['a']): Promise<{ link: string }> {
    const f = a.filtro;
    if (!f.linhas.length && !f.props.length && !f.categoria && !f.base && !f.nome) throw new Error('Escolha pelo menos um filtro.');
    return { link: parecidos(this.ligaAtual(), f) };
  }
  /** Os anúncios das últimas pesquisas, só na memória: repetir uma delas mostra na hora o que já veio. */
  private readonly pesquisas = new Map<string, PrecosCopiados>();
  guardados(link: string): PrecosCopiados | null { const p = this.pesquisas.get(link); return p ? this.recota(p) : null; }
  esquecePreco(link: string): void { this.pesquisas.delete(link); }
  /** A cotação pode ter mudado desde que os anúncios vieram. Só vale a da mesma liga. */
  private recota(p: PrecosCopiados): PrecosCopiados { const t = this.b.mercado?.liga === p.liga ? this.b.mercado.porDivine : {}; return { ...p, itens: p.itens.map((x) => ({ ...x, divine: emDivine(x.preco[0], x.preco[1], t) })) }; }
  /** Os preços dos anúncios que a pessoa trouxe do site, só com a cotação do dia. A mesma pesquisa soma; outra começa do zero. */
  async precosCopiados(texto: string, link = ''): Promise<PrecosCopiados & { novosVigia: number }> {
    const r = await this.motor.solto<{ l: unknown; total?: number | null }>('anuncios', { texto }), l = lista<ItemLido>(r.l), quando = Date.now();
    if (!l.length && r.total !== 0) throw new Error('Nenhuma peça encontrada. Espere a lista de anúncios abrir, clique numa parte vazia da página e tente de novo.');
    const liga = ligaDoLink(link) || this.ligaAtual(), antes = link && r.total !== 0 ? this.pesquisas.get(link) : undefined;
    const novos = l.flatMap((x): Anuncio[] => (x.preco ? [{ id: randomUUID(), nome: x.nome, base: x.base ?? '', rar: x.rar, ilvl: x.ilvl, corrompido: !!x.corrompido, preco: x.preco, divine: null, desde: x.idade == null ? null : quando - x.idade * 60_000, imediata: x.imediata ?? null, quem: x.quem ?? '', raw: x.texto, pt: linhasDoTexto(x.texto) }] : []));
    if (this.aj.itensEm !== 'en') { const todas = [...new Set(novos.flatMap((x) => x.pt))], t = todas.length ? await this.motor.solto<{ linhas: string[] }>('traduz', { nomes: [], linhas: todas }) : { linhas: [] }, m = new Map(todas.map((x, i) => [x, t.linhas[i] ?? x])); for (const x of novos) x.pt = x.pt.map((y) => m.get(y) ?? y); }
    const { itens, entraram } = soma(antes?.itens ?? [], novos);
    const p = this.recota({ link, liga, quando, total: r.total ?? antes?.total ?? null, itens: itens.slice(-600), semPreco: l.length - novos.length, entraram });
    this.pesquisas.delete(link); this.pesquisas.set(link, p);
    if (this.pesquisas.size > 20) this.pesquisas.delete(this.pesquisas.keys().next().value!);
    return { ...p, novosVigia: this.anotaVigia(p) };
  }
  /** Se a pesquisa é acompanhada, guarda o resultado e conta o que apareceu de novo dentro do limite. */
  private anotaVigia(p: PrecosCopiados): number {
    const v = p.link ? this.b.vigias.find((x) => x.link === p.link) : undefined;
    if (!v) return 0;
    const t = this.b.mercado?.liga === p.liga ? this.b.mercado.porDivine : {}, novos = novosDaVigia(v, p.itens, t).length, d = p.itens.flatMap((x) => (x.divine == null ? [] : [x.divine]));
    v.vistos = [...new Set([...v.vistos, ...p.itens.map(marcaDe)])].slice(-1000);
    v.ultima = { quando: p.quando, menor: d.length ? Math.min(...d) : null, valor: estima(p.itens, p.total)?.valor ?? null, quantos: p.itens.length, novos };
    this.salva(); this.emit('muda', { vigias: this.vigias() });
    return novos;
  }
  /** Para as telas, sem as marcas do que já foi visto: elas só servem aqui. */
  vigias(): Vigia[] { return this.b.vigias.map((v) => ({ ...v, vistos: [] })); }
  vigia(a: Api['preco.vigia']['a']): void {
    if (!a.link) throw new Error('Pesquise primeiro. É a pesquisa que fica guardada.');
    const ja = this.b.vigias.find((x) => x.link === a.link), p = this.pesquisas.get(a.link);
    if (ja) { ja.limite = a.limite; ja.nome = a.nome; } else {
      if (this.b.vigias.length >= 40) throw new Error('São no máximo 40 pesquisas acompanhadas. Tire uma antes.');
      this.b.vigias.unshift({ id: randomUUID(), nome: a.nome, link: a.link, liga: ligaDoLink(a.link), limite: a.limite, criada: Date.now(), vistos: (p?.itens ?? []).map(marcaDe), ultima: null });
    }
    if (p) this.anotaVigia(this.recota(p));
    this.salva(); this.emit('muda', { vigias: this.vigias() });
  }
  largaVigia(id: string): void { this.b.vigias = this.b.vigias.filter((x) => x.id !== id); this.salva(); this.emit('muda', { vigias: this.vigias() }); }
  /** Os preços da tela do mercado do jogo, sem consultar nada. */
  precosDaTela(linhas: string[]): PrecosTela | null { return precosDaTela(linhas, this.b.mercado); }
  /** A liga automática: a temporária de agora, pela lista de ligas; vazia até saber. */
  private ligaDeAgora = '';
  private ninja: Mercado | null = null;
  /** Junta as fontes numa cotação só. Vale a troca oficial; o poe.ninja entra no que ela não tem, ou quando ela não veio. Devolve false quando não há nada novo a dizer. */
  private juntaCotacao(): boolean {
    const o = this.moedas.estado(), n = this.ninja, m = this.b.mercado, liga = this.aj.liga || this.ligaDeAgora || o.liga;
    const nj = n && n.liga === liga ? n : null, antes = m && m.liga === liga ? m : null, oficial = o.exalted > 0 && o.liga === liga && o.quando >= (nj?.quando ?? 0) - 6 * 3_600_000;
    if (!oficial && !nj) return false;
    const nomes = { ...this.moedas.siglas(), ...antes?.nomes, ...nj?.nomes }, porDivine: Record<string, number> = { ...nj?.porDivine };
    if (oficial) {
      for (const [id, nome] of Object.entries(nomes)) { const p = this.moedas.preco(nome); if (p?.oficial && p.divine > 0 && (porDivine[id] === undefined || p.quando >= o.quando)) porDivine[id] = 1 / p.divine; }
      Object.assign(porDivine, { divine: 1, exalted: o.exalted, chaos: o.chaos });
    }
    const ligas = [...new Set([...(n?.ligas ?? m?.ligas ?? []), ...this.moedas.ligas()])];
    this.b.mercado = { liga, pedida: this.aj.liga, ligas, quando: oficial ? o.quando : nj!.quando, oficial, consulta: Math.max(o.consulta, this.vistoMercado), nomes, porDivine };
    this.mercadoErro = '';
    return true;
  }
  /** Traz as cotações: as trocas oficiais da última hora e a lista de ligas. Uma fonte fora do ar não derruba a outra, e nenhuma falha apaga o último preço bom. */
  async mercado(): Promise<void> {
    const quer = this.aj.liga;
    let falha = '';
    const [n] = await Promise.all([mercado(quer).catch((e: Error) => { falha = e.message; return null; }), this.moedas.garante()]);
    // a pessoa trocou de liga no meio: esta resposta é da outra
    if (quer !== this.aj.liga) return;
    this.vistoMercado = Date.now();
    if (n) { this.ninja = n; if (!quer) this.ligaDeAgora = n.liga; }
    this.moedas.troca();
    const certo = this.juntaCotacao();
    this.semRede = certo ? 0 : Date.now();
    this.mercadoErro = certo ? '' : this.moedas.estado().erro || falha;
    if (certo) this.salva();
    this.emit('muda', { mercado: this.b.mercado, mercadoErro: this.mercadoErro });
    if (this.mercadoErro) throw new Error(this.mercadoErro);
  }
  /** quando a última consulta falhou: sem isso, cada tecla esperaria a rede de novo */
  private semRede = 0;
  /** quando a lista de ligas e o poe.ninja foram pedidos pela última vez */
  private vistoMercado = 0;
  /** Quem vai mostrar ou comparar preço chama antes: com a cotação em dia, responde na hora. */
  async mercadoVelho(): Promise<void> {
    const m = this.b.mercado;
    if (Date.now() - this.semRede < 120_000) return;
    if (!m || Date.now() - this.vistoMercado > 3_600_000 || (m.pedida ?? m.liga) !== this.aj.liga) await this.mercado().catch(() => undefined);
    else await this.moedas.garante();
  }
  /** Tudo o que se troca em pilha, em Divine Orb. O poe.ninja só é lido se a troca oficial não respondeu. */
  private async trocas(): Promise<Record<string, number>> {
    await this.moedas.garante(true);
    const o = this.moedas.estado(), l = o.liga === this.ligaAtual() ? o.itens.filter((p) => p.oficial) : [];
    return l.length ? Object.fromEntries(l.map((p) => [p.nome, p.divine])) : todasAsTrocas(this.ligaAtual());
  }
  /** O preço de um item de pilha. O nível só separa as gemas brutas. */
  private async trocado(ingles: string[], nivel?: number): Promise<{ nome: string; divine: number } | null> {
    await this.moedas.garante(true);
    if (this.moedas.estado().liga === this.ligaAtual()) for (const n of ingles.flatMap((l) => (l.startsWith('Uncut ') && nivel ? [`${l} (Level ${nivel})`, l] : [l]))) { const p = this.moedas.preco(n); if (p?.oficial) return { nome: p.nome, divine: p.divine }; }
    return precoTroca(this.ligaAtual(), ingles, nivel);
  }

  /** Quanto vale cada prêmio do painel Runeshape Combinations, pelas mesmas cotações do resto do programa. */
  async premios(l: PremioLido[]): Promise<{ itens: Premio[]; erro: string }> {
    const liga = this.ligaAtual(), oficial = this.moedas.estado().liga === liga;
    let trocas: Promise<Record<string, number>> | null = null;
    return valores(l, {
      troca: async (n) => (oficial && this.moedas.preco(n)?.divine) || (await (trocas ??= todasAsTrocas(liga)))[n] || null,
      unico: async (n) => (await precoUnico(liga, null, n, '', false))?.divine ?? null,
      nome: (en) => gemaDe(en).pt,
    });
  }

  // ---------- histórico ----------
  async guarda(raw: string, slot: string, preco: Comparacao['preco'] = null): Promise<void> {
    const { p } = this.agora(), objetivo = p.objetivo, c = await this.compara({ raw, slots: [slot] }), o = c.op[0];
    if (!o) throw new Error('Essa peça não entra nesse espaço.');
    this.b.historico.unshift({
      id: randomUUID(), quando: Date.now(), perfil: p.nome, objetivo: nomeObjetivo(objetivo), pontos: o.veredito.pontos, nome: c.item.nomePt, base: c.item.basePt, rar: c.item.rar, slot, skill: this.resumo?.skills.find((s) => s.id === c.antes.skill)?.pt ?? this.resumo?.skills.find((s) => s.id === this.resumo?.usar)?.pt ?? '', antes: c.antes.dps, depois: o.novo.dps,
      pct: o.veredito.pct, vidaPct: o.veredito.vida_pct, selo: o.veredito.selo, seloNome: o.veredito.nome, preco: (c.preco ?? preco) ? [(c.preco ?? preco)![0], (c.preco ?? preco)![2]] : null, favorito: false, raw,
    });
    const fora = this.b.historico.filter((h) => !h.favorito).slice(300);
    if (fora.length) this.b.historico = this.b.historico.filter((h) => !fora.includes(h));
    this.salva();
  }
  favorita(id: string): void { const h = this.b.historico.find((x) => x.id === id); if (h) h.favorito = !h.favorito; this.salva(); }
  apagaHistorico(id: string | null): void { this.b.historico = this.b.historico.filter((h) => (id ? h.id !== id : h.favorito)); this.salva(); }

  // ---------- ajustes ----------
  contaMercado(sim: boolean): void { if (!!this.b.contaMercado === sim) return; this.b.contaMercado = sim; this.salva(); this.emit('muda', { contaMercado: sim }); }
  mudaAjustes(a: Partial<Ajustes>, calado = false): void {
    const liga = a.liga !== undefined && a.liga !== this.aj.liga, nomes = a.itensEm !== undefined && a.itensEm !== this.aj.itensEm;
    this.b.ajustes = { ...this.aj, ...a, teclas: { ...this.aj.teclas, ...a.teclas } };
    this.salva();
    if (!calado) this.emit('ajustes', this.aj);
    this.emit('muda', { ajustes: this.aj });
    if (nomes) {
      gemasEmIngles(this.aj.itensEm === 'en');
      for (const m of [this.motor, this.motorRef]) m.nomes(this.aj.itensEm === 'en');
      this.semFase();
      this.soltaArvore();
      void this.nomeiaRef();
    }
    if (nomes) void this.calcula(); else if (a.regua) this.melhorias.reve();
    if (liga) {
      // os números da liga de antes saem já: preço errado é pior que preço nenhum
      const m = this.b.mercado;
      if (m && this.aj.liga && m.liga !== this.aj.liga) { this.b.mercado = { ...m, liga: this.aj.liga, pedida: this.aj.liga, porDivine: {}, quando: 0 }; this.emit('muda', { mercado: this.b.mercado }); }
      // de volta à automática, a cotação da liga que estava escolhida também sai
      else if (m?.pedida && !this.aj.liga) { this.b.mercado = { ...m, pedida: '', porDivine: {}, quando: 0 }; this.emit('muda', { mercado: this.b.mercado }); }
      // as trocas das últimas horas trazem todas as ligas: quase sempre o preço certo aparece sem baixar nada
      this.moedas.troca();
      if (this.juntaCotacao()) { this.salva(); this.emit('muda', { mercado: this.b.mercado, mercadoErro: this.mercadoErro }); }
      void this.mercado().catch(() => undefined);
    }
  }
  /** Quem subiu de nível no registro do jogo, inclusive gente do grupo. Fica guardado para quando a build certa abrir. */
  subiram(l: Subiu[]): void {
    for (const s of l) { this.subidas.delete(s.personagem); this.subidas.set(s.personagem, s); }
    while (this.subidas.size > 60) this.subidas.delete(this.subidas.keys().next().value!);
    this.nivelDoJogo();
  }
  /** Classes e ascendências como o jogo as escreve em inglês. */
  private classes: string[] | null = null;
  private nivelDoJogo(): void {
    const p = this.perfil, r = this.resumo;
    if (!p || !r || !this.subidas.size) return;
    this.classes ??= this.arvore().classes.flatMap((c) => [c.nome, ...c.asc.map((a) => a.nome)]);
    const f = p.origem.tipo === 'ninja' ? reconhece(p.origem.ref) : null;
    const d = { personagem: p.origem.tipo === 'jogo' ? p.origem.ref : f?.tipo === 'ninja' ? f.personagem : '', classe: r.classe, asc: r.asc, nivel: r.nivel, classes: this.classes };
    const s = [...this.subidas.values()].filter((x) => daBuild(x, d)).at(-1);
    if (!s || (s.nivel === this.registro.nivel && s.personagem === this.registro.personagem)) return;
    this.registro = { ...this.registro, nivel: s.nivel, personagem: s.personagem };
    this.emit('muda', { registro: this.registro, faseSugerida: this.sugerida() });
  }
  /** Só existe com o programa aberto: quem abre a página oficial é a janela. */
  trader: Trader | null = null;
  ligaTrader(aj: Ajudante, site: (url: string, mais: boolean) => Promise<void>, diz: (m: Marco | null) => void): void {
    this.trader = new Trader(aj, {
      build: () => {
        const { p } = this.agora(), s: Sessao = { ...this.sessao(p), codigo: p.codigo, cru: true };
        // sem nenhuma troca feita na Forja, vai o texto da própria build: é o mesmo que a pessoa abriria no Path of Building
        const igual = !Object.keys(s.pecas).length && !s.skills.length && s.nivel == null && s.cenario === 'build' && !Object.keys(s.combate ?? {}).length && !s.manual;
        return { chave: createHash('sha1').update(JSON.stringify([p.id, s])).digest('base64'), nome: p.nome, xml: async () => (igual ? decodifica(p.codigo) : (await this.motorRef.conta<{ xml: string }>(s, 'exporta', { skill: s.manual })).xml) };
      },
      liga: () => this.ligaAtual(), cotacao: () => this.b.mercado?.porDivine ?? {},
      separa: async (texto) => { const r = await this.motor.solto<{ l: unknown; total?: number | null }>('anuncios', { texto }); return { l: lista<ItemLido>(r.l), total: r.total ?? null }; },
      crus: async (textos) => lista<string | null>(await this.motor.solto('crus', { textos })),
      traduz: (nomes, frases) => this.motor.solto('traduz', { nomes, frases }),
      minimos: () => minimosResist(this.aj.regua, this.perfil?.filtros?.resist),
      guarda: () => this.perfil?.trader ?? {}, salva: (g) => { const p = this.perfil; if (p) { p.trader = g; this.salva(); } },
      site, diz,
    });
  }
  /** A peça de um anúncio com tudo o que a tela mostra dela. */
  async pecaDoTrader(linha: number, id: string): Promise<Peca> { return (await this.motor.solto<{ info: Peca }>('procuraveis', { raw: this.trader!.item(linha, id).raw })).info; }
  para(): void { this.trader?.para(); this.paraAnalise(); this.paraConselho(); this.melhorias.para(); this.motor.para(); this.motorRef.para(); }
}

/** O motor devolve a conta inteira uma vez e, para cada troca, só os números que mudaram. */
type Muda = { dps?: number; ficha: Record<string, number>; of: Record<string, number>; outras?: Record<string, number>; ambush?: Conta['ambush'] };
type Medido<T> = T & { muda: Muda };
interface Medidos<T> { antes: Conta; l: Medido<T>[] | object }
export const com = (a: Conta, m: Muda): Conta => ({ ...a, dps: m.dps ?? a.dps, ficha: { ...a.ficha, ...m.ficha }, of: { ...a.of, ...m.of }, outras: m.outras ?? a.outras, ambush: m.ambush ?? a.ambush });
/** Sem as linhas Bonded que não valem na build: elas não entram na conta, e na troca de runas pareciam parte do ganho. */
function semParadas(c: Comparacao): Comparacao {
  const fora = new Set(lista<Peca['linhas'][number]>(c.item.linhas).flatMap((l) => (l.parada ? [l.t, l.pt] : []))), fica = (l: string[]) => lista<string>(l).filter((x) => !fora.has(x));
  const limpa = <T extends Peca | null>(p: T): T => p && { ...p, linhas: lista<Peca['linhas'][number]>(p.linhas).filter((l) => !l.parada), naoLidas: lista<string>(p.naoLidas).filter((x) => !p.linhas.some((l) => l.parada && l.t === x)) };
  return { ...c, item: limpa(c.item), op: c.op.map((o) => ({ ...o, atual: limpa(o.atual) })), naoCalculado: fica(c.naoCalculado) };
}
const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const leve = (r: Referencia): Estado['referencias'][number] => ({ id: r.id, nome: r.nome, classe: r.classe, ascendencia: r.ascendencia, tipo: r.origem.tipo, fases: r.fases.length });
/** As linhas de atributo da peça, no formato do Path of Building ou no do jogo, sem o cabeçalho. */
export function linhasDoTexto(raw: string): string[] {
  const l = raw.split('\n'), pob = l.findIndex((x) => /^Implicits: \d+/.test(x)), risco = l.findIndex((x) => /^-{8}/.test(x)), nivel = l.findIndex((x) => /^Item Level: /.test(x));
  return l.slice(pob >= 0 ? pob + 1 : nivel > risco && risco >= 0 ? nivel + 1 : risco >= 0 ? risco + 1 : 3).map((x) => x.replace(/^(?:\{[^}]*\})+/, '').trim()).filter((x) => x && !/^-{8}|^(?:Quality|Sockets|LevelReq|Item Level|Rune|Armour|Evasion Rating|Energy Shield|Requires|Requirements|Level|Str|Dex|Int): |^\{/.test(x)).slice(0, 30);
}
const paraRef = (slot: string, p: Peca): PecaRef => ({ slot, nome: p.nome, base: p.base, basePt: p.basePt, rar: p.rar, linhas: p.linhas.map((l) => l.t), pt: p.linhas.map((l) => l.pt), runas: p.linhas.filter((l) => l.k === 'runa').length });
