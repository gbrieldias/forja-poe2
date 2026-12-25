//! Como o site oficial chama cada tipo de item. A pesquisa em si é montada em main/src/trade.

/// `tipo` é o do catálogo; os nomes do Path of Building que são diferentes também servem.
pub fn categoria(tipo: &str) -> Option<&'static str> {
    Some(match tipo {
        "Bow" => "weapon.bow",
        "Crossbow" => "weapon.crossbow",
        "Spear" => "weapon.spear",
        "One Hand Sword" => "weapon.onesword",
        "Two Hand Sword" => "weapon.twosword",
        "One Hand Mace" => "weapon.onemace",
        "Two Hand Mace" => "weapon.twomace",
        "One Hand Axe" => "weapon.oneaxe",
        "Two Hand Axe" => "weapon.twoaxe",
        "Dagger" => "weapon.dagger",
        "Claw" => "weapon.claw",
        "Flail" => "weapon.flail",
        "Talisman" => "weapon.talisman",
        "Wand" => "weapon.wand",
        "Sceptre" => "weapon.sceptre",
        "Staff" => "weapon.staff",
        "Quarterstaff" | "Warstaff" => "weapon.warstaff",
        "Trap" | "TrapTool" => "weapon.trap",
        "Quiver" => "armour.quiver",
        "Focus" => "armour.focus",
        // no catálogo, "Shield" é o escudo de torre
        "Shield" => "armour.towershield",
        "CrestShield" => "armour.crestshield",
        "Targe" => "armour.targe",
        "Buckler" => "armour.buckler",
        "Helmet" => "armour.helmet",
        "Body Armour" => "armour.chest",
        "Gloves" => "armour.gloves",
        "Boots" => "armour.boots",
        "Belt" => "accessory.belt",
        "Amulet" => "accessory.amulet",
        "Ring" => "accessory.ring",
        "Jewel" => "jewel",
        "Charm" => "flask.charm",
        "Relic" => "sanctum.relic",
        "TowerAugment" => "map.tablet",
        "Map" => "map.waystone",
        "Active Skill Gem" => "gem.activegem",
        "Support Skill Gem" => "gem.supportgem",
        "MetaSkillGem" => "gem.metagem",
        _ => return None,
    })
}
/// Frasco: o catálogo não separa vida de mana, mas a base diz.
pub fn frasco(base: &str) -> &'static str {
    if base.contains("Mana") { "flask.mana" } else { "flask.life" }
}
