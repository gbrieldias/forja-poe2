// Abre o motor de verdade com um personagem público de dados/builds.json, numa pasta que some no fim.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Forja } from '../../main/src/builds/forja';
import { Ajudante } from '../../main/src/pob/ajudante';
import { decodifica } from '../../main/src/pob/build-xml';
import { abreGemas } from '../../main/src/pob/gemas';
import { abreAtributos } from '../../main/src/trade/atributos';
import { abreCategorias } from '../../main/src/trade/categorias';
import type { Peca } from '../../shared/tipos';

const exe = 'ajudante/target/release/forja-ajudante.exe', dados = path.resolve('dados');
export interface Aberta { f: Forja; fecha: () => void; nivel: number }
const calcula = (f: Forja, faz: () => unknown): Promise<void> => new Promise((ok, ruim) => {
  const v = () => { const e = f.estado(); if (!e.calculando && (e.resumo || e.erro)) { f.off('muda', v); if (e.erro) ruim(new Error(e.erro)); else ok(); } };
  f.on('muda', v); void Promise.resolve(faz()).catch(ruim);
});
export async function abre(id: string): Promise<Aberta> {
  abreGemas(dados); abreAtributos(dados); abreCategorias(dados);
  const pasta = mkdtempSync(path.join(tmpdir(), 'forja-')), motor = () => new Ajudante(exe, '--motor', dados, path.join(pasta, 'log'), 120_000), a = motor(), b = motor(), f = new Forja({ dados, usuario: pasta, documentos: pasta, versao: 'teste' }, a, b);
  await calcula(f, () => f.importa(decodifica((JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>)[id])));
  return { f, nivel: Math.min(100, f.estado().resumo!.nivel), fecha: () => { a.desliga(); b.desliga(); f.fecha(); rmSync(pasta, { recursive: true, force: true }); } };
}
/** Troca a peça da build pela do texto e espera a conta em que ela já aparece: o primeiro aviso ainda pode trazer a de antes. */
export async function veste(f: Forja, slot: string, raw: string): Promise<void> {
  const nome = raw.split('\n')[1]; f.veste(slot, raw);
  for (let i = 0; i < 400; i++) { const e = f.estado(); if (!e.calculando && e.resumo?.pecas[slot]?.nome.startsWith(nome)) return; await new Promise((ok) => setTimeout(ok, 50)); }
  throw new Error(`a peça ${nome} não entrou em ${slot}`);
}
export async function objetivo(f: Forja, id: string, pesos: object): Promise<void> { f.ajusta({ objetivo: { id, pesos, minimos: {} } } as never); await new Promise((ok) => setTimeout(ok, 40)); }
/** Uma rara escrita à mão numa base do jogo. */
export const rara = (base: string, l: string[], nome = 'Teste'): string => `Rarity: RARE\n${nome}\n${base}\nItem Level: 82\nImplicits: 0\n${l.join('\n')}`;
export const linhas = (p: Peca): string[] => p.linhas.filter((l) => l.k === 'explicito').map((l) => l.t.replace(/\d+(\.\d+)?/g, '#'));
