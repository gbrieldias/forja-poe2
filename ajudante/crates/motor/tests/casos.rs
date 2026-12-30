//! Testes com o Path of Building de verdade e builds reais. Cada grupo roda num processo, em paralelo.
use motor::servico::Servico;
use serde_json::{json, Value};
use std::{path::PathBuf, process::Command};

fn dados() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../dados")
}
struct T {
    s: Servico,
    cod: Value,
}
impl T {
    fn c(&mut self, op: &str, a: Value) -> Value {
        self.s.chama(op, &a).unwrap_or_else(|e| panic!("{op}: {e}"))
    }
    fn abre(&mut self, b: &str) -> Value {
        let c = self.cod[b].clone();
        self.c("abrir", json!({ "codigo": c }))
    }
    fn atual(&mut self, slot: &str) -> String {
        self.c("atual", json!({ "slot": slot }))["raw"].as_str().unwrap().to_string()
    }
    fn compara(&mut self, sk: &str, slot: &str, raw: &str) -> Value {
        self.c("comparar", json!({ "skill": sk, "raw": raw, "slots": [slot] }))
    }
}
fn dps(r: &Value) -> (f64, f64) {
    (r["antes"]["dps"].as_f64().unwrap(), r["op"][0]["novo"]["dps"].as_f64().unwrap())
}
/// A habilidade parou: desligada pelo Path of Building ou sem dano.
fn parou(r: &Value) -> bool {
    r["op"][0]["novo"]["desligada"].is_string() || dps(r).1 <= 0.0
}
fn ficha(r: &Value, k: &str) -> f64 {
    r["op"][0]["novo"]["ficha"][k].as_f64().unwrap()
}

const ARMA: &str = "Rarity: RARE\nTeste\nGreatsword\nItem Level: 80\nImplicits: 0\n";

/// 1, 2, 3, 7, 11, 15, 20: arma com mais pDPS pode perder, níveis de habilidade contam, peça igual dá zero
fn espada(t: &mut T) {
    let r = t.abre("b13");
    let sk = r["usar"].as_str().unwrap().to_string();
    assert_eq!(sk, "Eviscerate#1");
    assert!(r["skills"].as_array().unwrap().iter().filter(|s| s["dps"].as_f64().unwrap() > 0.0).count() > 1);
    let w = t.atual("Weapon 1");
    let r = t.compara(&sk, "Weapon 1", &w);
    let (a, n) = dps(&r);
    assert!((a - n).abs() < a * 1e-9, "peça igual mudou o DPS: {a} {n}");
    let base = r["item"]["base"].as_str().unwrap().to_string();
    let espada = |fis: u32, nv: u32| {
        format!("{}{fis}% increased Physical Damage\nAdds 30 to 50 Physical Damage\n+{nv} to Level of all Melee Skills", ARMA.replace("Greatsword", &base))
    };
    let (forte, nivel) = (t.compara(&sk, "Weapon 1", &espada(165, 0)), t.compara(&sk, "Weapon 1", &espada(150, 5)));
    let p = |r: &Value| r["item"]["arma"]["pdps"].as_f64().unwrap();
    println!("    pDPS {:.0} sem níveis -> {:.0} DPS | pDPS {:.0} com +5 -> {:.0} DPS", p(&forte), dps(&forte).1, p(&nivel), dps(&nivel).1);
    assert!(p(&forte) > p(&nivel) && dps(&forte).1 < dps(&nivel).1, "a de menor pDPS e mais níveis devia ganhar");
    let (cinco, tres) = (t.compara(&sk, "Weapon 1", &espada(150, 5)), t.compara(&sk, "Weapon 1", &espada(150, 3)));
    let nv = |r: &Value| r["op"][0]["novo"]["nivel"].as_f64().unwrap();
    assert_eq!(nv(&cinco) - nv(&tres), 2.0);
    assert!(dps(&cinco).1 > dps(&tres).1);
    // a simulação não muda a build
    assert_eq!(t.atual("Weapon 1"), w);
}

/// 4, 5, 6: atributos, resistência e habilidade que vem da peça
fn quebra(t: &mut T) {
    let r = t.abre("b13");
    let sk = r["usar"].as_str().unwrap().to_string();
    let vazio = |b: &str| format!("Rarity: RARE\nVazio\n{b}\nImplicits: 0\n");
    let (mut res, mut atr) = (false, false);
    for (slot, p) in r["pecas"].as_object().unwrap() {
        if slot.starts_with("Weapon") {
            continue;
        }
        let c = t.compara(&sk, slot, &vazio(p["base"].as_str().unwrap()));
        if ["Fire", "Cold", "Lightning"]
            .iter()
            .any(|e| ficha(&c, &format!("{e}Resist")) < 75.0 && ficha(&c, &format!("{e}Resist")) < c["antes"]["ficha"][format!("{e}Resist")].as_f64().unwrap())
        {
            res = true
        }
        if ["Str", "Dex", "Int"].iter().any(|e| ficha(&c, &format!("Req{e}")) > ficha(&c, e)) {
            atr = true
        }
    }
    assert!(res && atr, "nenhuma peça derrubou resistência ({res}) ou atributo ({atr})");
    // arma errada: arco no lugar da espada desliga a habilidade
    let c = t.compara(&sk, "Weapon 1", "Rarity: RARE\nX\nWarmonger Bow\nImplicits: 0\n");
    assert!(parou(&c), "{}", c["op"][0]["novo"]);
    // a espada desta build concede Impaling Blade; outra espada igual sem ela precisa avisar
    let base = r["pecas"]["Weapon 1"]["base"].as_str().unwrap().to_string();
    let c = t.compara(&sk, "Weapon 1", &vazio(&base));
    assert!(c["op"][0]["perde"].as_array().unwrap().iter().any(|x| x == "Impaling Blade"), "{}", c["op"][0]["perde"]);
    let c = t.compara("Impaling Blade#1", "Weapon 1", &vazio(&base));
    assert!(parou(&c), "a própria skill vem da peça que sai");
}

/// 8, 14, 17, 18: cenários, escolha manual, troca de personagem e cache
fn cenarios(t: &mut T) {
    let r = t.abre("b32");
    let d0 = r["conta"]["dps"].as_f64().unwrap();
    let r = t.c("cenario", json!({ "nome": "mapa" }));
    let mapa = r["conta"]["dps"].as_f64().unwrap();
    let r = t.c("cenario", json!({ "nome": "pinaculo" }));
    let pin = r["conta"]["dps"].as_f64().unwrap();
    println!("    Comet: build {d0:.0} mapa {mapa:.0} pináculo {pin:.0}");
    assert!(mapa > pin);
    let r = t.c(
        "cenario",
        json!({ "nome": "proprio", "proprio": { "enemyFireResist": 75, "enemyColdResist": 75, "enemyLightningResist": 75, "enemyArmour": 50000 } }),
    );
    assert!(r["conta"]["dps"].as_f64().unwrap() < mapa);
    let r = t.c("cenario", json!({ "nome": "build", "manual": "Spark#1" }));
    assert_eq!(r["usar"], "Spark#1");
    let r = t.c("cenario", json!({ "nome": "build" }));
    assert!((r["conta"]["dps"].as_f64().unwrap() - d0).abs() < 1e-6 * d0, "voltar ao cenário original devia dar o mesmo número");
    let r = t.abre("b27");
    assert_eq!(r["usar"], "Exsanguinate#1");
    let c = t.cod["b27"].clone();
    let r = t.c("abrir", json!({ "codigo": c, "manual": "Sunder#1" }));
    assert_eq!(r["usar"], "Exsanguinate#1");
    assert!(r["avisoSkill"].as_str().unwrap().contains("Sunder"));
}

/// 9, 10, 12, 13: dois conjuntos de armas, conversão, elemental e dano ao longo do tempo; vestir = simular
fn vestir(t: &mut T) {
    for b in ["b00", "b29", "b32", "b03"] {
        let r = t.abre(b);
        let sk = r["usar"].as_str().unwrap().to_string();
        let soma: f64 = r["conta"]["tipos"].as_object().unwrap().values().map(|v| v.as_f64().unwrap()).sum();
        assert!(soma > 0.0 || r["conta"]["of"]["TotalDotDPS"].as_f64().unwrap() > 0.0, "{b}");
        let novo = t.atual("Gloves") + "\n+100 to maximum Life\nAdds 10 to 20 Physical Damage to Attacks";
        let c = t.compara(&sk, "Gloves", &novo);
        let r = t.c("vestir", json!({ "slot": "Gloves", "raw": novo, "manual": sk }));
        let (a, n) = (r["conta"]["dps"].as_f64().unwrap(), dps(&c).1);
        println!("    {b} {sk}: simulado {n:.1}, vestido {a:.1}");
        assert!((a - n).abs() <= n * 1e-9, "{b}: simular e vestir deram diferente");
        assert!((r["conta"]["ficha"]["Life"].as_f64().unwrap() - ficha(&c, "Life")).abs() < 1e-6);
    }
}

