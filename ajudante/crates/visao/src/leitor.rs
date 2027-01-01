//! Escolhe quem lê o quê. Os modelos leem todos os alfabetos; o leitor do Windows confere números
//! e assume tudo quando os modelos faltam. Os dois rodam neste computador, sem internet.
use crate::{
    imagem::{Area, Imagem},
    modelo::{arquivo, Lida, Modelos},
    ocr,
};
use nucleo::{
    idioma::{das_linhas, Confianca, IDIOMAS},
    tela::{caixa, interpreta, limites, Fala, Linha, Tela},
    texto::Dicionario,
};
use std::path::Path;

/// O que foi lido na última captura. Guarda só texto e posição, na memória, para reinterpretar sem fotografar de novo.
#[derive(Default)]
pub struct Lido {
    pub toda: Vec<Linha>,
    pub caixa: Vec<Linha>,
}

pub struct Leitor {
    win: Result<ocr::Leitor, String>,
    modelos: Result<Modelos, String>,
    pub fala: Fala,
}

impl Leitor {
    pub fn novo(dados: &Path) -> Result<Self, String> {
        let l = Self { win: ocr::Leitor::novo(), modelos: Modelos::novo(dados), fala: Fala::default() };
        match (&l.win, &l.modelos) {
            (Err(a), Err(b)) => Err(format!("{b} {a}")),
            _ => Ok(l),
        }
    }
    /// Por que a leitura está limitada, quando está.
    pub fn limite(&self) -> Option<&str> {
        self.modelos.as_ref().err().map(|s| s.as_str())
    }
    /// Só o leitor do Windows, para comparar os dois.
    pub fn sem_modelos(mut self) -> Self {
        self.modelos = Err("desligado".into());
        self
    }

    /// `preco`: o item embaixo do mouse e, sem ele, o texto da tela inteira na mesma foto.
    pub fn analisa(&mut self, img: &Imagem, mouse: Option<(f32, f32)>, dic: &Dicionario, quer: &str) -> Result<(Lido, Tela), String> {
        if quer == "preco" {
            let (mut l, mut t) = self.analisa(img, mouse, dic, "item")?;
            if l.toda.is_empty() && t.item.as_ref().is_none_or(|i| !i.base) {
                let (tudo, tela) = self.analisa(img, None, dic, "tela")?;
                l.toda = tudo.toda;
                (t.idioma, t.certeza_idioma) = (tela.idioma, tela.certeza_idioma);
            }
            return Ok((l, t));
        }
        let r = match (&mut self.modelos, &self.win) {
            (Ok(m), Ok(w)) if latino(self.fala) && matches!(quer, "" | "item") => match dupla(m, w, self.fala, img, mouse, dic)? {
                Some(r) => r,
                None => com_modelos(m, Some(w), self.fala, img, mouse, dic, quer)?,
            },
            (Ok(m), w) => com_modelos(m, w.as_ref().ok(), self.fala, img, mouse, dic, quer)?,
            (_, Ok(w)) => so_windows(w, self.fala, img, mouse, dic, quer)?,
            (Err(e), _) => return Err(e.clone()),
        };
        if r.1.certeza_idioma >= Confianca::Media {
            self.fala.ultimo = nucleo::idioma::acha(&r.1.idioma);
        }
        Ok(r)
    }
}

/// Junta pedaços vizinhos da mesma linha: o localizador às vezes separa as palavras.
fn costura(mut v: Vec<Area>) -> Vec<Area> {
    v.sort_by_key(|r| r.x);
    let mut o: Vec<Area> = vec![];
    for r in v {
        let junto = o.iter_mut().find(|q| {
            let comum = (q.y + q.a).min(r.y + r.a) as i32 - q.y.max(r.y) as i32;
            let vao = r.x as i32 - (q.x + q.l) as i32;
            comum * 10 > q.a.min(r.a) as i32 * 7 && q.a < 2 * r.a && r.a < 2 * q.a && vao * 2 < q.a.min(r.a) as i32
        });
        match junto {
            Some(q) => {
                let (y1, x1) = ((q.y + q.a).max(r.y + r.a), (q.x + q.l).max(r.x + r.l));
                q.y = q.y.min(r.y);
                (q.l, q.a) = (x1 - q.x, y1 - q.y);
            }
            None => o.push(r),
        }
    }
    o.sort_by_key(|r| (r.y, r.x));
    o
}

