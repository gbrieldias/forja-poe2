import type { ExtrasJogo, Falta, Personagem } from './tipos';

/** O que quase todo personagem usa. Segunda mão, frascos, patuás e o segundo conjunto de armas dependem da build. */
export const ESSENCIAIS = ['Weapon 1', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2'];
const n = (q: number, um: string, mais: string): string => `${q} ${q === 1 ? um : mais}`;
const PONTOS = 'Pontos de atributo';
/** Sem saber para onde foram os pontos, a Força, a Destreza e a Inteligência da conta são um palpite: não dá para afirmar que algo desliga. */
export const atributosIncertos = (l: Falta[] | null | undefined): boolean => !!l?.some((f) => f.id === 'atributos' && f.nome === PONTOS);
const RELER = 'Nível das habilidades';
/** Habilidade lida antes da 0.13.1, com peça que dá nível: o bônus pode ter sido somado duas vezes. */
export const niveisVelhos = (l: Falta[] | null | undefined): boolean => !!l?.some((f) => f.nome === RELER);
const DA_NIVEL = /to Level of (?:all|\w)/i;
/** O nível de personagem que cada nível de gema pede, do 1 ao 20. É o mesmo para todas as habilidades nos dados do Path of Building. */
const PEDE_NIVEL = [0, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90];
const velha = (s: Personagem['skills'][number]): boolean => (s.de === 'foto' || s.de === 'copiado') && !s.exato && !s.total && !s.dada && !s.corr;
/**
 * As habilidades guardadas com o bônus das peças dentro do nível, quando dá para ter certeza: uma delas tem um nível de gema que o personagem
 * ainda não pode usar. Todas foram lidas do mesmo jeito, então o nível guardado de todas é o que o jogo mostrava, já somado.
 */
export function niveisSomados(j: Personagem): Personagem['skills'] {
  const l = j.skills.filter(velha);
  return Object.values(j.pecas).some((p) => DA_NIVEL.test(p.raw)) && l.some((s) => (PEDE_NIVEL[Math.min(20, s.nivel) - 1] ?? 0) > j.nivel) ? l : [];
}
/** O que a Forja sabe e o que ela não sabe do personagem, com o que isso muda na conta. Nunca uma porcentagem de precisão: isso ninguém mediu. */
export function completude(j: Personagem, x: ExtrasJogo): Falta[] {
  const vazio = (s: string) => !!j.vazios?.includes(s), sem = ESSENCIAIS.filter((s) => !j.pecas[s] && !vazio(s)), joias = x.encaixes.filter((e) => !j.pecas[`Jewel ${e.no}`] && !vazio(`Jewel ${e.no}`)), tem = Object.keys(j.pecas).length, semSup = j.skills.filter((s) => !s.suportes.length && !s.dada).length;
  const r: Falta[] = [
    j.asc || j.nivel < 25 ? { id: 'quem', nome: 'Personagem', estado: 'completo', diz: `${j.asc || j.classe}, nível ${j.nivel}`, efeito: '' } : { id: 'quem', nome: 'Personagem', estado: 'conferir', diz: `${j.classe}, nível ${j.nivel}, sem ascendência`, efeito: 'A ascendência muda bastante o dano e a defesa.' },
    !tem ? { id: 'pecas', nome: 'Equipamento', estado: 'pendente', diz: 'Nenhuma peça registrada', efeito: 'Sem as peças, o dano e a defesa não são os do seu personagem.' }
      : sem.length ? { id: 'pecas', nome: 'Equipamento', estado: 'parcial', diz: `${n(tem, 'peça registrada', 'peças registradas')}, ${n(sem.length, 'espaço principal sem resposta', 'espaços principais sem resposta')}`, efeito: 'O que falta fica fora da conta: dano, vida e resistências aparecem menores.' }
        : joias.length ? { id: 'pecas', nome: 'Equipamento', estado: 'parcial', diz: `${n(joias.length, 'encaixe de joia sem resposta', 'encaixes de joia sem resposta')}, perto de ${joias.map((e) => e.perto).join(', ')}`, efeito: 'A árvore tem o encaixe, mas a Forja não conhece a joia. Copie cada joia com Ctrl+C, ou diga que o encaixe está vazio.' }
        : { id: 'pecas', nome: 'Equipamento', estado: 'completo', diz: n(tem, 'peça registrada', 'peças registradas'), efeito: '' },
    !j.skills.length ? { id: 'skills', nome: 'Habilidades', estado: 'pendente', diz: 'Nenhuma habilidade registrada', efeito: 'Sem habilidade não há dano para calcular.' }
      : semSup ? { id: 'skills', nome: 'Habilidades', estado: 'parcial', diz: `${n(j.skills.length, 'habilidade', 'habilidades')}, ${semSup} sem suporte`, efeito: 'Os suportes mudam muito o dano. Sem eles, o número fica baixo.' }
        : { id: 'skills', nome: 'Habilidades', estado: 'completo', diz: `${n(j.skills.length, 'habilidade com suportes', 'habilidades com suportes')}. Se você usa outra, adicione`, efeito: '' },
    !x.pontos && !x.soltos ? { id: 'passivas', nome: 'Passivas', estado: 'pendente', diz: 'Nenhuma passiva identificada', efeito: 'As passivas ainda não foram identificadas. A estimativa de DPS fica bem diferente da real.' }
      : x.faltam > 0 || x.soltos ? { id: 'passivas', nome: 'Passivas', estado: 'parcial', diz: x.faltam > 0 ? `${x.pontos} marcadas, e o nível já deu pelo menos ${x.pontos + x.faltam}` : `${x.pontos} marcadas, ${n(x.soltos, 'fora do caminho', 'fora do caminho')}`, efeito: 'Algumas passivas ainda não foram identificadas. A estimativa de DPS poderá apresentar diferenças.' }
        : { id: 'passivas', nome: 'Passivas', estado: 'completo', diz: `${x.pontos} na árvore, ${x.ascendencia} da ascendência`, efeito: '' },
  ];
  if (j.skills.some(velha) && Object.values(j.pecas).some((p) => DA_NIVEL.test(p.raw))) r.push({ id: 'skills', nome: RELER, estado: 'conferir', diz: 'Leia de novo com o painel de habilidades aberto', efeito: 'Uma versão anterior podia somar duas vezes o nível que as peças dão. O dano e os requisitos aparecem maiores.' });
  if (!j.bonusOk) r.push({ id: 'bonus', nome: 'Bônus de missão', estado: 'conferir', diz: 'O jogo não grava quais você já ganhou', efeito: 'Eles dão vida, resistência e Spirit. Confira a lista.' });
  if (x.atributos.total && !j.atributos) r.push({ id: 'atributos', nome: PONTOS, estado: 'conferir', diz: `${n(x.atributos.total, 'ponto repartido por igual', 'pontos repartidos por igual')} por enquanto`, efeito: 'O jogo não grava se cada um foi para Força, Destreza ou Inteligência.' });
  const semOp = x.escolhas.filter((e) => !j.escolhas.some((y) => y.no === e.no && y.op)).length;
  if (semOp) r.push({ id: 'atributos', nome: 'Passivas com escolha', estado: 'conferir', diz: n(semOp, 'escolha sem resposta', 'escolhas sem resposta'), efeito: 'O jogo não grava qual opção você marcou.' });
  return r;
}