/// 16 e análise de atributos: build incompleta, rendimento, passos e pesquisa
fn atributos(t: &mut T) {
    let r = t.abre("b13");
    let sk = r["usar"].as_str().unwrap().to_string();
    let q = t.c("rende", json!({ "skill": sk, "slot": "Gloves", "nivel": 75 }));
    let l = q["l"].as_array().unwrap();
    let base = q["antes"]["dps"].as_f64().unwrap();
    let sobe = l.iter().filter(|x| x["muda"]["dps"].as_f64().is_some_and(|d| d > base * 1.005)).count();
    println!("    luvas: {} atributos, {sobe} sobem o dano", l.len());
    assert!(l.len() > 8 && sobe > 0);
    // quem não mexe em dano mexe em defesa, e isso também aparece
    assert!(l.iter().any(|x| x["muda"]["dps"].is_null() && x["muda"]["ficha"]["TotalEHP"].is_number()));
    // o mesmo em cima de outra peça, só com sufixos
    let nova = "Rarity: RARE\nX\nStocky Mitts\nItem Level: 80\nImplicits: 0\n+50 to maximum Life";
    let q = t.c("rende", json!({ "skill": sk, "slot": "Gloves", "nivel": 80, "raw": nova, "tipo": "Suffix" }));
    assert!(q["l"].as_array().unwrap().iter().all(|x| x["tipo"] == "Suffix"));
    // o atributo fixo da base, lido na foto como os outros, não ocupa lugar de sufixo; e a mágica diz quanto cabe virando rara
    let foto = "Item Class: ?\nRarity: Magic\nGreatsword of Ire\n--------\nPhysical Damage: 81-190\n--------\nItem Level: 0\n--------\n25% increased Melee Strike Range with this weapon\n+11% to Critical Damage Bonus";
    let m = t.c("ler", json!({ "texto": foto }));
    let m = t.c("craft", json!({ "raw": m["raw"] }));
    assert!(m["incertas"] == 0 && m["usados"]["Suffix"] == 1 && m["usados"]["Prefix"] == 0 && m["rara"] == 3 && m["limite"]["Suffix"] == 1, "{m}");
    let c = t.c("craft", json!({ "raw": nova }));
    assert_eq!((&c["limite"]["Prefix"], &c["usados"]["Prefix"], &c["usados"]["Suffix"]), (&json!(3), &json!(1), &json!(0)), "{c}");
    let a = r["conta"]["dps"].as_f64().unwrap();
    let p = t.c("passos", json!({ "skill": sk, "passos": ["+1 to Level of all Skills", "10% increased Physical Damage", "+50 to maximum Life"] }));
    let acha = |s: &str| p["l"].as_array().unwrap().iter().find(|x| x["t"].as_str().unwrap().contains(s)).unwrap()["muda"].clone();
    assert!(acha("Level of all Skills")["dps"].as_f64().unwrap() > a && acha("increased Physical")["dps"].as_f64().unwrap() > a);
    assert!(acha("maximum Life")["ficha"]["Life"].is_number());
    // a medição devolve a build ao que era
    let r = t.c("cenario", json!({ "nome": "build" }));
    assert!((r["conta"]["dps"].as_f64().unwrap() - a).abs() < 1e-6 * a);
    let w = t.atual("Gloves");
    assert!(!t.c("linhas", json!({ "skill": sk, "slot": "Gloves", "item": w }))["l"].as_array().unwrap().is_empty());
    // sem habilidades nem peças: não quebra e não inventa skill
    let xml = "<PathOfBuilding2><Build level=\"1\" className=\"Ranger\" targetVersion=\"0_1\" mainSocketGroup=\"1\"/><Skills/><Items/></PathOfBuilding2>";
    let r = t.c("abrir", json!({ "codigo": codifica(xml) }));
    assert!(r["usar"].is_null(), "{}", r["usar"]);
    assert!(t.s.chama("comparar", &json!({ "texto": "senha: 123", "skill": "x" })).is_err());
}
fn codifica(x: &str) -> String {
    use {base64::Engine, std::io::Write};
    let mut e = flate2::write::ZlibEncoder::new(vec![], flate2::Compression::fast());
    e.write_all(x.as_bytes()).unwrap();
    base64::engine::general_purpose::URL_SAFE.encode(e.finish().unwrap())
}

/// 6: luvas que permitem escudo com arma de duas mãos; sem elas o escudo cai e a habilidade para
fn permissao(t: &mut T) {
    let r = t.abre("b12");
    let sk = r["usar"].as_str().unwrap().to_string();
    let luva = "Rarity: RARE\nX\nStocky Mitts\nImplicits: 0\n+2 to Level of all Melee Skills";
    let c = t.compara(&sk, "Gloves", luva);
    let o = &c["op"][0];
    assert!(parou(&c), "{}", o["novo"]);
    assert_eq!(o["novo"]["cai"], "Demon Bulwark");
    // mantendo a permissão, o escudo fica
    let c = t.compara(&sk, "Gloves", &format!("{luva}\nGiant's Blood"));
    assert!(c["op"][0]["novo"]["cai"].is_null());
}

/// Skills sem DPS próprio: dano contínuo é DPS, dano por uso não é chamado de DPS
fn modos(t: &mut T) {
    let r = t.abre("b07");
    let (c, sk) = (&r["conta"], r["usar"].as_str().unwrap().to_string());
    assert_eq!((sk.as_str(), c["modo"].as_str().unwrap()), ("Radiance#1", "dps"));
    assert_eq!(c["dps"], c["of"]["TotalDotDPS"]);
    println!("    Radiance: {:.0} de DPS contínuo; o original mostrava {:.0}", c["dps"].as_f64().unwrap(), c["bruto"].as_f64().unwrap());
    let r = t.abre("b10");
    assert_eq!((r["usar"].as_str().unwrap(), r["conta"]["modo"].as_str().unwrap()), ("Sunder#1", "uso"));
    // Espírito que já faltava não condena a peça
    let c = t.compara("Sunder#1", "Gloves", "Rarity: RARE\nX\nStocky Mitts\nImplicits: 0\n+10 to maximum Life");
    let e = |v: &Value| v["ficha"]["SpiritUnreserved"].as_f64().unwrap();
    assert!(!(e(&c["antes"]) >= 0.0 && e(&c["op"][0]["novo"]) < 0.0), "{}", e(&c["antes"]));
}

/// Skills lidas da tela: o nível mostrado vira o efetivo, o resto da build não muda, e desfazer volta ao original
fn leitura(t: &mut T) {
    let cod = t.cod["b13"].clone();
    let r = t.abre("b13");
    let acha = |r: &Value, k: &str| r["skills"].as_array().unwrap().iter().find(|s| s["gema"] == k).cloned();
    let s0 = acha(&r, "Eviscerate").unwrap();
    let (nv, d0) = (s0["nivel"].as_f64().unwrap(), s0["dps"].as_f64().unwrap());
    let igual = t.c("abrir", json!({ "codigo": cod, "skills": [{ "en": "Eviscerate", "nivel": nv }] }));
    assert!((acha(&igual, "Eviscerate").unwrap()["dps"].as_f64().unwrap() - d0).abs() < d0 * 1e-9, "ler o mesmo nível mudou o dano");
    assert!(igual["notas"].as_array().is_none_or(|x| x.is_empty()), "{}", igual["notas"]);
    let menos = t.c("abrir", json!({ "codigo": cod, "skills": [{ "en": "Eviscerate", "nivel": nv - 3.0 }] }));
    let m = acha(&menos, "Eviscerate").unwrap();
    println!("    Eviscerate {nv} -> {} de DPS {d0:.0} -> {:.0}", m["nivel"], m["dps"].as_f64().unwrap());
    assert_eq!(m["nivel"].as_f64().unwrap(), nv - 3.0);
    let base = menos["bases"]["Eviscerate"].as_f64().unwrap();
    let salvo = t.c("abrir", json!({ "codigo": cod, "skills": [{ "en": "Eviscerate", "nivel": nv - 3.0, "base": base }] }));
    assert_eq!(acha(&salvo, "Eviscerate").unwrap()["dps"], m["dps"]);
    assert!(m["dps"].as_f64().unwrap() < d0);
    // valor impossível é avisado, skill desconhecida também
    let ruim = t.c("abrir", json!({ "codigo": cod, "skills": [{ "en": "Eviscerate", "nivel": 90 }, { "en": "Isso Não Existe" }] }));
    assert_eq!(ruim["notas"].as_array().unwrap().len(), 2, "{}", ruim["notas"]);
    let nova = t.c("abrir", json!({ "codigo": cod, "skills": [{ "en": "Whirling Slash", "nivel": 10, "suportes": ["Momentum"] }], "nivel": 80 }));
    assert!(acha(&nova, "Whirling Slash").is_some());
    assert_eq!(nova["nivel"], 80);
    let volta = t.abre("b13");
    assert!((acha(&volta, "Eviscerate").unwrap()["dps"].as_f64().unwrap() - d0).abs() < d0 * 1e-9);
}

