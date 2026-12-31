// Onde os dados da pessoa ficam, e a mudança de quem os tinha dentro da pasta do programa.
// `usuario`: o que não se recupera (personagens, builds, ajustes, histórico, cópias). `cache`: o que pode ser baixado ou feito de novo (imagens, trocas, sessão do site, diário).
// Nada é apagado do lugar antigo, e um passo que falha deixa a Forja usando a pasta de antes.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import path from 'node:path';
import { grava, le } from './arquivo';
import { empacota, juntaBancos, lista, PASTA_COPIAS, type BancoCru } from './copias';

export interface Lugares { usuario: string; cache: string; /** pasta "usuario" ao lado do programa, de onde os dados podem ter que sair */ antiga: string }
/** A Forja usa a pasta do Windows feita para isso, igual no instalador e no portátil: trocar, mover ou apagar a pasta do programa não leva os personagens junto. Quem quer tudo num pendrive põe um arquivo `dados-aqui.txt` ao lado do programa. */
export function lugares(o: { env?: string | undefined; portatil: boolean; exeDir: string; roaming: string; local: string }): Lugares {
  if (o.env) return { usuario: o.env, cache: o.env, antiga: '' };
  const junto = path.join(o.exeDir, 'usuario');
  if (o.portatil && existsSync(path.join(o.exeDir, 'dados-aqui.txt'))) return { usuario: junto, cache: junto, antiga: '' };
  return { usuario: path.join(o.roaming, 'Forja PoE2'), cache: path.join(o.local, 'Forja PoE2'), antiga: o.portatil ? junto : '' };
}

/** O que é da pessoa numa pasta de dados. As imagens, a sessão do site e o diário não entram. */
export function daPessoa(pasta: string): string[] {
  const l = ['forja.json', 'moedas.json', 'icones-aprendidos.json'].filter((f) => existsSync(path.join(pasta, f)));
  for (const d of ['referencias', 'mapas']) { try { l.push(...readdirSync(path.join(pasta, d), { withFileTypes: true }).filter((x) => x.isFile() && x.name.endsWith('.json')).map((x) => `${d}/${x.name}`)); } catch { /* ainda não existe */ } }
  return l;
}
const soma = (a: string): string => createHash('sha256').update(readFileSync(a)).digest('hex');
/** O navegador guarda muita coisa que ele refaz sozinho; o que importa é a entrada no site oficial. */
const REFAZ = /(^|[\\/])(Cache|Code Cache|GPUCache|GPUPersistentCache|Dawn\w*Cache|GrShaderCache|ShaderCache|Shared Dictionary|blob_storage|Crashpad|lockfile|Singleton\w*)([\\/]|$)/;

const usado = (nav: string): boolean => existsSync(path.join(nav, 'Local State'));
interface Controle { formato: 1; origens: Record<string, { quando: number; personagens: number }> }
export interface Mudanca { /** '' quando deu certo, ou não havia o que mudar */ erro: string; /** personagens que vieram agora */ vieram: number; mudou: boolean; /** o que pode ser copiado depois, com o programa já aberto */ depois: () => Promise<void> }
const nada = async (): Promise<void> => undefined;