/// Eixo da caixa, altura comum das letras e a área a reler.
/// O balão do jogo é meio transparente: o minimapa e os nomes do cenário passam por trás e podem esconder as
/// primeiras linhas na passada rápida. Por isso a área vai além do que foi achado, para cima e para baixo.
fn moldura(img: &Imagem, c: &[Linha]) -> (f32, f32, Area) {
    let meio = |mut v: Vec<f32>| {
        v.sort_by(f32::total_cmp);
        v[v.len() / 2]
    };
    let (x, y, lg, a) = limites(c.iter());
    let h = meio(c.iter().map(|q| q.h).collect()).max(6.0);
    let eixo = meio(c.iter().map(|q| q.x + q.w / 2.0).collect());
    let lado = (eixo - x).max(x + lg - eixo).max(13.0 * h) + 2.2 * h;
    let (cima, baixo) = (22.0 * h, 10.0 * h);
    (eixo, h, img.area(eixo - lado, y - cima, 2.0 * lado, a + cima + baixo, 0.0))
}
/// Só interessa o que está em cima do eixo. Letra do cenário grudada numa linha sobra para um lado só:
/// como o texto da peça é centralizado, o lado mais curto diz onde ele acaba.
fn apara(img: &Imagem, rs: Vec<Area>, eixo: f32, h: f32) -> Vec<Area> {
    rs.into_iter()
        .filter_map(|r| {
            let (e, d) = (eixo - r.x as f32, (r.x + r.l) as f32 - eixo);
            let lado = e.min(d);
            if (e - d).abs() / 2.0 < 0.9 * h {
                return Some(r);
            }
            // folga pequena: melhor uma sobra de cenário do que cortar a primeira letra
            let lado = (lado + 0.3 * h).min(e.max(d));
            (lado > 1.2 * h).then(|| Area { y: r.y, a: r.a, ..img.area(eixo - lado, r.y as f32, 2.0 * lado, r.a as f32, 0.0) })
        })
        .collect()
}

/// Onde cabe exatamente mais uma linha e nada foi achado, manda ler assim mesmo: uma placa do cenário por trás
/// às vezes esconde a linha do localizador. Se não houver texto ali, a leitura volta vazia.
fn buracos(mut rs: Vec<Area>) -> Vec<Area> {
    let meio = |r: &Area| r.y as f32 + r.a as f32 / 2.0;
    let mut p: Vec<f32> = rs.windows(2).map(|w| meio(&w[1]) - meio(&w[0])).collect();
    p.sort_by(f32::total_cmp);
    let Some(p) = p.get(p.len() / 2).copied().filter(|_| rs.len() >= 5) else { return rs };
    let novas: Vec<Area> = rs
        .windows(2)
        .filter(|w| (1.8..2.3).contains(&((meio(&w[1]) - meio(&w[0])) / p)))
        .map(|w| {
            let (x0, x1) = (w[0].x.min(w[1].x), (w[0].x + w[0].l).max(w[1].x + w[1].l));
            let a = w[0].a.min(w[1].a);
            Area { x: x0, l: x1 - x0, a, y: ((meio(&w[0]) + meio(&w[1]) - a as f32) / 2.0) as usize }
        })
        .collect();
    rs.extend(novas);
    rs.sort_by_key(|r| (r.y, r.x));
    rs
}

fn media(v: &[Lida]) -> f32 {
    let n: usize = v.iter().map(|t| t.0.chars().count()).sum();
    v.iter().map(|t| t.2 * t.0.chars().count() as f32).sum::<f32>() / n.max(1) as f32
}

