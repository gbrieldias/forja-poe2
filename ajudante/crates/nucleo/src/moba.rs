//! Guias do Mobalytics: tira as fases da build do código da página que a pessoa copiou.
//! O site recusa programas, então nada é baixado daqui: a página vem do navegador da pessoa.
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

pub const LIMITE: usize = 12_000_000;
const MARCA: &str = "__PRELOADED_STATE__";

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Guia {
    pub slug: String,
    pub nome: String,
    pub classe: String,
    pub ascendencia: String,
    pub fases: Vec<Fase>,
}
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct Fase {
    pub id: String,
    pub titulo: String,
    /// equipamento, gemas e árvore como o site guarda, sem imagens e anúncios
    pub dados: Value,
}

/// Link de guia -> (nome do guia no endereço, fase escolhida).
pub fn link(l: &str) -> Option<(String, Option<String>)> {
    let l = l.trim();
    if l.contains(char::is_whitespace) {
        return None;
    }
    let resto = l.strip_prefix("https://").or_else(|| l.strip_prefix("http://")).unwrap_or(l);
    let resto = resto.strip_prefix("www.").unwrap_or(resto).strip_prefix("mobalytics.gg/")?;
    let (caminho, busca) = resto.split_once(['?', '#']).unwrap_or((resto, ""));
    let p = caminho.split_once("poe-2/")?.1;
    let slug = p.strip_prefix("builds/").or_else(|| p.split_once("/builds/").map(|x| x.1))?.split('/').next()?;
    if slug.is_empty() || !slug.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {
        return None;
    }
    let fase = busca.split_once("activeVariantId").map(|x| x.1.trim_start_matches("%2C").trim_start_matches("%2c").trim_start_matches([',', '=']));
    let fase = fase.map(|x| x.chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '-').collect::<String>()).filter(|x| !x.is_empty());
    Some((slug.into(), fase))
}

pub fn parece_pagina(t: &str) -> bool {
    t.contains(MARCA) && t.contains("mobalytics")
}

