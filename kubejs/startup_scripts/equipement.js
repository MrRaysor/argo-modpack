// Échelle de combat (docs/etudes/verrous.md) : valeurs d'équipement réglées quand le mod n'a pas de configuration ou
// ne la lit pas à temps. Cyclic crée ses objets d'émeraude avant de lire cyclic-common.toml : ses valeurs d'armure et
// de dégâts y sont sans effet. Elles sont donc remplacées ici par celles du diamant (armure 3/8/6/3, robustesse 2 ;
// mêmes dégâts que les outils en diamant), sur le serveur comme sur le client (infobulles). Armes au-dessus du plafond
// de leur acte : ramenées à ce plafond (liste ci-dessous).
const ArgoAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoModificateur = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const ArgoOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const ArgoEmplacements = Java.loadClass('net.minecraft.world.entity.EquipmentSlotGroup')
const ArgoId = Java.loadClass('net.minecraft.resources.ResourceLocation')

// objet : [emplacement, armure, robustesse] ou [emplacement, dégâts ajoutés, vitesse ajoutée] (outils en diamant)
const ARGO_EMERAUDE_ARMURE = {
  'cyclic:emerald_helmet': ['HEAD', 'helmet', 3], 'cyclic:emerald_chestplate': ['CHEST', 'chestplate', 8],
  'cyclic:emerald_leggings': ['LEGS', 'leggings', 6], 'cyclic:emerald_boots': ['FEET', 'boots', 3]
}
const ARGO_EMERAUDE_OUTILS = {
  'cyclic:emerald_sword': [6.0, -2.4], 'cyclic:emerald_axe': [8.0, -3.0], 'cyclic:emerald_pickaxe': [4.0, -2.8],
  'cyclic:emerald_shovel': [4.5, -3.0], 'cyclic:emerald_hoe': [0.0, 0.0],
  // Sabre de pirate de Bosses'Rise (pirates du navire du Kraken, acte I, 1 fois sur 27) : 12 dégâts à la vitesse d'une
  // épée, 19 par seconde ; ramené à 10 (16 par seconde, plafond de l'acte I : épée en prudentium).
  'block_factorys_bosses:pirate_saber': [9.0, -2.4],
  // Épée fantôme d'Ice and Fire (fantômes des cimetières, acte I) : 11 dégâts à vitesse 3, 22 par seconde ; ramenée
  // à 8 (16 par seconde, plafond de l'acte I). Ses lames fantômes (capacité de l'épée) restent.
  'iceandfire:ghost_sword': [7.0, -1.0],
  // Plafonds par acte, tolérance de 5 % (consigne de l'utilisateur du 2026-11-30, même règle qu'à distance) :
  // masse corrompue de DivineRPG (acte I) : 13,1 dégâts à vitesse 1,3, 17 par seconde (> 16,8) ; ramenée à 12,3
  // (16 par seconde), toujours le coup le plus lourd de l'acte. Dague en glaçon de DivineRPG (butin de Kitra, boss
  // d'Iceika, acte III ; 4 de durabilité, réparable) : 22 dégâts à vitesse 2, 44 par seconde ; ramenée à 18,4
  // (36,8 par seconde, comme la lame de Wildwood, plafond de l'acte III), vitesse de dague gardée.
  'divinerpg:corrupted_maul': [11.3, -2.7],
  'divinerpg:icicle_dagger': [17.4, -2.0]
}
// Armures de l'acte I plus robustes que le diamant (realmite d'élite et corrompue de DivineRPG : 3 par pièce, comme la
// netherite de l'acte II ; prudentium : 2,25) : robustesse ramenée à celle du diamant, 2 par pièce, 8 par ensemble ;
// points d'armure et résistance au recul gardés (accord de l'utilisateur, 2026-11-28). Les armures de golem de Modular
// Golems, plus fortes encore, ne se portent pas : le mod les réserve aux golems (canEquip).
// Armure du solstice (cadeaux de décembre d'Inventory Pets, dès l'acte I) : robustesse de la netherite, ramenée de même (2026-12-04).
const ARGO_ROBUSTESSE_ACTE1 = ['divinerpg:elite_realmite', 'divinerpg:corrupted', 'mysticalagriculture:prudentium', 'inventorypets:solstice']
// Combinaison de plongée renforcée et plastron de tortue de Hybrid Aquatic (acte I, 2026-12-03) : une seule pièce donnait 100 %
// de résistance au recul (30 % pour la tortue), contre 10 % par pièce de netherite à l'acte II ; ramenées à 10 % par pièce.
const ARGO_RECUL = ['hybrid_aquatic:reinforced_diving_helmet', 'hybrid_aquatic:reinforced_diving_suit',
  'hybrid_aquatic:reinforced_diving_leggings', 'hybrid_aquatic:reinforced_diving_boots', 'hybrid_aquatic:turtle_chestplate']