/// Lê os pedaços com o modelo do idioma. Sem idioma certo, compara os alfabetos nas linhas mais longas.
fn le(m: &mut Modelos, img: &Imagem, rs: &[Area], fala: Fala, dic: &Dicionario) -> Result<Vec<Lida>, String> {
    let cod = |i: usize| IDIOMAS[i].codigo.as_str();
    if let Some(i) = fala.fixo {
        return m.le(img, cod(i), rs);
    }
    let mut usado = arquivo(fala.ultimo.map_or("en", cod));
    let mut v = m.le(img, usado, rs)?;
    let ve = |v: &[Lida]| das_linhas(v.iter().map(|t| t.0.as_str()));
    let (mut i, mut c) = ve(&v);
    if media(&v) < 0.8 || c < Confianca::Media {
        let mut longas = rs.to_vec();
        longas.sort_by_key(|r| std::cmp::Reverse(r.l * 100 / r.a.max(1)));
        longas.truncate(6);
        // frases do jogo reconhecidas valem mais que a certeza do modelo: letra errada também sai com certeza alta
        let nota = |v: &[Lida], arq: &str| {
            let i = nucleo::idioma::acha(arq).or(ve(v).0);
            let conhece = i.map_or(0, |i| {
                let ix = dic.indices(i);
                v.iter().filter(|t| ix.mods.acha(&t.0, 0.85).or(ix.gemas.acha(&t.0, 0.9)).is_some()).count()
            });
            (conhece, media(v))
        };
        let mut melhor = (nota(&m.le(img, usado, &longas)?, usado), usado);
        for outro in ["geral", "ko", "ru", "th"] {
            if outro != usado && melhor.0 .0 < 2 {
                let n = nota(&m.le(img, outro, &longas)?, outro);
                if n.0 > melhor.0 .0 || n.0 == melhor.0 .0 && n.1 > melhor.0 .1 + 0.02 {
                    melhor = (n, outro);
                }
            }
        }
        if cfg!(feature = "tempo") {
            eprintln!("  duvida: {usado} {:.2} {i:?} {c:?} -> {melhor:?}", media(&v))
        }
        if melhor.1 != usado {
            usado = melhor.1;
            v = m.le(img, usado, rs)?;
            (i, c) = ve(&v);
        }
    }
    // o modelo russo lê inglês, mas perde acentos: com o idioma certo, usa o modelo dele
    if let Some(i) = i.filter(|i| c >= Confianca::Media && arquivo(cod(*i)) != usado) {
        v = m.le(img, cod(i), rs)?;
    }
    Ok(v)
}

fn linhas(img: &Imagem, rs: &[Area], ts: Vec<Lida>) -> Vec<Linha> {
    rs.iter()
        .zip(ts)
        .filter(|(_, t)| t.1 > 0.2 && !t.0.trim().is_empty())
        .map(|(r, (t, conf, _))| Linha { t: t.trim().into(), x: r.x as f32, y: r.y as f32, w: r.l as f32, h: r.a as f32 * 0.72, cor: img.cor(*r), conf })
        .collect()
}

/// Sinais de número na ordem em que aparecem.
fn digitos(s: &str) -> String {
    s.chars().filter(|c| c.is_ascii_digit()).collect()
}

/// Números de uma linha, inteiros.
fn listas(s: &str) -> Vec<String> {
    s.split(|c: char| !(c.is_ascii_digit() || c == '.' || c == ','))
        .map(|p| p.replace(',', ".").trim_matches('.').to_string())
        .filter(|p| !p.is_empty())
        .collect()
}
/// Os números de `a` aparecem em `b`, na mesma ordem. Letras estranhas podem virar números a mais em `b`.
fn contidos(a: &[String], b: &[String]) -> bool {
    let mut i = b.iter();
    a.iter().all(|x| i.any(|y| x == y))
}

