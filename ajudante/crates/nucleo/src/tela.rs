//! Interpreta o texto lido da tela. Não captura nem lê imagem: recebe linhas com posição e cor.
//! Nada aqui depende de coordenadas fixas; vale o alinhamento, a cor e as palavras do jogo.
use crate::{
    idioma::{das_linhas, Confianca, Idioma, EN, IDIOMAS},
    texto::Dicionario,
};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, HashMap},
    sync::LazyLock,
};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Linha {
    pub t: String,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub cor: [u8; 3],
    /// certeza do leitor, de 0 a 1; o do Windows não informa e fica em 1
    #[serde(default = "certo")]
    pub conf: f32,
}
fn certo() -> f32 {
    1.0
}
impl Linha {
    fn cx(&self) -> f32 {
        self.x + self.w / 2.0
    }
    fn cy(&self) -> f32 {
        self.y + self.h / 2.0
    }
}

macro_rules! re {
    ($n:ident, $r:expr) => {
        static $n: LazyLock<Regex> = LazyLock::new(|| Regex::new($r).unwrap());
    };
}
re!(NUM, r"[+-]?\d+(?:[.,]\d+)?");
re!(VAGA, r"\+?#|[+-]?\d+(?:[.,]\d+)?");
// o leitor às vezes parte um número no meio: "3.1 20"
re!(PARTIDO, r"(\d[.,])(\d{1,2}) (\d{1,2})\b");
re!(DECIMAL, r"\b(\d{1,2})-(\d)\b");
re!(PELA_METADE, r"^\d+[.,]\d{1,2}$");
re!(VALOR, r"[+-]?\d[\d.,]*");
// número solto na ponta da linha: veio de outra coisa da tela, e não do atributo
re!(SOLTO_ANTES, r"^\d{1,3}\s+(\p{L}.*)$");
re!(SOLTO_DEPOIS, r"^(.*\p{L})\s+\d{1,3}$");
re!(FAIXA_DANO, r"^\d[\d.,]* ?[-–] ?\d[\d.,]*$");
re!(FICHA_NUM, r"^[+\-–]?[\dOoIlSB|\]][\dOoIlSB|\].,]*(?:%|0/0)?$");

// ---------- correção de texto ----------

/// Forma de comparar: sem acento, sem sinal solto e com as letras que o leitor confunde igualadas.
pub fn dobra(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for c in s.to_lowercase().chars() {
        // sinais de largura dupla do japonês e do chinês
        let c = if ('\u{ff01}'..='\u{ff5e}').contains(&c) { char::from_u32(c as u32 - 0xfee0).unwrap_or(c) } else { c };
        o.push(match c {
            'á' | 'à' | 'â' | 'ã' | 'ä' | 'å' => 'a',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'í' | 'ì' | 'î' | 'ï' | 'l' | '|' | ']' => 'i',
            'ó' | 'ò' | 'ô' | 'õ' | 'ö' => 'o',
            'ú' | 'ù' | 'û' | 'ü' => 'u',
            'ç' => 'c',
            'ñ' => 'n',
            c if c.is_alphanumeric() || c == '#' || c == '%' => c,
            // sinais de tom do tailandês são os que mais se perdem na leitura
            '\u{0e47}'..='\u{0e4e}' => continue,
            '\u{0e30}'..='\u{0e3a}' => c,
            '_' | '\'' | '’' | '.' | ',' => continue,
            _ => ' ',
        });
    }
    o.split_whitespace().collect::<Vec<_>>().join(" ").replace("rn", "m")
}

/// Troca linhas do item pelas que a pessoa corrigiu. Correção vazia tira a linha.
pub fn corrige(texto: &str, trocas: &[(String, String)]) -> String {
    let mut ls: Vec<String> = texto.lines().map(String::from).collect();
    for (a, b) in trocas {
        let b = b.trim();
        match ls.iter().position(|l| !a.is_empty() && l == a) {
            Some(i) if b.is_empty() => {
                ls.remove(i);
            }
            Some(i) => ls[i] = b.into(),
            None if !b.is_empty() => ls.push(b.into()),
            None => {}
        }
    }
    ls.join("\n")
}

/// Conserta letras lidas no lugar de números, só em pedaços que são claramente números. Diz se mexeu.
pub fn numeros(s: &str) -> (String, bool) {
    let mut mexeu = false;
    let v: Vec<String> = s
        .split_whitespace()
        .map(|p| {
            let nu = p.trim_end_matches([':', ')', ';']).trim_start_matches('(');
            if !FICHA_NUM.is_match(nu) || !nu.chars().any(|c| c.is_ascii_digit()) {
                return p.to_string();
            }
            let n: String = p
                .chars()
                .map(|c| match c {
                    'O' | 'o' => '0',
                    'I' | 'l' | '|' | ']' => '1',
                    'S' => '5',
                    'B' => '8',
                    '–' => '-',
                    c => c,
                })
                .collect();
            // "7.50%" às vezes chega como "7.500/0"
            let n = n.strip_suffix("0/0").map_or(n.clone(), |r| format!("{r}%"));
            mexeu |= n != p.replace('–', "-");
            n
        })
        .collect();
    let s = v.join(" ");
    let c = PARTIDO.replace_all(&s, |c: &regex::Captures| if c[2].len() + c[3].len() == 3 { format!("{}{}{}", &c[1], &c[2], &c[3]) } else { c[0].to_string() });
    mexeu |= c != s;
    (c.into_owned(), mexeu)
}

/// O contrário de `numeros`: algarismo no meio de uma palavra é letra que o leitor trocou ("1NCREASED", "T0"). Sem isto ele conta como
/// um número a mais, a frase do jogo não fecha e o atributo some da peça.
pub fn letras(s: &str) -> String {
    let c: Vec<char> = s.chars().collect();
    let (mut o, mut i) = (String::with_capacity(s.len()), 0);
    while i < c.len() {
        let fim = (i..c.len()).find(|k| !c[*k].is_alphanumeric()).unwrap_or(c.len());
        let p = &c[i..fim.max(i + 1)];
        i += p.len();
        let num = p.iter().filter(|x| x.is_ascii_digit()).count();
        let let_ = p.iter().filter(|x| x.is_ascii_alphabetic()).count();
        // número colado na palavra ("12TO"), com dois algarismos ou mais, continua número
        let de = p.iter().take_while(|x| x.is_ascii_digit()).count();
        let ate = p.iter().rev().take_while(|x| x.is_ascii_digit()).count();
        let curta: String = p.iter().collect::<String>().to_uppercase();
        let palavra = num > 0 && let_ > num && de < 2 && ate < 2 || matches!(curta.as_str(), "T0" | "0F" | "1N" | "0N" | "1F" | "1S" | "A5");
        let baixa = p.iter().any(|x| x.is_ascii_lowercase());
        for x in p {
            let l = match x {
                '0' => 'O',
                '1' => 'I',
                '5' => 'S',
                '8' => 'B',
                x => *x,
            };
            o.push(if !palavra || l == *x {
                *x
            } else if baixa {
                l.to_ascii_lowercase()
            } else {
                l
            });
        }
    }
    o
}

fn distancia(a: &[char], b: &[char]) -> usize {
    let mut l: Vec<usize> = (0..=b.len()).collect();
    for (i, x) in a.iter().enumerate() {
        let mut d = l[0];
        l[0] = i + 1;
        for (j, y) in b.iter().enumerate() {
            let n = (d + (x != y) as usize).min(l[j] + 1).min(l[j + 1] + 1);
            d = l[j + 1];
            l[j + 1] = n;
        }
    }
    l[b.len()]
}
pub fn semelhanca(a: &str, b: &str) -> f32 {
    let (a, b): (Vec<char>, Vec<char>) = (a.chars().filter(|c| *c != ' ').collect(), b.chars().filter(|c| *c != ' ').collect());
    let m = a.len().max(b.len());
    if m == 0 {
        0.0
    } else {
        1.0 - distancia(&a, &b) as f32 / m as f32
    }
}