const ARGO_RECUL_PIECES = { helmet: 'HEAD', suit: 'CHEST', chestplate: 'CHEST', leggings: 'LEGS', boots: 'FEET' }
const ARGO_PIECES_ARMURE = { helmet: 'HEAD', chestplate: 'CHEST', leggings: 'LEGS', boots: 'FEET' }
// Seul le modificateur de base des dégâts remplacé : Mystical Agriculture ajoute ceux de ses augments au même événement,
// qui restent. Épée en supremium éveillé (acte V) : avec l'augment Force II (+10, acte IV), 39 dégâts, 62 par seconde,
// au-delà du plafond de 58 (revue du 2026-12-06, accord de l'hôte) ; ramenée de 29 à 27 (59 par seconde avec Force II).
// Épée en supremium (acte IV) : base ramenée de 23 à 18 (2026-12-10, principe de l'hôte : rang dans l'acte selon la
// difficulté d'obtention ; une culture passe sous les armes des colosses) : 30,4 par seconde seule, 38,4 avec Force I,
// 46,4 avec Force II (avant : 54,4, au-dessus de The Incinerator d'Ignis).
const ARGO_DEGATS_BASE = { 'mysticalagriculture:awakened_supremium_sword': 26.0, 'mysticalagriculture:supremium_sword': 18.0 }