/// Segunda opinião nos números dos outros alfabetos. Nunca troca o número: só tira a certeza.
fn confere(m: &mut Modelos, w: Option<&ocr::Leitor>, img: &Imagem, ls: &mut [Linha]) -> Result<(), String> {
    let q: Vec<usize> = (0..ls.len()).filter(|i| ls[*i].t.contains(|c: char| c.is_ascii_digit() || c == '%')).collect();
    let rs: Vec<Area> = q.iter().map(|i| img.area(ls[*i].x, ls[*i].y, ls[*i].w, ls[*i].h / 0.72, 0.0)).collect();
    for ((i, r), b) in q.iter().zip(&rs).zip(m.le(img, "rapido", &rs)?) {
        let l = &mut ls[*i];
        let a = listas(&l.t);
        let igual = contidos(&a, &listas(&b.0))
            || w.is_some_and(|w| {
                let r = img.area(r.x as f32, r.y as f32, r.l as f32, r.a as f32, l.h * 0.4);
                w.le(img, r, (34.0 / l.h).clamp(1.0, 4.0)).is_ok_and(|v| contidos(&a, &listas(&v.iter().map(|q| q.t.as_str()).collect::<Vec<_>>().join(" "))))
            });
        l.conf = if igual { l.conf.max(0.9) } else { l.conf.min(0.5) };
    }
    Ok(())
}

/// Letras russas iguais a números, quando estão no meio de um: "1об%" é 106%. A conferência decide se vale.
fn cirilico(s: &str) -> String {
    let troca = |c| match c {
        'о' | 'О' => '0',
        'з' | 'З' => '3',
        'б' => '6',
        c => c,
    };
    s.split_inclusive([' ', '%'])
        .map(|p| {
            let t = p.trim_end_matches(' ');
            let n: String = t.chars().map(troca).collect();
            let numero =
                n.contains(|c: char| c.is_ascii_digit()) && n.chars().all(|c| c.is_ascii_digit() || matches!(c, '.' | ',' | '-' | '+' | '%' | '(' | ')'));
            // letra sozinha só é número colada no sinal de porcento
            if numero && (t.ends_with('%') || t.contains(|c: char| c.is_ascii_digit())) {
                format!("{n}{}", &p[t.len()..])
            } else {
                p.into()
            }
        })
        .collect()
}

/// O leitor do Windows só conhece o alfabeto latino.
fn latino(f: Fala) -> bool {
    f.fixo.or(f.ultimo).is_none_or(|i| arquivo(&IDIOMAS[i].codigo) == "geral" && !matches!(IDIOMAS[i].codigo.as_str(), "ja" | "cmn-Hant"))
}

