//! Compara a leitura com um gabarito: precisao <dados> <pasta com gabarito.json>
use nucleo::{tela::dobra, texto::Dicionario};
use std::{path::Path, time::Instant};
use visao::{captura, imagem::Imagem, Leitor};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    captura::inicia();
    let (dic, mut o, p) = (Dicionario::abre(a[1].as_ref()).unwrap(), Leitor::novo(a[1].as_ref()).unwrap(), Path::new(&a[2]));
    if a.get(3).is_some_and(|x| x == "windows") {
        o = o.sem_modelos();
    }
    let g: serde_json::Value = serde_json::from_slice(&std::fs::read(p.join("gabarito.json")).unwrap()).unwrap();
    let (mut n, mut certo, mut avisado, mut calado, mut base, mut sem, mut idioma) = (0, 0, 0, 0, 0, 0, 0);
    let mut tempos = vec![];
    let mut por = std::collections::BTreeMap::<String, [usize; 3]>::new();
    for c in g.as_array().unwrap() {
        let img = Imagem::png(&p.join(c["img"].as_str().unwrap())).unwrap();
        let m = (c["mouse"][0].as_f64().unwrap() as f32, c["mouse"][1].as_f64().unwrap() as f32);
        let t = Instant::now();
        let (_, r) = o.analisa(&img, Some(m), &dic, "item").unwrap();
        tempos.push(t.elapsed().as_millis());
        let Some(i) = r.item else {
            sem += 1;
            if std::env::var_os("FALA").is_some() {
                println!("sem caixa: {}", c["img"]);
            }
            n += c["mods"].as_array().unwrap().len();
            continue;
        };
        base += i.base as usize;
        // o que vale é o efeito na conta: o atributo em inglês, como vai para o Path of Building
        let lg = nucleo::idioma::acha(c["idioma"].as_str().unwrap()).unwrap();
        let id = &nucleo::idioma::IDIOMAS[lg];
        idioma += (r.idioma == id.codigo) as usize;
        let en = |t: &str| {
            dic.ler(&format!(
                "{}: ?\n{}: {}\nX\n{}\n--------\n{}: 1\n--------\n{t}",
                id.frase("ITEM_CLASS"),
                id.frase("RARITY"),
                id.frase("RARITY_RARE"),
                c["nome"].as_str().unwrap(),
                id.frase("ITEM_LEVEL")
            ))
            .mods
            .first()
            .map(|m| dobra(&m.en))
        };
        let mut quer: Vec<(&str, Option<String>)> = c["mods"].as_array().unwrap().iter().map(|m| (m.as_str().unwrap(), en(m.as_str().unwrap()))).collect();
        n += quer.len();
        let (total, antes, erros) = (quer.len(), certo, calado);
        // campos depois da base
        let ini = i.campos.iter().position(|c| dic.indices(lg).bases.acha(&c.texto, 0.99).is_some()).map_or(0, |x| x + 1);
        let mut resto = vec![];
        for f in &i.campos[ini.min(i.campos.len())..] {
            let e = en(&f.texto);
            match quer.iter().position(|q| (e.is_some() && q.1 == e) || dobra(q.0) == dobra(&f.texto)) {
                Some(k) => {
                    quer.remove(k);
                    certo += 1
                }
                None => resto.push(f),
            }
        }
        for f in resto {
            if f.certeza <= 1 {
                avisado += 1;
                if std::env::var_os("FALA").is_some() {
                    println!("avisado {} [{}] {:?} -> {:?}", c["img"], f.certeza, f.lido, f.texto);
                }
            } else {
                calado += 1;
                println!(
                    "ERRO SEM AVISO {} [{}] leu {:?} virou {:?}; faltou {:?}",
                    c["img"],
                    f.certeza,
                    f.lido,
                    f.texto,
                    quer.iter().map(|q| q.0).collect::<Vec<_>>()
                );
            }
        }
        let q = por.entry(id.codigo.clone()).or_default();
        (q[0], q[1], q[2]) = (q[0] + total, q[1] + certo - antes, q[2] + calado - erros);
    }
    tempos.sort();
    let l = g.as_array().unwrap().len();
    println!("{l} peças, {n} atributos: {certo} certos ({:.1}%), {avisado} errados com aviso, {calado} errados SEM aviso, {} sumiram; base certa em {base}; idioma certo em {idioma}; caixa não achada em {sem}", certo as f64 * 100.0 / n as f64, n as i64 - (certo + avisado + calado) as i64);
    por.iter().for_each(|(c, q)| println!("  {c}: {} de {} certos, {} errados SEM aviso", q[1], q[0], q[2]));
    println!("tempo de leitura: mediana {} ms, 95% até {} ms", tempos[l / 2], tempos[l * 95 / 100]);
}