/// Build do zero: só a classe, depois peças e habilidades lidas
fn do_zero(t: &mut T) {
    let c = t.c("classes", json!({}));
    let l = c.as_array().unwrap();
    println!("    {} ascensões: {}", l.len(), l.iter().map(|x| x["asc"].as_str().unwrap()).collect::<Vec<_>>().join(", "));
    assert!(l.len() > 10 && l.iter().any(|x| x["asc"] == "Deadeye" && x["classe"] == "Ranger"));
    let m = t.c("montar", json!({ "classe": "Ranger", "ascendencia": "Deadeye", "fase": {} }));
    let r = t.c(
        "abrir",
        json!({ "codigo": m["codigo"], "nivel": 60, "skills": [{ "en": "Ice Shot", "nivel": 12 }], "pecas": { "Weapon 1": "Rarity: RARE\nX\nWarmonger Bow\nImplicits: 0\nAdds 20 to 40 Physical Damage" } }),
    );
    assert_eq!((r["asc"].as_str(), r["nivel"].as_f64()), (Some("Deadeye"), Some(60.0)));
    println!("    do zero: {} com {:.0} de DPS, notas {}", r["usar"], r["conta"]["dps"].as_f64().unwrap_or(0.0), r["notas"]);
    assert!(r["conta"]["dps"].as_f64().unwrap() > 0.0);
}

/// A habilidade que a peça concede sai com ela e entra com a nova, no nível da nova: simular dá o mesmo que vestir
fn concede(t: &mut T) {
    for (b, slot, dada) in [("b32", "Weapon 1 Swap", "Sigil of Power"), ("b12", "Belt", "Purity of Fire"), ("b03", "Body Armour", "Purity of Fire")] {
        for nivel in [0, 11] {
            let r = t.abre(b);
            let sk = r["usar"].as_str().unwrap().to_string();
            let linha = if nivel > 0 { format!("1\nGrants Skill: Level {nivel} {dada}") } else { "0".into() };
            let c = t.compara(&sk, slot, &format!("Rarity: RARE\nTeste\n{}\nImplicits: {linha}\n+30 to maximum Life", r["pecas"][slot]["base"].as_str().unwrap()));
            assert!((dps(&c).0 - r["conta"]["dps"].as_f64().unwrap()).abs() < 1e-6, "{b}: a simulação mexeu na build");
            let v = t.c("vestir", json!({ "slot": slot, "raw": c["raw"], "manual": sk }));
            let (a, s) = (v["conta"]["dps"].as_f64().unwrap(), dps(&c).1);
            assert!((a - s).abs() <= s * 1e-6, "{b} {slot} nível {nivel}: simulado {s} vestido {a}");
            for k in ["TotalEHP", "SpiritUnreserved", "FireResist"] {
                let (a, s) = (v["conta"]["ficha"][k].as_f64().unwrap(), ficha(&c, k));
                assert!((a - s).abs() <= s.abs().max(1.0) * 1e-6, "{b} {slot} nível {nivel} {k}: simulado {s} vestido {a}");
            }
        }
    }
}

/// Carga e Rage: pedir "o máximo" e voltar atrás devolve o número de antes
fn combate(t: &mut T) {
    let r = t.abre("b13");
    let (sk, d0) = (r["usar"].clone(), r["conta"]["dps"].as_f64().unwrap());
    let mut vale = |c: Value| t.c("cenario", json!({ "nome": "build", "proprio": {}, "combate": c, "manual": sk }))["conta"]["dps"].as_f64().unwrap();
    let cheia = vale(json!({ "rage": 999 }));
    assert!(cheia >= d0);
    assert!((vale(json!({})) - d0).abs() < 1e-6);
    vale(json!({ "power": 99, "frenzy": 99, "endurance": 99 }));
    assert!((vale(json!({})) - d0).abs() < 1e-6);
}

/// Em cada espaço de cada build: simular uma peça vazia dá o mesmo que vestir de verdade
/// Estimativa da Forja: o Decay no Herald of Chayula, o tornado e o bônus do Archon of Chayula.
fn chayula(t: &mut T) {
    let r = t.abre("b43");
    let usar = r["usar"].clone();
    let sk = |r: &Value, id: &str| r["skills"].as_array().unwrap().iter().find(|s| s["id"] == id).unwrap().clone();
    let (herald, archon) = ("Herald of Chayula#1", "Archon of Chayula#1");
    let com = |t: &mut T, m: &str, acertos: u32, ativo: u32| t.c("cenario", json!({ "nome": "build", "manual": m, "combate": { "acertos": acertos, "archon": ativo } }));
    let d = |r: &Value| r["conta"]["dps"].as_f64().unwrap();
    // sem escolha, dez acertos; e o Decay por acerto é o do nível da gema (21: 121)
    let e = t.c("resumo", json!({ "manual": herald }))["conta"].clone();
    assert_eq!((e["estimativa"]["decay"].as_f64(), e["nivel"].as_f64(), e["modo"].as_str()), (Some(1210.0), Some(21.0), Some("uso")));
    let (zero, cinco, dez) = (com(t, herald, 0, 0), com(t, herald, 5, 0), com(t, herald, 10, 0));
    assert_eq!(d(&dez), e["dps"].as_f64().unwrap());
    // o dano cresce em linha reta com o Decay, e a tela do jogo acompanha
    assert!(d(&cinco) > d(&zero) * 2.0 && ((d(&dez) - d(&zero)) / (d(&cinco) - d(&zero)) - 2.0).abs() < 0.01, "{} {} {}", d(&zero), d(&cinco), d(&dez));
    assert!(dez["conta"]["jogo"]["dps"].as_f64().unwrap() > zero["conta"]["jogo"]["dps"].as_f64().unwrap() * 2.0);
    // o tornado acerta a cada 0,2 s, e o bônus do Archon já está nele com a opção desligada
    let (off, on) = (com(t, archon, 10, 0), com(t, archon, 10, 1));
    let (total, golpe) = (d(&off), off["conta"]["of"]["AverageDamage"].as_f64().unwrap());
    assert!((total / golpe - 5.0).abs() < 0.01 && d(&on) == total && off["conta"]["estimativa"]["mais"] == 20.0, "{total} {golpe}");
    // ativo, ele vale para as outras; o frio não muda
    let p = usar.as_str().unwrap();
    let (off, on) = (com(t, p, 10, 0), com(t, p, 10, 1));
    let tipo = |r: &Value, k: &str| r["conta"]["tipos"][k].as_f64().unwrap();
    assert!((tipo(&on, "Chaos") / tipo(&off, "Chaos") - 1.2).abs() < 0.001 && tipo(&on, "Cold") == tipo(&off, "Cold"));
    assert!(off["conta"]["estimativa"].is_null() && on["conta"]["estimativa"]["tipo"] == "archon");
    // a estimativa não toma o lugar da habilidade principal
    let r = t.c("cenario", json!({ "nome": "build", "combate": { "archon": 1 } }));
    assert_eq!(r["usar"], usar);
    assert!(sk(&r, herald)["estimativa"] == true && sk(&r, archon)["dps"].as_f64().unwrap() > 0.0);
    // suporte trocado no Herald muda a explosão
    let r = t.c("trocaSuportes", json!({ "alvo": herald, "skill": herald, "suportes": [] }));
    assert!(r["novo"]["dps"].as_f64().unwrap() < r["antes"]["dps"].as_f64().unwrap());
    // peça comparada com ela mesma não muda nada
    let w = t.atual("Weapon 1");
    let (a, b) = dps(&t.compara(herald, "Weapon 1", &w));
    assert!((a - b).abs() < a * 1e-9, "{a} {b}");
}