pub struct Achado<'a> {
    pub nome: &'a str,
    pub refe: &'a str,
    pub sinal: bool,
    pub igual: f32,
    /// distância para o segundo colocado com texto diferente
    pub folga: f32,
}
/// Procura o texto mais parecido numa lista grande.
pub struct Parecidos {
    itens: Vec<(String, String, String, bool)>,
    tri: HashMap<[char; 3], Vec<u32>>,
    exato: HashMap<String, u32>,
}
fn pedacos(s: &str) -> Vec<[char; 3]> {
    let c: Vec<char> = s.chars().filter(|c| *c != ' ').collect();
    // ideograma vale por uma sílaba ou palavra: pares já distinguem, e nomes de duas letras existem
    let mut v: Vec<[char; 3]> = if c.iter().any(|c| *c >= '\u{3040}') {
        c.windows(2).map(|w| [w[0], w[1], '\0']).collect()
    } else {
        c.windows(3).map(|w| [w[0], w[1], w[2]]).collect()
    };
    v.sort_unstable();
    v.dedup();
    v
}
impl Parecidos {
    pub fn novo(l: impl Iterator<Item = (String, String, bool)>) -> Self {
        let mut p = Self { itens: vec![], tri: HashMap::new(), exato: HashMap::new() };
        for (nome, refe, sinal) in l {
            let d = dobra(&NUM.replace_all(&nome, "#").replace("+#", "#"));
            let i = p.itens.len() as u32;
            if d.is_empty() || *p.exato.entry(d.clone()).or_insert(i) != i {
                continue;
            }
            for t in pedacos(&d) {
                p.tri.entry(t).or_default().push(i);
            }
            p.itens.push((d, nome, refe, sinal));
        }
        p
    }
    pub fn acha(&self, s: &str, minimo: f32) -> Option<Achado<'_>> {
        let d = dobra(&NUM.replace_all(s, "#").replace("+#", "#"));
        let faz = |i: u32, igual, folga| {
            let x = &self.itens[i as usize];
            Achado { nome: &x.1, refe: &x.2, sinal: x.3, igual, folga }
        };
        if let Some(i) = self.exato.get(&d) {
            return Some(faz(*i, 1.0, 1.0));
        }
        let mut c: HashMap<u32, u32> = HashMap::new();
        for t in pedacos(&d) {
            for i in self.tri.get(&t).into_iter().flatten() {
                *c.entry(*i).or_default() += 1;
            }
        }
        // tamanho muito diferente não pode ser o mesmo texto
        let n = d.chars().count() as f32;
        let mut v: Vec<(u32, f32)> = c
            .into_iter()
            .map(|(i, q)| (i, self.itens[i as usize].0.chars().count() as f32, q))
            .filter(|(_, m, _)| (m - n).abs() <= n.max(*m) * 0.35)
            .map(|(i, m, q)| (i, q as f32 / m.max(n)))
            .collect();
        v.sort_by(|a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
        let mut r: Vec<(u32, f32)> = v.iter().take(30).map(|(i, _)| (*i, semelhanca(&d, &self.itens[*i as usize].0))).collect();
        r.sort_by(|a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
        let (i, s) = *r.first()?;
        (s >= minimo).then(|| faz(i, s, s - r.get(1).map_or(0.0, |x| x.1)))
    }
}

// ---------- caixa do item ----------

/// As caixas do jogo centralizam todas as linhas. Acha as que dividem o mesmo eixo e escolhe a do mouse.
pub fn caixa(ls: &[Linha], mouse: Option<(f32, f32)>) -> Option<Vec<Linha>> {
    let mut melhor: Option<(f32, Vec<Linha>)> = None;
    for s in ls {
        let mut c: Vec<&Linha> = ls.iter().filter(|l| (l.cx() - s.cx()).abs() < 0.9 * s.h.max(12.0) && l.h < 3.0 * s.h && s.h < 3.0 * l.h).collect();
        c.sort_by(|a, b| a.y.total_cmp(&b.y));
        let Some(i) = c.iter().position(|l| std::ptr::eq(*l, s)) else { continue };
        let perto = |a: &Linha, b: &Linha| b.y - (a.y + a.h) < 3.4 * a.h.max(b.h);
        let (mut a, mut b) = (i, i);
        // as dicas do jogo ao lado do mouse caem em cima do texto e tiram uma ou duas linhas do eixo; o resto da peça continua acima
        let pula = |a: usize| a > 1 && c[a].y - (c[a - 1].y + c[a - 1].h) < 9.0 * c[a].h.max(c[a - 1].h) && perto(c[a - 2], c[a - 1]);
        while a > 0 && (perto(c[a - 1], c[a]) || pula(a)) {
            a -= 1
        }
        while b + 1 < c.len() && perto(c[b], c[b + 1]) {
            b += 1
        }
        let g = &c[a..=b];
        // larguras diferentes são o sinal de texto centralizado; uma coluna alinhada à esquerda não passa
        let (min, max) = g.iter().fold((f32::MAX, 0f32), |m, l| (m.0.min(l.w), m.1.max(l.w)));
        // e os centros têm de variar bem menos que as beiradas esquerdas
        let vao = |f: &dyn Fn(&Linha) -> f32| {
            let r = g.iter().fold((f32::MAX, f32::MIN), |r, l| (r.0.min(f(l)), r.1.max(f(l))));
            r.1 - r.0
        };
        if g.len() < 4 || max < min * 1.3 || vao(&|l| l.cx()) > 0.5 * vao(&|l| l.x) {
            continue;
        }
        let r = limites(g.iter().copied());
        let longe = mouse.map_or(0.0, |(x, y)| {
            let d = |v: f32, a: f32, b: f32| (a - v).max(v - b).max(0.0);
            d(x, r.0, r.0 + r.2).hypot(d(y, r.1, r.1 + r.3))
        });
        // acima de 8 linhas o tamanho só desempata: quem manda é a distância do mouse
        let n = g.len() as f32;
        let nota = n.min(8.0) + 0.05 * n - longe / (4.0 * s.h.max(10.0));
        if melhor.as_ref().is_none_or(|m| nota > m.0) {
            melhor = Some((nota, g.iter().map(|l| (*l).clone()).collect()));
        }
    }
    melhor.map(|m| m.1)
}
/// x, y, largura e altura que cobrem todas as linhas.
pub fn limites<'a>(ls: impl Iterator<Item = &'a Linha>) -> (f32, f32, f32, f32) {
    let r = ls.fold((f32::MAX, f32::MAX, 0f32, 0f32), |r, l| (r.0.min(l.x), r.1.min(l.y), r.2.max(l.x + l.w), r.3.max(l.y + l.h)));
    (r.0, r.1, r.2 - r.0, r.3 - r.1)
}

// ---------- item ----------

/// 3 = leu igual ao texto do jogo; 2 = corrigi letras; 1 = duvidoso, a pessoa precisa conferir; 0 = não reconheci.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Campo {
    pub lido: String,
    pub texto: String,
    pub certeza: u8,
}
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct ItemLido {
    /// no mesmo formato do Ctrl+C, para passar pelo mesmo caminho de sempre
    pub texto: String,
    pub campos: Vec<Campo>,
    pub base: bool,
}

const RARIDADES: [(&str, [u8; 3]); 4] = [("Rare", [255, 255, 119]), ("Magic", [136, 136, 255]), ("Unique", [175, 96, 37]), ("Normal", [200, 200, 200])];
/// Compara só o tom: o brilho muda com transparência e nitidez.
fn raridade(c: [u8; 3]) -> &'static str {
    let tom = |c: [u8; 3]| {
        let m = c.iter().copied().max().unwrap_or(1).max(1) as f32;
        c.map(|v| v as f32 / m)
    };
    let t = tom(c);
    let d = |r: &[u8; 3]| tom(*r).iter().zip(t).map(|(a, b)| (a - b) * (a - b)).sum::<f32>();
    RARIDADES.iter().min_by(|a, b| d(&a.1).total_cmp(&d(&b.1))).unwrap().0
}

/// Linhas de propriedade da peça, pelo nome que elas têm nas frases do jogo.
const PROPS: [&str; 17] = [
    "QUALITY",
    "PHYSICAL_DAMAGE",
    "ELEMENTAL_DAMAGE",
    "FIRE_DAMAGE",
    "COLD_DAMAGE",
    "LIGHTNING_DAMAGE",
    "CRIT_CHANCE",
    "ATTACK_SPEED",
    "ARMOUR",
    "EVASION",
    "ENERGY_SHIELD",
    "RUNIC_WARD",
    "BLOCK_CHANCE",
    "BASE_SPIRIT",
    "RELOAD_SPEED",
    "CHARM_SLOTS",
    "SOCKETS",
];

/// A frase do jogo mais parecida com o que foi lido, entre as chaves dadas.
fn parecido<'a>(a: &str, id: &'a Idioma, chaves: &[&str], min: f32) -> Option<&'a str> {
    let d = dobra(a);
    chaves
        .iter()
        .map(|k| id.frase(k))
        .filter(|p| !p.is_empty())
        .map(|p| (p, semelhanca(&d, &dobra(p))))
        .filter(|p| p.1 >= min)
        .max_by(|a, b| a.1.total_cmp(&b.1))
        .map(|p| p.0)
}
/// Linhas que o jogo escreve na peça e que não estão nas frases dele que a Forja tem. Sem isto elas viram dúvida de leitura.
const DANO_CAOS: [&str; 2] = ["Chaos Damage", "Dano de Caos"];
const AVISOS: [&str; 1] = ["Forged by the Betrayal of Aldur"];
fn igual_a(a: &str, textos: &[&str]) -> bool {
    let d = dobra(a);
    textos.iter().any(|t| semelhanca(&d, &dobra(t)) >= 0.9)
}
/// Tamanho visual: um ideograma ocupa e diz tanto quanto duas letras latinas.
fn tamanho(s: &str) -> usize {
    s.chars().filter(|c| c.is_alphanumeric()).map(|c| if c >= '\u{3040}' { 2 } else { 1 }).sum()
}