// Acte IV refait (2026-12-08, revue d'équilibrage demandée par l'hôte) : les armes d'Eternal Starlight et de Cataclysm
// gardaient l'échelle d'origine des mods (8 à 20 par seconde), sous la meilleure arme de l'acte III (36,8) : battre les
// colosses ne donnait aucune arme utile. Ramenées dans la bande de l'acte IV (plafond 58, IV et V) : armes de boss de
// Cataclysm à 50 par seconde ; 44 pour l'Annihilator, l'Immolator et le Soul Render, dont la capacité suit l'attaque
// (lu dans leur code) ; 36 pour le Ceraunus, lancé ; gantelets et Void Forge (acte V) à 52 ; armes d'Eternal Starlight
// x3,8, 50 au plus (ordre entre elles gardé). Vitesse gardée ; outils, objets d'acte I et objets d'acte inconnu du
// contrôle de progression inchangés (une arme d'acte inconnu pourrait s'obtenir plus tôt). [dégâts ajoutés, vitesse ajoutée]
// Principe de l'hôte (2026-12-10) : le meilleur de l'acte derrière les boss les plus durs. The Incinerator (Ignis) monte
// au plafond (58 par seconde) ; les lames des royaumes facultatifs de DivineRPG passent sous les armes des colosses (50),
// ordre des royaumes gardé : Halite 49 (avant 57,6), Mortum 48 (52,8), Skythern 47 (49,6).
const ARGO_ACTE4_ARMES = {
  'divinerpg:halite_blade': [29.6, -2.4], 'divinerpg:mortum_blade': [29.0, -2.4], 'divinerpg:skythern_blade': [28.4, -2.4],
  // Oubliés relevés le 2026-12-08 (l'hôte : Sculkium Sword à 9, son armure recommandée à l'acte IV) : sculkium 48 et 45 par
  // seconde, éternium 40 (inusable). Le plancher de `progression.py echelle` les aurait trouvés.
  'l2complements:sculkium_sword': [24.3, -2.1], 'l2complements:sculkium_axe': [36.5, -2.8], 'l2complements:eternium_sword': [24.0, -2.4],
  'cataclysm:astrape': [34.7, -2.6], 'cataclysm:brontes': [49.0, -3.0], 'cataclysm:ceraunus': [50.4, -3.3],
  'cataclysm:gauntlet_of_bulwark': [31.5, -2.4], 'cataclysm:gauntlet_of_guard': [31.5, -2.4],
  'cataclysm:gauntlet_of_maelstrom': [31.5, -2.4], 'cataclysm:infernal_forge': [49.0, -3.0],
  'cataclysm:meat_shredder': [34.7, -2.6], 'cataclysm:soul_render': [40.9, -2.95],
  'cataclysm:the_annihilator': [26.5, -2.4], 'cataclysm:the_immolator': [26.5, -2.4],
  'cataclysm:the_incinerator': [40.4, -2.6], 'cataclysm:tidal_claws': [30.2, -2.4],
  'cataclysm:void_forge': [51.0, -3.0], 'eternal_starlight:crescent_spear': [31.4, -2.7],
  'eternal_starlight:crystal_greatsword': [33.2, -2.8], 'eternal_starlight:dagger_of_hunger': [23.7, -2.4],
  'eternal_starlight:energy_sword': [25.6, -2.4], 'eternal_starlight:glacite_axe': [35.1, -3.0],
  'eternal_starlight:glacite_scythe': [27.6, -2.7], 'eternal_starlight:glacite_sword': [23.7, -2.4],
  'eternal_starlight:glistering_greatsword': [33.2, -2.8], 'eternal_starlight:glistering_morning_star': [37.0, -3.0],
  'eternal_starlight:glistering_sword': [21.8, -2.4], 'eternal_starlight:golem_steel_greatsword': [37.0, -2.8],
  'eternal_starlight:malarite_axe': [33.2, -3.0], 'eternal_starlight:malarite_sickle': [11.2, -1.5],
  'eternal_starlight:malarite_spear': [21.8, -2.7], 'eternal_starlight:malarite_sword': [21.8, -2.4],
  'eternal_starlight:moonring_greatsword': [38.9, -2.8], 'eternal_starlight:petal_scythe': [31.4, -2.7],
  'eternal_starlight:pungency_fruit_axe': [35.1, -3.0], 'eternal_starlight:pungency_fruit_spear': [23.8, -2.7],
  'eternal_starlight:starlit_diamond_axe': [40.8, -3.2], 'eternal_starlight:starlit_diamond_sword': [29.4, -2.6],
  'eternal_starlight:thermal_springstone_axe': [33.2, -3.1],
  'eternal_starlight:thermal_springstone_hammer': [37.0, -3.0],
  'eternal_starlight:thermal_springstone_scythe': [25.6, -2.7],
  'eternal_starlight:thermal_springstone_sword': [21.8, -2.4]
}

// Armure de sculkium de L2 Complements (acte IV) : +20 de vie en plus de 30/16, soit près de deux fois l'endurance du
// meilleur ensemble de l'acte V (revue du 2026-12-08, `progression.py echelle` compte maintenant la vie) : bonus de vie
// retiré, armure, robustesse et vitesse gardées.
const ARGO_SANS_VIE = /^l2complements:sculkium_(helmet|chestplate|leggings|boots)$/