/// O Engulf in Darkness explode quando o efeito é consumido: o número é o de uma explosão, a média das duas mãos, e não por segundo.
fn engulf(t: &mut T) {
    t.abre("b43");
    let raw = "Rarity: RARE\nX\nSpectral Kris\nItem Level: 80\nImplicits: 0\nGrants Skill: Level 18 Grasp of Darkness\nTrigger Engulf In Darkness on Hit with Chaos Skills\nAdds 40 to 60 Physical Damage";
    let r = t.c("vestir", json!({ "slot": "Weapon 1", "raw": raw }));
    let id = r["skills"].as_array().unwrap().iter().find(|s| s["gema"] == "Engulf in Darkness").unwrap()["id"].clone();
    let c = t.c("resumo", json!({ "manual": id }))["conta"].clone();
    let f = |v: &Value| v.as_f64().unwrap();
    assert_eq!(c["modo"], "uso");
    assert!(f(&c["of"]["Speed"]) > 1.0 && (f(&c["dps"]) / f(&c["of"]["AverageDamage"]) - 1.0).abs() < 0.001, "{c}");
    assert!((f(&c["jogo"]["dps"]) / f(&c["jogo"]["medio"]) - 1.0).abs() < 0.001, "{}", c["jogo"]);
    // com duas armas, só a que tem o suffix conta, em qualquer mão; com o suffix nas duas, vale a média
    let mut mede = |um: bool, dois: bool| {
        for (slot, tem, dano) in [("Weapon 1", um, "80 to 120"), ("Weapon 2", dois, "10 to 20")] {
            let linha = if tem { "Grants Skill: Level 18 Grasp of Darkness\nTrigger Engulf In Darkness on Hit with Chaos Skills\n" } else { "" };
            t.c("vestir", json!({ "slot": slot, "raw": format!("Rarity: RARE\n{slot}\nSpectral Kris\nItem Level: 80\nImplicits: 0\n{linha}Adds {dano} Physical Damage") }));
        }
        let r = t.c("resumo", json!({}));
        let id = r["skills"].as_array().unwrap().iter().find(|s| s["gema"] == "Engulf in Darkness").unwrap()["id"].clone();
        let c = t.c("resumo", json!({ "manual": id }))["conta"].clone();
        assert!(f(&c["dps"]) > 0.0 && f(&c["jogo"]["dps"]) > 0.0, "{c}");
        (f(&c["dps"]), f(&c["jogo"]["dps"]), c["soArma"].as_str().unwrap_or("").to_string())
    };
    let (a, b, media) = (mede(true, false), mede(false, true), mede(true, true));
    assert_eq!((a.2.as_str(), b.2.as_str(), media.2.as_str()), ("Weapon 1", "Weapon 2", ""));
    assert!(a.0 > b.0 && a.1 > b.1, "{a:?} {b:?}");
    assert!(((a.0 + b.0) / 2.0 / media.0 - 1.0).abs() < 0.02 && ((a.1 + b.1) / 2.0 / media.1 - 1.0).abs() < 0.02, "{a:?} {b:?} {media:?}");
}