/// Peças em alfabeto latino: dois leitores diferentes leem cada linha. Se os números não batem, um terceiro desempata;
/// se nem assim, a linha fica duvidosa. `None` quando não há peça ou o texto não parece latino.
fn dupla(m: &mut Modelos, w: &ocr::Leitor, fala: Fala, img: &Imagem, mouse: Option<(f32, f32)>, dic: &Dicionario) -> Result<Option<(Lido, Tela)>, String> {
    let marca = relogio();
    let toda = w.le(img, img.toda(), (1500.0 / img.a as f32).clamp(1.0, 2.0))?;
    marca("windows: tela");
    let Some(c) = caixa(&toda, mouse) else { return Ok(None) };
    let (eixo, h, r) = moldura(img, &c);
    // letras com uns 34 pixels de altura foram as mais bem lidas
    let a_lida = w.le(img, r, (34.0 / h).clamp(1.0, 4.0))?;
    marca("windows: caixa");
    let rs = buracos(apara(img, costura(m.acha(img, r, (22.0 / h).clamp(0.5, 2.0))?), eixo, h));
    marca("achou linhas");
    let b_lida = m.le(img, "rapido", &rs)?;
    marca("conferiu");
    let mut briga = vec![];
    let mut v: Vec<Lida> = vec![];
    for (i, (r, b)) in rs.iter().zip(b_lida).enumerate() {
        let meio = |l: &&Linha| {
            l.y + l.h / 2.0 > r.y as f32 && l.y + l.h / 2.0 < (r.y + r.a) as f32 && l.x + l.w / 2.0 > r.x as f32 && l.x + l.w / 2.0 < (r.x + r.l) as f32
        };
        let a = a_lida.iter().filter(meio).map(|l| l.t.as_str()).collect::<Vec<_>>().join(" ");
        if a.is_empty() || digitos(&a) != digitos(&b.0) || parecidos(&a, &b.0) < 0.85 {
            briga.push((i, a, b.0));
            v.push(Default::default());
        } else {
            v.push((a, 1.0, 1.0));
        }
    }
    let q: Vec<Area> = briga.iter().map(|b| rs[b.0]).collect();
    for ((i, a, b), c) in briga.into_iter().zip(m.le(img, "geral", &q)?) {
        let bate = |s: &str| digitos(s) == digitos(&c.0);
        // dois de três concordam no número: o texto fica com o leitor mais forte
        let conf = if bate(&a) || bate(&b) { c.1.max(0.7) } else { c.1.min(0.5) };
        v[i] = (c.0, conf, c.2);
    }
    marca("desempatou");
    let perto = linhas(img, &rs, v);
    let l = Lido { toda: vec![], caixa: caixa(&perto, mouse).unwrap_or(perto) };
    let t = interpreta(&[], &l.caixa, "item", dic, fala);
    marca("entendeu");
    let serve = t.item.as_ref().is_some_and(|i| i.campos.iter().any(|c| c.certeza > 1)) && (fala.fixo.is_some() || t.certeza_idioma >= Confianca::Media);
    Ok(serve.then_some((l, t)))
}
fn parecidos(a: &str, b: &str) -> f32 {
    nucleo::tela::semelhanca(&nucleo::tela::dobra(a), &nucleo::tela::dobra(b))
}
/// Tempo de cada etapa, só para medir (recurso `tempo`).
fn relogio() -> impl Fn(&str) {
    let t0 = std::time::Instant::now();
    move |n| {
        if cfg!(feature = "tempo") {
            eprintln!("  {n} {:?}", t0.elapsed())
        }
    }
}

/// A tela inteira no alfabeto latino: o modelo ligeiro lê tudo, e o maior confere só as linhas com número.
fn tela_latina(m: &mut Modelos, img: &Imagem, rs: &[Area]) -> Result<Vec<Lida>, String> {
    let mut v = m.le(img, "rapido", rs)?;
    let q: Vec<usize> = (0..v.len()).filter(|i| v[*i].0.contains(|c: char| c.is_ascii_digit())).collect();
    let areas: Vec<Area> = q.iter().map(|i| rs[*i]).collect();
    for (i, b) in q.into_iter().zip(m.le(img, "geral", &areas)?) {
        let igual = digitos(&v[i].0) == digitos(&b.0);
        // sem acordo nos números fica a leitura do modelo maior, marcada como dúvida
        v[i] = if igual { (b.0, b.1.max(v[i].1), b.2) } else { (b.0, b.1.min(0.5), b.2) };
    }
    Ok(v)
}