// Variables déclarées par « let » en tête du rappel : un « const » dans un bloc d'un rappel répété a déjà fait échouer
// un script (« redeclaration of var », docs/pieges/outils.md).
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.ItemAttributeModifierEvent'), event => {
  let id = String(event.itemStack.id)
  let armure = ARGO_EMERAUDE_ARMURE[id]
  // Armes et armures oubliées relevées dans la bande de leur acte (tour 94) : tables générées par scripts/armes_oubliees.py
  // (armes_oubliees_donnees.js, chargé avant ce script)
  // Actes I à VI par difficulté d'obtention (2026-12-11 et 2026-12-12, tours 133-134) : tables générées par
  // scripts/armes_difficulte.py (armes_difficulte_donnees.js), prioritaires sur les précédentes
  let difficulte = typeof ARGO_ARMES_DIFFICULTE !== 'undefined' ? ARGO_ARMES_DIFFICULTE[id] : undefined
  let armureDifficulte = typeof ARGO_ARMURES_DIFFICULTE !== 'undefined' ? ARGO_ARMURES_DIFFICULTE[id] : undefined
  let outil = difficulte || ARGO_EMERAUDE_OUTILS[id] || ARGO_ACTE4_ARMES[id]
    || (typeof ARGO_ARMES_OUBLIEES !== 'undefined' ? ARGO_ARMES_OUBLIEES[id] : undefined)
  let oubliee = typeof ARGO_ARMURES_OUBLIEES !== 'undefined' ? ARGO_ARMURES_OUBLIEES[id] : undefined
  // Vie retirée au sculkium avant toute sortie (2026-12-12 : la branche des armures par difficulté sortait avant)
  if (ARGO_SANS_VIE.test(id)) event.removeAllModifiersFor(ArgoAttributs.MAX_HEALTH)
  let pieceArmure = id.match(/^(.+)_(helmet|chestplate|leggings|boots)$/)
  if (armureDifficulte !== undefined) {
    // [points d'armure, emplacement, nom de pièce] : points remplacés, robustesse et autres attributs d'origine gardés
    event.removeAllModifiersFor(ArgoAttributs.ARMOR)
    event.addModifier(ArgoAttributs.ARMOR, new ArgoModificateur(ArgoId.withDefaultNamespace('armor.' + armureDifficulte[2]),
      armureDifficulte[0], ArgoOperation.ADD_VALUE), ArgoEmplacements[armureDifficulte[1]])
    // Robustesse ramenée à celle du diamant (émeraude de Cyclic, armures de l'acte I : tables ci-dessus) gardée sous les
    // points par difficulté (2026-12-12 : la sortie anticipée rendait leur robustesse d'origine)
    if (armure || (pieceArmure && ARGO_ROBUSTESSE_ACTE1.indexOf(pieceArmure[1]) >= 0)) {
      event.removeAllModifiersFor(ArgoAttributs.ARMOR_TOUGHNESS)
      event.addModifier(ArgoAttributs.ARMOR_TOUGHNESS, new ArgoModificateur(ArgoId.withDefaultNamespace('armor.' + armureDifficulte[2]),
        2.0, ArgoOperation.ADD_VALUE), ArgoEmplacements[armureDifficulte[1]])
      if (armure) event.removeAllModifiersFor(ArgoAttributs.KNOCKBACK_RESISTANCE)
    }
    return
  }
  let slot = null
  let cle = null
  let base = ARGO_DEGATS_BASE[id]
  let piece = armure || outil ? null : id.match(/^(.+)_(helmet|chestplate|leggings|boots)$/)
  if (oubliee !== undefined && piece) {
    // Points d'armure de la pièce remplacés ; robustesse et autres attributs d'origine gardés
    event.removeAllModifiersFor(ArgoAttributs.ARMOR)
    event.addModifier(ArgoAttributs.ARMOR, new ArgoModificateur(ArgoId.withDefaultNamespace('armor.' + piece[2]),
      oubliee, ArgoOperation.ADD_VALUE), ArgoEmplacements[ARGO_PIECES_ARMURE[piece[2]]])
    return
  }
  // Valeur par difficulté d'obtention prioritaire sur les dégâts de base de Mystical Agriculture (2026-12-12, actes I à IV)
  if (base !== undefined && difficulte === undefined) {
    cle = ArgoId.withDefaultNamespace('base_attack_damage')
    event['removeModifier(net.minecraft.core.Holder,net.minecraft.resources.ResourceLocation)'](ArgoAttributs.ATTACK_DAMAGE, cle)
    event.addModifier(ArgoAttributs.ATTACK_DAMAGE, new ArgoModificateur(cle, base, ArgoOperation.ADD_VALUE), ArgoEmplacements.MAINHAND)
    return
  }
  if (ARGO_RECUL.indexOf(id) >= 0) {
    slot = ARGO_RECUL_PIECES[id.substring(id.lastIndexOf('_') + 1)]
    event.removeAllModifiersFor(ArgoAttributs.KNOCKBACK_RESISTANCE)
    event.addModifier(ArgoAttributs.KNOCKBACK_RESISTANCE, new ArgoModificateur(
      ArgoId.withDefaultNamespace('armor.' + (slot === 'CHEST' ? 'chestplate' : id.substring(id.lastIndexOf('_') + 1))),
      0.1, ArgoOperation.ADD_VALUE), ArgoEmplacements[slot])
    return
  }
  if (piece && ARGO_ROBUSTESSE_ACTE1.indexOf(piece[1]) >= 0) {
    event.removeAllModifiersFor(ArgoAttributs.ARMOR_TOUGHNESS)
    event.addModifier(ArgoAttributs.ARMOR_TOUGHNESS, new ArgoModificateur(ArgoId.withDefaultNamespace('armor.' + piece[2]),
      2.0, ArgoOperation.ADD_VALUE), ArgoEmplacements[ARGO_PIECES_ARMURE[piece[2]]])
  } else if (armure) {
    slot = ArgoEmplacements[armure[0]]
    cle = ArgoId.withDefaultNamespace('armor.' + armure[1])
    event.removeAllModifiersFor(ArgoAttributs.ARMOR)
    event.removeAllModifiersFor(ArgoAttributs.ARMOR_TOUGHNESS)
    event.removeAllModifiersFor(ArgoAttributs.KNOCKBACK_RESISTANCE)
    event.addModifier(ArgoAttributs.ARMOR, new ArgoModificateur(cle, armure[2], ArgoOperation.ADD_VALUE), slot)
    event.addModifier(ArgoAttributs.ARMOR_TOUGHNESS, new ArgoModificateur(cle, 2.0, ArgoOperation.ADD_VALUE), slot)
  } else if (outil) {
    if (id.indexOf('mysticalagriculture:') === 0) {
      // Augments de Mystical Agriculture (ajoutés au même événement) gardés : seuls les modificateurs de base remplacés
      // (2026-12-12, épées de Mystical Agriculture des actes I à IV par difficulté d'obtention)
      event['removeModifier(net.minecraft.core.Holder,net.minecraft.resources.ResourceLocation)'](ArgoAttributs.ATTACK_DAMAGE,
        ArgoId.withDefaultNamespace('base_attack_damage'))
      event['removeModifier(net.minecraft.core.Holder,net.minecraft.resources.ResourceLocation)'](ArgoAttributs.ATTACK_SPEED,
        ArgoId.withDefaultNamespace('base_attack_speed'))
    } else {
      event.removeAllModifiersFor(ArgoAttributs.ATTACK_DAMAGE)
      event.removeAllModifiersFor(ArgoAttributs.ATTACK_SPEED)
    }
    event.addModifier(ArgoAttributs.ATTACK_DAMAGE, new ArgoModificateur(ArgoId.withDefaultNamespace('base_attack_damage'),
      outil[0], ArgoOperation.ADD_VALUE), ArgoEmplacements.MAINHAND)
    event.addModifier(ArgoAttributs.ATTACK_SPEED, new ArgoModificateur(ArgoId.withDefaultNamespace('base_attack_speed'),
      outil[1], ArgoOperation.ADD_VALUE), ArgoEmplacements.MAINHAND)
  }
})