/// O número do painel do jogo: por uso onde o jogo mostra assim, sem a velocidade do Crescendo e sem o Ambush, que segue no DPS da Forja.
fn painel(t: &mut T) {
    let acha = |r: &Value, g: &str| r["skills"].as_array().unwrap().iter().find(|s| s["gema"] == g).unwrap().clone();
    let r = t.abre("b43");
    let f = |v: &Value| v.as_f64().unwrap();
    let (sh, sa) = (acha(&r, "Shroud"), acha(&r, "Shadow Assault"));
    assert!(sh["painelUso"] == true && f(&sh["painel"]) > f(&sh["jogo"]) * 2.0, "{sh}");
    assert!(sa["painelUso"].is_null() && f(&sa["painel"]) < f(&sa["jogo"]) * 0.95, "{sa}");
    let c = t.c("resumo", json!({ "manual": sh["id"] }))["conta"]["jogo"].clone();
    assert!((f(&c["painel"]) / f(&c["medio"]) - 1.0).abs() < 1e-6, "{c}");
    // golpe, velocidade e crítico do painel acompanham o número dele, e não o de Ambush
    let era = t.c("resumo", json!({ "manual": sa["id"] }))["conta"]["jogo"]["noPainel"].clone();
    let a = t.c("cenario", json!({ "nome": "build", "combate": { "ambush": 1 } }));
    for (g, era) in [("Shroud", &sh), ("Shadow Assault", &sa)] {
        let x = acha(&a, g);
        assert!(f(&x["jogo"]) > f(&era["jogo"]) * 1.3, "o Ambush não entrou no DPS da Forja: {x}");
        assert!((f(&x["painel"]) / f(&era["painel"]) - 1.0).abs() < 1e-6, "o Ambush entrou no painel: {x} {era}");
    }
    let com = t.c("resumo", json!({ "manual": sa["id"] }))["conta"]["jogo"].clone();
    for k in ["medio", "velocidade", "critico", "multi"] {
        assert!((f(&com["noPainel"][k]) / f(&era[k]) - 1.0).abs() < 1e-6, "{k} com o Ambush: {com} {era}");
    }
    assert!(f(&com["medio"]) > f(&com["noPainel"]["medio"]) * 1.2, "{com}");
    let de_novo = t.c("cenario", json!({ "nome": "build", "combate": {} }));
    assert!((f(&acha(&de_novo, "Shadow Assault")["jogo"]) / f(&sa["jogo"]) - 1.0).abs() < 1e-9);
    // "damage with Shades" vale para o golpe que a Shade dá, e não para o seu
    let linha = "100% increased damage with Shades";
    let raw = format!("{}\n{linha}", t.atual("Weapon 1"));
    let r = t.compara(sa["id"].as_str().unwrap(), "Weapon 1", &raw);
    assert!((dps(&r).1 / dps(&r).0 - 1.0).abs() < 1e-9, "{:?}", dps(&r));
    let r = t.c("vestir", json!({ "slot": "Weapon 1", "raw": raw }));
    assert!(!r["fora"].as_array().unwrap().iter().any(|x| x["t"].as_str().unwrap().contains("damage with Shades")), "{}", r["fora"]);
}
/// Ambush ligado na conta: o golpe, o Corrupted Blood da arma e as linhas que o Path of Building não lê. Desligar volta tudo.
fn ambush(t: &mut T) {
    let r = t.abre("b13");
    let sk = r["usar"].as_str().unwrap().to_string();
    let antes = r["conta"]["dps"].as_f64().unwrap();
    assert!(r["conta"]["ambush"].is_null());
    // Eviscerate com duas armas: o Path of Building soma os dois golpes, e a tela do jogo mostra a média vezes a velocidade
    let j = &r["conta"]["jogo"];
    let tela = j["medio"].as_f64().unwrap() * j["velocidade"].as_f64().unwrap();
    assert!((j["dps"].as_f64().unwrap() / tela - 1.0).abs() < 0.01, "{j}");
    assert!((r["conta"]["of"]["TotalDPS"].as_f64().unwrap() / (r["conta"]["of"]["AverageDamage"].as_f64().unwrap() * r["conta"]["of"]["Speed"].as_f64().unwrap()) - 2.0).abs() < 0.01);
    let w = t.atual("Weapon 1");
    let base = t.compara(&sk, "Weapon 1", &w)["item"]["base"].as_str().unwrap().to_string();
    let arma = |m: &str| format!("{}150% increased Physical Damage\nAdds 30 to 50 Physical Damage{m}", ARMA.replace("Greatsword", &base));
    t.c("cenario", json!({ "nome": "build", "combate": { "ambush": 1 } }));
    let conta = |r: &Value, k: &str| r["op"][0]["novo"]["ambush"][k].as_f64().unwrap();
    let (sem, com) = (t.compara(&sk, "Weapon 1", &arma("")), t.compara(&sk, "Weapon 1", &arma("\nAmbushing Hits with this Weapon inflict Corrupted Blood on Hit equal to 30% of Damage dealt")));
    assert!(conta(&sem, "golpe") > 0.0 && conta(&sem, "sangue") == 0.0);
    // esta build usa duas armas: a linha "with this Weapon" vale só para a parte do golpe que sai dela
    let parte = conta(&com, "sangue") / conta(&com, "golpe");
    assert!(parte > 0.05 && parte < 0.3, "{parte}");
    let todas = t.compara(&sk, "Weapon 1", &arma("\nAmbushing Hits inflict Corrupted Blood equal to 30% of Damage dealt"));
    assert!((conta(&todas, "sangue") / conta(&todas, "golpe") - 0.3).abs() < 1e-6);
    // 30 de Darkness: 2% mais dano por ponto; dano aumentado com Ambush também conta
    let mais = t.compara(&sk, "Weapon 1", &arma("\n60% increased Damage with Ambushing Skills\n+10 to Maximum Darkness"));
    assert!(conta(&mais, "golpe") > conta(&sem, "golpe") * 1.12, "Darkness e dano com Ambush não entraram");
    // um atributo por vez: o que a lista diz é o mesmo que a peça inteira daria, e só vem a pedido
    let pede = |t: &mut T, ambush: bool| t.c("rende", json!({ "skill": sk, "slot": "Weapon 1", "nivel": 80, "ambush": ambush }));
    let r = pede(t, true);
    let tinha = r["antes"]["ambush"]["total"].as_f64().unwrap();
    let x = r["l"].as_array().unwrap().iter().filter(|x| x["muda"]["ambush"]["total"].as_f64().unwrap() > tinha * 1.01).max_by(|a, b| a["muda"]["ambush"]["total"].as_f64().unwrap().total_cmp(&b["muda"]["ambush"]["total"].as_f64().unwrap())).unwrap();
    let arma = t.atual("Weapon 1");
    let inteira = t.compara(&sk, "Weapon 1", &format!("{}\n{}", arma, x["t"].as_str().unwrap().replace(" / ", "\n")));
    assert!((conta(&inteira, "total") / x["muda"]["ambush"]["total"].as_f64().unwrap() - 1.0).abs() < 1e-6, "{x}");
    assert!(pede(t, false)["l"][0]["muda"]["ambush"].is_null());
    let r = t.c("cenario", json!({ "nome": "build", "combate": { "ambush": 1, "darkness": 0 } }));
    let zero = r["conta"]["ambush"]["golpe"].as_f64().unwrap();
    let r = t.c("cenario", json!({ "nome": "build", "combate": { "ambush": 1 } }));
    // o Path of Building arredonda os multiplicadores, então não dá 1,6 exato
    let cheia = r["conta"]["ambush"]["golpe"].as_f64().unwrap();
    assert!((cheia / zero - 1.6).abs() < 0.01, "{cheia} {zero} {}", r["estados"]);
    let r = t.c("cenario", json!({ "nome": "build", "combate": {} }));
    assert!((r["conta"]["dps"].as_f64().unwrap() - antes).abs() < antes * 1e-9 && r["conta"]["ambush"].is_null());
}
/// Cada efeito de Ambush que a Forja acrescenta muda o golpe na medida certa, e não faz nada fora do Ambush.
fn ambush_efeitos(t: &mut T) {
    let r = t.abre("b13");
    let sk = r["usar"].as_str().unwrap().to_string();
    let w = t.atual("Weapon 1");
    let base = t.compara(&sk, "Weapon 1", &w)["item"]["base"].as_str().unwrap().to_string();
    let arma = |m: &str| format!("{}150% increased Physical Damage\nAdds 30 to 50 Physical Damage\n{m}", ARMA.replace("Greatsword", &base));
    const L: [&str; 9] = [
        "100% increased Critical Hit chance with Ambushing Skills",
        "+20% to Critical Hit chance with Ambushing Skills",
        "50% increased Critical Damage Bonus with Ambushing Skills",
        "Damage of Ambushing Hits with this weapon is Lucky",
        "Skills that consume Darkness count as consuming 50% increased amount of Darkness",
        "Skills that consume Darkness count as consuming 50% reduced amount of Darkness",
        "Ambushing Strikes are Lunaris Boosted",
        "Ambushing Hits with this weapon inflict Bleeding",
        "Ambushing Hits inflict Poison",
    ];
    // desligado: nenhuma linha muda nada
    let n = |r: &Value, k: &str| r["op"][0]["novo"]["of"][k].as_f64().unwrap_or(0.0);
    let fora = t.compara(&sk, "Weapon 1", &arma("+1 to maximum Life"));
    for l in L {
        let r = t.compara(&sk, "Weapon 1", &arma(l));
        assert!((n(&r, "AverageDamage") / n(&fora, "AverageDamage") - 1.0).abs() < 1e-9, "sem Ambush, mudou: {l}");
    }
    t.c("cenario", json!({ "nome": "build", "combate": { "ambush": 1 } }));
    let golpe = |r: &Value| r["op"][0]["novo"]["ambush"]["golpe"].as_f64().unwrap();
    let sem = t.compara(&sk, "Weapon 1", &arma("+1 to maximum Life"));
    let mut razao = |l: &str| {
        let r = t.compara(&sk, "Weapon 1", &arma(l));
        (golpe(&r) / golpe(&sem), n(&r, "CritChance") - n(&sem, "CritChance"), n(&r, "BleedDPS") - n(&sem, "BleedDPS"), n(&r, "PoisonDPS") - n(&sem, "PoisonDPS"))
    };
    let r: Vec<_> = L.iter().map(|l| razao(l)).collect();
    for (l, r) in L.iter().zip(&r) {
        println!("    {:.4} crítico {:+.2} sangra {:+.0} veneno {:+.0}  {l}", r.0, r.1, r.2, r.3);
    }
    assert!(r[0].0 > 1.0 && r[0].1 > 0.0 && (r[1].1 - 20.0).abs() < 5.0 && r[1].0 > r[0].0 && r[2].0 > 1.0);
    // Lucky de uma arma só: melhora, e menos que a mesma linha valendo para as duas mãos. Nesta build o físico já é Lucky, então quem muda é o Chaos
    let mut larga = |l: &str| golpe(&t.compara(&sk, "Weapon 1", &arma(l).replace("30 to 50", "1 to 1000")));
    let (nada, uma, duas) = (larga("+1 to maximum Life"), larga(L[3]), larga("Chaos Damage with Hits is Lucky"));
    println!("    Lucky: uma arma {:.4}, as duas {:.4}", uma / nada, duas / nada);
    assert!(uma > nada * 1.005 && duas > uma * 1.0005, "{nada} {uma} {duas}");
    // 30 de Darkness: 1,6 vira 1,9 ou 1,3
    assert!((r[4].0 - 1.9 / 1.6).abs() < 0.01 && (r[5].0 - 1.3 / 1.6).abs() < 0.01, "{} {}", r[4].0, r[5].0);
    assert!(r[7].2 > 0.0 && r[8].3 > 0.0);
}
/// Joia de raio com atributo de Ambush: a linha de dentro passa por outro leitor do Path of Building.
fn ambush_joia(t: &mut T) {
    let r = t.abre("b35");
    let sk = r["usar"].as_str().unwrap().to_string();
    t.c("cenario", json!({ "nome": "build", "combate": { "ambush": 1 } }));
    let joia = |l: &str| format!("Rarity: RARE\nX\nTime-Lost Emerald\nRadius: Large\nImplicits: 0\n{l}");
    let mut subiu = 0;
    for no in ["22613", "25809", "32671", "42747"] {
        let slot = format!("Jewel {no}");
        let mut golpe = |l: &str| t.compara(&sk, &slot, &joia(l))["op"][0]["novo"]["ambush"]["golpe"].as_f64().unwrap();
        let (nada, com) = (golpe("Small Passive Skills in Radius also grant 1% increased Light Radius"), golpe("Small Passive Skills in Radius also grant 20% increased Damage with Ambushing Skills"));
        println!("    {slot}: {:.4}", com / nada);
        assert!(com >= nada);
        subiu += (com > nada * 1.01) as i32;
    }
    assert!(subiu > 0);
}
/// Gemas e passiva que mexem no Ambush: Grim Bargain, Dark Torture e Weapon Mastery: Malice.
fn ambush_gemas(t: &mut T) {
    let xml = nucleo::codigo::decodifica(t.cod["b43"].as_str().unwrap()).unwrap();
    // quanto vale cada ponto de Darkness, tirado de duas contas: sem gastar nada e gastando 20
    let mut peso = |x: &str| {
        t.c("abrir", json!({ "codigo": codifica(x) }));
        let mut g = |d: i32| t.c("cenario", json!({ "nome": "build", "manual": "Shadow Assault#1", "combate": { "ambush": 1, "darkness": d } }))["conta"]["ambush"].clone();
        let (zero, vinte) = (g(0), g(20));
        ((vinte["golpe"].as_f64().unwrap() / zero["golpe"].as_f64().unwrap() - 1.0) / 0.4, vinte["sangue"].as_f64().unwrap() / vinte["golpe"].as_f64().unwrap())
    };
    let grim = xml.find("gemId=\"Metadata/Items/Gems/SkillGemGrimBargain\"").unwrap();
    let liga = xml[..grim].rfind("enabled=\"true\"").unwrap();
    let sem = format!("{}enabled=\"false\"{}", &xml[..liga], &xml[liga + 14..]);
    let torture = sem.replace("skillId=\"ShadowAssaultPlayer\"", "@").split('@').map(String::from).collect::<Vec<_>>();
    assert_eq!(torture.len(), 2, "uma Shadow Assault só");
    let fim = torture[1].find("/>").unwrap() + 2;
    let com_torture = format!(
        "{}skillId=\"ShadowAssaultPlayer\"{}<Gem enabled=\"true\" enableGlobal1=\"true\" enableGlobal2=\"true\" count=\"1\" level=\"1\" quality=\"0\" nameSpec=\"Dark Torture\" skillId=\"SupportDarkTorturePlayer\"/>{}",
        torture[0],
        &torture[1][..fim],
        &torture[1][fim..]
    );
    let malice = sem.replacen("nodes=\"", "nodes=\"8478,", 1);
    let (a, b, c, d) = (peso(&sem), peso(&xml), peso(&com_torture), peso(&malice));
    println!("    peso do ponto: sozinho {:.3}, Grim Bargain {:.3}, Dark Torture {:.3}; sangue {:.3} e {:.3} com Malice", a.0, b.0, c.0, a.1, d.1);
    assert!((a.0 - 1.0).abs() < 0.015 && (b.0 - 1.25).abs() < 0.015 && (c.0 - 0.7).abs() < 0.015);
    // o que passa de 1 vem da armadura do inimigo, que segura menos um golpe maior
    assert!((d.1 - a.1 - 0.3).abs() < 1e-3);
}
/// Builds públicas com peças de Ambush: o valor sai da faixa em que a peça rolou, e as linhas das duas armas somam.
fn ambush_reais(t: &mut T) {
    for (b, sangue) in [("b35", false), ("b39", false), ("b43", true)] {
        t.abre(b);
        let r = t.c("cenario", json!({ "nome": "build", "combate": { "ambush": 1 } }));
        let a = &r["conta"]["ambush"];
        println!("    {b} {} {a}", r["usar"]);
        assert!(!sangue || a["sangue"].as_f64().unwrap() > a["golpe"].as_f64().unwrap() * 0.3, "{b}: {a}");
    }
}
/// Linhas que só a Forja lê (0.5.1). Cada uma tem que dar o mesmo número de uma linha que o Path of Building já calcula, e nenhum
/// efeito enquanto a pessoa não disser a situação. Colunas: build, situação, linha nossa, linha dele.
type Par = (&'static str, &'static str, i32, &'static str, &'static str);
const PARES1: &[Par] = &[
    ("b13", "s_boost", 1, "Boosted Skills deal 15% increased Damage", "15% increased Damage"),
    ("b13", "s_empowered", 1, "Empowered Attacks Gain 16% of Damage as Extra Cold Damage", "Attacks Gain 16% of Damage as Extra Cold Damage"),
    ("b13", "s_empowered", 1, "Empowered Attacks Gain 15% of Physical Damage as Extra Fire damage", "Gain 15% of Physical Damage as Extra Fire Damage"),
    ("b13", "s_undead", 1, "20% increased damage against Undead enemies", "20% increased Damage"),
    ("b13", "s_demon", 1, "20% increased damage against Demons", "20% increased Damage"),
    ("b13", "s_alerta", 1, "30% increased Damage against High Alert Enemies", "30% increased Damage"),
    ("b13", "s_alerta", 1, "25% increased Critical Damage Bonus against High Alert Enemies", "25% increased Critical Damage Bonus"),
    ("b13", "s_ailment", 1, "20% increased Damage if you've inflicted a Damaging Ailment in the past 8 seconds", "20% increased Damage"),
    ("b13", "s_frenzygasta", 1, "Skills that have consumed a Frenzy Charge Gain 15% of Damage as Extra Fire Damage", "Gain 15% of Damage as Extra Fire Damage"),
    ("b13", "s_parryprojetil", 1, "Successfully Parrying a Projectile Hit grants 40% increased Damage to your next Melee Attack", "40% increased Melee Damage"),
    ("b13", "s_warcries", 3, "20% increased Damage for each different Warcry you've used Recently", "60% increased Damage"),
    ("b13", "s_glory", 7, "Consuming Glory grants you 3% increased Attack damage per Glory consumed for 6 seconds, up to 60%", "21% increased Attack Damage"),
    ("b13", "s_glory", 90, "Consuming Glory grants you 3% increased Attack damage per Glory consumed for 6 seconds, up to 60%", "60% increased Attack Damage"),
    ("b13", "s_pins", 3, "10% increased Critical Damage Bonus for each Enemy you've Pinned in the past 8 seconds, up to 50%", "30% increased Critical Damage Bonus"),
    ("b13", "s_pins", 9, "10% increased Critical Damage Bonus for each Enemy you've Pinned in the past 8 seconds, up to 50%", "50% increased Critical Damage Bonus"),
    ("b13", "s_magias", 3, "12% increased Attack Damage for each different Non-Instant Spell you've used in the past 8 seconds", "36% increased Attack Damage"),
    ("b13", "s_blinded", 4, "5% increased Physical Damage per Blinded Enemy in your Presence", "20% increased Physical Damage"),
    ("b13", "s_minions", 4, "+50 to Armour per Undead Minion", "+200 to Armour"),
    ("b13", "s_minions", 4, "Gain 3% of Damage as Chaos Damage per Undead Minion", "Gain 12% of Damage as Extra Chaos Damage"),
    ("b11", "s_minions", 4, "+1% Chance to Block per Undead Minion", "+4% to Block chance"),
];
const PARES2: &[Par] = &[
    ("b00", "s_parrymelee", 1, "Successfully Parrying a Melee Hit grants 40% increased damage to your next Projectile Attack", "40% increased Projectile Damage"),
    // "=": projétil, área e duração não mudam o dano desta conta, então só confere que as duas dão o mesmo
    ("b00", "=", 0, "Bow Attacks have +100% Surpassing chance to fire an additional Projectile", "+100% Surpassing chance to fire an additional Projectile"),
    ("b04", "s_longe", 1, "40% increased Projectile Damage with Spears while there are no Enemies within 3m", "40% increased Projectile Damage"),
    ("b33", "s_ataques", 2, "12% increased Spell Damage for each different Non-Instant Attack you've used in the past 8 seconds", "24% increased Spell Damage"),
    ("b33", "s_magias", 3, "4% increased Cast Speed for each different Spell you've Cast in the last eight seconds", "12% increased Cast Speed"),
    ("b33", "s_ecos", 10, "6% increased Cast Speed per Spell Echoed Recently, up to 30%", "30% increased Cast Speed"),
    ("b33", "s_criticos", 2, "5% reduced Critical Spell Damage Bonus per Critical Hit you've dealt with Spells Recently", "10% reduced Critical Damage Bonus"),
    ("b33", "s_transformado", 20, "When you Shapeshift to Human form, gain 10% increased Spell Damage per second you were Shapeshifted, up to a maximum of 80%, for 8 seconds", "80% increased Spell Damage"),
    ("b39", "s_gloryusos", 1, "Damage Penetrates 20% Elemental Resistances for each time you've used a Skill that Requires Glory in the past 6 seconds", "Damage Penetrates 20% Elemental Resistances"),
    ("b33", "", 0, "-200% to Cold Resistance\nCold Resistance is unaffected by Area Penalties", "-140% to Cold Resistance"),
    ("b10", "", 0, "Skills which create Fissures deal 12% increased Damage", "12% increased Damage"),
    ("b09", "", 0, "Convert 100% of Fire Damage with Mace Skills to Cold Damage", "100% of Fire Damage Converted to Cold Damage"),
    ("b10", "=", 0, "Skills which create Fissures have 10% increased Duration", "10% increased Skill Effect Duration"),
    ("b13", "s_boost=", 1, "Boosted Skills have 8% increased Area of Effect", "8% increased Area of Effect"),
    ("b27", "s_acertos", 4, "5% increased Magnitude of Bleeding for each time you have Hit an Enemy Recently, up to 50%", "20% increased Magnitude of Bleeding you inflict"),
    ("b27", "s_bleedgasto", 1, "25% increased Magnitude of Bleeding you inflict if you have consumed Bleeding Recently", "25% increased Magnitude of Bleeding you inflict"),
];
fn igual(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(x), Value::Number(y)) => (x.as_f64().unwrap() - y.as_f64().unwrap()).abs() <= y.as_f64().unwrap().abs() * 1e-9 + 1e-9,
        (Value::Object(x), Value::Object(y)) => x.len() == y.len() && x.iter().all(|(k, v)| y.get(k).is_some_and(|w| igual(v, w))),
        (Value::Array(x), Value::Array(y)) => x.len() == y.len() && x.iter().zip(y).all(|(v, w)| igual(v, w)),
        _ => a == b,
    }
}
fn pares(t: &mut T, l: &[Par]) {
    let (mut aberta, mut sk, mut ruim) = ("", String::new(), vec![]);
    for (b, sit, q, nossa, dele) in l {
        if aberta != *b {
            sk = t.abre(b)["usar"].as_str().unwrap().to_string();
            aberta = b;
        }
        let mut conta = |ligada: bool, linha: &str| {
            let nome = sit.trim_end_matches('=');
            let c = if ligada && !nome.is_empty() { json!({ nome: q }) } else { json!({}) };
            t.c("cenario", json!({ "nome": "build", "manual": sk, "combate": c }));
            t.compara(&sk, "Ring 1", &format!("Rarity: RARE\nX\nIron Ring\nImplicits: 0\n{linha}"))["op"][0]["novo"].clone()
        };
        let (n, d, z) = (conta(true, nossa), conta(true, dele), conta(true, "1% increased Light Radius"));
        let desligada = sit.len() < 2 || igual(&conta(false, nossa), &conta(false, "1% increased Light Radius"));
        if !igual(&n, &d) || (!sit.ends_with('=') && igual(&n, &z)) || !desligada {
            ruim.push(format!("{b} {sit} {nossa}\n      nossa {} dele {} sem {} igual {} desligada {desligada}", n["dps"], d["dps"], z["dps"], igual(&n, &d)));
        }
    }
    println!("    {} de {} linhas iguais às do Path of Building", l.len() - ruim.len(), l.len());
    assert!(ruim.is_empty(), "{}", ruim.join("\n"));
}
/// As que dependem do estado do inimigo ou de um número da própria pessoa.
fn novas_defesa(t: &mut T) {
    let mut par = |b: &str, comb: Value, proprio: Value, l: &str| {
        let sk = t.abre(b)["usar"].as_str().unwrap().to_string();
        t.c("cenario", json!({ "nome": if proprio.is_null() { "build" } else { "proprio" }, "proprio": proprio, "manual": sk, "combate": comb }));
        let mut c = |l: &str| t.compara(&sk, "Ring 1", &format!("Rarity: RARE\nX\nIron Ring\nImplicits: 0\n{l}"))["op"][0]["novo"].clone();
        let (com, sem) = (c(l), c("1% increased Light Radius"));
        let v = |x: &Value, k: &str| x["ficha"][k].as_f64().unwrap_or_else(|| x[k].as_f64().unwrap());
        let r = (v(&com, "dps") / v(&sem, "dps"), v(&com, "TotalEHP") / v(&sem, "TotalEHP"), com, sem);
        println!("    {b} dano {:.4} EHP {:.4}  {l}", r.0, r.1);
        r
    };
    // 25% e 10% a menos de dano do inimigo; Intimidate também soma 10% ao dano que ele leva
    let p = par("b22", json!({ "s_pinned": 1 }), Value::Null, "Enemies Pinned by you deal 25% reduced Damage");
    assert!(p.1 > 1.05 && (p.0 - 1.0).abs() < 1e-9);
    let solto = par("b22", json!({}), Value::Null, "Enemies Pinned by you deal 25% reduced Damage");
    assert!((solto.1 - 1.0).abs() < 1e-9);
    let i = par("b13", json!({ "s_immobilised": 1 }), Value::Null, "Enemies are Intimidated for 4 seconds when you Immobilise them");
    assert!(i.1 > 1.02 && i.0 > 1.02 && i.0 < 1.11);
    let g = par("b17", json!({ "s_pinned": 1 }), Value::Null, "Hits ignore Physical Damage Reduction of Pinned Enemy Monsters");
    assert!(g.0 >= 1.0);
    // a outra ponta: fora do fim da campanha a penalidade é menor, e a linha devolve só o que existe
    let c = par("b33", json!({}), json!({ "resistancePenalty": -30 }), "-200% to Cold Resistance\nCold Resistance is unaffected by Area Penalties");
    let d = par("b33", json!({}), json!({ "resistancePenalty": -30 }), "-170% to Cold Resistance");
    assert!(igual(&c.2, &d.2), "{} {}", c.2["ficha"]["ColdResist"], d.2["ficha"]["ColdResist"]);
    // por Spirit e por Chaos Resistance: o número sai da ficha
    let s = par("b33", json!({}), Value::Null, "10% increased Spell Damage per 10 Unreserved Spirit");
    let q = (s.3["ficha"]["SpiritUnreserved"].as_f64().unwrap() / 10.0).floor() * 10.0;
    let e = par("b33", json!({}), Value::Null, &format!("{q}% increased Spell Damage"));
    assert!(igual(&s.2, &e.2), "Spirit livre {q}");
    let k = par("b30", json!({}), Value::Null, "1% increased Chaos Damage over Time per 1% Capped Chaos Resistance");
    let q = k.3["ficha"]["ChaosResist"].as_f64().unwrap();
    let e = par("b30", json!({}), Value::Null, &format!("{q}% increased Chaos Damage over Time"));
    println!("    Chaos Resistance {q}: {} e {}", k.2["dps"], e.2["dps"]);
    assert!(igual(&k.2, &e.2));
    // Withered: sem marca nenhuma, nada; com 10, o inimigo bate 10% menos
    let w = par("b29", json!({}), Value::Null, "Withered also causes enemies to deal 1% reduced Damage");
    let w10 = par("b29", json!({}), json!({ "multiplierWitheredStackCount": 10 }), "Withered also causes enemies to deal 1% reduced Damage");
    assert!(w.1 >= 1.0 && w10.1 > 1.02);
}
/// Suportes que o Path of Building lê sem o efeito no dano.
fn novas_gemas(t: &mut T) {
    // build, habilidade que recebe, suporte, situação, quanto o dano sobe
    let l: &[(&str, &str, &str, Value, f64)] = &[
        ("b10", "SunderPlayer", "SupportComboFinisherPlayer", json!({}), 1.4),
        ("b13", "EvisceratePlayer", "SupportMeginordsPridePlayer", json!({}), 1.2),
        ("b33", "IceNovaPlayer", "SupportInfusionInhibitionPlayer", json!({ "s_infusao": 1 }), 1.15),
        ("b33", "IceNovaPlayer", "SupportInfusionInhibitionPlayer", json!({}), 1.0),
        ("b29", "EssenceDrainPlayer", "SupportProfanityPlayer", json!({ "s_corpse": 1 }), 1.3),
        ("b34", "Frost Wall#1", "", json!({ "s_cooldowns": 3 }), 1.24),
        ("b25", "Skeletal Warrior#1", "", json!({ "s_revived": 1 }), 1.4),
    ];
    let mut ruim = vec![];
    for (b, sk, sup, comb, quer) in l {
        let xml = nucleo::codigo::decodifica(t.cod[*b].as_str().unwrap()).unwrap();
        let mut dano = |x: &str, c: &Value| {
            let r = t.c("abrir", json!({ "codigo": codifica(x) }));
            let usar = if sup.is_empty() { json!(sk) } else { r["usar"].clone() };
            t.c("cenario", json!({ "nome": "build", "manual": usar, "combate": c }))["conta"]["dps"].as_f64().unwrap_or(0.0)
        };
        let com = if sup.is_empty() {
            xml.clone()
        } else {
            // em todas as vezes que a habilidade aparece: a build pode ter conjuntos de gemas desligados
            let gema = format!("<Gem enabled=\"true\" enableGlobal1=\"true\" enableGlobal2=\"true\" count=\"1\" level=\"1\" quality=\"0\" skillId=\"{sup}\"/>");
            let marca = format!("skillId=\"{sk}\"");
            let mut p = xml.split(&marca);
            let mut x = p.next().unwrap().to_string();
            for q in p {
                // a gema pode ter conteúdo dentro; o suporte vai ao lado dela
                let c = q.find('>').expect("gema aberta");
                let f = if q[..c].ends_with('/') { c + 1 } else { q.find("</Gem>").expect("gema sem fim") + 6 };
                x += &format!("skillId=\"{sk}\"{}{gema}{}", &q[..f], &q[f..]);
            }
            assert!(x.len() > xml.len(), "{b} não tem {sk}");
            x
        };
        let v = dano(&com, comb) / dano(&xml, &json!({}));
        println!("    {b} {sup} {comb}: {v:.4}, o texto diz {quer}");
        // golpe físico maior perde menos para a armadura do inimigo, por isso a folga
        if (v - quer).abs() > 0.025 * quer {
            ruim.push(format!("{b} {sup} {v} {quer}"));
        }
    }
    assert!(ruim.is_empty(), "{ruim:?}");
    // Long Fuse só aumenta a detonação: o impacto do Toxic Growth fica igual com e sem ele
    let xml = nucleo::codigo::decodifica(t.cod["b03"].as_str().unwrap()).unwrap();
    let i = xml.find("skillId=\"ToxicGrowthPlayer\"").unwrap();
    let f = i + xml[i..].find("/>").unwrap();
    let parte = |n: u8| format!("{}><StatSetIndex grantedEffect=\"ToxicGrowthPlayer\" index=\"{n}\"/><StatSetCalcsIndex grantedEffect=\"ToxicGrowthPlayer\" index=\"{n}\"/></Gem>{}", &xml[..f], &xml[f + 2..]);
    for (n, quer) in [(1, 1.0), (2, 1.35)] {
        let com = parte(n);
        let sem = com.replace("SupportLongFusePlayerTwo", "SupportNenhum").replace("SupportGemLongFuseTwo", "Nenhum").replace("nameSpec=\"Long Fuse II\"", "nameSpec=\"\"");
        assert!(com != sem);
        let mut dano = |x: &str| {
            t.c("abrir", json!({ "codigo": codifica(x) }));
            t.c("cenario", json!({ "nome": "build", "manual": "Toxic Growth#1", "combate": {} }))["conta"]["dps"].as_f64().unwrap()
        };
        let v = dano(&com) / dano(&sem);
        println!("    b03 Long Fuse II, parte {n}: {v:.4}, o texto diz {quer}");
        assert!((v - quer).abs() < 0.01);
    }
}
/// A opção de situação só aparece quando a build usa a linha, e guarda o valor.
fn situacoes(t: &mut T) {
    let r = t.abre("b13");
    let e = |r: &Value, id: &str| r["estados"].as_array().unwrap().iter().find(|x| x["id"] == id).cloned();
    assert_eq!(e(&r, "s_boost").unwrap()["atual"], 0);
    assert!(e(&r, "s_magias").is_none());
    let sk = r["usar"].clone();
    let c = |t: &mut T, q: i32| t.c("cenario", json!({ "nome": "build", "manual": sk, "combate": { "s_boost": q } }));
    let (um, zero) = (c(t, 1), c(t, 0));
    assert_eq!(e(&um, "s_boost").unwrap()["atual"], 1);
    assert!(um["conta"]["dps"].as_f64().unwrap() > zero["conta"]["dps"].as_f64().unwrap());
    assert!(igual(&zero["conta"], &r["conta"]), "desligar tem que voltar ao número de antes");
}
fn todos(t: &mut T, bs: &[&str]) {
    let mut n = 0;
    for b in bs {
        let r = t.abre(b);
        let sk = r["usar"].as_str().unwrap().to_string();
        let v0 = r["conta"]["dps"].as_f64().unwrap();
        for (slot, p) in r["pecas"].as_object().unwrap() {
            let c = t.compara(&sk, slot, &format!("Rarity: RARE\nVazio\n{}\nImplicits: 0\n+30 to maximum Life", p["base"].as_str().unwrap()));
            let antes = c["antes"]["dps"].as_f64().unwrap();
            assert!((antes - v0).abs() <= v0 * 1e-9, "{b} {slot}: a build não voltou ao original: {antes} {v0}");
            let raw = c["raw"].as_str().unwrap().to_string();
            let r = t.c("vestir", json!({ "slot": slot, "raw": raw, "manual": sk }));
            let (a, s) = (r["conta"]["dps"].as_f64().unwrap_or(0.0), dps(&c).1);
            // skill concedida pela peça que saiu some do personagem; na simulação ela vira incompatível
            if r["usar"] == sk.as_str() {
                assert!((a - s).abs() <= s.max(1.0) * 1e-6, "{b} {slot}: simulado {s} vestido {a}");
                n += 1
            } else {
                assert!(parou(&c) || c["op"][0]["perde"].as_array().is_some_and(|p| !p.is_empty()), "{b} {slot}")
            }
            t.abre(b);
        }
    }
    println!("    {n} trocas iguais em {bs:?}");
}

