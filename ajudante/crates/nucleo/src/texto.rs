//! Lê o texto do Ctrl+C em qualquer idioma do jogo e o traduz para o formato do Path of Building.
//! Por dentro vale o catálogo (`dados/catalogo.json`), que não tem idioma; cada idioma só traz os textos.
use crate::{
    idioma::{da_copia, Idioma, EN, IDIOMAS, PT},
    tela::Parecidos,
};
use regex::{Captures, Regex};
use serde::Serialize;
use serde_json::Value;
use std::{
    collections::{BTreeMap, HashMap},
    fs,
    path::{Path, PathBuf},
    sync::{LazyLock, OnceLock},
};

macro_rules! re {
    ($n:ident, $r:expr) => {
        static $n: LazyLock<Regex> = LazyLock::new(|| Regex::new($r).unwrap());
    };
}
re!(NUM, r"[+-]?\d+(?:[.,]\d+)?");
re!(NUM_OU_CERQ, r"#|[+-]?\d+(?:[.,]\d+)?");
re!(LOCAL, r"(?i)\((?:local|global)\)");
re!(ESPACO, r"\s+");
re!(ETIQUETA, r"\s*\((?:rune|implicit|enchant|fractured|desecrated|crafted|augmented|mutated)\)");
re!(FAIXA, r"(\d)\((?:[+-]?[\d.,]+)(?:-[+-]?[\d.,]+)?\)");
re!(CERQ, r"\+?#");
re!(PROP, r"^([^:：]+)[:：]\s*(.+)$");
re!(SENTIDO, r"\b(?:increased|reduced|more|less)\b");
re!(PRECO, r"~(?:b/o|price)\s+([\d.,]+)\s+(\S+)");
re!(PAR, r"(\d+)\s*(?:-|–|到)\s*(\d+)");
re!(INTEIRO, r"\d+");
re!(INSTRUCAO, r"^(É necessário|Clique com|Coloque|Right click|Can only|Item Rompido)");

fn cerquilhas(s: &str) -> usize {
    s.matches('#').count()
}
pub fn norm(s: &str) -> String {
    // o jogo às vezes começa a linha com um espaço invisível
    ESPACO.replace_all(&LOCAL.replace_all(s, "").replace('\u{3164}', " "), " ").trim().to_lowercase()
}
fn chave(s: &str) -> String {
    norm(&NUM.replace_all(s, "#")).replace("+#", "#").replace("-#", "#")
}

struct Stat {
    id: String,
    refe: String,
    teste: Option<String>,
    teste_runa: Option<String>,
    explicito: bool,
    /// o jogo escreve um nome no lugar do número ("todas as habilidades Cometa")
    opcao: bool,
}
/// O texto e, quando é um caso de valor fixo, o valor.
type Frase = (String, Option<String>);
struct Casa {
    stat: usize,
    parte: String,
    nega: bool,
    valor: Option<String>,
}
struct Coisa {
    refe: String,
    tipo: String,
    cat: String,
    tag: String,
}