fn acha<'a>(v: &'a Value, f: &dyn Fn(&'a Value) -> bool) -> Option<&'a Value> {
    if f(v) {
        return Some(v);
    }
    match v {
        Value::Object(o) => o.values().find_map(|x| acha(x, f)),
        Value::Array(a) => a.iter().find_map(|x| acha(x, f)),
        _ => None,
    }
}

fn enxuga(v: &Value) -> Value {
    const FORA: [&str; 8] = ["__typename", "iconURL", "iconUrl", "poe2TradeRequest", "priorityList", "priorityGems", "mustHave", "requirements"];
    match v {
        Value::Object(o) => o.iter().filter(|(k, x)| !x.is_null() && !FORA.contains(&k.as_str())).map(|(k, x)| (k.clone(), enxuga(x))).collect(),
        Value::Array(a) => a.iter().map(enxuga).collect(),
        x => x.clone(),
    }
}

pub fn extrai(pagina: &str) -> Result<Guia, String> {
    const RUIM: &str = "O código copiado não é de um guia de build do Mobalytics, ou veio cortado. Copie de novo, inteiro.";
    let i = pagina.find(MARCA).ok_or(RUIM)?;
    let j = i + pagina[i..].find('{').ok_or(RUIM)?;
    let st: Value = serde_json::Deserializer::from_str(&pagina[j..]).into_iter().next().and_then(|r| r.ok()).ok_or(RUIM)?;
    let doc = acha(&st, &|v| v["data"]["buildVariants"]["values"].is_array()).ok_or(RUIM)?;
    let vs = doc["data"]["buildVariants"]["values"].as_array().ok_or(RUIM)?;
    let id = |v: &Value| v["id"].as_str().unwrap_or("").to_string();
    // os nomes das fases ficam no texto do guia: é a lista que traz todas elas
    let nomes = acha(doc, &|v| {
        v.as_array().is_some_and(|a| {
            !a.is_empty() && a.iter().all(|x| x["title"].is_string() && x["id"].is_string()) && vs.iter().all(|f| a.iter().any(|x| x["id"] == f["id"]))
        })
    });
    let titulo = |x: &str| nomes.and_then(|n| n.as_array()?.iter().find(|y| y["id"] == x)?["title"].as_str()).filter(|t| !t.trim().is_empty());
    let mut fases: Vec<Fase> = vs
        .iter()
        .enumerate()
        .filter(|(_, v)| v["passiveTree"].is_object() || v["equipment"].is_object() || v["skillGems"].is_object())
        .map(|(n, v)| Fase {
            id: id(v),
            titulo: titulo(&id(v)).map_or_else(|| format!("Fase {}", n + 1), |t| t.trim().chars().take(60).collect()),
            dados: json!({ "equipamento": enxuga(&v["equipment"]), "gemas": enxuga(&v["skillGems"]["gems"]), "arvore": enxuga(&v["passiveTree"]) }),
        })
        .collect();
    if let Some(n) = nomes.and_then(|n| n.as_array()) {
        fases.sort_by_key(|f| n.iter().position(|x| x["id"] == f.id.as_str()));
    }
    if fases.is_empty() {
        return Err("Esse guia não tem equipamento, gemas nem árvore preenchidos.".into());
    }
    let marca = |g: &str| arr(&doc["tags"]["data"]).find(|t| t["groupSlug"] == g).and_then(|t| t["name"].as_str()).unwrap_or("").to_string();
    Ok(Guia {
        slug: doc["slugifiedName"].as_str().unwrap_or("").into(),
        nome: doc["data"]["name"].as_str().unwrap_or("Guia").trim().into(),
        classe: marca("class"),
        ascendencia: marca("ascendancy"),
        fases,
    })
}
impl Guia {
    /// O nome vem de fora e vira nome de arquivo: só passa o que é seguro.
    pub fn arquivo(slug: &str) -> Option<String> {
        let ok = !slug.is_empty() && slug.len() <= 120 && slug.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_');
        ok.then(|| format!("{slug}.json"))
    }
}
fn arr(v: &Value) -> impl Iterator<Item = &Value> {
    v.as_array().into_iter().flatten()
}

#[cfg(test)]
mod t {
    use super::*;
    #[test]
    fn links() {
        let l = "https://mobalytics.gg/poe-2/builds/fg-duelist?weaponSet=set1&ws-ngf5-f7=activeVariantId%2C8";
        assert_eq!(link(l), Some(("fg-duelist".into(), Some("8".into()))));
        assert_eq!(link("mobalytics.gg/poe-2/builds/ice-shot-deadeye"), Some(("ice-shot-deadeye".into(), None)));
        assert_eq!(link("https://mobalytics.gg/poe-2/profile/abc/builds/x-1/"), Some(("x-1".into(), None)));
        for r in [
            "https://mobalytics.gg/poe-2/builds",
            "https://mobalytics.gg/poe/builds/x",
            "https://exemplo.com/mobalytics.gg/poe-2/builds/x",
            "eN mobalytics.gg/poe-2/builds/x",
        ] {
            assert_eq!(link(r), None, "{r}");
        }
    }
    #[test]
    fn pagina() {
        let st = json!({ "a": [{ "slugifiedName": "g", "tags": { "data": [{ "groupSlug": "class", "name": "Duelist" }] },
            "content": [{ "id": "1", "title": "outra coisa" }, { "abas": [{ "id": "2", "title": "Fim" }, { "id": "1", "title": "Começo" }] }],
            "data": { "name": "Guia X", "buildVariants": { "values": [
                { "id": "1", "equipment": { "belt": { "iconURL": "x", "commonItem": { "slug": "b" } } }, "skillGems": { "gems": [] }, "passiveTree": null },
                { "id": "2", "equipment": {}, "skillGems": null, "passiveTree": {} }, { "id": "2" }] } } }] });
        let p = format!("<script>window.{MARCA}={st};</script> mobalytics");
        assert!(parece_pagina(&p));
        let g = extrai(&p).unwrap();
        assert_eq!((g.classe.as_str(), g.nome.as_str()), ("Duelist", "Guia X"));
        assert_eq!(g.fases.iter().map(|f| f.titulo.as_str()).collect::<Vec<_>>(), ["Fim", "Começo"]);
        assert_eq!(g.fases[1].dados["equipamento"]["belt"], json!({ "commonItem": { "slug": "b" } }));
        assert!(extrai(&p[..p.len() / 2]).is_err());
        assert!(extrai("nada").is_err());
        assert_eq!((Guia::arquivo("a-b"), Guia::arquivo("../x"), Guia::arquivo("")), (Some("a-b.json".into()), None, None));
    }
}