/// Alguma palavra do texto escolhido não aparece no que foi lido? Trocar "projétil" por "frio" muda a conta.
fn troca_palavra(modelo: &str, lido: &str) -> bool {
    let (m, l) = (dobra(&NUM.replace_all(modelo, " ")), dobra(&NUM.replace_all(lido, " ")));
    let junto: String = l.split(' ').collect();
    m.split(' ').filter(|p| p.chars().count() > 3 && !p.contains('#')).any(|p| !junto.contains(p) && !l.split(' ').any(|q| semelhanca(p, q) >= 0.6))
}
/// Letra sozinha onde o jogo só põe número ("Adds S to 14"): vira número, mas a pessoa confere.
fn letra_sozinha(s: &str) -> String {
    s.split_whitespace()
        .map(|p| match p {
            "S" => "5",
            "B" => "8",
            "O" | "o" => "0",
            "I" | "l" | "|" => "1",
            p => p,
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// O "%" às vezes é lido como "96". O texto do jogo diz onde ele existe: se ali falta o sinal, o número é duvidoso.
fn sem_porcento(modelo: &str, lido: &str) -> Option<String> {
    let depois = |s: &str, f: usize| s[f..].starts_with('%');
    let quer: Vec<bool> = VAGA.find_iter(modelo).map(|m| depois(modelo, m.end())).collect();
    let (mut o, mut fim, mut mexeu) = (String::new(), 0, false);
    for (i, m) in NUM.find_iter(lido).enumerate() {
        o.push_str(&lido[fim..m.start()]);
        fim = m.end();
        let falta = quer.get(i) == Some(&true) && !depois(lido, m.end());
        mexeu |= falta;
        match m.as_str().strip_suffix("96").map(|x| x.trim_end_matches(['.', ','])) {
            Some(x) if falta && x.ends_with(|c: char| c.is_ascii_digit()) => o.push_str(x),
            _ => o.push_str(m.as_str()),
        }
    }
    o.push_str(&lido[fim..]);
    mexeu.then_some(o)
}

/// Encaixa os números lidos no texto certo do jogo.
fn preenche(modelo: &str, lido: &str) -> Option<String> {
    let mut n = NUM.find_iter(lido).map(|m| m.as_str());
    if VAGA.find_iter(modelo).count() != NUM.find_iter(lido).count() {
        return None;
    }
    Some(VAGA.replace_all(modelo, |_: &regex::Captures| n.next().unwrap_or("#").to_string()).trim().to_string())
}

/// Letra grudada antes de um número: quase sempre é um algarismo que o leitor trocou ("i12%").
fn letra_no_numero(s: &str) -> bool {
    let c: Vec<char> = s.chars().collect();
    c.windows(2).any(|w| w[1].is_ascii_digit() && w[0].is_alphabetic() && w[0] < '\u{0e00}')
}
/// Na loja, o balão termina com "Preço pedido:" e o valor. Um rótulo sem valor, no fim da caixa, é isso em qualquer idioma.
fn sem_preco(caixa: &[Linha]) -> &[Linha] {
    let de = caixa.len().saturating_sub(4).max(3);
    let rotulo = |l: &Linha| l.t.trim_end_matches(|c: char| !c.is_alphanumeric() && c != ':' && c != '：').ends_with([':', '：']);
    match (de..caixa.len()).find(|i| rotulo(&caixa[*i])) {
        Some(i) => &caixa[..i],
        None => caixa,
    }
}
/// As moedas em que as peças costumam ser vendidas.
const MOEDAS: [&str; 7] = ["divine orb", "exalted orb", "chaos orb", "orb of annulment", "orb of alchemy", "regal orb", "mirror of kalandra"];
/// O jogo desenha os nomes em maiúsculas pequenas, e o leitor devolve tudo maiúsculo.
fn nome_proprio(s: &str) -> String {
    if s.chars().any(char::is_lowercase) {
        return s.into();
    }
    let p = |p: &str| {
        let (baixa, mut c) = (p.to_lowercase(), p.chars());
        // "Greatsword of the Kiln"
        if ["of", "the", "de", "do", "da", "dos", "das"].contains(&baixa.as_str()) {
            return baixa;
        }
        c.next().map_or(String::new(), |a| a.to_uppercase().to_string() + &c.as_str().to_lowercase())
    };
    s.split(' ').map(p).collect::<Vec<_>>().join(" ")
}
pub fn item(caixa: &[Linha], dic: &Dicionario, idioma: usize) -> ItemLido {
    let (ix, id) = (dic.indices(idioma), &IDIOMAS[idioma]);
    let mut o = ItemLido::default();
    let mut caixa = sem_preco(caixa);
    // na banca, a peça termina com a moeda ("Divi", cortada pelo desenho) e a taxa em ouro ("75.942")
    let so_numero = |l: &Linha| !l.t.trim().is_empty() && l.t.trim().chars().all(|c| c.is_ascii_digit() || ".,".contains(c));
    let tinha_taxa = caixa.len() > 4 && caixa.last().is_some_and(so_numero);
    if tinha_taxa {
        caixa = &caixa[..caixa.len() - 1];
    }
    let moeda = |l: &Linha| {
        let t = dobra(&l.t);
        let t = t.trim_start_matches(|c: char| c.is_ascii_digit() || c == '#' || c == 'x' || c == ' ');
        t.len() >= 4 && MOEDAS.iter().any(|m| m.contains(t)) || tinha_taxa && t.len() < 16 && ix.mods.acha(&numeros(&l.t).0, 0.72).is_none()
    };
    if caixa.len() > 4 && caixa.last().is_some_and(moeda) {
        caixa = &caixa[..caixa.len() - 1];
    }
    let Some(titulo) = caixa.first() else { return o };
    let rar = raridade(titulo.cor);
    let ls: Vec<(String, bool, [u8; 3])> = caixa.iter().map(|l| (numeros(&l.t), l.cor)).map(|((t, m), c)| (t, m, c)).collect();
    let campo = |o: &mut ItemLido, i: usize, texto: &str, certeza| o.campos.push(Campo { lido: caixa[i].t.clone(), texto: texto.into(), certeza });

    // nome e base nas primeiras linhas
    let mut i = 0;
    let mut nomes: Vec<String> = vec![];
    if rar == "Unique" {
        if let Some(u) = ix.unicos.acha(&ls[0].0, 0.8) {
            campo(&mut o, 0, u.nome, if u.igual > 0.99 { 3 } else { 2 });
            nomes.push(u.nome.into());
            i = 1;
        }
    }
    for k in i..ls.len().min(3) {
        if ls[k].0.contains([':', '：']) {
            break;
        }
        let Some(b) = ix.bases.acha(&ls[k].0, 0.82) else { continue };
        if nomes.is_empty() && k > 0 {
            nomes.push(nome_proprio(&ls[..k].iter().map(|l| l.0.as_str()).collect::<Vec<_>>().join(" ")));
        }
        campo(&mut o, k, b.nome, if b.igual > 0.99 { 3 } else { 2 });
        nomes.push(b.nome.into());
        o.base = true;
        i = k + 1;
        break;
    }
    if !o.base && rar == "Magic" {
        // no item mágico a base vem no meio do nome: "Kraken Greatsword of Skill"
        if let Some((lida, b)) = no_nome(&ls[0].0, &ix.bases, 0.9) {
            // o nome inteiro, com a base escrita como o dicionário conhece
            let nome = nome_proprio(&ls[0].0.replacen(&lida, &b, 1).to_uppercase());
            campo(&mut o, 0, &nome, 2);
            nomes = vec![nome];
            o.base = true;
            i = 1;
        }
    }
    if nomes.is_empty() {
        nomes.push(ls[0].0.clone());
        campo(&mut o, 0, &ls[0].0, 0);
        i = 1;
    }

    let (mut props, mut mods, mut corrompido, mut ilvl) = (vec![], vec![], false, "0".to_string());
    let mut passou = false; // depois dos requisitos só vêm atributos
    while i < ls.len() {
        let (t, mexeu, cor) = &ls[i];
        let rot = t.split_once([':', '：', ';']).map(|(a, b)| (a.trim(), b.trim()));
        if let Some((a, b)) = rot {
            if parecido(a, id, &["ITEM_LEVEL"], 0.8).is_some() {
                ilvl = VALOR.find(b).map_or("0".into(), |m| m.as_str().into());
                i += 1;
                continue;
            }
            if parecido(a, id, &["REQUIRES"], 0.65).is_some() {
                passou = true;
                i += 1;
                continue;
            }
            // o valor já vem do atributo da peça
            if FAIXA_DANO.is_match(b) && igual_a(a, &DANO_CAOS) {
                campo(&mut o, i, &format!("{a}: {b}"), 3);
                i += 1;
                continue;
            }
            if let Some(p) = parecido(a, id, &PROPS, 0.8) {
                let v = VALOR.is_match(b);
                campo(
                    &mut o,
                    i,
                    &format!("{p}: {b}"),
                    if !v {
                        1
                    } else if *mexeu {
                        2
                    } else {
                        3
                    },
                );
                props.push(format!("{p}: {b}"));
                i += 1;
                continue;
            }
        }
        if parecido(t, id, &["CORRUPTED", "DOUBLE_CORRUPTED"], 0.8).is_some() {
            corrompido = true;
            campo(&mut o, i, id.frase("CORRUPTED"), 3);
            i += 1;
            continue;
        }
        // uma frase longa pode ocupar até três linhas
        let mut melhor: Option<(usize, String, f32, u8)> = None;
        for n in 1..=3.min(ls.len() - i) {
            let junto = ls[i..i + n].iter().map(|l| l.0.as_str()).collect::<Vec<_>>().join(" ");
            let tenta = |s: &str| {
                ix.mods.acha(s, 0.72).and_then(|a| {
                    let c = sem_porcento(a.nome, s);
                    Some((preenche(a.nome, c.as_deref().unwrap_or(s))?, a, c.is_some()))
                })
            };
            let (mut chute, mut trocou) = (false, false);
            // "1NCREASED": o algarismo dentro da palavra é letra, e os números de verdade não mudam
            let certa = letras(&junto);
            let Some((texto, a, sem)) = tenta(&junto)
                .or_else(|| {
                    trocou = certa != junto;
                    tenta(&certa).filter(|_| trocou)
                })
                .or_else(|| {
                    // "S" no lugar de 5, ou "7-9%" no lugar de "7.9%": só vale se fechar com um texto do jogo, e a pessoa confere
                    let s = letra_sozinha(&certa);
                    let d = DECIMAL.replace_all(&s, "$1.$2").into_owned();
                    chute = true;
                    [s, d].iter().filter(|x| **x != certa).find_map(|x| tenta(x)).or_else(|| {
                        // "20 ADDS 41 TO 71 PHYSICAL DAMAGE": sem o número da ponta a frase do jogo fecha
                        [&SOLTO_ANTES, &SOLTO_DEPOIS].iter().find_map(|r| tenta(&r.captures(&certa)?[1]))
                    })
                })
            else {
                continue;
            };
            let mexeu = trocou || ls[i..i + n].iter().any(|l| l.1);
            let fraco = caixa[i..i + n].iter().any(|l| l.conf < 0.6)
                || (letra_no_numero(if trocou { &certa } else { &junto }) && !letra_no_numero(&a.nome.replace('#', "1")));
            let c = if fraco || chute || sem || troca_palavra(a.nome, &junto) || a.igual < 0.86 || (a.igual < 0.97 && a.folga < 0.02) {
                1
            } else if a.igual < 0.995 || mexeu {
                2
            } else {
                3
            };
            if melhor.as_ref().is_none_or(|m| a.igual > m.2 + 0.01) {
                melhor = Some((n, texto, a.igual, c));
            }
        }
        if let Some((n, texto, _, c)) = melhor {
            let lido = caixa[i..i + n].iter().map(|l| l.t.as_str()).collect::<Vec<_>>().join(" ");
            o.campos.push(Campo { lido, texto: texto.clone(), certeza: c });
            mods.push(texto);
            passou = true;
            i += n;
            continue;
        }
        // antes dos requisitos vem a classe da peça; em item único, a frase de história é laranja
        let tem_numero = t.chars().any(|c| c.is_ascii_digit());
        if (passou || tem_numero) && !(rar == "Unique" && raridade(*cor) == "Unique") && tamanho(t) > 3 {
            campo(&mut o, i, t, if igual_a(t, &AVISOS) { 3 } else { 0 });
            mods.push(t.clone()); // segue no texto para aparecer como "fora da conta"
        }
        i += 1;
    }
    // um vão do tamanho de uma linha no meio da caixa é uma linha que o leitor não viu
    let mut passo: Vec<f32> = caixa.windows(2).map(|w| w[1].cy() - w[0].cy()).collect();
    passo.sort_by(f32::total_cmp);
    if let Some(p) = passo.get(passo.len() / 2).copied().filter(|_| caixa.len() >= 5) {
        for w in caixa.windows(2).filter(|w| w[1].cy() - w[0].cy() > 1.8 * p) {
            o.campos.push(Campo { lido: format!("Falta uma linha depois de \"{}\"", w[0].t), texto: String::new(), certeza: 0 });
        }
    }
    let corte = "--------";
    let (f, rar) = (|k| id.frase(k), id.frase(&format!("RARITY_{}", rar.to_uppercase())));
    o.texto = format!(
        "{}: ?\n{}: {rar}\n{}\n{corte}\n{}\n{corte}\n{}: {ilvl}\n{corte}\n{}",
        f("ITEM_CLASS"),
        f("RARITY"),
        nomes.join("\n"),
        props.join("\n"),
        f("ITEM_LEVEL"),
        mods.join("\n")
    );
    if corrompido {
        o.texto.push_str(&format!("\n{corte}\n{}", f("CORRUPTED")));
    }
    o
}

/// A base dentro do nome de um item mágico: o que foi lido e como o dicionário escreve.
fn no_nome(l: &str, bases: &Parecidos, igual: f32) -> Option<(String, String)> {
    let p: Vec<&str> = l.split_whitespace().collect();
    (1..=p.len().min(4)).rev().find_map(|n| p.windows(n).find_map(|w| bases.acha(&w.join(" "), igual).map(|b| (w.join(" "), b.nome.to_string()))))
}
/// Linha do site sem os enfeites dele: tier na ponta, faixa entre colchetes, "(implicit)". Vazia quando era só enfeite ou uma soma que o site escreve no fim da peça ("+45% total to Cold Resistance"), que não é atributo dela.
fn limpa(l: &str) -> String {
    let l = ENFEITE.replace_all(l, "");
    let l = PONTA.replace(l.trim(), "");
    let l = l.trim();
    if TIER.is_match(l) || SOMADA.is_match(l) { String::new() } else { l.to_string() }
}
fn quantia(t: &str) -> Option<f64> {
    t.replace(',', "").parse().ok().filter(|v: &f64| *v > 0.0)
}
/// "5x Divine Orb", ou só "Divine Orb" quando a quantia ficou na linha de cima.
/// O site também escreve o preço junto do rótulo ("Asking Price: 5× Divine Orb"), só com o código da moeda ("5× divine") ou em outro idioma. Só vale com moeda conhecida.
/// Copiada, a página traz junto o texto da imagem da moeda: "1×exaltedExalted Orb".
fn pedido(ls: &[String], k: usize, dic: &Dicionario) -> Option<(f64, String)> {
    if let Some(c) = COLADA.captures(&ls[k]) {
        if let Some(m) = dic.moeda(c[2].trim()) {
            return quantia(&c[1]).map(|v| (v, m.0.to_string()));
        }
    }
    if let Some(c) = COM_ROTULO.captures(&ls[k]).or_else(|| COM_MOEDA.captures(&ls[k])) {
        if let Some(m) = dic.moeda(c[2].trim()) {
            return quantia(&c[1]).map(|v| (v, m.0.to_string()));
        }
    }
    if k > 0 && CODIGO.is_match(&ls[k]) {
        if let (Some(q), Some(m)) = (QUANTIA.captures(&ls[k - 1]), dic.moeda(&ls[k])) {
            return quantia(&q[1]).map(|v| (v, m.0.to_string()));
        }
    }
    let c = MOEDA_LINHA.captures(&ls[k])?;
    let moeda = dic.moeda(c.get(2)?.as_str().trim())?.0.to_string();
    let v = match c.get(1) {
        Some(v) => v.as_str(),
        None => ls[..k].iter().rev().take(2).find_map(|l| QUANTIA.captures(l)).and_then(|c| c.get(1)).map(|m| m.as_str())?,
    };
    quantia(v).map(|v| (v, moeda))
}
fn lingua(ls: &[String]) -> usize {
    match das_linhas(ls.iter().map(String::as_str)) {
        (Some(i), c) if c >= Confianca::Media => i,
        _ => EN,
    }
}

/// Um item escolhido com o mouse no site não tem as divisórias da cópia do jogo, nem a cor do nome.
/// Aqui a página inteira copiada (Ctrl+A, Ctrl+C) vira um texto por anúncio. Cada um começa no nome, acima de uma base reconhecida
/// ao pé da letra, e vai até o preço. O que está em volta (filtros, vendedor, botões) fica de fora.
pub fn anuncios(t: &str, dic: &Dicionario) -> Vec<String> {
    vendas(t, dic).into_iter().map(|v| v.texto).collect()
}
/// Um anúncio da página, com o que ela escreve em volta da peça. O que a página não diz fica sem resposta, nunca adivinhado.
#[derive(Debug, Clone, PartialEq)]
pub struct Venda {
    pub texto: String,
    /// há quantos minutos foi anunciado
    pub idade: Option<u32>,
    /// compra imediata, ou só falando com quem vende
    pub imediata: Option<bool>,
    /// quem vende, embaralhado: só serve para saber se dois anúncios são da mesma pessoa. O nome não sai daqui.
    pub quem: String,
}
/// "Listed 3 hours ago", "a day ago", "há 2 min", "yesterday".
fn idade(l: &str) -> Option<u32> {
    if ONTEM.is_match(l) {
        return Some(1440);
    }
    if let Some(c) = PASSADA.captures(l) {
        return Some(match c[1].to_lowercase().as_str() { "week" => 10_080, "month" => 43_200, _ => 525_600 });
    }
    let c = IDADE.captures(l).or_else(|| IDADE_PT.captures(l))?;
    let n: f64 = if c[1].chars().all(|x| x.is_ascii_digit()) { c[1].parse().ok()? } else { 1.0 };
    let u = c[2].to_lowercase();
    let m = match u.as_str() {
        x if x.starts_with("mo") || x.starts_with("mê") || x.starts_with("me") => 43_200.0,
        x if x.starts_with('s') && !x.starts_with("sem") => 1.0 / 60.0,
        x if x.starts_with('w') || x.starts_with("sem") => 10_080.0,
        x if x.starts_with('d') => 1440.0,
        x if x.starts_with('h') => 60.0,
        x if x.starts_with('y') || x.starts_with('a') => 525_600.0,
        _ => 1.0,
    };
    Some((n * m).min(5_256_000.0) as u32)
}
/// Quantos anúncios o site diz que achou ao todo.
pub fn total(t: &str) -> Option<u32> {
    let c = TOTAL.captures(t)?;
    c.get(1).or_else(|| c.get(2))?.as_str().replace([',', '.', ' ', '\u{a0}'], "").parse().ok()
}
pub fn vendas(t: &str, dic: &Dicionario) -> Vec<Venda> {
    let ls: Vec<String> = t.lines().map(limpa).filter(|l| !l.is_empty() && !RODAPE.is_match(l)).collect();
    let ix = dic.indices(lingua(&ls));
    let liso = |l: &str| !l.contains([':', '：']) && !l.chars().any(|c| c.is_ascii_digit()) && l.chars().count() < 60;
    // logo abaixo do nome vêm os números da peça. No filtro da página há nomes de base soltos, sem isso embaixo.
    let ficha = |k: usize| ls[k + 1..].iter().take(4).any(|l| l.contains([':', '：']) && l.chars().any(|c| c.is_ascii_digit()));
    let mut cortes: Vec<usize> = vec![];
    for (k, l) in ls.iter().enumerate().filter(|(k, l)| liso(l) && ficha(*k)) {
        let de = if ix.bases.acha(&numeros(l).0, 0.97).is_some() {
            // o nome fica na linha de cima, a não ser que ela já seja de outra coisa
            let nome = k > 0 && cortes.last().is_none_or(|c| k - 1 > *c) && liso(&ls[k - 1]) && !VENDA.is_match(&ls[k - 1]) && !MOEDA_LINHA.is_match(&ls[k - 1]);
            if nome { k - 1 } else { k }
        // peça mágica: nome e base na mesma linha. O site põe a classe embaixo; se embaixo vier uma base, a linha é o nome de um item raro
        } else if no_nome(&numeros(l).0, &ix.bases, 0.97).is_some() && ls.get(k + 1).is_none_or(|p| !liso(p) || ix.bases.acha(&numeros(p).0, 0.97).is_none()) && (k == 0 || cortes.last() != Some(&(k - 1))) {
            k
        } else {
            continue;
        };
        if cortes.last() != Some(&de) {
            cortes.push(de);
        }
    }
    let mut o: Vec<Venda> = vec![];
    for (n, de) in cortes.iter().enumerate() {
        let ate = cortes.get(n + 1).copied().unwrap_or(ls.len());
        let fim = (de + 2..ate).find(|k| pedido(&ls, *k, dic).is_some()).map_or(ate, |k| k + 1);
        let texto = ls[*de..fim.min(de + 80)].join("\n");
        let em_volta = || ls[*de + 1..ate].iter();
        let quem = em_volta().find_map(|l| CONTA.captures(l)).map_or(String::new(), |c| {
            use std::hash::{DefaultHasher, Hash, Hasher};
            let mut h = DefaultHasher::new();
            c[1].hash(&mut h);
            format!("{:016x}", h.finish())
        });
        let v = Venda { texto, idade: em_volta().find_map(|l| idade(l)), imediata: em_volta().find_map(|l| if JA.is_match(l) { Some(true) } else if CONVERSA.is_match(l) { Some(false) } else { None }), quem };
        // a mesma peça de duas pessoas são dois anúncios; sem saber de quem é, vale como repetida
        if !o.iter().any(|x| x.texto == v.texto && (x.quem == v.quem || x.quem.is_empty() || v.quem.is_empty())) {
            o.push(v);
        }
    }
    o
}

/// Um anúncio só. Vale quando a base é reconhecida ao pé da letra. O que não bate com o texto do jogo sai da conta e aparece como não lido.
pub fn solto(t: &str, dic: &Dicionario) -> Option<(String, Vec<String>)> {
    let ls: Vec<String> = t.lines().map(limpa).filter(|l| !l.is_empty()).collect();
    if ls.len() < 3 || ls.len() > 80 {
        return None;
    }
    let i = lingua(&ls);
    let ix = dic.indices(i);
    let base = |l: &str| ix.bases.acha(&numeros(l).0, 0.97).is_some();
    let topo = &ls[..ls.len().min(8)];
    // nome e base em duas linhas; ou só a base; ou o nome de um item mágico, com a base no meio
    let (de, cor) = match topo.iter().position(|l| base(l)) {
        Some(0) => (0, 3),
        Some(k) => (k - 1, if ix.unicos.acha(&ls[k - 1], 0.97).is_some() { 2 } else { 0 }),
        None => (0, 1),
    };
    let preco = (de + 1..ls.len()).find_map(|k| pedido(&ls, k, dic).map(|p| (k, p)));
    let venda = ls.iter().enumerate().position(|(k, l)| k > de + 2 && VENDA.is_match(l));
    let quantia = |k: usize| if k > de + 2 && QUANTIA.is_match(&ls[k - 1]) { k - 1 } else { k };
    let fim = [preco.as_ref().map(|p| quantia(p.0)), venda].into_iter().flatten().min().filter(|f| *f > de + 1).unwrap_or(ls.len());
    let linhas: Vec<Linha> = ls[de..fim].iter().enumerate().map(|(k, l)| Linha { t: l.clone(), x: 0.0, y: k as f32 * 20.0, w: 100.0, h: 16.0, cor: RARIDADES[cor].1, conf: 1.0 }).collect();
    let mut o = item(&linhas, dic, i);
    if !o.base {
        return None;
    }
    let mut nao = vec![];
    for c in o.campos.iter().filter(|c| c.certeza == 1) {
        o.texto = o.texto.replacen(&format!("\n{}", c.texto), "", 1);
        nao.push(c.lido.clone());
    }
    if let Some((_, (v, m))) = preco {
        o.texto.push_str(&format!("\n--------\n{}: ~b/o {v} {m}", IDIOMAS[i].frase("PRICE_NOTE")));
    }
    Some((o.texto, nao))
}

// ---------- skills ----------

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct SkillLida {
    pub nome: String,
    pub en: String,
    pub suporte: bool,
    pub certeza: u8,
    pub valores: BTreeMap<String, f64>,
    /// suportes que apareceram logo depois dela
    pub suportes: Vec<String>,
}
const DADOS_SKILL: [&str; 9] = ["nivel", "qualidade", "dps", "medio", "critico", "velocidade", "mana", "vida", "recarga"];

/// Número escrito na tela. `grande`: ponto ou vírgula com três casas é separador de milhar.
pub fn valor(s: &str, grande: bool) -> Option<f64> {
    let t = VALOR.find(s)?.as_str().trim_end_matches(['.', ',']);
    let seps: Vec<usize> = t.char_indices().filter(|c| matches!(c.1, '.' | ',')).map(|c| c.0).collect();
    let milhar = |i: usize| t[i + 1..].chars().take_while(|c| c.is_ascii_digit()).count() == 3;
    let limpo = if seps.len() > 1 || (seps.len() == 1 && grande && milhar(seps[0])) {
        // com dois sinais diferentes, o último é o decimal
        let u = *seps.last().unwrap();
        let dec = !milhar(u);
        t.char_indices().filter_map(|(i, c)| if matches!(c, '.' | ',') { (dec && i == u).then_some('.') } else { Some(c) }).collect()
    } else {
        t.replace(',', ".")
    };
    limpo.parse().ok()
}

/// Junta os pedaços que estão na mesma altura, da esquerda para a direita.
fn fileiras<'a>(ls: impl Iterator<Item = &'a Linha>) -> Vec<String> {
    let mut v: Vec<&Linha> = ls.collect();
    v.sort_by(|a, b| a.cy().total_cmp(&b.cy()));
    let mut o: Vec<(f32, Vec<&Linha>)> = vec![];
    for l in v {
        match o.last_mut() {
            Some((y, f)) if (l.cy() - *y).abs() < 0.6 * l.h => f.push(l),
            _ => o.push((l.cy(), vec![l])),
        }
    }
    o.into_iter()
        .map(|(_, mut f)| {
            f.sort_by(|a, b| a.x.total_cmp(&b.x));
            numeros(&f.iter().map(|l| l.t.as_str()).collect::<Vec<_>>().join(" ")).0
        })
        .collect()
}

pub fn skills(ls: &[Linha], dic: &Dicionario, idioma: usize) -> Vec<SkillLida> {
    let (ix, id) = (&dic.indices(idioma).gemas, &IDIOMAS[idioma]);
    // cada nome de habilidade é uma âncora; os dados dela ficam logo abaixo ou à direita
    let anc: Vec<(&Linha, Achado)> = ls
        .iter()
        .filter(|l| tamanho(&l.t) >= 4)
        .filter_map(|l| {
            let n = l.t.split([':', '：', '(', '（']).next()?.trim();
            let curto = tamanho(n) < 7;
            ix.acha(n, if curto { 0.99 } else { 0.84 }).map(|a| (l, a))
        })
        .collect();
    let mut o: Vec<SkillLida> = vec![];
    for (l, a) in &anc {
        let mesma = |b: &Linha| (b.x - l.x).abs() < 12.0 * l.h;
        let fim = anc.iter().filter(|(b, _)| b.y > l.y + l.h && mesma(b)).map(|(b, _)| b.y).fold(l.y + 14.0 * l.h, f32::min);
        let dir = anc.iter().filter(|(b, _)| b.x > l.x + l.w && (b.cy() - l.cy()).abs() < 2.0 * l.h).map(|(b, _)| b.x).fold(l.x + 45.0 * l.h, f32::min);
        let dentro = ls.iter().filter(|b| !std::ptr::eq(*b, *l) && b.cy() > l.y - 0.2 * l.h && b.y < fim - 2.0 && b.x + b.w > l.x - 6.0 * l.h && b.x < dir);
        let mut s = SkillLida {
            nome: dic.pt(a.refe).into(),
            en: a.refe.into(),
            suporte: a.sinal,
            certeza: if a.igual > 0.99 {
                3
            } else if a.igual > 0.9 {
                2
            } else {
                1
            },
            ..Default::default()
        };
        for f in fileiras(dentro) {
            let d = dobra(&f);
            for k in DADOS_SKILL {
                for n in id.rotulo(k).iter().chain(if idioma == EN { &[] } else { IDIOMAS[EN].rotulo(k) }) {
                    let Some(p) = d.find(&dobra(n)) else { continue };
                    if s.valores.contains_key(k) || (k == "nivel" && p > 0) {
                        break;
                    }
                    // o número vem depois do rótulo; em "245.800 DPS", antes
                    let corte = f.to_lowercase().find(&n.to_lowercase()).map_or(0, |i| i + n.to_lowercase().len());
                    let grande = matches!(k, "dps" | "medio");
                    let trecho = f.get(corte..).filter(|r| VALOR.is_match(r)).unwrap_or(&f);
                    // "3.1" onde o jogo escreve milhar é número lido pela metade: melhor não ter do que ter errado
                    if grande && PELA_METADE.is_match(VALOR.find(trecho).map_or("", |m| m.as_str())) {
                        break;
                    }
                    if let Some(v) = valor(trecho, grande) {
                        s.valores.insert(k.into(), v);
                    }
                    break;
                }
            }
        }
        match o.iter_mut().find(|x| x.en == s.en) {
            Some(x) if x.valores.len() < s.valores.len() => *x = s,
            Some(_) => {}
            None => o.push(s),
        }
    }
    // suporte lido depois de uma habilidade fica com ela; sem habilidade antes, fica sozinho na lista
    let mut r: Vec<SkillLida> = vec![];
    for s in o {
        match r.last_mut() {
            Some(a) if s.suporte && !a.suporte => a.suportes.push(s.en),
            _ => r.push(s),
        }
    }
    r
}

// ---------- personagem ----------

const FICHA: [&str; 14] =
    ["Str", "Dex", "Int", "Life", "Mana", "Spirit", "EnergyShield", "Armour", "Evasion", "FireResist", "ColdResist", "LightningResist", "ChaosResist", "Nivel"];
// Só um número e mais nada: "497", "75% (88%)", "0/100". Hora de conversa e texto com número no meio não servem.
re!(ENFEITE, r"\s*[\[［][^\]］]*[\]］]|\s*\((?:augmented|unmet|implicit|rune|enchant|fractured|crafted|desecrated)\)");
re!(TIER, r"^(?:[PSRT]\d{1,2}\s*)+$");
re!(SOMADA, r"^\+?\d[\d.,]*%? total (?:to |maximum |increased maximum |Elemental Resistance|Resistance)");
re!(PONTA, r"^[PSRT]\d{1,2}\s+|\s+[PSRT]\d{1,2}$");
re!(MOEDA_LINHA, r"(?i)^(?:(\d[\d.,]*)\s*[x×]?\s*)?((?:[a-z][a-z']* )*(?:orbs?(?: of [a-z]+)?|mirrors? of kalandra|scrolls? of wisdom))$");
re!(QUANTIA, r"^(\d[\d.,]*)\s*[x×]?$");
re!(COM_ROTULO, r"(?i)^(?:(?:asking|exact|fixed|listing|buyout)\s+)?(?:price|preço)[^:\d]{0,20}:?\s*(\d[\d.,]*)\s*[x×]?\s*(\p{L}[\p{L}' -]{1,40})$");
re!(COM_MOEDA, r"(?i)^(\d[\d.,]*)\s*[x×]?\s*(\p{L}[\p{L}' -]{1,40})$");
re!(COLADA, r"^(\d[\d.,]*)\s*[x×]\s*[a-z][a-z0-9-]*(\p{Lu}[\p{L}' -]{1,40})$");
re!(PASSADA, r"(?i)\blisted last (week|month|year)\b");
// o que o site escreve embaixo da peça ("Armour139", com a qualidade no máximo) e a etiqueta de preço do vendedor: nada disso é atributo
re!(RODAPE, r"(?i)^(?:~(?:b/o|price)\b.*|(?:armour|evasion|energy shield|(?:runic )?ward|(?:(?:total|physical|phys|elemental|ele|chaos) )?dps)\s?\d.*)$");
re!(CODIGO, r"^[A-Za-z][A-Za-z-]{1,20}$");
re!(IDADE, r"(?i)\b(\d+|an?|one)\s*(seconds?|secs?|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|months?|mo|years?|y)\.?\s+ago\b");
re!(IDADE_PT, r"(?i)\bhá\s+(?:cerca de\s+)?(\d+|uma?)\s*(segundos?|seg|s|minutos?|min|m|horas?|h|dias?|d|semanas?|sem|mês|meses|anos?|a)\b");
re!(ONTEM, r"(?i)^(?:listed\s+)?(?:yesterday|ontem)$");
re!(TOTAL, r"(?i)(\d[\d., \x{a0}]*?)\+?\s+(?:matched|matches|correspondentes|encontrados)\b|\((\d[\d.,]*)\s+(?:results|resultados)\)");
re!(CONTA, r"(?:^|\s)([^\s#@]{2,40}#\d{4})\b");
re!(JA, r"(?i)^(?:travel to hideout|instant buyout|fee\b|teleport|viajar (?:para|ao)|ir (?:para o|ao) (?:refúgio|esconderijo|hideout))");
re!(CONVERSA, r"(?i)^(?:direct whisper|copy whisper|whisper|enviar mensagem|sussurr)");
re!(VENDA, r"(?i)^(?:asking price|exact price|fixed price|listing price|buyout|fee|listed|preço|travel to hideout|direct whisper|whisper|verified|copy|filter by)");
re!(SO_NUMERO, r"^[+-]?\d[\d.,]*\s*%?(?:\s*\([+-]?\d+\s*%?\)?|\s*/\s*(\d[\d.,]*))?$");
/// Rótulos do painel do personagem com o número da mesma linha ou logo embaixo. O que não apareceu fica de fora.
pub fn ficha(ls: &[Linha], id: &Idioma) -> BTreeMap<String, f64> {
    let mut o = BTreeMap::new();
    // de "0/100" vale o máximo
    let numero = |t: &str| SO_NUMERO.captures(t).and_then(|c| valor(c.get(1).map_or(t, |m| m.as_str()), true));
    let parece = |d: &str, k: &str| {
        id.rotulo(k).iter().map(|n| (semelhanca(d, &dobra(n)), if tamanho(n) < 7 { 0.99 } else { 0.84 })).filter(|(s, m)| s >= m).map(|x| x.0).fold(0.0, f32::max)
    };
    let direita = |l: &Linha, borda: f32| {
        ls.iter()
            .filter(|b| b.x > l.x + l.w && b.x + b.w <= borda && (b.cy() - l.cy()).abs() < 0.6 * l.h.max(b.h) && (borda < f32::MAX || b.x - l.x < 40.0 * l.h))
            .min_by(|a, b| a.x.total_cmp(&b.x))
            .map(|b| numeros(&b.t).0)
    };
    // os atributos ficam no alto do painel e o número deles diz até onde o painel vai: dali para a direita é o jogo, a conversa, o mapa
    let borda = ls
        .iter()
        .filter(|l| ["Str", "Dex", "Int"].iter().any(|k| parece(&dobra(&l.t), k) > 0.0))
        .filter_map(|l| ls.iter().filter(|b| b.x > l.x + l.w && (b.cy() - l.cy()).abs() < 0.6 * l.h.max(b.h) && SO_NUMERO.is_match(&b.t)).map(|b| b.x + b.w + 7.0 * l.h.max(b.h)).min_by(f32::total_cmp))
        .fold(0.0, f32::max);
    let borda = if borda > 0.0 { borda } else { f32::MAX };
    for l in ls.iter().filter(|l| l.x < borda) {
        let (t, _) = numeros(&l.t);
        let rot: String = t.chars().take_while(|c| !c.is_ascii_digit() && !matches!(c, ':' | '：' | '+' | '-')).collect();
        if tamanho(&rot) < 4 {
            continue;
        }
        let resto = t[rot.len()..].trim_start_matches([':', '：', ' ']);
        // "Maximum Life" é a vida
        let inteiro = dobra(&rot);
        let d = ["maximum", "maximo", "maxima"].iter().fold(inteiro.trim(), |d, m| d.trim_start_matches(m).trim_end_matches(m).trim());
        // a mais parecida, e não a primeira: em alemão ou russo os nomes das resistências só mudam no fim
        let achado = FICHA.iter().map(|k| (parece(d, k), *k)).filter(|x| x.0 > 0.0).max_by(|a, b| a.0.total_cmp(&b.0)).map(|x| x.1);
        let ao_lado = direita(l, borda);
        if let Some(k) = achado {
            // embaixo, para os quadros com o nome em cima do número
            let embaixo = || {
                ls.iter()
                    .filter(|b| b.y > l.cy() && b.y - l.y < 2.6 * l.h.max(b.h) && (b.x + b.w / 2.0 - l.x - l.w / 2.0).abs() < 1.5 * l.h)
                    .min_by(|a, b| a.y.total_cmp(&b.y))
                    .map(|b| numeros(&b.t).0)
            };
            let lido = if resto.is_empty() { ao_lado.filter(|t| SO_NUMERO.is_match(t)).or_else(embaixo) } else { Some(resto.to_string()) };
            // nos quadros, armadura e evasão são a chance em %, e não o valor
            let pct = lido.as_ref().is_some_and(|t| t.contains('%'));
            if let Some(v) = lido.filter(|_| !(pct && matches!(k, "Armour" | "Evasion"))).and_then(|t| numero(&t).or_else(|| valor(&t, true).filter(|_| !resto.is_empty()))) {
                o.entry(k.to_string()).or_insert(v);
            }
        } else if let Some(t) = ao_lado.filter(|t| t.matches('%').count() == 2) {
            // "Fire  75% (88%)": no painel o nome da resistência vem só com o elemento
            let acha = |k: &&&str| id.rotulo(k).iter().any(|n| dobra(n).split_whitespace().any(|p| p == d));
            if let (Some(k), Some(v)) = (["FireResist", "ColdResist", "LightningResist", "ChaosResist"].iter().find(acha), numero(&t)) {
                o.entry(k.to_string()).or_insert(v);
            }
        }
    }
    o
}

// ---------- qual painel é ----------

const PAINEIS: [(&str, &[&str]); 7] = [
    ("mapa", &["Waystone", "Pedra-guia", "Waystone Tier"]),
    ("atlas", &["Atlas Passive Tree", "Atlas", "Atlas Passive Skills"]),
    ("trade", &["Buyout Price", "Listed for", "Trade", "Preço"]),
    ("criacao", &["Crafting Bench", "Reforging Bench", "Essence", "Essência"]),
    ("passivas", &["Passive Skills", "Passive Tree", "Habilidades Passivas", "Árvore de Passivas", "Ascendancy", "Ascendência"]),
    ("bau", &["Stash", "Baú", "Guild Stash"]),
    ("inventario", &["Inventory", "Inventário"]),
];
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Tela {
    /// código do idioma em que a tela foi lida, e quanta certeza há nisso
    pub idioma: String,
    pub certeza_idioma: Confianca,
    /// item, skill, skills, personagem, um dos outros painéis, ou vazio quando não deu para saber
    pub painel: String,
    pub item: Option<ItemLido>,
    pub skills: Vec<SkillLida>,
    pub ficha: BTreeMap<String, f64>,
    pub caixa: Option<(f32, f32, f32, f32)>,
}

/// De onde sai o idioma da leitura.
#[derive(Debug, Clone, Copy, Default)]
pub struct Fala {
    /// escolhido pela pessoa: vale sempre
    pub fixo: Option<usize>,
    /// o último que deu certo: vale quando o texto não decide sozinho
    pub ultimo: Option<usize>,
}
impl Fala {
    pub fn decide(&self, ls: &[Linha]) -> (usize, Confianca) {
        if let Some(i) = self.fixo {
            return (i, Confianca::Alta);
        }
        match das_linhas(ls.iter().map(|l| l.t.as_str())) {
            (Some(i), c) if c >= Confianca::Media => (i, c),
            (i, _) => (self.ultimo.or(i).unwrap_or(EN), Confianca::Baixa),
        }
    }
}

/// `lupa` são as linhas da caixa relidas com ampliação, quando houve uma.
pub fn interpreta(ls: &[Linha], lupa: &[Linha], quer: &str, dic: &Dicionario, fala: Fala) -> Tela {
    let (i, c) = fala.decide(if lupa.is_empty() { ls } else { lupa });
    let mut t = le_em(ls, lupa, quer, dic, i);
    (t.idioma, t.certeza_idioma) = (IDIOMAS[i].codigo.clone(), c);
    t
}
fn le_em(ls: &[Linha], lupa: &[Linha], quer: &str, dic: &Dicionario, idioma: usize) -> Tela {
    let mut t = Tela::default();
    let auto = quer.is_empty();
    if (auto || quer == "item") && !lupa.is_empty() {
        t.caixa = Some(limites(lupa.iter()));
        // caixa de skill: a primeira linha é o nome de uma gema
        let sk = skills(lupa, dic, idioma);
        if let Some(s) = sk.into_iter().find(|s| dobra(&lupa[0].t).contains(&dobra(&s.nome)) || dobra(&lupa[0].t).contains(&dobra(&s.en))) {
            t.painel = "skill".into();
            t.skills = vec![s];
            return t;
        }
        let i = item(lupa, dic, idioma);
        if i.base || quer == "item" {
            t.painel = "item".into();
            t.item = Some(i);
            return t;
        }
    }
    if auto || quer == "skills" {
        t.skills = skills(ls, dic, idioma);
    }
    if auto || quer == "personagem" {
        t.ficha = ficha(ls, &IDIOMAS[idioma]);
    }
    let sem_suporte = t.skills.iter().filter(|s| !s.suporte && s.certeza >= 2).count();
    t.painel = if !auto {
        quer.into()
    } else if t.ficha.len() >= 4 && t.ficha.len() >= sem_suporte {
        "personagem".into()
    } else if sem_suporte >= 2 {
        "skills".into()
    } else {
        let tem = |ps: &[&str]| ls.iter().any(|l| ps.iter().any(|p| semelhanca(&dobra(&l.t), &dobra(p)) > 0.88));
        // o baú do acampamento tem uma placa escrita "Stash" no meio do cenário: só vale o título, no alto
        let fundo = ls.iter().map(|l| l.y + l.h).fold(0.0, f32::max);
        let alto = |ps: &[&str]| ls.iter().any(|l| l.y < fundo * 0.15 && ps.iter().any(|p| semelhanca(&dobra(&l.t), &dobra(p)) > 0.88));
        if alto(&["Skills", "Skill Gems", "Habilidades"]) {
            "skills".into()
        } else {
            PAINEIS.iter().find(|p| if p.0 == "bau" { alto(p.1) } else { tem(p.1) }).map_or("", |p| p.0).into()
        }
    };
    if auto && t.painel != "skills" {
        t.skills.clear()
    }
    if auto && t.painel != "personagem" {
        t.ficha.clear()
    }
    t
}

#[cfg(test)]
mod t {
    use super::*;
    fn l(t: &str, cx: f32, y: f32) -> Linha {
        let w = t.chars().count() as f32 * 9.0;
        Linha { t: t.into(), x: cx - w / 2.0, y, w, h: 14.0, cor: [255, 255, 119], conf: 1.0 }
    }
    #[test]
    fn letras_e_numeros() {
        assert_eq!(numeros("+l2% to Fire, O.5 a S0 Bow Iron"), ("+12% to Fire, 0.5 a 50 Bow Iron".into(), true));
        assert_eq!(numeros("321-716 Physical"), ("321-716 Physical".into(), false));
        assert_eq!(numeros("DPS: 3.1 20"), ("DPS: 3.120".into(), true));
        assert_eq!(numeros("Chance: 7.500/0").0, "Chance: 7.50%");
        assert_eq!(corrige("a\nb\nc", &[("b".into(), "x".into()), ("c".into(), "".into()), ("novo".into(), "y".into())]), "a\nx\ny");
        assert_eq!(dobra("Criticai Hit Darnage"), dobra("Critical Hit Damage"));
        for (s, g, v) in [
            ("245.800", true, 245800.0),
            ("2,431", true, 2431.0),
            ("7.50%", false, 7.5),
            ("1,15", false, 1.15),
            ("1.234.567", true, 1234567.0),
            ("1,234.5", true, 1234.5),
            ("-12%", true, -12.0),
        ] {
            assert_eq!(valor(s, g), Some(v), "{s}");
        }
    }
    #[test]
    fn algarismo_no_meio_da_palavra() {
        for (a, b) in [
            ("87% 1NCREASED PHYSICAL DAMAGE", "87% INCREASED PHYSICAL DAMAGE"),
            ("+10 T0 5TRENGTH", "+10 TO STRENGTH"),
            ("Adds 1 t0 90 L1ghtning Damage", "Adds 1 to 90 Lightning Damage"),
            ("7%1NCREASED", "7%INCREASED"),
            ("12TO 15", "12TO 15"),
            ("+15% to Fire, i12%, 50, 1", "+15% to Fire, i12%, 50, 1"),
        ] {
            assert_eq!(letras(a), b);
        }
    }
    /// As linhas do print de 29/12/2026: as duas de 1NCREASED sumiam dos filtros.
    #[test]
    fn letra_lida_como_numero_nao_tira_o_atributo() {
        let dic = Dicionario::abre(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados")).unwrap();
        let mut c: Vec<Linha> =
            ["Hate Branch", "Gemini Bow", "Requires: Level 78", "+10 T0 STRENGTH", "87% 1NCREASED PHYSICAL DAMAGE", "7% 1NCREASED ATTACK SPÉED"]
                .iter()
                .enumerate()
                .map(|(i, t)| l(t, 300.0, i as f32 * 20.0))
                .collect();
        c.iter_mut().skip(3).for_each(|l| l.cor = [136, 136, 255]);
        let o = item(&c, &dic, EN);
        for t in ["+10 to Strength", "87% increased Physical Damage", "7% increased Attack Speed"] {
            assert!(o.campos.iter().any(|c| c.texto == t && c.certeza == 2), "{t}: {:?}", o.campos);
        }
    }
    /// Um número de fora colado na linha não tira o atributo dos filtros: ele entra como dúvida, para a pessoa conferir.
    #[test]
    fn numero_solto_na_ponta_nao_tira_o_atributo() {
        let dic = Dicionario::abre(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados")).unwrap();
        for t in ["20 ADDS 41 TO 71 PHYSICAL DAMAGE", "ADDS 41 TO 71 PHYSICAL DAMAGE 20"] {
            let mut c: Vec<Linha> = ["HATE BRANCH", "GREATSWORD", "REQUIRES: LEVEL 65", t].iter().enumerate().map(|(i, t)| l(t, 300.0, i as f32 * 20.0)).collect();
            c[3].cor = [136, 136, 255];
            let o = item(&c, &dic, EN);
            assert!(o.campos.iter().any(|c| c.texto == "Adds 41 to 71 Physical Damage" && c.certeza == 1), "{:?}", o.campos);
        }
    }
    /// As linhas do print de 30/12/2026: o dano de caos da peça e o aviso de origem saíam como dúvida de leitura.
    #[test]
    fn linha_conhecida_nao_vira_duvida() {
        let dic = Dicionario::abre(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados")).unwrap();
        let le = |ls: &[&str]| {
            let mut c: Vec<Linha> = ls.iter().enumerate().map(|(i, t)| l(t, 300.0, i as f32 * 20.0)).collect();
            c.iter_mut().skip(6).for_each(|l| l.cor = [136, 136, 255]);
            item(&c, &dic, EN)
        };
        let o = le(&[
            "HATE BRANCH",
            "MIDNIGHT DIRK",
            "PHYSICAL DAMAGE: 36-112",
            "CHAOS DAMAGE: 144-236",
            "REQUIRES: LEVEL 74, 92 DEX, 72 INT",
            "FORGED BY THE BETRAYAL OF ALDUR",
            "GRANTS SKILL: LEVEL 18 IMPALING BLADE",
            "AMBUSHING HITS WITH THIS WEAPON INFLICT BLEEDING",
        ]);
        assert!(o.campos.iter().all(|c| c.certeza == 3), "{:?}", o.campos);
        assert!(!o.texto.contains("CHAOS DAMAGE") && o.texto.contains("FORGED BY"));
        // dano que não se reconhece continua como dúvida
        assert!(le(&["HATE BRANCH", "MIDNIGHT DIRK", "XQZWV DAMAGE: 14-23"]).campos.iter().any(|c| c.certeza == 0));
    }
    #[test]
    fn parecidos_nao_forcam() {
        let p = Parecidos::novo(["# to maximum Life", "# to maximum Mana", "#% increased Attack Speed"].iter().map(|s| (s.to_string(), "".into(), false)));
        assert_eq!(p.acha("+92 to rnaximurn Life", 0.8).unwrap().nome, "# to maximum Life");
        assert!(p.acha("Party chat: hello friends", 0.72).is_none());
        assert_eq!(preenche("Adds # to # Physical Damage", "Adds 13 to Physical"), None);
        assert_eq!(preenche("+# to maximum Life", "+92 to maximum Life").unwrap(), "+92 to maximum Life");
    }
    #[test]
    fn caixa_do_mouse() {
        let mut v: Vec<Linha> = ["Um nome", "Base longa aqui", "abc", "mais uma linha comprida", "fim"]
            .iter()
            .enumerate()
            .map(|(i, t)| l(t, 500.0, 100.0 + 22.0 * i as f32))
            .collect();
        v.extend(
            ["Outro", "Outra base qualquer", "xy", "outra linha comprida mesmo", "sim", "mais"]
                .iter()
                .enumerate()
                .map(|(i, t)| l(t, 1100.0, 100.0 + 22.0 * i as f32)),
        );
        v.push(l("Chat longe", 505.0, 900.0));
        assert_eq!(caixa(&v, Some((480.0, 150.0))).unwrap()[0].t, "Um nome");
        assert_eq!(caixa(&v, Some((1100.0, 150.0))).unwrap().len(), 6);
        assert_eq!(caixa(&v[..5], None).unwrap().len(), 5);
        // coluna alinhada à esquerda não é caixa
        let col: Vec<Linha> = (0..6).map(|i| Linha { x: 100.0, ..l(&"a".repeat(4 + 9 * i), 0.0, 100.0 + 22.0 * i as f32) }).collect();
        assert!(caixa(&col, None).is_none());
    }
    #[test]
    fn dicas_do_jogo_nao_partem_a_peca() {
        // "Alt Inspect" e "Shift Compare" tapam duas linhas; na banca, a peça termina com a moeda e a taxa
        let topo = ["Wrath Beak", "Greatsword", "Two Hand Sword", "Physical Damage: 234-549", "Requires: Level 73"];
        let resto = ["Adds 6 to 136 Lightning Damage", "Gain 68 Life per enemy killed", "153% increased Physical Damage", "25% increased Attack Speed", "Divi", "75.942"];
        let mut ls: Vec<Linha> = topo.iter().enumerate().map(|(i, t)| l(t, 500.0, 30.0 * i as f32)).collect();
        ls.extend(resto.iter().enumerate().map(|(i, t)| l(t, 500.0, 240.0 + 30.0 * i as f32)));
        let c = caixa(&ls, Some((500.0, 300.0))).unwrap();
        assert_eq!(c.len(), 11);
        let d = Dicionario::abre(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados")).unwrap();
        let i = item(&c, &d, crate::idioma::acha("en").unwrap());
        assert!(i.base && i.texto.to_lowercase().contains("greatsword") && !i.texto.contains("75.942") && !i.texto.contains("Divi"), "{}", i.texto);
    }
    #[test]
    fn magico_guarda_o_nome_inteiro() {
        let d = Dicionario::abre(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados")).unwrap();
        let mut c: Vec<Linha> = ["GREATSWORD OF IRE", "Two Hand Sword", "Physical Damage: 44-91", "Requires: Level 33", "+12 to Strength"].iter().enumerate().map(|(i, t)| l(t, 500.0, 100.0 + 30.0 * i as f32)).collect();
        c[0].cor = [136, 136, 255];
        let i = item(&c, &d, EN);
        assert!(i.base && i.texto.contains("Greatsword of Ire"), "{}", i.texto);
    }
    #[test]
    fn porcento_lido_como_96() {
        let f = |m: &str, l: &str| sem_porcento(m, l);
        assert_eq!(f("#% increased Duration", "5396 increased Duration").as_deref(), Some("53 increased Duration"));
        assert_eq!(
            f("Recupera #% de vida ao gastar # combos", "Recupera 796 de vida ao gastar 10 combos").as_deref(),
            Some("Recupera 7 de vida ao gastar 10 combos")
        );
        assert_eq!(f("#% increased Duration", "96% increased Duration"), None);
        assert_eq!(f("+# to maximum Life", "+196 to maximum Life"), None);
        assert_eq!(preenche("#% increased Duration", "53 increased Duration").as_deref(), Some("53% increased Duration"));
    }
    #[test]
    fn linha_que_sumiu_e_avisada() {
        let d = Dicionario::abre(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados")).unwrap();
        let ls = ["Doom Loop", "Amethyst Ring", "Requires: Level 40", "+85 to maximum Life", "+31% to Fire Resistance", "+18 to Strength"];
        let mut c: Vec<Linha> = ls.iter().enumerate().map(|(i, t)| l(t, 500.0, 100.0 + 30.0 * i as f32)).collect();
        let i = item(&c, &d, EN);
        assert!(i.base && i.campos.iter().all(|c| c.certeza == 3), "{:?}", i.campos);
        assert_eq!(corrige(&i.texto, &[]).lines().filter(|l| l.starts_with('+')).count(), 3);
        c.remove(4);
        assert_eq!(item(&c, &d, EN).campos.iter().filter(|c| c.certeza == 0).count(), 1);
    }
    #[test]
    fn palavra_trocada_e_duvida() {
        assert!(troca_palavra("+# ao nível de todas as habilidades de frio", "+2 ao nível de todas as habilidades de pro"));
        assert!(!troca_palavra("# to maximum Life", "+85 to maximttm Life"));
        assert_eq!(letra_sozinha("Adds S to 14"), "Adds 5 to 14");
    }
    #[test]
    fn ficha_ao_lado() {
        let mut v = vec![l("Fire Resistance", 200.0, 100.0), l("75%", 500.0, 101.0), l("Strength 212", 200.0, 130.0), l("Vida", 200.0, 160.0)];
        v.push(l("texto", 300.0, 160.0));
        let f = ficha(&v, &IDIOMAS[EN]);
        assert_eq!((f["FireResist"], f["Str"], f.len()), (75.0, 212.0, 2));
    }
    /// Posições e textos lidos do painel de verdade em 24/12/2026, com o jogo e a conversa ao lado.
    #[test]
    fn ficha_do_jogo() {
        let v: Vec<Linha> = [
            ("STRENGTH", 550.0, 173.0, 96.0), ("246", 713.0, 173.0, 42.0), ("SPIRIT", 712.0, 358.0, 62.0), ("100", 725.0, 388.0, 38.0), ("ARMOUR", 190.0, 502.0, 88.0), ("50%", 210.0, 530.0, 49.0),
            ("FIRE", 149.0, 640.0, 45.0), ("75% (88%)", 306.0, 639.0, 104.0), ("CHAOS", 527.0, 718.0, 66.0), ("69% (69%)", 682.0, 716.0, 107.0), ("Life", 54.0, 795.0, 58.0),
            ("MAXIMUM LIFE", 56.0, 837.0, 131.0), ("2209", 768.0, 840.0, 46.0), ("MAXIMUM ENERGY SHIELD", 57.0, 923.0, 227.0), ("38", 788.0, 924.0, 27.0),
            ("ENERGY SHIELD RECHARGE PER SECOND", 56.0, 949.0, 340.0), ("4.8", 784.0, 950.0, 31.0), ("Mana", 55.0, 1019.0, 85.0), ("[12:48] $Fulano: WTS 8 POINTS", 961.0, 1018.0, 833.0), ("3", 933.0, 1020.0, 12.0),
            ("MANA", 56.0, 1063.0, 59.0), ("497", 776.0, 1065.0, 38.0), ("Spirit", 2300.0, 1085.0, 69.0), ("0/100", 2418.0, 1087.0, 65.0),
        ]
        .map(|(t, x, y, w)| Linha { t: t.into(), x, y, w, h: 18.0, cor: [200; 3], conf: 1.0 })
        .into();
        let f = ficha(&v, &IDIOMAS[EN]);
        let certo = [("ChaosResist", 69.0), ("EnergyShield", 38.0), ("FireResist", 75.0), ("Life", 2209.0), ("Mana", 497.0), ("Spirit", 100.0), ("Str", 246.0)];
        assert_eq!(f, certo.map(|(k, v)| (k.to_string(), v)).into());
    }
    #[test]
    fn numero_pela_metade_nao_entra() {
        let d = Dicionario::abre(&std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../dados")).unwrap();
        let tela = |dps: &str| vec![l("Eviscerate", 200.0, 100.0), l("Level 20", 200.0, 124.0), l(dps, 420.0, 124.0)];
        assert_eq!(skills(&tela("DPS: 3.120"), &d, EN)[0].valores["dps"], 3120.0);
        assert_eq!(skills(&tela("DPS: 245,800"), &d, EN)[0].valores["dps"], 245800.0);
        assert!(!skills(&tela("DPS: 3.1"), &d, EN)[0].valores.contains_key("dps"));
        assert_eq!(skills(&tela("DPS: 3.1"), &d, EN)[0].valores["nivel"], 20.0);
    }
    #[test]
    fn cores() {
        assert_eq!(
            (raridade([255, 255, 119]), raridade([130, 130, 243]), raridade([174, 95, 36]), raridade([190, 190, 188])),
            ("Rare", "Magic", "Unique", "Normal")
        );
    }
}
