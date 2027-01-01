//! Processo auxiliar da Forja: conta com o Path of Building, lê uma foto da janela do jogo, segura os atalhos ou põe a versão nova no lugar da antiga.
//! Uma linha JSON entra, uma linha sai. Termina quando quem o abriu fecha a entrada.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod teclas;
mod troca;
use base64::prelude::*;
use serde_json::{json, Value};
use std::{
    io::{BufRead, Write},
    path::Path,
    time::Instant,
};

fn atende(mut f: impl FnMut(&str, &Value) -> Result<Value, String>) {
    let (mut l, mut sai, mut ent) = (String::new(), std::io::stdout().lock(), std::io::stdin().lock());
    while {
        l.clear();
        ent.read_line(&mut l).unwrap_or(0) > 0
    } {
        let p: Value = serde_json::from_str(&l).unwrap_or_default();
        let mut r = match f(p["op"].as_str().unwrap_or(""), &p["a"]) {
            Ok(v) => json!({ "ok": v }),
            Err(e) => json!({ "erro": e }),
        };
        r["n"] = p["n"].clone();
        if writeln!(sai, "{r}").and_then(|_| sai.flush()).is_err() {
            return;
        }
    }
}

fn motor(dados: &Path) {
    let mut s = motor::servico::Servico::abre(dados);
    atende(|op, a| match op {
        // lê a página de um guia do Mobalytics copiada pela pessoa
        "guia" => serde_json::to_value(nucleo::moba::extrai(a["pagina"].as_str().unwrap_or(""))?).map_err(|e| e.to_string()),
        _ => s.as_mut().map_err(|e| e.clone())?.chama(op, a),
    })
}

/// O "Trader" do Path of Building, num processo só dele e sem os acréscimos da Forja. Não acessa a internet.
fn mercado(dados: &Path) {
    let m = dados.canonicalize().map_err(|e| e.to_string()).and_then(|d| motor::Motor::abre_puro(&d.join("pob")));
    atende(|op, a| {
        let mut r: Value = serde_json::from_str(&m.as_ref().map_err(|e| e.clone())?.chama(op, &a.to_string())).map_err(|e| e.to_string())?;
        match r["erro"].as_str() {
            Some(e) => Err(e.to_string()),
            None => Ok(r["ok"].take()),
        }
    })
}

/// Uma foto por pedido, e só quando pedem. A imagem é descartada assim que o texto (ou a posição da árvore) sai dela. Do painel de Habilidades, a parte dele vai junto com o texto; do console do Vaal Temple, vai a foto.
fn olho(dados: &Path) {
    use nucleo::idioma::acha;
    use visao::{captura, Leitor, Lido};
    captura::inicia();
    let mut tudo = nucleo::texto::Dicionario::abre(dados).and_then(|d| Ok((d, Leitor::novo(dados)?)));
    let mut lido = Lido::default();
    atende(|op, a| {
        if op == "encaixa" {
            let (t0, foto) = (Instant::now(), captura::janela(a["janela"].as_i64().unwrap_or(0) as isize)?);
            let n = |i: usize| a["area"][i].as_f64().unwrap_or(0.0) as f32;
            let area = foto.area(n(0), n(1), n(2), n(3), 0.0);
            let foto = foto.recorta(area);
            let e = visao::encaixe::Desenho::abre(&dados.join("arvore.json"))?.acha(&foto);
            return Ok(json!({ "achou": e.map(|e| json!({ "escala": e.escala, "x": e.x, "y": e.y, "cobre": e.cobre })), "ms": t0.elapsed().as_millis() as u64 }));
        }
        // o console do Vaal Temple não tem texto para ler: a foto vai inteira para quem compara os desenhos
        if op == "foto" {
            let foto = captura::janela(a["janela"].as_i64().unwrap_or(0) as isize)?;
            let n = |i: usize| a["area"][i].as_f64().unwrap_or(0.0) as f32;
            let area = foto.area(n(0), n(1), n(2), n(3), 0.0);
            let mut f = foto.recorta(area);
            if f.a >= 2000 {
                f = f.metade();
            }
            return Ok(json!({ "l": f.l, "a": f.a, "px": BASE64_STANDARD.encode(&f.px) }));
        }
        let (dic, leitor) = tudo.as_mut().map_err(|e| e.clone())?;
        leitor.fala.fixo = a["idioma"].as_str().and_then(acha);
        leitor.fala.ultimo = leitor.fala.ultimo.or(a["ultimo"].as_str().and_then(acha));
        let quer = a["quer"].as_str().unwrap_or("");
        let t0 = Instant::now();
        let (mut captura_ms, mut parte) = (0, None);
        let t = match op {
            "ler" => {
                let img = captura::janela(a["janela"].as_i64().unwrap_or(0) as isize)?;
                captura_ms = t0.elapsed().as_millis() as u64;
                let m = a["mouse"][0].as_f64().zip(a["mouse"][1].as_f64()).map(|(x, y)| (x as f32, y as f32));
                let (l, t) = leitor.analisa(&img, m, dic, quer)?;
                lido = l;
                // os suportes só aparecem como desenho: o painel de Habilidades, à esquerda, volta para quem os compara
                if t.painel == "skills" && a["area"][3].is_number() {
                    let n = |i: usize| a["area"][i].as_f64().unwrap_or(0.0) as f32;
                    let area = img.area(n(0), n(1), n(2).min(n(3) * 0.56), n(3), 0.0);
                    let f = img.recorta(area);
                    parte = Some(json!({ "l": f.l, "a": f.a, "px": BASE64_STANDARD.encode(&f.px) }));
                }
                t
            }
            // a pessoa disse que painel era: vale a mesma foto
            "reler" => nucleo::tela::interpreta(&lido.toda, &lido.caixa, quer, dic, leitor.fala),
            _ => return Err("operação desconhecida".into()),
        };
        let mut r = serde_json::to_value(t).map_err(|e| e.to_string())?;
        r["linhas"] = lido.toda.iter().map(|l| l.t.as_str()).collect::<Vec<_>>().into();
        r["onde"] = lido.toda.iter().map(|l| [l.x, l.y, l.w, l.h]).collect::<Vec<_>>().into();
        r["limite"] = leitor.limite().into();
        r["captura_ms"] = captura_ms.into();
        if let Some(p) = parte {
            r["foto"] = p;
        }
        r["total_ms"] = (t0.elapsed().as_millis() as u64).into();
        Ok(r)
    })
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let dados = a.get(2).map(Path::new).unwrap_or(Path::new("dados"));
    match a.get(1).map(String::as_str) {
        Some("--motor") => motor(dados),
        Some("--mercado") => mercado(dados),
        Some("--olho") => olho(dados),
        Some("--teclas") => teclas::roda(),
        Some("--troca") => troca::roda(&a[2..]),
        _ => std::process::exit(2),
    }
}
