// Versão nova da Forja: procura no GitHub do projeto, baixa, confere e troca. Só instala quando a pessoa clica.
// A ordem dos cuidados (tamanho, SHA-256 obrigatório, download parado) segue o atualizador do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { EstadoVersao } from '../../../shared/tipos';
import { baixaArquivo, baixaJson, ErroSite, GITHUB } from './rede';

interface Arquivo { name: string; size: number; digest?: string | null; browser_download_url: string }
interface Lancamento { tag_name: string; html_url: string; body?: string | null; assets?: Arquivo[] }
const partes = (v: string) => /^v?(\d+)\.(\d+)(?:\.(\d+))?(?:-([0-9a-z.-]+))?$/i.exec(v.trim());
/** 0.2.0-beta.1 vem antes de 0.2.0. O que não é número de versão nunca é mais novo. */
export function maisNova(a: string, b: string): boolean {
  const x = partes(a), y = partes(b);
  if (!x || !y) return false;
  for (const i of [1, 2, 3]) { const d = Number(x[i] ?? 0) - Number(y[i] ?? 0); if (d) return d > 0; }
  if (!x[4] || !y[4]) return !x[4] && !!y[4];
  return x[4].localeCompare(y[4], 'en', { numeric: true }) > 0;
}
/** "https://github.com/dono/projeto.git" vira "dono/projeto"; sem endereço, vazio. */
export const projeto = (u: unknown): string => /^(?:git\+)?https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(typeof u === 'string' ? u : '')?.[1] ?? '';
const tar = (zip: string, para: string) => new Promise<void>((ok, ruim) => {
  const p = spawn(path.join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', para], { windowsHide: true, stdio: 'ignore' });
  p.on('error', ruim); p.on('exit', (c) => (c === 0 ? ok() : ruim(new Error('Não foi possível abrir o arquivo baixado.'))));
});

/** O Electron abre todo app.asar que aparece num caminho, e um que não é o dele derruba o programa. Aqui ele é só um arquivo. */
function cru<T>(f: () => T): T { const p = process as { noAsar?: boolean }, era = p.noAsar; p.noAsar = true; try { return f(); } finally { p.noAsar = era; } }

export interface Onde {
  atual: string; repo: string; tipo: EstadoVersao['tipo'];
  /** pasta do programa e nome do executável */
  dir: string; exe: string; ajudante: string; usuario: string;
  /** com que argumentos a Forja foi aberta: ela volta do mesmo jeito */
  args: string[];
  avisa: (e: EstadoVersao) => void; anota: (t: string) => void; sai: () => void;
}
export class Versao {
  private l: Lancamento | null = null;
  private e: EstadoVersao;
  private fazendo = false;
  /** o GitHub pediu para esperar até aqui: antes disso, nenhuma consulta */
  private espera = { ate: 0, texto: '' };
  /** o último motivo anotado: sem internet, o registro não ganha uma linha igual a cada procura */
  private anotado = '';
  private readonly pasta: string;
  constructor(private readonly o: Onde) {
    this.pasta = path.join(o.tipo === 'portatil' ? o.dir : o.usuario, 'atualizacao');
    this.e = { tipo: o.tipo, atual: o.atual, publicada: !!o.repo, etapa: '', nova: '', notas: '', link: '', progresso: 0, texto: '', quando: 0 };
  }
  estado(): EstadoVersao { return this.e; }
  private poe(p: Partial<EstadoVersao>): void { this.e = { ...this.e, ...p }; this.o.avisa(this.e); }
  /** Ao abrir: diz se a última troca falhou e apaga o que ela deixou. */
  limpa(): void {
    if (!existsSync(this.pasta)) return;
    try { const t = readFileSync(path.join(this.pasta, 'erro.txt'), 'utf8').trim(); this.o.anota(`atualização: não deu certo (${t})`); this.poe({ etapa: 'erro', texto: `A atualização não deu certo, e a Forja continua na versão de antes. Motivo: ${t}.` }); } catch { /* deu certo */ }
    const apaga = (vezes: number) => { try { cru(() => rmSync(this.pasta, { recursive: true, force: true })); } catch { if (vezes > 0) setTimeout(() => apaga(vezes - 1), 5000); } };
    // quem fez a troca ainda está terminando
    setTimeout(() => { if (!this.fazendo) apaga(5); }, 3000);
  }
  /** `calada`: a procura feita sozinha, ao abrir e de 10 em 10 minutos, não mostra erro de internet. */
  async procura(calada = false): Promise<EstadoVersao> {
    if (this.fazendo || !this.o.repo) return this.e;
    const antes = this.e;
    if (Date.now() < this.espera.ate) { if (!calada) this.poe({ etapa: 'erro', texto: this.espera.texto }); return this.e; }
    // sozinha, ela procura sem mexer no que está na tela
    if (!calada) this.poe({ etapa: 'procurando', texto: '' });
    try {
      const l = await baixaJson<Lancamento>(`${GITHUB}/repos/${this.o.repo}/releases/latest`, 'versão publicada');
      // a pessoa mandou instalar enquanto a resposta vinha
      if (this.fazendo) return this.e;
      const nova = String(l.tag_name ?? '').replace(/^v/i, '');
      const tem = maisNova(nova, this.o.atual);
      this.anotado = '';
      this.l = tem ? l : null;
      this.poe({ etapa: tem ? 'tem' : 'emdia', nova: tem ? nova : '', link: l.html_url ?? '', notas: tem ? String(l.body ?? '').slice(0, 12000) : '', quando: Date.now() });
    } catch (x) {
      if (this.fazendo) return this.e;
      if (x instanceof ErroSite && x.codigo === 404) this.poe({ etapa: 'emdia', nova: '', quando: Date.now() });
      else {
        const texto = (x as Error).message;
        if (texto !== this.anotado) this.o.anota(`procura de versão nova: ${texto}`);
        this.anotado = texto;
        if (x instanceof ErroSite && x.volta) {
          this.espera = { ate: x.volta + 5000, texto: `${texto} A Forja procura de novo sozinha nessa hora.` };
          setTimeout(() => void this.procura(true), this.espera.ate - Date.now() + 1000).unref();
        }
        // sem a resposta do GitHub, a página dos lançamentos continua à mão
        if (calada) this.poe(antes); else this.poe({ etapa: 'erro', texto: this.espera.ate > Date.now() ? this.espera.texto : texto, link: antes.link || `https://github.com/${this.o.repo}/releases/latest` });
      }
    }
    return this.e;
  }
  async instala(): Promise<void> {
    if (this.fazendo) return;
    if (this.o.tipo === 'dev') return this.poe({ etapa: 'erro', texto: 'Só o programa montado se atualiza.' });
    if (!this.l) await this.procura();
    const l = this.l;
    if (!l) return;
    this.fazendo = true;
    let saindo = false;
    try {
      const quer = this.o.tipo === 'portatil' ? /-portatil\.zip$/i : /-instalador\.exe$/i, a = l.assets?.find((x) => quer.test(x.name)), sha = /^sha256:([0-9a-f]{64})$/i.exec(a?.digest ?? '')?.[1];
      if (!a) throw new Error('A versão nova foi publicada sem o arquivo deste tipo de instalação.');
      if (!sha) throw new Error('O GitHub não informou como conferir o arquivo, então a atualização foi recusada.');
      cru(() => rmSync(this.pasta, { recursive: true, force: true }));
      mkdirSync(this.pasta, { recursive: true });
      this.poe({ etapa: 'baixando', progresso: 0, texto: '' });
      const arq = path.join(this.pasta, path.basename(a.name));
      let ultimo = 0;
      await baixaArquivo(a.browser_download_url, arq, { tamanho: a.size, sha256: sha, anda: (p) => { if (p - ultimo >= 0.01) { ultimo = p; this.poe({ progresso: p }); } } });
      this.poe({ etapa: 'instalando', progresso: 1 });
      const c = this.o.tipo === 'portatil' ? await this.prepara(arq) : { exe: arq, args: ['--updated', '/S', '--force-run'] };
      const p = spawn(c.exe, c.args, { detached: true, stdio: 'ignore', windowsHide: true, cwd: this.pasta });
      // só fecha depois que o outro programa abriu mesmo
      await new Promise((ok, ruim) => { p.once('spawn', ok as () => void); p.once('error', ruim); });
      p.unref();
      saindo = true;
      this.o.anota(`atualização: ${this.o.atual} para ${this.e.nova}`);
      setTimeout(() => this.o.sai(), 400);
    } catch (x) { this.o.anota(`atualização: ${(x as Error).message}`); try { cru(() => rmSync(this.pasta, { recursive: true, force: true })); } catch { /* fica para a próxima vez que abrir */ } this.poe({ etapa: 'erro', texto: (x as Error).message }); } finally { this.fazendo = saindo; }
  }
  /** Abre o zip ao lado do programa e deixa a troca com uma cópia do ajudante, que trabalha depois que a Forja fecha. */
  private async prepara(zip: string): Promise<{ exe: string; args: string[] }> {
    const aberta = path.join(this.pasta, 'aberta'), troca = path.join(this.pasta, 'troca.exe');
    mkdirSync(aberta);
    await tar(zip, aberta);
    rmSync(zip, { force: true });
    const nova = path.join(aberta, readdirSync(aberta)[0] ?? '');
    for (const f of [this.o.exe, 'resources/app.asar', 'resources/forja-ajudante.exe', 'portatil.txt']) if (!cru(() => existsSync(path.join(nova, f)))) throw new Error('O arquivo baixado não parece um pacote da Forja.');
    copyFileSync(this.o.ajudante, troca);
    return { exe: troca, args: ['--troca', this.o.dir, nova, path.join(this.pasta, 'velha'), this.o.exe, ...this.o.args] };
  }
}