/** Leva os dados de `antiga` para o lugar novo. Pode ser interrompida e chamada de novo: só conta como feita depois de conferida, e cada origem é trazida uma vez. */
export function muda(l: Lugares, agora = Date.now()): Mudanca {
  const { antiga, usuario, cache } = l, arqControle = path.join(usuario, 'mudanca.json');
  if (!antiga || (!existsSync(path.join(antiga, 'forja.json')) && !existsSync(path.join(antiga, 'forja.json.bak')))) return { erro: '', vieram: 0, mudou: false, depois: nada };
  const chave = path.resolve(antiga).toLowerCase(), controle = le<Controle>(arqControle), c: Controle = controle?.formato === 1 && controle.origens ? controle : { formato: 1, origens: {} };
  if (Object.hasOwn(c.origens, chave)) return { erro: '', vieram: 0, mudou: false, depois: nada };
  const espera = path.join(usuario, '.mudando');
  try {
    const de = le<BancoCru>(path.join(antiga, 'forja.json'));
    if (!de) throw new Error('o arquivo dos personagens e a cópia dele estão estragados');
    const nomes = daPessoa(antiga), pesa = nomes.reduce((s, n) => s + statSync(path.join(antiga, n)).size, 0);
    mkdirSync(usuario, { recursive: true });
    const d = statfsSync(usuario);
    if (d.bavail * d.bsize < pesa * 3 + 20_000_000) throw new Error('falta espaço no disco');
    // uma tentativa que parou no meio não deixou nada valendo: recomeça
    rmSync(espera, { recursive: true, force: true });
    for (const n of nomes) {
      const para = path.join(espera, n);
      mkdirSync(path.dirname(para), { recursive: true });
      cpSync(path.join(antiga, n), para);
      if (soma(para) !== soma(path.join(antiga, n))) throw new Error(`${n} não foi copiado inteiro`);
    }
    // o arquivo principal pode estar estragado e a cópia dele boa: vale o que foi lido
    writeFileSync(path.join(espera, 'forja.json'), JSON.stringify(de));
    const conferido = le<BancoCru>(path.join(espera, 'forja.json')), quantos = lista(de.perfis).length;
    if (lista(conferido?.perfis).length !== quantos) throw new Error('os personagens copiados não conferem');
    // uma cópia do que havia nos dois lados, antes de qualquer troca
    empacota(espera, daPessoa(espera), usuario, 'mudanca', agora);
    const aqui = le<BancoCru>(path.join(usuario, 'forja.json')), vazio = !lista(aqui?.perfis).length;
    if (aqui) empacota(usuario, daPessoa(usuario), usuario, 'antes-da-mudanca', agora);
    const junto = aqui && !vazio ? juntaBancos(aqui, de) : { banco: de, vieram: quantos };
    for (const n of daPessoa(espera)) {
      if (n === 'forja.json') continue;
      const para = path.join(usuario, n);
      if (existsSync(para) && !vazio) continue;
      mkdirSync(path.dirname(para), { recursive: true });
      rmSync(para, { force: true }); renameSync(path.join(espera, n), para);
    }
    // por último: enquanto ele não está no lugar, a mudança não aconteceu
    grava(path.join(usuario, 'forja.json'), junto.banco);
    if (lista(le<BancoCru>(path.join(usuario, 'forja.json'))?.perfis).length !== lista(junto.banco.perfis).length) throw new Error('os personagens gravados não conferem');
    c.origens[chave] = { quando: agora, personagens: junto.vieram };
    grava(arqControle, c);
    rmSync(espera, { recursive: true, force: true });
    // a entrada no site oficial vem junto; sem ela, a pessoa só entra de novo
    const nav = path.join(cache, 'navegador');
    if (!usado(nav) && existsSync(path.join(antiga, 'navegador'))) try { cpSync(path.join(antiga, 'navegador'), nav, { recursive: true, filter: (x) => !REFAZ.test(path.relative(antiga, x)) }); } catch { /* pasta presa: a entrada se refaz no site */ }
    const img = path.join(antiga, 'imagens');
    return { erro: '', vieram: junto.vieram, mudou: true, depois: async () => { if (existsSync(img)) await cp(img, path.join(cache, 'imagens'), { recursive: true, force: false }).catch(() => undefined); } };
  } catch (e) {
    try { rmSync(espera, { recursive: true, force: true }); } catch { /* a próxima tentativa limpa */ }
    return { erro: (e as Error).message, vieram: 0, mudou: false, depois: nada };
  }
}
/** Quem usava o instalador tinha tudo junto em `usuario`: o que se baixa de novo vai para o lugar dele. Pasta presa por outro programa fica para a próxima vez. */
export function separa(l: Lugares): void {
  if (l.usuario === l.cache) return;
  mkdirSync(l.cache, { recursive: true });
  for (const n of ['imagens', 'navegador']) {
    const de = path.join(l.usuario, n), para = path.join(l.cache, n);
    if (!existsSync(de) || (n === 'navegador' ? usado(para) : existsSync(para))) continue;
    // a trava de uma Forja só já pode ter criado a pasta nova: aí copia para dentro dela, e a velha só sai depois
    try { renameSync(de, para); } catch { try { cpSync(de, para, { recursive: true, filter: (x) => !REFAZ.test(path.relative(l.usuario, x)) }); rmSync(de, { recursive: true, force: true }); } catch { /* fica para a próxima vez */ } }
  }
}
export { PASTA_COPIAS };
