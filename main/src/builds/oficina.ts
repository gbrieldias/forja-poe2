// Lê a resposta da tela de Craft, uma linha por informação. O formato está no começo de dados/craft/oficina.lua.
import type { CaminhoCraft, OficinaCraft } from '../../../shared/tipos';

export function leOficina(t: string, nivel: number | null): OficinaCraft {
  const r: OficinaCraft = { nome: '', rar: '', base: '', ilvl: '', nova: false, prefixos: '', sufixos: '', aviso: '', nivel, tipo: '', mods: [], grupos: [], alvo: null, caminhos: [], pesos: '', situacoes: [], truques: [], mortos: [] };
  let c: CaminhoCraft | undefined, alvo = '';
  for (const l of t.split('\n')) {
    const [k, ...v] = l.split('\t');
    if (k === 'H') { r.nome = v[1]; r.rar = v[2]; r.base = v[3]; r.ilvl = v[4]; r.nova = v[5] === '1'; r.prefixos = v[8]; r.sufixos = v[9]; }
    else if (k === 'I') r.aviso = v[0];
    else if (k === 'M') r.mods.push({ id: v[0], lado: v[1], texto: v[2], tier: v[3], marca: v[4], estado: Number(v[5]) as 0 | 1 | 2 });
    else if (k === 'G') r.grupos.push({ nome: v[0], l: [] });
    else if (k === 'A') { r.grupos.at(-1)?.l.push({ id: v[0], nome: v[1], ate: v[2], lado: v[3], so: v[4], rende: v[5], tem: v[7] === '1' }); if (v[8] === '1') alvo = v[0]; }
    else if (k === 'T') r.alvo = { id: alvo, nome: v[0], tier: Number(v[1]), texto: v[2], de: Number(v[3]), recado: '' };
    else if (k === 'N' && r.alvo) r.alvo.recado = v[0];
    else if (k === 'R') r.caminhos.push((c = { nome: v[0], variante: v[1], nova: v[2] === 'em outra base', chance: v[3], garantido: v[3] === 'garantido', fonte: v[4], custo: v[5], confianca: v[6], falta: v[7] ?? '', passos: [], riscos: [], notas: [], outras: [] }));
    else if (k === 'P') c?.passos.push({ texto: v[0], custo: v[1] ?? '' });
    else if (k === 'X') c?.riscos.push(v[0]);
    else if (k === 'O') c?.notas.push(v[0]);
    else if (k === 'B') c?.outras.push(v[0]);
    else if (k === 'E') r.pesos = v[0];
    else if (k === 'S') r.situacoes.push({ nome: v[0], texto: v[1], l: [], todas: [], travas: [] });
    else if (k === 'W') r.situacoes.at(-1)?.todas.push({ passos: v[0], chance: v[1], vezes: Number(v[2]) || 0, custo: v[3], medio: v[4], ilvl: v[5] ?? '' });
    else if (k === 'L') r.situacoes.at(-1)?.travas.push({ nome: v[0], texto: v[1], lado: v[2], custo: v[3] });
    else if (k === 'V') r.situacoes.at(-1)?.l.push({ qual: v[0], passos: v[1].split(' + '), chance: v[2], garantido: v[2] === 'garantido', vezes: Number(v[3]) || 0, custo: v[4], medio: v[5], ilvl: v[6], confianca: v[7], aviso: v[8] ?? '' });
    else if (k === 'D') r.truques.push({ nome: v[0], texto: v[1], confianca: v[2], serve: v[3] === '1' });
    else if (k === 'F') r.mortos.push({ nome: v[0], texto: v[1] });
  }
  return r;
}
