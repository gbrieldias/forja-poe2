// O que a Forja sabe do jogo agora, num lugar só, e de onde veio cada coisa. O que é deduzido nunca aparece como certo.
export type OrigemDado = 'windows' | 'registro' | 'deduzido' | 'build' | 'voce' | 'poeninja';
export const ORIGENS: Record<OrigemDado, [nome: string, diz: string]> = {
  windows: ['Janela do jogo', 'O Windows diz qual janela está na frente e onde ela fica.'],
  registro: ['Registro do jogo', 'Está escrito no Client.txt, que o próprio jogo grava.'],
  deduzido: ['Deduzido', 'A Forja concluiu juntando pistas. Pode estar errado.'],
  build: ['Build aberta', 'Vem da build que está aberta na Forja.'],
  voce: ['Escolha sua', 'Você marcou ou escolheu.'],
  poeninja: ['poe.ninja', 'Vem da lista de ligas e cotações.'],
};
export type IdContexto = 'jogo' | 'janela' | 'personagem' | 'classe' | 'nivel' | 'area' | 'ato' | 'campanha' | 'idioma' | 'liga' | 'build' | 'guia';
/** `quando`: em ms, a hora do fato; nulo quando ele não tem hora. */
export interface Campo { id: IdContexto; nome: string; valor: string; origem: OrigemDado; quando: number | null }
export interface Contexto { campos: Campo[]; /** partes da Forja ligadas ou não ao jogo */ partes: { nome: string; ok: boolean; texto: string }[]; quando: number }

export interface Sinais {
  /** `vista`: a janela dele existe para o Windows; sem ela, `aberto` é só o registro escrito há pouco */
  aberto: boolean; vista: boolean; naFrente: boolean; janela: { l: number; a: number } | null;
  /** nulo com a leitura do registro desligada ou sem o arquivo */
  log: { erro: string; pt: boolean; sabeIdioma: boolean; area: { id: string; nivel: number; t: number } | null; eu: { nome: string; classe: string; nivel: number; t: number } | null; mapa: boolean } | null;
  logTexto: string;
  build: { nome: string; personagem: string; classe: string; asc: string; nivel: number } | null; guia: string;
  liga: { nome: string; escolhida: boolean } | null;
  painel: boolean; teclasRuins: number;
}
export type Areas = Record<string, [nome: string, ato: number, cidade?: number]>;
/** O ato pelo código da área. Mapa, hideout e o que não é campanha: nulo. */
export const atoDe = (id: string, areas: Areas): number | null => areas[id]?.[1] ?? (Number(/^(?:c_)?g(\d)_/i.exec(id)?.[1]) || null);
/** "MapHideoutCanal_Claimable" não conta: é o mapa que se faz para ganhar o hideout. */
export const ehHideout = (id: string): boolean => /^Hideout/i.test(id);

export function contexto(s: Sinais, areas: Areas, nomes: Record<string, string>, agora = Date.now()): Contexto {
  const c: Campo[] = [], poe = (id: IdContexto, nome: string, valor: string, origem: OrigemDado, quando: number | null = null) => { if (valor) c.push({ id, nome, valor, origem, quando }); };
  poe('jogo', 'Jogo', s.naFrente ? 'aberto, na frente' : s.vista ? 'aberto, atrás de outra janela' : s.aberto ? 'aberto, pelo registro escrito há pouco' : 'fechado, ou ainda não visto', s.vista || !s.aberto ? 'windows' : 'deduzido');
  if (s.janela) poe('janela', 'Tamanho da janela', `${s.janela.l} × ${s.janela.a}`, 'windows');
  const l = s.log, b = s.build, eu = l?.eu;
  // o registro não diz com quem a pessoa entrou: é quem mais sobe de nível ou morre desde a última entrada
  const mesmo = !!eu && !!b?.personagem && eu.nome.toLowerCase() === b.personagem.toLowerCase();
  if (eu) { poe('personagem', 'Personagem', eu.nome, mesmo ? 'registro' : 'deduzido', eu.t); poe('classe', 'Classe', eu.classe, 'registro', eu.t); poe('nivel', 'Nível', String(eu.nivel), 'registro', eu.t); }
  else if (b) { poe('personagem', 'Personagem', b.personagem, 'build'); poe('classe', 'Classe', b.asc && b.asc !== 'None' ? `${b.asc} (${b.classe})` : b.classe, 'build'); poe('nivel', 'Nível', b.nivel ? String(b.nivel) : '', 'build'); }
  const a = s.aberto ? l?.area : null;
  if (a) {
    const ato = atoDe(a.id, areas), nome = ehHideout(a.id) ? 'Hideout' : areas[a.id]?.[0] ?? nomes[a.id] ?? a.id;
    poe('area', 'Área', a.nivel > 1 ? `${nome}, nível ${a.nivel}` : nome, 'registro', a.t);
    if (ato) poe('ato', 'Ato', String(ato), 'registro', a.t);
    // cidade e Trial de atos antigos também são visitadas por quem já terminou
    poe('campanha', 'Fase do jogo', l!.mapa ? 'mapas' : ato ? 'campanha' : '', l!.mapa ? 'registro' : 'deduzido', a.t);
  }
  if (l?.sabeIdioma) poe('idioma', 'Idioma do jogo', l.pt ? 'português' : 'inglês ou outro', 'deduzido');
  if (s.liga) poe('liga', 'Liga dos preços', s.liga.nome, s.liga.escolhida ? 'voce' : 'poeninja');
  if (b) poe('build', 'Build aberta', b.nome, 'voce');
  poe('guia', 'Build que você segue', s.guia, 'voce');
  return { campos: c, quando: agora, partes: [
    { nome: 'Registro do jogo', ok: !!l, texto: l ? 'Lendo o Client.txt enquanto o jogo está na frente.' : s.logTexto },
    { nome: 'Painéis no jogo', ok: s.painel, texto: s.painel ? (s.teclasRuins ? `Ligados. ${s.teclasRuins === 1 ? 'Um atalho está preso' : `${s.teclasRuins} atalhos estão presos`} por outro programa.` : 'Ligados.') : 'Desligados em Ajustes.' },
    { nome: 'Preços das moedas', ok: !!s.liga, texto: s.liga ? 'Com a cotação da liga acima.' : 'Sem cotação ainda.' },
  ] };
}