/// Os textos de um idioma. Só o que foi usado fica na memória.
#[derive(Default)]
pub struct Lingua {
    casas: HashMap<String, Vec<Casa>>,
    bases: HashMap<String, String>,
    unicos: HashMap<String, String>,
    /// nome -> (nome em inglês, é suporte)
    gemas: Vec<(String, String, bool)>,
    /// nome escrito nesse idioma -> número no catálogo
    moedas: HashMap<String, usize>,
    nome: HashMap<String, String>,
    volta: HashMap<String, String>,
    /// (atributo, valor da opção) -> texto
    opcoes: HashMap<(usize, String), String>,
    /// (atributo, sinal invertido) -> como o jogo escreve. "less" e "more" são o mesmo atributo com sinais trocados.
    frases: HashMap<(usize, bool), Vec<Frase>>,
    indices: OnceLock<Indices>,
}
pub struct Dicionario {
    pasta: PathBuf,
    stats: Vec<Stat>,
    coisas: Vec<Coisa>,
    categoria: HashMap<String, usize>,
    linguas: Vec<OnceLock<Lingua>>,
}
/// Listas para achar a palavra certa quando a leitura da tela erra letras.
pub struct Indices {
    pub mods: Parecidos,
    pub bases: Parecidos,
    pub unicos: Parecidos,
    pub gemas: Parecidos,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Mod {
    /// identificador do atributo, igual em todos os idiomas
    pub id: String,
    pub pt: String,
    pub en: String,
    pub marca: Option<String>,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct Arma {
    pub min: f64,
    pub max: f64,
    pub aps: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct Item {
    /// código do idioma em que o jogo escreveu a peça
    pub idioma: String,
    pub nome: String,
    pub base: Option<String>,
    pub unico: Option<String>,
    pub raridade: &'static str,
    pub qualidade: u32,
    pub ilvl: u32,
    pub corrompido: bool,
    pub mods: Vec<Mod>,
    pub falta: Vec<String>,
    pub arma: Option<Arma>,
    pub preco: Option<(f64, String)>,
    /// o tipo da coisa no catálogo ("Two Hand Sword", "Map", "SoulCore"); None quando a base não é conhecida
    pub tipo: Option<String>,
    /// nome em inglês, quando é uma gema
    pub gema: Option<String>,
    pub identificado: bool,
    pub espelhado: bool,
    pub santificado: bool,
    /// números que só alguns itens têm: soquetes, nível da gema, tier da waystone, nível da área...
    pub extras: BTreeMap<&'static str, f64>,
}
/// Rótulo do jogo -> nome do número. O jogo escreve cada um só nos itens em que ele existe.
const EXTRAS: [(&str, &str); 9] = [
    ("WAYSTONE_TIER", "map_tier"),
    ("AREA_LEVEL", "area_level"),
    ("WAYSTONE_REVIVES", "map_revives"),
    ("WAYSTONE_PACK_SIZE", "map_packsize"),
    ("WAYSTONE_RARITY", "map_iir"),
    ("WAYSTONE_MONSTER_RARITY", "map_rare_monsters"),
    ("WAYSTONE_EFFECTIVENESS", "map_magic_monsters"),
    ("WAYSTONE_DROP_CHANCE", "map_bonus"),
    ("STACK_SIZE", "pilha"),
];

/// Só texto que começa como um item do jogo é aceito; qualquer outra cópia é descartada sem ser guardada.
pub fn parece_item(t: &str) -> bool {
    t.chars().count() <= 8000 && da_copia(t).is_some()
}

/// Uma ou mais peças no formato em que o jogo copia, uma embaixo da outra. Vazio quando o texto não é esse.
/// Algumas ferramentas copiam a partir da raridade, sem a linha da classe: ela é completada.
pub fn copias(t: &str) -> Vec<String> {
    let t = t.trim_start_matches('\u{feff}').replace('\u{a0}', " ");
    let ls: Vec<&str> = t.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
    let Some(id) = ls.first().and_then(|l| IDIOMAS.iter().find(|i| i.depois("ITEM_CLASS", l).is_some() || i.depois("RARITY", l).is_some())) else { return vec![] };
    let (classe, rar) = (|l: &str| id.depois("ITEM_CLASS", l).is_some(), |l: &str| id.depois("RARITY", l).is_some());
    let cortes: Vec<usize> = (0..ls.len()).filter(|k| classe(ls[*k]) || rar(ls[*k]) && (*k == 0 || !classe(ls[*k - 1]))).collect();
    let fins = cortes.iter().skip(1).copied().chain([ls.len()]);
    let mut o: Vec<String> = vec![];
    for (de, ate) in cortes.iter().zip(fins) {
        let c = &ls[*de..ate];
        if !c.iter().any(|l| l.starts_with("--------")) {
            continue;
        }
        let t = if classe(c[0]) { c.join("\n") } else { format!("{}: ?\n{}", id.frase("ITEM_CLASS"), c.join("\n")) };
        if !o.contains(&t) {
            o.push(t);
        }
    }
    o
}

const CLASSES: &[(&str, &[&str])] = &[
    ("Quiver", &["aljava", "quiver"]),
    ("Bow", &["arco", "bow"]),
    ("Gloves", &["luva", "glove"]),
    ("Boots", &["bota", "calçado", "boots"]),
    ("Helmet", &["elmo", "capacete", "helmet"]),
    ("Body Armour", &["peito", "corpo", "body"]),
    ("Amulet", &["amulet"]),
    ("Belt", &["cinto", "belt"]),
    ("Ring", &["anel", "anéis", "ring"]),
];

fn tipos_de(classe: &str, cat: Option<&str>) -> Vec<String> {
    let c = classe.to_lowercase();
    let arma_ou = |n: &str| match n {
        "Bow" => vec!["WEAPON".into(), "Bow".into()],
        "Helmet" | "Body Armour" | "Gloves" | "Boots" => vec!["ARMOUR".into(), n.to_string()],
        n => vec![n.to_string()],
    };
    for (n, ps) in CLASSES {
        let bate = |p: &&str| if *n == "Bow" || *n == "Ring" { c.split_whitespace().any(|w| w.trim_end_matches('s') == *p || w == *p) } else { c.contains(*p) };
        if ps.iter().any(bate) && !(*n == "Bow" && c.contains("cross")) {
            return arma_ou(n);
        }
    }
    match cat {
        Some(k @ ("Focus" | "Shield" | "Targe" | "CrestShield" | "Buckler" | "Helmet" | "Body Armour" | "Gloves" | "Boots")) => vec!["ARMOUR".into(), k.into()],
        Some(k @ ("Jewel" | "Charm" | "Flask" | "Relic" | "TowerAugment" | "Map" | "Belt" | "Ring" | "Amulet" | "Quiver")) => vec![k.into()],
        Some(k) => vec!["WEAPON".into(), k.into()],
        None => vec![],
    }
}

impl Dicionario {
    pub fn abre(pasta: &Path) -> Result<Self, String> {
        let j = le(&pasta.join("catalogo.json"))?;
        let s = |v: &Value| v.as_str().map(String::from);
        let stats = j["stats"]
            .as_array()
            .into_iter()
            .flatten()
            .map(|x| {
                let (teste, teste_runa) = match &x["teste"] {
                    Value::Object(o) => (o.values().next().and_then(s), o.get("rune").and_then(s)),
                    v => (s(v), s(v)),
                };
                Stat {
                    id: s(&x["id"]).unwrap_or_default(),
                    refe: s(&x["ref"]).unwrap_or_default(),
                    teste,
                    teste_runa,
                    explicito: x["exp"].is_number(),
                    opcao: x["op"].is_number(),
                }
            })
            .collect();
        let t = |v: &Value| v.as_str().unwrap_or("").to_string();
        let coisas: Vec<Coisa> = j["itens"]
            .as_array()
            .into_iter()
            .flatten()
            .map(|x| Coisa { refe: t(&x["ref"]), tipo: t(&x["ns"]), cat: t(&x["cat"]), tag: t(&x["tag"]) })
            .collect();
        let mut categoria = HashMap::new();
        for (i, c) in coisas.iter().enumerate().filter(|(_, c)| c.tipo == "ITEM" && !c.cat.is_empty()) {
            categoria.entry(c.refe.clone()).or_insert(i);
        }
        let d = Self { pasta: pasta.into(), stats, coisas, categoria, linguas: IDIOMAS.iter().map(|_| OnceLock::new()).collect() };
        // os dois mais usados têm de existir; os outros são lidos quando aparecem
        for i in [EN, *PT] {
            let l = d.carrega(i)?;
            let _ = d.linguas[i].set(l);
        }
        Ok(d)
    }

    /// Textos de um idioma, lidos do disco na primeira vez. Arquivo que falta deixa o idioma vazio e avisa no registro.
    pub fn lingua(&self, i: usize) -> &Lingua {
        self.linguas[i].get_or_init(|| {
            self.carrega(i).unwrap_or_else(|e| {
                eprintln!("idioma {}: {e}", IDIOMAS[i].codigo);
                Lingua::default()
            })
        })
    }

    fn carrega(&self, i: usize) -> Result<Lingua, String> {
        let j = le(&self.pasta.join("idiomas").join(format!("{}.json", IDIOMAS[i].codigo)))?;
        let mut d = Lingua::default();
        for m in j["mods"].as_array().into_iter().flatten() {
            let (Some(n), Some(p)) = (m[0].as_u64().map(|n| n as usize).filter(|n| *n < self.stats.len()), m[1].as_str()) else { continue };
            let refe = &self.stats[n].refe;
            let nega = m[2] == 1;
            if nega {
                let c = chave(&refe.replace("increased", "reduced").replace("more", "less"));
                d.volta.entry(c).or_insert_with(|| p.into());
            }
            if let Some(v) = m.get(3).filter(|_| self.stats[n].opcao) {
                d.opcoes.entry((n, v.to_string())).or_insert_with(|| p.into());
            }
            d.frases.entry((n, nega)).or_default().push((p.into(), m.get(3).map(|v| v.to_string())));
            d.casas.entry(chave(p)).or_default().push(Casa { stat: n, parte: p.into(), nega, valor: m.get(3).map(|v| v.to_string()) });
            if !nega && refe.matches('#').count() == p.matches('#').count() {
                d.volta.entry(chave(refe)).or_insert_with(|| p.into());
            }
        }
        if i == EN {
            // o texto de referência também vale, mesmo quando o jogo hoje escreve de outro jeito
            for (n, s) in self.stats.iter().enumerate() {
                let v = d.casas.entry(chave(&s.refe)).or_default();
                if !v.iter().any(|c| c.stat == n) {
                    v.push(Casa { stat: n, parte: s.refe.clone(), nega: false, valor: None });
                }
            }
        }
        for (n, c) in self.coisas.iter().enumerate() {
            let r = &c.refe;
            let nome = j["nomes"][n.to_string()].as_str().unwrap_or(r);
            d.nome.entry(r.clone()).or_insert_with(|| nome.into());
            if !c.tag.is_empty() {
                d.moedas.entry(norm(nome)).or_insert(n);
            }
            match c.tipo.as_str() {
                "ITEM" => &mut d.bases,
                "UNIQUE" => &mut d.unicos,
                "GEM" => {
                    let sup = c.cat.starts_with("Support");
                    d.gemas.push((nome.into(), r.clone(), sup));
                    if nome != r {
                        d.gemas.push((r.clone(), r.clone(), sup));
                    }
                    continue;
                }
                _ => continue,
            }
            .extend([(norm(nome), r.clone()), (norm(r), r.clone())]);
        }
        Ok(d)
    }

    /// Listas de palavras de um idioma para a leitura da tela.
    pub fn indices(&self, i: usize) -> &Indices {
        let l = self.lingua(i);
        l.indices.get_or_init(|| {
            let lista = |m: &HashMap<String, String>| {
                let mut v: Vec<_> = m.iter().map(|(k, v)| (k.clone(), v.clone(), false)).collect();
                v.sort();
                Parecidos::novo(v.into_iter())
            };
            let mut mods: Vec<(usize, String)> = l.casas.values().flatten().map(|c| (c.stat, c.parte.replace('\n', " "))).collect();
            mods.sort();
            Indices {
                mods: Parecidos::novo(mods.into_iter().map(|m| (m.1, String::new(), false))),
                bases: lista(&l.bases),
                unicos: lista(&l.unicos),
                gemas: Parecidos::novo(l.gemas.iter().cloned()),
            }
        })
    }

    /// Nome para mostrar em português. Moedas ficam sempre em inglês.
    pub fn pt<'a>(&'a self, en: &'a str) -> &'a str {
        if self.categoria.get(en).is_some_and(|i| !self.coisas[*i].tag.is_empty()) {
            return en;
        }
        self.lingua(*PT).nome.get(en).map_or(en, |s| s)
    }

    /// Moeda escrita em qualquer idioma, no código do trade ou na abreviação da comunidade: (código, nome em inglês).
    pub fn moeda(&self, s: &str) -> Option<(&str, &str)> {
        let n = norm(s);
        let c = |i: usize| (self.coisas[i].tag.as_str(), self.coisas[i].refe.as_str());
        let curto = crate::moeda::curto(&n);
        if let Some(i) = self.coisas.iter().position(|x| !x.tag.is_empty() && x.tag == curto) {
            return Some(c(i));
        }
        // primeiro os idiomas já carregados; os outros só se for preciso
        let mut ordem: Vec<usize> = (0..IDIOMAS.len()).collect();
        ordem.sort_by_key(|i| self.linguas[*i].get().is_none());
        ordem.into_iter().find_map(|i| self.lingua(i).moedas.get(&n).copied()).map(c)
    }

    pub fn linha_pt(&self, t: &str) -> String {
        let Some(p) = self.lingua(*PT).volta.get(&chave(t)) else {
            return t.strip_prefix("Bonded: ").map_or_else(|| t.into(), |r| format!("Vinculado: {}", self.linha_pt(r)));
        };
        let mut v = NUM.find_iter(t);
        let p = LOCAL.replace_all(p, "");
        CERQ.replace_all(&p, |_: &Captures| v.next().map_or("#".into(), |m| m.as_str().to_string())).trim().into()
    }

    /// A frase do site para um atributo sem valor: "#% increased Armour (Local)". Um número que não existe nas frases marca o lugar do "#".
    pub fn frase_pt(&self, t: &str) -> String {
        const M: &str = "77777";
        let (base, local) = t.strip_suffix(" (Local)").map_or((t, false), |b| (b, true));
        let r = self.linha_pt(&base.replace('#', M));
        if r == base.replace('#', M) { return t.into(); }
        format!("{}{}", r.replace(M, "#"), if local { " (da peça)" } else { "" })
    }

    /// Como o jogo em inglês escreve o mesmo atributo, com o mesmo sentido.
    fn ingles(&self, x: &Casa) -> &str {
        let (st, en) = (&self.stats[x.stat], self.lingua(EN));
        if let Some(t) = x.valor.as_ref().filter(|_| st.opcao).and_then(|v| en.opcoes.get(&(x.stat, v.clone()))) {
            return t;
        }
        let v = en.frases.get(&(x.stat, x.nega)).map_or(&[][..], |v| v);
        let n = cerquilhas(&x.parte);
        // o texto idêntico (jogo em inglês); depois o de mesmo valor fixo ("1 Charm Slot"); depois o geral ("# Charm Slots")
        let cabe = |t: &&Frase| t.1.is_none() && (x.valor.is_some() || cerquilhas(&t.0) == n);
        v.iter()
            .find(|t| t.0 == x.parte)
            .or_else(|| v.iter().find(|t| x.valor.is_some() && t.1 == x.valor))
            .or_else(|| v.iter().filter(cabe).find(|t| norm(&t.0) == norm(&st.refe)))
            .or_else(|| v.iter().find(cabe))
            .or(v.first())
            .map_or(&st.refe, |t| &t.0)
    }

    fn linha(&self, l: &str, i: usize, tipos: &[String]) -> Option<Mod> {
        let marca = ["rune", "implicit", "enchant", "fractured", "desecrated", "crafted"].iter().find(|t| l.contains(&format!("({t})"))).map(|t| t.to_string());
        let s = ETIQUETA.replace_all(l, "");
        let s = FAIXA.replace_all(&s, "$1");
        let fixo =
            |s: &str, i: &Idioma| s.split_once(i.frase("UNSCALABLE_VALUE")).filter(|_| !i.frase("UNSCALABLE_VALUE").is_empty()).map(|x| x.0.trim().to_string());
        let s = fixo(&s, &IDIOMAS[i]).or_else(|| fixo(&s, &IDIOMAS[EN])).unwrap_or_else(|| s.trim().to_string());
        let vals: Vec<&str> = NUM.find_iter(&s).map(|m| m.as_str()).collect();
        let k = chave(&s);
        // o que o idioma não traduziu aparece em inglês dentro do jogo
        let c: Vec<&Casa> = self.lingua(i).casas.get(&k).into_iter().chain((i != EN).then(|| self.lingua(EN).casas.get(&k)).flatten()).flatten().collect();
        let menos = vals.first().is_some_and(|v| v.starts_with('-'));
        let nota = |x: &Casa| {
            let st = &self.stats[x.stat];
            let t = if marca.as_deref() == Some("rune") { &st.teste_runa } else { &st.teste };
            let cabe = match t {
                Some(t) if tipos.contains(t) => 2,
                None => 1,
                _ => 0,
            };
            // "7 additional Abysses" não pode virar a frase sem número
            let numeros = x.valor.is_some() || cerquilhas(self.ingles(x)) == cerquilhas(&x.parte);
            // roubo de vida da própria arma e roubo nos ataques têm o mesmo texto em alguns idiomas
            let arma = st.refe.starts_with("Leeches") == tipos.iter().any(|t| t == "WEAPON");
            // "-7% de dano" e "+7% de dano" são sentidos opostos
            let sinal = !(x.parte.contains("-#") && !menos || x.parte.contains("+#") && menos);
            (cabe, sinal, norm(&x.parte) == norm(&s), numeros, st.explicito, arma)
        };
        // o número que faz parte da frase ("a cada 25 de Destreza") tem de ser o mesmo; se não for, é outro atributo
        let n = |v: &str| v.replace(',', ".").trim_start_matches('+').parse::<f64>().ok();
        let mesmos = |x: &&Casa| {
            let t: Vec<&str> = NUM_OU_CERQ.find_iter(&x.parte).map(|m| m.as_str()).collect();
            t.len() != vals.len() || t.iter().zip(&vals).all(|(t, v)| *t == "#" || n(t) == n(v))
        };
        // em empate vale o primeiro, como no original
        let x = c.into_iter().filter(mesmos).rev().max_by_key(|x| nota(x))?;
        let fixos: Vec<&str> = NUM.find_iter(&x.parte).map(|m| m.as_str()).collect();
        let usa: Vec<String> = if !fixos.is_empty() && !x.parte.contains('#') {
            vec![x.valor.clone().unwrap_or_else(|| fixos[0].into())]
        } else {
            let p = x.parte.replace("+#", "#");
            let u: Vec<&str> = vals.iter().zip(NUM_OU_CERQ.find_iter(&p)).filter(|(_, t)| t.as_str() == "#").map(|(v, _)| *v).collect();
            (if u.is_empty() { vals.clone() } else { u }).iter().map(|s| s.to_string()).collect()
        };
        let mut it = usa.iter().map(|u| u.replace(',', ".")).collect::<Vec<_>>().into_iter();
        let refe = self.ingles(x);
        // "+7% de dano" é "7% more Damage": o sinal já está na palavra
        let palavra = SENTIDO.is_match(refe);
        if palavra {
            it = usa.iter().map(|u| u.replace(',', ".").trim_start_matches(['+', '-']).to_string()).collect::<Vec<_>>().into_iter();
        }
        let refe = LOCAL.replace_all(refe, "").replace('\u{3164}', "");
        // a quebra de linha fica: o Path of Building espera essas frases em duas linhas
        let mut en = CERQ.replace_all(&refe, |_: &Captures| it.next().or_else(|| x.valor.clone()).unwrap_or("1".into())).trim().to_string();
        if !palavra && s.starts_with('+') && en.starts_with(|c: char| c.is_ascii_digit()) {
            en.insert(0, '+');
        }
        Some(Mod { id: self.stats[x.stat].id.clone(), pt: s, en, marca })
    }

    /// O tipo da base no catálogo. É mais fino que o do Path of Building: separa bordão de cajado e cada tipo de escudo.
    pub fn tipo_da_base(&self, base: &str) -> Option<&str> {
        self.categoria.get(base).map(|n| self.coisas[*n].cat.as_str())
    }
    pub fn tipo_da_gema(&self, nome: &str) -> Option<&str> {
        self.coisas.iter().find(|c| c.tipo == "GEM" && c.refe == nome).map(|c| c.cat.as_str())
    }
    /// Nome em inglês de uma gema escrita no idioma do jogo.
    fn gema(&self, i: usize, nome: &str) -> Option<String> {
        // o primeiro nível de um suporte pode vir sem o algarismo: "Shock Conduction" é "Shock Conduction I"
        let (n, um) = (norm(nome), norm(&format!("{nome} I")));
        [self.lingua(i), self.lingua(EN)].into_iter().find_map(|l| l.gemas.iter().find(|g| norm(&g.0) == n).or_else(|| l.gemas.iter().find(|g| norm(&g.0) == um)).map(|g| g.1.clone()))
    }

    /// Base de um nome escrito no jogo, já sem "Superior" ou "Excepcional".
    fn base(&self, i: usize, nomes: &[&str]) -> Option<String> {
        let id = &IDIOMAS[i];
        let limpa = |n: &str| {
            let n = norm(n);
            [&id.superior, &id.excepcional]
                .into_iter()
                .flatten()
                .find_map(|r| Regex::new(&format!("(?i){}", r.as_str())).ok()?.captures(&n).map(|c| c[1].to_string()))
                .unwrap_or(n)
        };
        for l in [self.lingua(i), self.lingua(EN)] {
            if let Some(b) = nomes.last().and_then(|n| l.bases.get(&norm(n)).or_else(|| l.bases.get(&limpa(n)))) {
                return Some(b.clone());
            }
        }
        // mágico: a base vem no meio do nome
        let n = norm(nomes.first()?);
        let solto = n.chars().any(|c| ('\u{0e00}'..='\u{0e7f}').contains(&c) || c >= '\u{3040}');
        let n = if solto { n } else { format!(" {n} ") };
        let cabe = |k: &&String| if solto { n.contains(k.as_str()) } else { n.contains(&format!(" {k} ")) };
        [self.lingua(i), self.lingua(EN)]
            .into_iter()
            .find_map(|l| l.bases.iter().filter(|(k, _)| cabe(k)).max_by_key(|(k, _)| (k.len(), *k)).map(|(_, v)| v.clone()))
    }

    pub fn ler(&self, raw: &str) -> Item {
        let raw = raw.trim_start_matches('\u{feff}').replace('\u{a0}', " ");
        let i = da_copia(&raw).unwrap_or(EN);
        let id = &IDIOMAS[i];
        let mut ls: Vec<&str> = raw.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
        // peça que o personagem não pode usar: o jogo põe este aviso, e um traço, antes do nome
        let proibido = |l: &str| [i, EN].iter().any(|k| !IDIOMAS[*k].frase("CANNOT_USE_ITEM").is_empty() && l == IDIOMAS[*k].frase("CANNOT_USE_ITEM"));
        if let Some(n) = ls.iter().position(|l| proibido(l)) {
            let fim = if ls.get(n + 1).is_some_and(|l| l.starts_with("----")) { n + 2 } else { n + 1 };
            ls.drain(n..fim);
        }
        let ls = ls;
        let acha = |k: &str| ls.iter().find_map(|l| id.depois(k, l));
        let numero = |k: &str| acha(k).and_then(|v| INTEIRO.find(v)).and_then(|m| m.as_str().parse().ok()).unwrap_or(0);
        let e_nivel = |l: &str| id.depois("ITEM_LEVEL", l).is_some();
        let classe = acha("ITEM_CLASS").unwrap_or_default();
        let r = ls.iter().position(|l| id.depois("RARITY", l).is_some()).unwrap_or(0);
        let nomes: Vec<&str> = ls.iter().skip(r + 1).take_while(|l| !l.starts_with("----")).copied().collect();
        let rar = acha("RARITY").unwrap_or_default().to_lowercase();
        let raridade = [("RARITY_NORMAL", "NORMAL"), ("RARITY_MAGIC", "MAGIC"), ("RARITY_UNIQUE", "UNIQUE"), ("RARITY_GEM", "GEM"), ("RARITY_CURRENCY", "CURRENCY")]
            .into_iter()
            .find(|(k, _)| id.frase(k).to_lowercase() == rar)
            .map_or("RARE", |x| x.1);
        // o nome traduzido da Waystone não está no dicionário, mas a linha do tier dela está
        let base = self.base(i, &nomes).or_else(|| Some(numero("WAYSTONE_TIER")).filter(|t| (1..=16).contains(t)).map(|t: u32| format!("Waystone (Tier {t})")));
        let tipo = base.as_ref().and_then(|b| self.tipo_da_base(b)).map(String::from);
        let tipos = tipos_de(classe, tipo.as_deref());
        let e_gema = raridade == "GEM";
        let gema = e_gema.then(|| nomes.first().and_then(|n| self.gema(i, n))).flatten();
        let mut extras = BTreeMap::new();
        for (k, n) in EXTRAS {
            if let Some(v) = acha(k).and_then(|v| NUM.find(v)).and_then(|m| m.as_str().replace(',', ".").trim_start_matches('+').parse().ok()) {
                extras.insert(n, v);
            }
        }
        if e_gema && numero("GEM_LEVEL") > 0 {
            extras.insert("gem_level", f64::from(numero("GEM_LEVEL")));
        }
        if let Some(s) = acha("SOCKETS") {
            let n = s.split_whitespace().filter(|x| x.chars().all(|c| c.is_ascii_uppercase())).count();
            if n > 0 {
                extras.insert(if e_gema { "gem_sockets" } else { "rune_sockets" }, n as f64);
            }
        }
        // o tier também vem no nome da base: "Waystone (Tier 15)"
        if let Some(t) = base.as_ref().filter(|_| tipo.as_deref() == Some("Map")).and_then(|b| INTEIRO.find(b)).and_then(|m| m.as_str().parse().ok()) {
            extras.entry("map_tier").or_insert(t);
        }
        let marca = |k: &str| ls.iter().any(|l| !id.frase(k).is_empty() && *l == id.frase(k));
        let preco = acha("PRICE_NOTE").and_then(|n| PRECO.captures(n)).and_then(|c| Some((c[1].replace(',', ".").parse().ok()?, c[2].to_string())));
        let mut o = Item {
            idioma: id.codigo.clone(),
            nome: ESPACO.replace_all(nomes.first().unwrap_or(&"?"), " ").into_owned(),
            unico: nomes.first().and_then(|n| self.lingua(i).unicos.get(&norm(n)).or_else(|| self.lingua(EN).unicos.get(&norm(n)))).cloned(),
            base,
            raridade,
            qualidade: numero("QUALITY"),
            ilvl: numero("ITEM_LEVEL"),
            corrompido: ls.iter().any(|l| *l == id.frase("CORRUPTED") || *l == id.frase("DOUBLE_CORRUPTED")),
            mods: vec![],
            falta: vec![],
            arma: None,
            preco,
            tipo,
            gema,
            identificado: !ls.iter().any(|l| id.oculto.as_ref().is_some_and(|r| r.is_match(l))),
            espelhado: marca("MIRRORED"),
            santificado: marca("SANCTIFIED"),
            extras,
        };
        let tem_nivel = ls.iter().any(|l| e_nivel(l));
        let (mut comecou, mut ultimo, mut props) = (false, None::<&str>, HashMap::new());
        fn limpa(l: &str) -> &str {
            l.split(" — ").next().unwrap_or(l)
        }
        let mut pula = 0;
        for (n, l) in ls.iter().enumerate() {
            if pula > 0 {
                pula -= 1;
                continue;
            }
            if l.starts_with("----") {
                ultimo = None;
                continue;
            }
            if e_nivel(l) {
                comecou = true;
                continue;
            }
            if l.starts_with('{') {
                let m = l.to_lowercase();
                let tem = |k: &str| [id.frase(k), IDIOMAS[EN].frase(k)].iter().any(|p| !p.is_empty() && m.contains(&p.to_lowercase()));
                ultimo = if tem("IMPLICIT_MODIFIER") {
                    Some("implicit")
                } else if tem("FRACTURED_MODIFIER") {
                    Some("fractured")
                } else if tem("DESECRATED_MODIFIER") {
                    Some("desecrated")
                } else {
                    None
                };
                continue;
            }
            if !tem_nivel && id.depois("REQUIRES", l).is_some() {
                comecou = true;
                continue;
            }
            if !comecou {
                if let Some(c) = PROP.captures(l) {
                    props.insert(c[1].trim().to_string(), c[2].to_string());
                }
                continue;
            }
            if self.aviso(id, l) {
                continue;
            }
            // "— Unscalable Value" é uma observação do jogo, não parte do atributo
            // há atributos que ocupam duas ou três linhas: tenta o maior primeiro, senão as metades passariam por atributos inteiros
            let inteiro = (2..=3).rev().find_map(|q| {
                let v = ls.get(n..n + q)?;
                let segue = v[1..].iter().all(|x| !x.starts_with("----") && !x.starts_with('{') && !self.aviso(id, x));
                let m = segue.then(|| v.iter().map(|x| limpa(x)).collect::<Vec<_>>().join("\n")).and_then(|t| self.linha(&t, i, &tipos))?;
                Some((q, m))
            });
            let l = limpa(l);
            if let Some((q, m)) = &inteiro {
                pula = q - 1;
                // o Path of Building leria cada metade como permanente: melhor fora da conta, e dito
                if m.en.starts_with("Alternating every") {
                    o.falta.push(ls[n..n + q].join(" "));
                    continue;
                }
            }
            match inteiro.map(|x| x.1).or_else(|| self.linha(l, i, &tipos)) {
                Some(mut m) => {
                    m.marca = m.marca.or(ultimo.map(String::from));
                    o.mods.push(m)
                }
                None => o.falta.push(l.to_string()),
            }
        }
        let p = |k: &str| props.get(id.frase(k));
        if let Some(aps) = p("ATTACK_SPEED").and_then(|v| NUM.find(v)).and_then(|m| m.as_str().replace(',', ".").parse().ok()) {
            // o chinês escreve "120 到 201"
            let (min, max) = p("PHYSICAL_DAMAGE").and_then(|v| PAR.captures(v)).map_or((0., 0.), |c| (c[1].parse().unwrap_or(0.), c[2].parse().unwrap_or(0.)));
            o.arma = Some(Arma { min, max, aps });
        }
        o
    }

    /// Linhas que o jogo escreve na peça mas não são atributos.
    fn aviso(&self, id: &Idioma, l: &str) -> bool {
        let igual = |i: &Idioma| {
            ["CORRUPTED", "DOUBLE_CORRUPTED", "MIRRORED", "UNMODIFIABLE", "FRACTURED_ITEM", "SANCTIFIED", "FOIL_UNIQUE"]
                .iter()
                .any(|k| !i.frase(k).is_empty() && l == i.frase(k))
        };
        igual(id) || igual(&IDIOMAS[EN]) || id.oculto.as_ref().is_some_and(|r| r.is_match(l)) || id.depois("PRICE_NOTE", l).is_some() || INSTRUCAO.is_match(l)
    }
}

fn le(p: &Path) -> Result<Value, String> {
    let b = fs::read(p).map_err(|e| format!("Não achei {}: {e}", p.display()))?;
    serde_json::from_slice(&b).map_err(|e| format!("{} está danificado: {e}", p.display()))
}

impl Item {
    /// Texto que o Path of Building entende; `None` quando a base não foi reconhecida.
    pub fn para_pob(&self) -> Option<String> {
        let base = self.base.as_ref()?;
        let nome = self.unico.clone().unwrap_or_else(|| self.nome.chars().filter(|c| c.is_alphanumeric() || (' '..='~').contains(c) && *c != '^').collect());
        let mut t = vec![format!("Rarity: {}", self.raridade)];
        if matches!(self.raridade, "RARE" | "UNIQUE") {
            t.push(if nome.trim().is_empty() { "Item".into() } else { nome });
        }
        t.push(base.clone());
        if self.qualidade > 0 {
            t.push(format!("Quality: {}", self.qualidade));
        }
        if self.ilvl > 0 {
            t.push(format!("Item Level: {}", self.ilvl));
        }
        if let Some(&n) = self.extras.get("rune_sockets") {
            t.push(format!("Sockets: {}", vec!["S"; n as usize].join(" ")));
        }
        let (a, b): (Vec<_>, Vec<_>) = self.mods.iter().partition(|m| matches!(m.marca.as_deref(), Some("rune" | "enchant" | "implicit")));
        // o Path of Building conta linhas, não atributos
        t.push(format!("Implicits: {}", a.iter().map(|m| m.en.lines().count()).sum::<usize>()));
        t.extend(a.iter().flat_map(|m| m.en.lines().map(|l| format!("{}{l}", if m.marca.as_deref() == Some("rune") { "{rune}" } else { "" }))));
        t.extend(b.iter().map(|m| m.en.clone()));
        if self.corrompido {
            t.push("Corrupted".into());
        }
        Some(t.join("\n"))
    }
}

#[cfg(test)]
mod t {
    use super::*;
    static D: LazyLock<Dicionario> = LazyLock::new(|| Dicionario::abre(&Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados")).unwrap());
    const LUVA: &str = "Classe do Item: Luvas\nRaridade: Raro\nPunho da Ruína\nStocky Mitts\n--------\nArmadura: 50\n--------\nNível do Item: 80\n--------\n+92 de Vida máxima\n+31% de Resistência a Fogo\n";
    #[test]
    fn descarta_o_que_nao_e_item() {
        assert!(!parece_item("minha senha é 123"));
        assert!(!parece_item("olha: Item Class: x"));
        assert!(!parece_item(&format!("Item Class: Bows\n{}", "x".repeat(9000))));
        assert!(parece_item(LUVA));
    }
    /// Texto escrito para o teste, no formato que se espera da página; o formato real do site só se confirma com um anúncio de verdade.
    #[test]
    fn anuncio_selecionado_com_o_mouse() {
        let (t, nao) = crate::tela::solto("Doom Fist\nStocky Mitts\nQuality: +20% (augmented)\nArmour: 50\nItem Level: 80\nRequires: Level 65, 100 Str\nP3\n+92 to maximum Life [85—99]\nS2\n+31% to Fire Resistance\nTravel to Hideout\n5x Divine Orb\nListed 3 hours ago\n", &D).unwrap();
        assert!(nao.is_empty() && parece_item(&t), "{nao:?}\n{t}");
        let i = D.ler(&t);
        assert_eq!((i.nome.as_str(), i.base.as_deref(), i.ilvl, i.falta.len()), ("Doom Fist", Some("Stocky Mitts"), 80, 0));
        assert_eq!(i.mods.iter().map(|m| m.en.as_str()).collect::<Vec<_>>(), ["+92 to maximum Life", "+31% to Fire Resistance"]);
        assert_eq!(i.preco, Some((5.0, "divine".into())));
        assert!(crate::tela::solto("minha senha é 123\noutra linha\nmais uma\nfim", &D).is_none());
    }
    /// Também escrito para o teste. Cobre o que se sabe variar: preço em uma, duas ou três linhas, tier na mesma linha, item mágico, corrompido, vendedor entre um e outro.
    #[test]
    fn pagina_inteira_vira_um_texto_por_anuncio() {
        let pagina = "Trade\nStocky Mitts\nSearch Items\nShowing 100 results (240 matched)\nDoom Fist\nStocky Mitts\nQuality: +20%\nArmour: 50\nItem Level: 80\nRequires: Level 65\nP3 +92 to maximum Life [85—99]\n+31% to Fire Resistance S2\nTravel to Hideout\nFee\n12,000\nAsking Price\n5\n×\nDivine Orb\nListed 3 hours ago\nPessoa#1234\nOnline\nCorpse Hand\nStocky Mitts\nArmour: 60\nItem Level: 81\n+40 to maximum Life\nCorrupted\n1,200x Exalted Orb\nOutra#99\nAFK\nHale Stocky Mitts of the Drake\nArmour: 40\nItem Level: 70\n+20 to maximum Life\n1 Orb of Annulment\nDoom Fist\nStocky Mitts\nQuality: +20%\nArmour: 50\nItem Level: 80\nRequires: Level 65\nP3 +92 to maximum Life [85—99]\n+31% to Fire Resistance S2\nTravel to Hideout\nFee\n12,000\nAsking Price\n5\n×\nDivine Orb\nLoad more\n";
        let l = crate::tela::anuncios(pagina, &D);
        assert_eq!(l.len(), 3, "o repetido sai: {l:#?}");
        let v: Vec<_> = l.iter().map(|t| crate::tela::solto(t, &D).unwrap()).map(|(t, nao)| (D.ler(&t), nao)).collect();
        assert_eq!(v.iter().map(|(i, _)| i.nome.as_str()).collect::<Vec<_>>(), ["Doom Fist", "Corpse Hand", "Hale Stocky Mitts of the Drake"]);
        assert_eq!(v.iter().map(|(i, _)| i.preco.clone().unwrap()).collect::<Vec<_>>(), [(5.0, "divine".into()), (1200.0, "exalted".into()), (1.0, "annul".into())]);
        assert_eq!(v[0].0.mods.iter().map(|m| m.en.as_str()).collect::<Vec<_>>(), ["+92 to maximum Life", "+31% to Fire Resistance"]);
        assert!(v[1].0.corrompido && !v[0].0.corrompido);
        assert!(v.iter().all(|(i, nao)| nao.is_empty() && i.falta.is_empty() && i.base.as_deref() == Some("Stocky Mitts")), "{v:#?}");
        // o preço em outras escritas: junto do rótulo, com o código da moeda, em português
        for (preco, v, m) in [("Asking Price: 5× Divine Orb", 5.0, "divine"), ("Exact Price:\n5×Divine Orb", 5.0, "divine"), ("Asking Price\n1,200×\nexalted", 1200.0, "exalted"), ("3 × divine", 3.0, "divine"), ("Asking Price:\u{a0}2\u{a0}×\u{a0}Orb of Annulment", 2.0, "annul"), ("Preço pedido:\n5×Orbe Divino", 5.0, "divine"), ("Buyout\n0.5 divine", 0.5, "divine"), ("Asking Price: \n1×exaltedExalted Orb", 1.0, "exalted"), ("Asking Price: \n2×divineDivine Orb", 2.0, "divine")] {
            let t = format!("Corpse Hand\nStocky Mitts\nArmour: 60\nItem Level: 81\n+40 to maximum Life\n{preco}\nFee: 12,000 Gold\nListed 2 hours ago\nOutra#99\nOnline\n");
            let l = crate::tela::anuncios(&t, &D);
            let (t, nao) = crate::tela::solto(&l[0], &D).unwrap();
            assert_eq!((D.ler(&t).preco, nao.len()), (Some((v, m.to_string())), 0), "{preco}");
        }
        assert!(crate::tela::anuncios("Doom Fist\nsem item nenhum aqui\n5x Divine Orb", &D).is_empty());
        assert!(crate::tela::anuncios("", &D).is_empty());
    }
    /// O que a página escreve em volta da peça: quando, como se compra, e se dois anúncios são da mesma pessoa.
    #[test]
    fn anuncio_diz_a_idade_a_compra_e_quem_sem_o_nome() {
        let um = |fim: &str| format!("Corpse Hand\nStocky Mitts\nArmour: 60\nItem Level: 81\n+40 to maximum Life\nAsking Price\n5 × Divine Orb\n{fim}\n");
        let pagina = format!("Showing 100 results (3,213 matched)\n{}{}{}{}", um("Travel to Hideout\nListed 3 hours ago\nPessoa#1234"), um("Direct Whisper\nListed a day ago\nOutra#99"), um("Listed 5 minutes ago\nTerceira#5678"), um("Listed 9 minutes ago\nPessoa#1234"));
        let v = crate::tela::vendas(&pagina, &D);
        // "Outra#99" não é uma conta: o anúncio dela fica sem dono, e por isso conta como repetido
        assert_eq!(v.iter().map(|x| (x.idade, x.imediata)).collect::<Vec<_>>(), [(Some(180), Some(true)), (Some(5), None)], "{v:#?}");
        assert!(v[0].quem != v[1].quem && v.iter().all(|x| x.quem.len() == 16 && !x.texto.contains('#')));
        assert_eq!(crate::tela::total(&pagina), Some(3213));
        assert_eq!(crate::tela::total("nada aqui"), None);
        for (l, m) in [("há 21 min", Some(21)), ("Listed 45 seconds ago", Some(0)), ("há 2 semanas", Some(20_160)), ("yesterday", Some(1440)), ("há uma hora", Some(60)), ("2 months ago", Some(86_400)), ("sem data", None)] {
            let x = crate::tela::vendas(&um(&format!("{l}\nPessoa#1234")), &D);
            assert_eq!(x[0].idade, m, "{l}");
        }
    }
    /// O formato que o site oficial usa desde 29/12/2026, com nomes inventados: moeda colada no código, etiqueta de preço e rodapé dentro da peça.
    #[test]
    fn pagina_como_o_site_escreve_hoje() {
        let um = |preco: &str, fim: &str| format!("Doom Fist\nStocky Mitts\nGloves\nArmour: 116\nItem Level: 54\nRequires: Level 45, 56 Str\n+59 to maximum Life\n~b/o 1 exalted\nArmour139\nAsking Price: \n{preco}\nFee:  6.811\n{fim}\n\n");
        let pagina = format!("Trade\nSearch Items...\nInstant Buyout\nShowing 50 results (10000+ matched)\n\n{}{}", um("1×exaltedExalted Orb", "Pessoa#1234 listed last week"), um("2×divineDivine Orb", "Outra#5678 listed 2 weeks ago"));
        let v = crate::tela::vendas(&pagina, &D);
        assert_eq!(v.iter().map(|x| x.idade).collect::<Vec<_>>(), [Some(10_080), Some(20_160)], "{v:#?}");
        assert_eq!(crate::tela::total(&pagina), Some(10_000));
        let l: Vec<_> = v.iter().map(|x| crate::tela::solto(&x.texto, &D).unwrap()).map(|(t, nao)| (D.ler(&t), nao)).collect();
        assert_eq!(l.iter().map(|(i, _)| i.preco.clone().unwrap()).collect::<Vec<_>>(), [(1.0, "exalted".into()), (2.0, "divine".into())]);
        assert!(l.iter().all(|(i, nao)| nao.is_empty() && i.falta.is_empty() && i.mods.len() == 1), "{l:#?}");
    }
    /// Quando a pesquisa pede um total, o site escreve a soma no fim da peça. Ela não é um atributo a mais.
    #[test]
    fn soma_que_o_site_escreve_nao_e_atributo() {
        let t = "Doom Fist\nStocky Mitts\nArmour: 116\nItem Level: 54\n+59 to maximum Life\n+45% to Cold Resistance\n+45% total to Cold Resistance\n+59 total maximum Life\n+45% total Elemental Resistance\nAsking Price\n5 × Divine Orb\n";
        let (t, nao) = crate::tela::solto(t, &D).unwrap();
        assert!(nao.is_empty(), "{nao:?}");
        assert_eq!(D.ler(&t).mods.iter().map(|m| m.en.as_str()).collect::<Vec<_>>(), ["+59 to maximum Life", "+45% to Cold Resistance"]);
    }
    /// Peça mágica: o nome e a base ficam na mesma linha e a classe vem logo embaixo. Nomes inventados.
    #[test]
    fn peca_magica_com_a_classe_embaixo_do_nome() {
        let um = |vida: u32, quem: &str| format!("Vampiric Greatsword of Testing\nTwo Hand Swords\nPhysical Damage: 97-150\nCritical Hit Chance: 7.50%\nAttacks per Second: 1.10\nItem Level: {vida}\nRequires: Level 65, 120 Str\n25% increased Melee Strike Range with this weapon\nAdds 41 to 71 Physical Damage\nAsking Price: \n1×exaltedExalted Orb\nFee:  6.811\n{quem} listed 2 weeks ago\n\n");
        let pagina = format!("Showing 50 results (120 matched)\n\n{}{}", um(80, "Pessoa#1234"), um(81, "Outra#5678"));
        let l: Vec<_> = crate::tela::anuncios(&pagina, &D).iter().map(|t| crate::tela::solto(t, &D).unwrap()).map(|(t, nao)| (D.ler(&t), nao)).collect();
        assert_eq!(l.len(), 2, "{l:#?}");
        assert!(l.iter().all(|(i, nao)| nao.is_empty() && i.base.as_deref() == Some("Greatsword") && i.mods.len() == 2 && i.preco == Some((1.0, "exalted".into()))), "{l:#?}");
    }
    #[test]
    fn varias_copias_do_jogo_de_uma_vez() {
        let sem = LUVA.split_once('\n').unwrap().1;
        let l = copias(&format!("{LUVA}--------\nNota: ~price 3 divine\n\n{sem}\n{LUVA}\n--------\nNota: ~price 3 divine"));
        assert_eq!(l.len(), 2, "a repetida sai: {l:#?}");
        assert_eq!(D.ler(&l[0]).preco, Some((3.0, "divine".into())));
        assert!(l.iter().all(|t| parece_item(t) && D.ler(t).base.as_deref() == Some("Stocky Mitts") && D.ler(t).falta.iter().all(|f| !f.contains(':'))), "{l:#?}");
        assert_eq!(copias("Rarity: Rare\nX\nSapphire Ring\n--------\nItem Level: 80\n--------\n+60 to maximum Life").len(), 1);
        assert!(copias("Rarity: RARE\nX\nSapphire Ring\nImplicits: 0").is_empty(), "o formato do Path of Building não é uma cópia do jogo");
        assert!(copias("Doom Fist\nStocky Mitts\nItem Level: 80").is_empty() && copias("").is_empty());
    }
    #[test]
    fn ingles_e_nota_de_preco() {
        let i = D.ler("Item Class: Gloves\nRarity: Rare\nDoom Fist\nStocky Mitts\n--------\nItem Level: 80\n--------\n+92 to maximum Life\n+31% to Fire Resistance\n--------\nNote: ~b/o 5 divine\n");
        assert_eq!(i.falta, Vec::<String>::new());
        assert_eq!(i.mods[0].en, "+92 to maximum Life");
        assert_eq!(i.preco, Some((5.0, "divine".into())));
        assert_eq!(i.base.as_deref(), Some("Stocky Mitts"));
        assert!(i.para_pob().unwrap().starts_with("Rarity: RARE\nDoom Fist\nStocky Mitts\nItem Level: 80\nImplicits: 0\n"));
    }
    #[test]
    fn linha_desconhecida_e_avisada() {
        let i = D.ler("Item Class: Gloves\nRarity: Rare\nX\nStocky Mitts\n--------\nItem Level: 80\n--------\nIsto não existe no jogo\n");
        assert_eq!(i.falta, vec!["Isto não existe no jogo"]);
    }
    #[test]
    fn base_desconhecida_nao_vira_item() {
        assert!(D.ler("Item Class: Gloves\nRarity: Rare\nX\nLuva Inventada\n--------\nItem Level: 1\n").para_pob().is_none());
    }
}
