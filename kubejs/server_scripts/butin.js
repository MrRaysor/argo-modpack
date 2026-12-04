// Butin des coffres (règles du 2026-11-27 ; analyse : docs/evaluations.md, « Butin des structures »). LootJS agit
// après les tables des mods, sans toucher aux jars. LootType est fourni par LootJS (ne pas le redéclarer).
// Principe de l'utilisateur (2026-11-30) : un verrou s'ouvre avec son acte, jamais pour toute la partie. Chaque règle
// ci-dessous ne vaut donc que tant que l'acte de l'objet n'est pas ouvert (ARGO_ACTE_OUVERT, actes.js) : avant, ni la
// surface ni les coffres d'un acte précédent ne donnent un objet d'un acte plus tardif ; après, le butin redevient
// celui des mods.
const ComposantsButin = Java.loadClass('net.minecraft.core.component.DataComponents')
const ArgoButinObjets = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ITEM
const ArgoButinId = Java.loadClass('net.minecraft.resources.ResourceLocation')

// Cas particuliers hors des données générées : grimoires de sorts tout faits d'Ars Nouveau (butin de donjon du mod,
// glyphes de rang III : acte III, vol plané : acte V ; docs/etudes/verrous.md)
const ARGO_BUTIN_PARTICULIERS = { 'ars_nouveau:caster_tome': 3 }

// Acte d'un objet de butin : matière d'acte, objet surveillé, objet glissé par Cyclic (butin_donnees.js, généré) ou cas
// particulier ; 0 : libre
const argoButinActe = pile => {
  let id = String(pile.id)
  let a = Math.max(ARGO_MATIERES_ACTE[id] || 0, ARGO_ATTENDUS_ACTE[id] || 0, ARGO_GLISSES_ACTE[id] || 0,
    ARGO_BUTIN_PARTICULIERS[id] || 0)
  if (id === 'ars_nouveau:caster_tome' && String(pile.components).indexOf('glyph_glide') >= 0) a = Math.max(a, 5)
  return a
}

