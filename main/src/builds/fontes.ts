// De onde uma build pode vir. Cada site é consultado uma vez, quando a pessoa cola o link.
import { baixa, baixaJson, ErroSite } from '../services/rede';

export type Fonte =
  | { tipo: 'codigo'; texto: string }
  | { tipo: 'site'; url: string; nome: string }
  | { tipo: 'ninja'; conta: string; liga: string | null; personagem: string; url: string }
  | { tipo: 'mobalytics'; url: string; fase: string | null }
  | { tipo: 'pagina'; texto: string }
  | { tipo: 'maxroll'; url: string; id: string | null };

const id = (s: string | undefined) => (s && /^[A-Za-z0-9_-]{1,80}$/.test(s) ? s : null);
const decod = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

export function reconhece(bruto: string): Fonte {
  const t = bruto.trim();
  if (t.includes('__PRELOADED_STATE__') && t.includes('mobalytics')) return { tipo: 'pagina', texto: t };
  if (/\s/.test(t) || !/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}\//i.test(t)) return { tipo: 'codigo', texto: t };
  const u = new URL(/^https?:/i.test(t) ? t.replace(/^http:/i, 'https:') : 'https://' + t);
  const h = u.hostname.replace(/^www\./, ''), p = u.pathname.split('/').filter(Boolean);
  if (h === 'poe.ninja' && p[0] === 'poe2') {
    if (p[1] === 'pob' && id(p[2])) return { tipo: 'site', url: `https://poe.ninja/poe2/pob/raw/${p[2]}`, nome: 'poe.ninja' };
    const i = p.indexOf('character');
    if (p[1] === 'profile' && p[2] && i > 2 && p[i + 1]) return { tipo: 'ninja', conta: decod(p[2]), liga: i > 3 ? decod(p[3]) : null, personagem: decod(p[i + 1]), url: t };
    if (p[1] === 'builds' && i > 2 && p[i + 2]) return { tipo: 'ninja', conta: decod(p[i + 1]), liga: decod(p[2]), personagem: decod(p[i + 2]), url: t };
  }
  if (h === 'pobb.in' && id(p[0])) return { tipo: 'site', url: `https://pobb.in/pob/${p[0]}`, nome: 'pobb.in' };
  if (h === 'pastebin.com' && id(p.at(-1))) return { tipo: 'site', url: `https://pastebin.com/raw/${p.at(-1)}`, nome: 'pastebin.com' };
  if (h === 'poe2db.tw' && p.includes('pob') && id(p[p.indexOf('pob') + 1])) return { tipo: 'site', url: `https://poe2db.tw/pob/${p[p.indexOf('pob') + 1]}/raw`, nome: 'poe2db.tw' };
  if (h === 'mobalytics.gg' && p[0] === 'poe-2' && p.includes('builds') && id(p[p.indexOf('builds') + 1])) {
    const f = /activeVariantId(?:%2C|,|=)([A-Za-z0-9-]+)/i.exec(u.search);
    return { tipo: 'mobalytics', url: `https://mobalytics.gg/${p.slice(0, p.indexOf('builds') + 2).join('/')}`, fase: f?.[1] ?? null };
  }
  if (h === 'maxroll.gg' && p[0] === 'poe2') {
    if (p[1] === 'pob' && id(p[2])) return { tipo: 'site', url: `https://maxroll.gg/poe2/api/pob/${p[2]}`, nome: 'maxroll.gg' };
    if (p[1] === 'planner' && id(p[2])) return { tipo: 'maxroll', url: `https://maxroll.gg/poe2/planner/${p[2]}`, id: p[2] };
    if (p[1] === 'build-guides' && id(p[2])) return { tipo: 'maxroll', url: `https://maxroll.gg/poe2/build-guides/${p[2]}`, id: null };
  }
  throw new Error('Não conheço esse link. Servem: personagem do poe.ninja, pobb.in, pastebin, poe2db, guia do Mobalytics, guia ou planner do Maxroll, ou o código do Path of Building.');
}

const seg = (s: string) => encodeURIComponent(s);
export async function codigoNinja(f: { conta: string; liga: string | null; personagem: string }): Promise<string> {
  let liga = f.liga;
  if (!liga) {
    const j = await baixaJson<{ leagueBuilds?: { leagueUrl?: string }[] }>('https://poe.ninja/poe2/api/data/build-index-state');
    liga = j.leagueBuilds?.[0]?.leagueUrl ?? null;
    if (!liga) throw new Error('Não descobri a liga desse personagem.');
  }
  try { return (await baixa(`https://poe.ninja/poe2/pob/raw/profile/code/${seg(f.conta)}/${seg(liga)}/${seg(f.personagem)}`)).trim(); } catch (e) {
    if (e instanceof ErroSite && e.codigo === 404) throw new Error('O poe.ninja não tem esse personagem. Confira o link e se o perfil é público.');
    throw e;
  }
}
