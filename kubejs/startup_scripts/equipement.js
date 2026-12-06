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
const ARGO_DEGATS_BASE = { 'mysticalagriculture:awakened_supremium_sword': 26.0 }

// Variables déclarées par « let » en tête du rappel : un « const » dans un bloc d'un rappel répété a déjà fait échouer
// un script (« redeclaration of var », docs/pieges/outils.md).
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.ItemAttributeModifierEvent'), event => {
  let id = String(event.itemStack.id)
  let armure = ARGO_EMERAUDE_ARMURE[id]
  let outil = ARGO_EMERAUDE_OUTILS[id]
  let slot = null
  let cle = null
  let base = ARGO_DEGATS_BASE[id]
  let piece = armure || outil ? null : id.match(/^(.+)_(helmet|chestplate|leggings|boots)$/)
  if (base !== undefined) {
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
    event.removeAllModifiersFor(ArgoAttributs.ATTACK_DAMAGE)
    event.removeAllModifiersFor(ArgoAttributs.ATTACK_SPEED)
    event.addModifier(ArgoAttributs.ATTACK_DAMAGE, new ArgoModificateur(ArgoId.withDefaultNamespace('base_attack_damage'),
      outil[0], ArgoOperation.ADD_VALUE), ArgoEmplacements.MAINHAND)
    event.addModifier(ArgoAttributs.ATTACK_SPEED, new ArgoModificateur(ArgoId.withDefaultNamespace('base_attack_speed'),
      outil[1], ArgoOperation.ADD_VALUE), ArgoEmplacements.MAINHAND)
  }
})