LootJS.modifiers(event => {
  // La netherite reste l'affaire du Nether (acte II) : tant qu'il n'est pas ouvert, celle des coffres de la surface
  // (grands donjons de When Dungeons Arise surtout) et de The Bumblezone devient son équivalent en diamant,
  // enchantements et nom gardés (copie des composants).
  const equivalents = {
    'minecraft:netherite_ingot': 'minecraft:diamond',
    'minecraft:netherite_scrap': 'minecraft:gold_ingot',
    'minecraft:netherite_sword': 'minecraft:diamond_sword',
    'minecraft:netherite_pickaxe': 'minecraft:diamond_pickaxe',
    'minecraft:netherite_axe': 'minecraft:diamond_axe',
    'minecraft:netherite_shovel': 'minecraft:diamond_shovel',
    'minecraft:netherite_hoe': 'minecraft:diamond_hoe',
    'minecraft:netherite_helmet': 'minecraft:diamond_helmet',
    'minecraft:netherite_chestplate': 'minecraft:diamond_chestplate',
    'minecraft:netherite_leggings': 'minecraft:diamond_leggings',
    'minecraft:netherite_boots': 'minecraft:diamond_boots'
  }
  const remplacerNetherite = (contexte, butin) => {
    if (ARGO_ACTE_OUVERT >= 2) return
    butin.modifyItems(pile => {
      let vers = equivalents[String(pile.id)]
      return vers ? pile.transmuteCopy(ArgoButinObjets.get(ArgoButinId.parse(vers)), pile.getCount()) : pile
    })
  }
  ;['minecraft:overworld', 'the_bumblezone:the_bumblezone'].forEach(dim =>
    event.addTableModifier(LootType.CHEST).matchDimension(dim).customAction(remplacerNetherite))

  // Matériaux d'acte (docs/etudes/verrous.md) : avant l'ouverture de leur acte, le Nether (acte II) et l'End (acte V)
  // sont les seules sources de leurs matières, sinon un coffre de surface ouvre leurs recettes dès l'acte I (charges de
  // feu dans 26 tables, bâtons de blaze dans 10, crânes de wither squelette dans 5...). L'œil de l'Ender suit la
  // poudre de blaze. Créatures du Nether et de l'End posées par des structures de surface (forge et mines brûlées de
  // When Dungeons Arise, châteaux célestes... : 42 gabarits de wither squelettes, 9 de blazes) et troc des piglins
  // compris. L'étoile du Nether reste : le Wither, boss de l'acte II, se combat souvent à la surface.
  // Listes lues aussi par progression.py (verrou de surface).
  const matieresNether = ['minecraft:blaze_rod', 'minecraft:blaze_powder', 'minecraft:fire_charge',
    'minecraft:ghast_tear', 'minecraft:magma_cream', 'minecraft:nether_wart', 'minecraft:wither_skeleton_skull', 'eternalnether:withered_bone',
    'minecraft:wither_rose', 'minecraft:ancient_debris', 'minecraft:netherite_upgrade_smithing_template',
    'minecraft:nether_star', 'minecraft:ender_eye', 'reliquary:molten_core', 'reliquary:withered_rib']
  const matieresEnd = ['minecraft:shulker_shell', 'minecraft:chorus_fruit', 'minecraft:popped_chorus_fruit',
    'minecraft:chorus_flower', 'minecraft:end_stone', 'minecraft:end_rod', 'minecraft:purpur_block',
    'minecraft:dragon_breath', 'minecraft:elytra', 'minecraft:dragon_head', 'minecraft:dragon_egg']
  const acteSurface = {}
  matieresNether.forEach(o => { if (o !== 'minecraft:nether_star') acteSurface[o] = 2 })
  matieresEnd.forEach(o => { acteSurface[o] = 5 })
  const surfaceFermee = ItemFilter.custom(objet => (acteSurface[String(objet.id)] || 0) > ARGO_ACTE_OUVERT)
  ;[LootType.CHEST, LootType.ARCHAEOLOGY, LootType.ENTITY, LootType.PIGLIN_BARTER].forEach(type =>
    event.addTableModifier(type).matchDimension('minecraft:overworld').removeLoot(surfaceFermee))
  event.addTableModifier(LootType.CHEST).matchDimension('minecraft:the_nether').removeLoot(
    ItemFilter.custom(objet => (acteSurface[String(objet.id)] || 0) === 5 && ARGO_ACTE_OUVERT < 5))

  // Verrou général du butin (2026-11-29, ouvert par acte le 2026-11-30) : dans une dimension d'un acte, aucun butin
  // autre que celui des blocs (coffres, fouilles, créatures, troc, pêche, cadeaux, coffres-forts...) ne donne une
  // matière d'acte, un objet surveillé ou un objet glissé par Cyclic d'un acte plus tardif, tant que cet acte n'est
  // pas ouvert. Fuites fermées : givres et glacons des neiges de la surface (éclats de glace, champignon blanc
  // d'Iceika), créatures de DivineRPG de la surface et du Nether (matières d'Iceika, éclats de l'End), coffres de When
  // Dungeons Arise (flèches des royaumes), fleurs des coffres de The Bumblezone (rose du Wither, chorus, plantes des
  // royaumes), objets que Cyclic glisse dans les coffres (config/cyclic-loot.toml), tablettes de rituel et grimoires
  // du butin de donjon d'Ars Nouveau. Données générées depuis le contrôle de progression : butin_donnees.js ; contrôle :
  // progression.py verifier. Le butin des blocs relève du verrou de récolte (recolte.js).
  const typesVerrou = [LootType.CHEST, LootType.ARCHAEOLOGY, LootType.ENTITY, LootType.PIGLIN_BARTER,
    LootType.FISHING, LootType.GIFT, LootType.VAULT, LootType.SHEARING, LootType.EQUIPMENT,
    LootType.ADVANCEMENT_REWARD, LootType.GENERIC, LootType.UNKNOWN]
  Object.keys(ARGO_DIMENSIONS_ACTE).forEach(dim => {
    let acteDim = ARGO_DIMENSIONS_ACTE[dim]
    let plusTard = ItemFilter.custom(objet => argoButinActe(objet) > Math.max(acteDim, ARGO_ACTE_OUVERT))
    typesVerrou.forEach(type => event.addTableModifier(type).matchDimension(dim).removeLoot(plusTard))
  })

  // Pommes dorées enchantées : présentes dans plus de cent tables (jusqu'à 42 % par coffre) ; trois coffres sur quatre
  // les changent en pommes dorées, ce qui ramène leur chance près de celle du jeu de base.
  event.addTableModifier(LootType.CHEST).randomChance(0.75)
    .replaceLoot('minecraft:enchanted_golden_apple', 'minecraft:golden_apple', true)
})

// Ce que les créatures lâchent hors des tables de butin (équipement porté, objets ajoutés par le code des mods :
// armure de netherite des monstres au sac à dos de Sophisticated Backpacks, poudre cognitive du Wither de Mystical
// Agriculture...) suit la même règle ; les joueurs gardent tout (tombe). Priorité la plus basse : après les mods qui
// ajoutent leurs objets dans ce même événement.
NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDropsEvent'), event => {
  let entite = null
  let acteDim = 1
  try {
    entite = event.getEntity()
    if (entite.isPlayer() || entite.level.isClientSide()) return
    acteDim = ARGO_DIMENSIONS_ACTE[String(entite.level.dimension)] || 1
    event.getDrops().removeIf(objet => argoButinActe(objet.getItem()) > Math.max(acteDim, ARGO_ACTE_OUVERT))
  } catch (err) {
    console.error('butin : objets lâchés : ' + err)
  }
})