type Grupo = (&'static str, fn(&mut T));
const G: &[Grupo] = &[
    ("espada", espada),
    ("quebra", quebra),
    ("ambush efeitos", ambush_efeitos),
    ("ambush reais", ambush_reais),
    ("ambush joia", ambush_joia),
    ("ambush gemas", ambush_gemas),
    ("pares 1", |t| pares(t, &PARES1[..PARES1.len() / 2])),
    ("pares 3", |t| pares(t, &PARES1[PARES1.len() / 2..])),
    ("pares 2", |t| pares(t, PARES2)),
    ("novas defesa", novas_defesa),
    ("novas gemas", novas_gemas),
    ("situacoes", situacoes),
    ("cenarios", cenarios),
    ("vestir", vestir),
    ("concede", concede),
    ("combate", combate),
    ("ambush", ambush),
    ("chayula", chayula),
    ("engulf", engulf),
    ("painel", painel),
    ("atributos", atributos),
    ("permissao", permissao),
    ("modos", modos),
    ("leitura", leitura),
    ("do_zero", do_zero),
    ("todos1", |t| todos(t, &["b12", "b00"])),
    ("todos2", |t| todos(t, &["b09", "b25"])),
    ("todos3", |t| todos(t, &["b32", "b42"])),
];
fn main() {
    if let Ok(g) = std::env::var("FORJA_GRUPO") {
        let cod = serde_json::from_slice(&std::fs::read(dados().join("builds.json")).unwrap()).unwrap();
        let mut t = T { s: Servico::abre(&dados()).unwrap(), cod };
        return G.iter().find(|x| x.0 == g).unwrap().1(&mut t);
    }
    let eu = std::env::current_exe().unwrap();
    let f: Vec<_> = G
        .iter()
        .map(|(g, _)| (g, Command::new(&eu).env("FORJA_GRUPO", g).stdout(std::process::Stdio::piped()).stderr(std::process::Stdio::piped()).spawn().unwrap()))
        .collect();
    let mut ruim = 0;
    for (g, p) in f {
        let o = p.wait_with_output().unwrap();
        println!(
            "{} {g}\n{}",
            if o.status.success() {
                "ok    "
            } else {
                ruim += 1;
                "FALHOU"
            },
            String::from_utf8_lossy(&o.stdout).trim_end()
        );
        if !o.status.success() {
            println!("{}", String::from_utf8_lossy(&o.stderr));
        }
    }
    std::process::exit((ruim > 0) as i32);
}