fn com_modelos(
    m: &mut Modelos,
    w: Option<&ocr::Leitor>,
    fala: Fala,
    img: &Imagem,
    mouse: Option<(f32, f32)>,
    dic: &Dicionario,
    quer: &str,
) -> Result<(Lido, Tela), String> {
    let marca = relogio();
    // para achar a caixa basta uma cópia menor da tela
    let mut l = Lido::default();
    if matches!(quer, "" | "item" | "skills") {
        let rs = costura(m.acha(img, img.toda(), (900.0 / img.a as f32).min(1.0))?);
        let vazias: Vec<Linha> =
            rs.iter().map(|r| Linha { t: String::new(), x: r.x as f32, y: r.y as f32, w: r.l as f32, h: r.a as f32 * 0.72, cor: [0; 3], conf: 1.0 }).collect();
        marca("achou na tela");
        if let Some(c) = caixa(&vazias, mouse) {
            let (eixo, h, r) = moldura(img, &c);
            let rs = buracos(apara(img, costura(m.acha(img, r, (22.0 / h).clamp(0.5, 2.0))?), eixo, h));
            marca("achou na caixa");
            let ts = le(m, img, &rs, fala, dic)?;
            marca("leu");
            let mut perto = linhas(img, &rs, ts);
            perto.iter_mut().for_each(|l| l.t = cirilico(&l.t));
            l.caixa = caixa(&perto, mouse).unwrap_or(perto);
            confere(m, w, img, &mut l.caixa)?;
            marca("conferiu");
            let t = interpreta(&[], &l.caixa, if quer == "item" { "item" } else { "" }, dic, fala);
            marca("entendeu");
            if matches!(t.painel.as_str(), "item" | "skill") {
                return Ok((l, t));
            }
        }
        if quer == "item" {
            return Ok((l, Tela { painel: "item".into(), ..Default::default() }));
        }
    }
    let rs = costura(m.acha(img, img.toda(), (1000.0 / img.a as f32).min(1.5))?);
    let ts = if latino(fala) { tela_latina(m, img, &rs)? } else { le(m, img, &rs, fala, dic)? };
    l.toda = linhas(img, &rs, ts);
    let t = interpreta(&l.toda, &[], quer, dic, fala);
    Ok((l, t))
}

/// Sem os modelos: só alfabeto latino. Lê primeiro a tela toda; depois, ampliada, só a caixa do item. Sem caixa de item ou habilidade, relê o painel maior.
fn so_windows(o: &ocr::Leitor, fala: Fala, img: &Imagem, mouse: Option<(f32, f32)>, dic: &Dicionario, quer: &str) -> Result<(Lido, Tela), String> {
    let mut l = Lido { toda: o.le(img, img.toda(), (1500.0 / img.a as f32).clamp(1.0, 2.0))?, caixa: vec![] };
    let mut c = caixa(&l.toda, mouse);
    if let (None, "" | "item", Some((x, y))) = (&c, quer, mouse) {
        // o leitor às vezes se perde no fundo da tela cheia: tenta só em volta do mouse
        let a = img.a as f32;
        c = caixa(&o.le(img, img.area(x - 0.42 * a, y - 0.4 * a, 0.84 * a, 0.8 * a, 0.0), 1.5)?, mouse);
    }
    if let Some(c) = c.filter(|_| matches!(quer, "" | "item" | "skills")) {
        let (x, y, lg, a) = limites(c.iter());
        let mut h: Vec<f32> = c.iter().map(|q| q.h).collect();
        h.sort_by(f32::total_cmp);
        let h = h[h.len() / 2].max(6.0);
        // letras com uns 34 pixels de altura foram as mais bem lidas
        let perto = o.le(img, img.area(x, y, lg, a, 2.2 * h), (34.0 / h).clamp(1.0, 4.0))?;
        l.caixa = caixa(&perto, mouse).unwrap_or(c);
        let t = interpreta(&[], &l.caixa, if quer == "item" { "item" } else { "" }, dic, fala);
        if matches!(t.painel.as_str(), "item" | "skill") {
            return Ok((l, t));
        }
    }
    if quer == "item" {
        return Ok((l, Tela { painel: "item".into(), ..Default::default() }));
    }
    // números curtos somem no tamanho normal: lê de novo maior e junta
    let mut v = o.le(img, img.toda(), 2.0)?;
    let bate = |a: &Linha, b: &Linha| a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    let sobra: Vec<Linha> = l.toda.drain(..).filter(|a| !v.iter().any(|b| bate(a, b))).collect();
    v.extend(sobra);
    l.toda = v;
    let t = interpreta(&l.toda, &[], quer, dic, fala);
    Ok((l, t))
}

#[cfg(test)]
mod t {
    use super::*;
    #[test]
    fn numeros_no_meio_das_letras() {
        assert_eq!(cirilico("1об% увеличение з% об о 4.о%"), "106% увеличение 3% об о 4.0%");
        assert!(contidos(&listas("+12% и 7.5"), &listas("3a 12% 7,5")));
        assert!(!contidos(&listas("17%"), &listas("170%")));
    }
}
