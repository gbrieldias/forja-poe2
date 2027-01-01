//! Lê imagens PNG e mostra o texto e os tempos: le <vezes de ampliação> <imagem.png>...   (HWND=número fotografa uma janela)
use std::time::Instant;
use visao::{captura, imagem::Imagem, ocr::Leitor};
fn main() {
    captura::inicia();
    let a: Vec<String> = std::env::args().skip(1).collect();
    let k: f32 = a[0].parse().unwrap();
    let t = Instant::now();
    let o = Leitor::novo().unwrap();
    println!("leitor pronto em {:?}", t.elapsed());
    let mouse = std::env::var("MOUSE").ok().map(|m| {
        let mut v = m.split(',').map(|x| x.parse().unwrap());
        (v.next().unwrap(), v.next().unwrap())
    });
    let dic = std::env::var("DADOS").ok().map(|d| nucleo::texto::Dicionario::abre(d.as_ref()).unwrap());
    let mut olho = std::env::var("DADOS").ok().map(|d| visao::Leitor::novo(d.as_ref()).unwrap());
    let mut mostra = |n: &str, i: &Imagem| {
        if let (Some(d), Some(olho)) = (&dic, &mut olho) {
            for _ in 0..2 {
                let t = Instant::now();
                let (lido, r) = olho.analisa(i, mouse, d, &std::env::var("QUER").unwrap_or_default()).unwrap();
                if std::env::var_os("LINHAS").is_some() {
                    lido.toda.iter().for_each(|l| println!("{:5.0},{:5.0} {:4.0}x{:3.0} {}", l.x, l.y, l.w, l.h, l.t));
                }
                let t1 = t.elapsed();
                if let Ok(p) = std::env::var("SAIDA") {
                    let mut r = serde_json::to_value(&r).unwrap();
                    r["linhas"] = lido.toda.iter().map(|l| l.t.as_str()).collect::<Vec<_>>().into();
                    r["onde"] = lido.toda.iter().map(|l| [l.x, l.y, l.w, l.h]).collect::<Vec<_>>().into();
                    std::fs::write(p, r.to_string()).unwrap()
                }
                println!("== {n}: painel={} idioma={} {:?} em {t1:?}", r.painel, r.idioma, r.certeza_idioma);
                if std::env::var_os("MUDO").is_none() {
                    if let Some(i) = &r.item {
                        i.campos.iter().for_each(|c| println!("  [{}] {}   <- {}", c.certeza, c.texto, c.lido))
                    }
                    r.skills.iter().for_each(|s| println!("  skill [{}] {} {:?} {:?}", s.certeza, s.nome, s.valores, s.suportes));
                    if !r.ficha.is_empty() {
                        println!("  {:?}", r.ficha)
                    }
                }
            }
            return;
        }
        for volta in 0..2 {
            let t = Instant::now();
            let v = o.le(i, i.toda(), k).unwrap();
            println!("== {n} {}x{} k={k} volta {volta}: {} linhas em {:?}", i.l, i.a, v.len(), t.elapsed());
            if volta == 0 {
                v.iter().for_each(|l| println!("{:5.0},{:5.0} {:4.0}x{:3.0} {:?} {}", l.x, l.y, l.w, l.h, l.cor, l.t));
            }
        }
    };
    if let Ok(h) = std::env::var("HWND") {
        for _ in 0..3 {
            let t = Instant::now();
            let i = captura::janela(h.parse().unwrap()).unwrap();
            println!("captura {}x{} em {:?}", i.l, i.a, t.elapsed());
            mostra("janela", &i);
        }
    }
    for p in &a[1..] {
        mostra(p, &Imagem::png(p.as_ref()).unwrap());
    }
}
