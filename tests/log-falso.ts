// Registro do jogo inventado, no formato do Client.txt: nomes, conversas e horários não são de ninguém.
import type { Pontos } from '../main/src/pob/build-nova';
export interface PersonagemFalso { nome: string; classe: string; nivel: number; nos: number[]; desde?: number }
const p2 = (n: number) => String(n).padStart(2, '0');
export function relogio(): (s?: number) => string { let t = Date.UTC(2026, 10, 1); return (s = 7) => { t += s * 1000; const d = new Date(t); return `${d.getUTCFullYear()}/${p2(d.getUTCMonth() + 1)}/${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`; }; }
export const nivel = (h: () => string, nome: string, classe: string, n: number): string => `${h()} 1000 3ef [INFO Client 1] : ${nome} (${classe}) is now level ${n}`;
export const passiva = (h: () => string, id: string, mais = true): string => `${h()} 1000 3ef [INFO Client 1] Successfully ${mais ? '' : 'un'}allocated passive skill id: ${id}, name: Ponto`;
export const entrada = (h: () => string): string => `${h()} 1000 3ef [INFO Client 1] connected to gru.login.pathofexile2.com in 40ms.`;
/** Cada personagem jogado de uma vez, com conversa, desistência e troca de passiva no meio. */
export function logFalso(l: PersonagemFalso[], t: Pontos): string {
  const h = relogio(), por = new Map(Object.entries(t.ids).map(([id, n]) => [n, id])), r: string[] = [];
  for (const x of l) {
    const ids = x.nos.map((n) => por.get(n)).filter((v): v is string => !!v), de = x.desde ?? 2, passos = Math.max(1, x.nivel - de + 1), cada = Math.ceil(ids.length / passos);
    r.push(entrada(h), `${h()} 1000 3ef [INFO Client 1] : You have entered The Riverbank.`);
    for (let n = de; n <= x.nivel; n++) {
      r.push(nivel(h, x.nome, x.classe, n), `${h()} 1000 3ef [INFO Client 1] #ZeInventado: alguem vende isso (Warrior) is now level 99`);
      for (const id of ids.splice(0, cada)) { r.push(passiva(h, id)); if (n % 9 === 0) r.push(passiva(h, id, false), passiva(h, id)); }
      if (n === Math.floor(x.nivel / 2)) r.push(entrada(h), nivel(h, 'AmigaInventada', 'Witch', 40));
    }
  }
  return r.join('\r\n') + '\r\n';
}
