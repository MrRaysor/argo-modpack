// Verrous par acte (étude : docs/etudes/verrous.md ; contrôle : scripts/progression.py verifier). Le contenu d'un acte
// se fabrique avec les matières de ses lieux : Nether à l'acte II, End à l'acte V (actes III et IV : DivineRPG, à
// venir). Les identifiants et formats viennent des recettes exportées du jeu (scripts/registres.py).
ServerEvents.recipes(event => {
  // 1. Recettes qui recréent une matière d'acte avec des ressources d'avant (fuites trouvées par le contrôle).
  ;[
    'reliquary:uncrafting/ghast_tear',             // larme de ghast tirée d'une glande de creeper
    'ars_nouveau:fire_essence_to_charge',          // charges de feu tirées de l'essence de feu d'Ars Nouveau
    'cyclic:solidifier/solidifier_magmacrea',      // crème de magma (puis poudre de blaze) sans Nether
    'cyclic:crusher/magma',                        // crème de magma tirée d'un bloc de magma (océans)
    'cyclic:solidifier/solidifier_ender_endstone', // pierre de l'End faite de grès
    'mob_grinding_utils:beheading/wither_skeleton', // crâne de wither squelette par la scie, même à la surface
    // Hostile Neural Networks : « matière vivante » des simulations changée en matières d'acte. Les simulations
    // marchent dès l'acte I (enderman, et créatures du Nether posées par des structures de surface) ; le butin des
    // créatures passe par la machine de fabrication, qui exige de la netherite (acte II).
    'hostilenetworks:living_matter/hellish/blaze_powder',
    'hostilenetworks:living_matter/hellish/blaze_rod',
    'hostilenetworks:living_matter/hellish/ghast_tear',
    'hostilenetworks:living_matter/hellish/nether_wart',
    'hostilenetworks:living_matter/extraterrestrial/chorus_fruit',
    'hostilenetworks:living_matter/extraterrestrial/end_stone'
  ].forEach(id => event.remove({ id: id }))
  // Marché de Farming for Blockheads (graines et pousses contre une émeraude, acte I) : pas d'arbre du Nether ni de l'End
  ;['hellbark', 'empyreal'].forEach(n => event.remove({ id: 'farmingforblockheads:market/biomesoplenty/' + n + '_sapling' }))

  // 2. Acte II (Nether).
  // Bourrasque déchirante de Reliquary (vol aux plumes) : un bâton de blaze au lieu du bâton de bois.
  event.replaceInput({ id: 'reliquary:rending_gale' }, 'minecraft:stick', 'minecraft:blaze_rod')
  // Refined Storage et ses extensions de disques (Extra Disks, ExtraStorage) : aucun verrou d'acte, disques infinis
  // compris (exception voulue par l'utilisateur, tour 38). Les paliers des actes II à IV sont retirés.
  // Mine du Nether de MineColonies : ses expéditions, toutes virtuelles (aucun voyage, le verrou des dimensions ne les
  // voit pas), rapportent larmes de ghast, crème de magma, verrues et débris antiques. Sa recherche (« Open the Nether »,
  // 3 roches noires dorées) ne suffit pas : des structures de la surface en contiennent (IDAS, YUNG's). Un bâton de
  // blaze en plus dans le bloc du bâtiment (les blazes ne donnent rien hors du Nether, butin.js).
  event.remove({ id: 'minecolonies:blockhutnetherworker' })
  event.shaped('minecolonies:blockhutnetherworker', ['XTX', 'XBX', 'XRX'], {
    X: '#minecraft:planks', T: 'structurize:sceptergold', B: 'minecraft:obsidian', R: 'minecraft:blaze_rod'
  }).id('minecolonies:blockhutnetherworker')
  // Roche-mère de DivineRPG (masses de roche-mère et de furie : 13,5 et 16 dégâts, 18 et 19 par seconde, au-dessus de
  // l'acte I ; épée, outils ; son armure se fait déjà sur l'armure de torridite du Nether) : la pierre d'ombre, d'où
  // vient le fragment de roche-mère, naît d'un bloc d'ombre jeté dans le feu infernal (torridite du Nether, comme le
  // lingot de pierre infernale) au lieu du goudron de la surface.
  event.remove({ id: 'divinerpg:fire_conversion/smoldering_tar/shadow_stone' })
  event.custom({
    type: 'divinerpg:fire_conversion',
    input_item: { tag: 'divinerpg:storage_blocks/shadow' },
    input_state: { block: 'divinerpg:hellfire', predicate_type: 'minecraft:block_match' },
    output_item: { id: 'divinerpg:shadow_stone', count: 1 },
    output_state: { state: { Name: 'minecraft:air' }, type: 'minecraft:simple_state_provider' }
  }).id('argo:divinerpg/fire_conversion/hellfire/shadow_stone')

  // 3. Gardés à l'acte I malgré le Nether fermé (objets de confort qui ne passaient à l'acte II que pour un ingrédient).
  // Réceptacle de familier de Tombstone (protège les compagnons, voulu par l'utilisateur) : des membranes de phantom au
  // lieu des larmes de ghast.
  event.remove({ id: 'tombstone:receptacle_of_familiar' })
  event.shaped('tombstone:receptacle_of_familiar', ['MFM', 'FDF', 'MFM'], {
    M: 'minecraft:phantom_membrane', F: '#c:ingots/iron', D: 'tombstone:impregnated_diamond'
  }).id('tombstone:receptacle_of_familiar')
  // Entonnoir d'absorption de Mob Grinding Utils (base des fermes à monstres) : une perle de l'Ender au lieu de l'œil.
  event.replaceInput({ id: 'mob_grinding_utils:recipe_absorption_hopper' }, 'minecraft:ender_eye', 'minecraft:ender_pearl')

  // 4. Actes III et IV (dimensions de DivineRPG). Matériaux : gemmes des dimensions (trois fragments du minerai de la
  // dimension font une gemme) ; acte III : Eden (Iceika et Wildwood sont du même acte) ; acte IV : Skythern, Mortum ou Starlight (#argo:gemme_acte4).
  // Cristal niotic de Powah (réacteurs de 25 000 FE/t) : une gemme d'Eden ; cristal spirited (100 000 FE/t) : une matière
  // de l'acte IV (#argo:gemme_acte4). Panneaux, générateurs et cellules de ces paliers suivent leurs cristaux.
  event.remove({ id: 'powah:energizing/niotic_crystal' })
  event.custom({
    type: 'powah:energizing', energy: 300000,
    ingredients: [{ tag: 'c:gems/diamond' }, { item: 'divinerpg:eden_gem' }],
    result: { id: 'powah:crystal_niotic', count: 1 }
  }).id('powah:energizing/niotic_crystal')
  event.remove({ id: 'powah:energizing/spirited_crystal' })
  event.custom({
    type: 'powah:energizing', energy: 1000000,
    ingredients: [{ tag: 'c:gems/emerald' }, { tag: 'argo:gemme_acte4' }],
    result: { id: 'powah:crystal_spirited', count: 1 }
  }).id('powah:energizing/spirited_crystal')
  // Industrial Foregoing, acte III : module de portée maximale (tous les outils Infinity l'exigent) et duplicateur de
  // créatures : des gemmes d'Eden ; constructeur de Wither (étoiles du Nether à la chaîne) : des âmes d'Eden.
  event.remove({ id: 'industrialforegoing:dissolution_chamber/range_addon_tier_11' })
  event.custom({
    type: 'industrialforegoing:dissolution_chamber', processingTime: 200,
    input: [{ item: 'minecraft:redstone' }, { item: 'minecraft:redstone' }, { item: 'minecraft:glass_pane' },
      { item: 'minecraft:glass_pane' }, { item: 'minecraft:emerald' }, { item: 'minecraft:emerald' },
      { item: 'divinerpg:eden_gem' }, { item: 'divinerpg:eden_gem' }],
    inputFluid: { fluid: 'industrialforegoing:latex', amount: 1000 },
    output: { id: 'industrialforegoing:range_addon_tier_11', count: 1, components: { 'titanium:augments': { Range: 11.0 } } }
  }).id('industrialforegoing:dissolution_chamber/range_addon_tier_11')
  event.replaceInput({ id: 'industrialforegoing:mob_duplicator' }, 'minecraft:emerald', 'divinerpg:eden_gem')
  event.replaceInput({ id: 'industrialforegoing:wither_builder' }, 'minecraft:soul_sand', 'divinerpg:eden_soul')
  // Industrial Foregoing, acte IV : socles des foreuses laser (minerais et fluides à volonté) : une matière de l'acte IV (#argo:gemme_acte4 : gemme de Mortum ou de Skythern, starlit diamond).
  event.replaceInput({ id: 'industrialforegoing:ore_laser_base' }, '#c:dusts/redstone', '#argo:gemme_acte4')
  event.replaceInput({ id: 'industrialforegoing:fluid_laser_base' }, 'minecraft:redstone', '#argo:gemme_acte4')

  // Mekanism Tools : l'obsidienne raffinée (meilleure armure de Mekanism Tools) passe à l'acte III, une gemme d'Eden à
  // la place d'un lingot dans chaque recette ; ses valeurs sont ramenées au niveau de cet acte
  // (config/Mekanism/tools-materials-startup.toml). La paxel suit ses outils.
  ;[
    ['armor/helmet', 'helmet', ['IGI', 'I I']], ['armor/chestplate', 'chestplate', ['I I', 'IGI', 'III']],
    ['armor/leggings', 'leggings', ['IGI', 'I I', 'I I']], ['armor/boots', 'boots', ['I I', 'G I']],
    ['tools/sword', 'sword', ['I', 'G', 'R']], ['tools/pickaxe', 'pickaxe', ['IGI', ' R ', ' R ']],
    ['tools/axe', 'axe', ['IG', 'IR', ' R']], ['tools/shovel', 'shovel', ['I', 'G', 'R']],
    ['tools/hoe', 'hoe', ['IG', ' R', ' R']]
  ].forEach(piece => {
    let rid = 'mekanismtools:refined_obsidian/' + piece[0]
    event.remove({ id: rid })
    let cles = { I: '#c:ingots/refined_obsidian', G: 'divinerpg:eden_gem' }
    if (piece[0].startsWith('tools/')) cles.R = '#c:rods/wooden'  // une clé inutilisée fait échouer la recette
    event.shaped('mekanismtools:refined_obsidian_' + piece[1], piece[2], cles).id(rid)
  })
  event.remove({ id: 'mekanismtools:refined_obsidian/shield' })
  event.shaped('mekanismtools:refined_obsidian_shield', ['IPI', 'IGI', ' I '], {
    I: '#c:ingots/refined_obsidian', P: 'minecraft:shield', G: 'divinerpg:eden_gem'
  }).id('mekanismtools:refined_obsidian/shield')

  // Vol : acte III (choix de l'utilisateur, 2026-11-29), avec les montures volantes (iceandfire.js) ; le vol libre et
  // créatif reste à l'acte V (élytres, module de gravité de Mekanism, augment de Mystical Agriculture). Réacteur
  // dorsal de Mekanism (vol à l'hydrogène, acte I) : un alliage renforcé (acte III) au lieu du circuit de base ; le
  // réacteur blindé part de lui. Rituel de vol d'Ars Nouveau (vol autour du brasier, acte I) : une gemme d'Eden au lieu
  // de la perle. Aéronefs de Create Aeronautics : leur portance (brûleur et évent de vapeur des ballons, acte I ;
  // paliers d'hélice et hélices, acte I et II) prend une gemme d'Eden ; la lévitite attend déjà l'End. Hélices
  // d'andésite et de bois (poussée quand on les fait tourner, sans palier ; l'une se change en l'autre) : oubliées
  // jusqu'au 2026-12-01, vues par l'onglet Create des quêtes ; la recette de base prend aussi la gemme.
  event.remove({ id: 'mekanism:jetpack' })
  event.custom({
    type: 'mekanism:mek_data', category: 'misc', pattern: ['SCS', 'ITI', ' I '],
    key: { C: { item: 'mekanism:alloy_reinforced' }, I: { tag: 'c:ingots/tin' }, S: { tag: 'c:ingots/steel' },
      T: { item: 'mekanism:basic_chemical_tank' } },
    result: { id: 'mekanism:jetpack', count: 1 }
  }).id('mekanism:jetpack')
  event.replaceInput({ id: 'ars_nouveau:ritual_flight' }, 'minecraft:ender_pearl', 'divinerpg:eden_gem')
  event.replaceInput({ id: 'aeronautics:adjustable_burner' }, 'create:andesite_alloy', 'divinerpg:eden_gem')
  event.replaceInput({ id: 'aeronautics:steam_vent' }, '#c:plates/gold', 'divinerpg:eden_gem')
  ;['aeronautics:propeller_bearing', 'aeronautics:gyroscopic_propeller_bearing']
    .forEach(id => event.replaceInput({ id: id }, '#minecraft:wooden_slabs', 'divinerpg:eden_gem'))
  event.replaceInput({ id: 'aeronautics:smart_propeller' }, 'create:propeller', 'divinerpg:eden_gem')
  event.replaceInput({ id: 'aeronautics:andesite_propeller' }, '#minecraft:wooden_slabs', 'divinerpg:eden_gem')
  // Balai de Touhou Little Maid (vol, recette d'autel ; œil de l'Ender, acte II) : une gemme d'Eden (vu le 2026-12-01
  // par l'onglet des compagnons). Recette d'autel refaite à l'identique, la gemme en plus de l'œil.
  event.remove({ id: 'touhou_little_maid:altar_recipe/broom' })
  event.custom({
    type: 'touhou_little_maid:altar_recipe_serializers', category: 'misc', entity: 'minecraft:item',
    group: 'altar_recipe', lang: 'jei.touhou_little_maid.altar_craft.item_craft.result', power: 0.2,
    ingredients: [{ item: 'minecraft:hay_block' }, { item: 'minecraft:hay_block' }, { item: 'minecraft:hay_block' },
      { tag: 'c:rods/wooden' }, { tag: 'c:rods/wooden' }, { item: 'divinerpg:eden_gem' }],
    result: { count: 1, id: 'touhou_little_maid:broom' }
  }).id('touhou_little_maid:altar_recipe/broom')
  // Ceinture de lévitation (accroupi en l'air, on remonte jusqu'à 5 blocs au-dessus de tout bloc, eau comprise) et
  // anneau de saut (sauts en l'air contre du mana) d'Ars Nouveau : acte III comme le vol (choix de l'utilisateur,
  // tour 41). Recettes d'appareil d'enchantement refaites à l'identique (le remplacement n'y est pas sûr), une gemme
  // d'Eden en plus (la ceinture : à la place d'une plume).
  ;['ars_nouveau:belt_of_levitation', 'ars_nouveau:jump_ring'].forEach(id => event.remove({ id: id }))
  event.custom({
    type: 'ars_nouveau:enchanting_apparatus', keepNbtOfReagent: false, sourceCost: 0,
    pedestalItems: [{ tag: 'c:ingots/gold' }, { tag: 'c:ingots/gold' }, { tag: 'c:ingots/gold' },
      { tag: 'c:ingots/gold' }, { item: 'minecraft:feather' }, { item: 'minecraft:feather' },
      { item: 'divinerpg:eden_gem' }, { item: 'ars_nouveau:air_essence' }],
    reagent: { item: 'ars_nouveau:mundane_belt' },
    result: { count: 1, id: 'ars_nouveau:belt_of_levitation' }
  }).id('ars_nouveau:belt_of_levitation')
  event.custom({
    type: 'ars_nouveau:enchanting_apparatus', keepNbtOfReagent: false, sourceCost: 0,
    pedestalItems: [{ item: 'ars_nouveau:wilden_wing' }, { item: 'ars_nouveau:wilden_wing' },
      { item: 'ars_nouveau:wilden_wing' }, { item: 'ars_nouveau:air_essence' }, { item: 'divinerpg:eden_gem' }],
    reagent: { item: 'ars_nouveau:ring_of_potential' },
    result: { count: 1, id: 'ars_nouveau:jump_ring' }
  }).id('ars_nouveau:jump_ring')
  // Bourrasque déchirante de Reliquary (vol aux plumes, acte II ; aussi dans les cités de l'End) : une gemme d'Eden au
  // lieu du bâton de blaze.
  event.replaceInput({ id: 'reliquary:rending_gale' }, 'minecraft:blaze_rod', 'divinerpg:eden_gem')
  // Revue du vol (2026-12-11, scripts/vol.py, docs/etudes/vol.md) : trois oublis, à l'acte III comme le reste du vol.
  // Zip Gun d'Ad Astra (propulsion à l'oxygène, deux en main pour pousser plus fort ; acier et réservoir, acte I) :
  // une gemme d'Eden au lieu des tiges d'acier. Bloc de lévitation de Bosses of Mass Destruction (vol créatif dans une
  // colonne de 7 x 7, acte II par l'œil ardent du Gantelet) : gemmes d'Eden au lieu des lingots d'or, comme le rituel
  // de vol d'Ars Nouveau. Saut multiple de Cyclic (enchantement Multi-Jump : un à trois sauts en l'air sur des bottes
  // ou un plastron, tiré de la table dès l'acte I) : retiré de la table, des échanges et du butin
  // (data/minecraft/tags/enchantment/non_treasure.json), son livre se fabrique avec une gemme d'Eden, comme l'anneau
  // de saut d'Ars Nouveau (tour 41) ; l'enclume le monte ensuite jusqu'au niveau III.
  event.replaceInput({ id: 'ad_astra:zip_gun' }, '#ad_astra:steel_rods', 'divinerpg:eden_gem')
  event.replaceInput({ id: 'bosses_of_mass_destruction:levitation_block' }, 'minecraft:gold_ingot', 'divinerpg:eden_gem')
  event.shapeless(Item.of('minecraft:enchanted_book[stored_enchantments={levels:{"cyclic:launch":1}}]'),
    ['minecraft:book', 'divinerpg:eden_gem', 'minecraft:rabbit_foot', 'minecraft:feather']).id('argo:livre_saut_multiple')
  // Cape du crépuscule de Reliquary (2026-11-30, coupée la veille) : dans le noir (lumière 4 au plus), aucune
  // créature ne cible le porteur, boss compris, même s'il l'attaque ; faisable dès l'acte I. Principe de
  // l'utilisateur : verrouiller par acte, pas pour toute la partie. Acte VI : lingots de calorite au lieu du fer.
  event.replaceInput({ id: 'reliquary:twilight_cloak' }, '#c:ingots/iron', 'ad_astra:calorite_ingot')
  // Anciennes coupes : rendues à l'acte VI (2026-11-30, principe de l'utilisateur : verrouiller par acte, jamais pour
  // toute la partie). Ces objets annulent une part de la difficulté ; à l'acte VI (planètes), ils deviennent des
  // récompenses de fin de partie : un lingot de calorite (Ad Astra) remplace un de leurs ingrédients. Restent coupés
  // (coupes.js) : désassembleur et tome d'alkahestrie (duplications), bombe Infinity (explosion géante), livre
  // Invincible (immunité totale), mangeurs de tronçons (ralentissement du serveur).
  // Cyclic : armure et outils de cristal (35 points d'armure, au plafond du jeu de 30), canon laser (20 dégâts, 12
  // jusqu'à 6 000 blocs), charme anti-effets (immunité à tous les effets), chorus spectral (traverser les murs).
  ;['crystal_helmet', 'crystal_chestplate', 'crystal_leggings', 'crystal_boots', 'crystal_sword', 'crystal_pickaxe',
    'crystal_axe', 'crystal_shovel', 'crystal_hoe']
    .forEach(o => event.replaceInput({ id: 'cyclic:' + o }, 'cyclic:gem_obsidian', 'ad_astra:calorite_ingot'))
  // Solidificateur de Cyclic : replaceInput sans effet sur ce type, d'où remove + custom (recettes du mod recopiées)
  let solidificateur = (id, ingredients, energie, melange, resultat) => {
    event.remove({ id: id })
    event.custom({ type: 'cyclic:solidifier', ingredients: ingredients, energy: energie, mix: melange, result: resultat }).id(id)
  }
  solidificateur('cyclic:solidifier/solidifier_laser_cannon',
    [{ item: 'ad_astra:calorite_ingot' }, { item: 'minecraft:diamond_block' }, { item: 'minecraft:dark_prismarine' }],
    { rfpertick: 1000, ticks: 200 }, { tag: 'c:amethyst', amount: 4000 }, { count: 1, id: 'cyclic:laser_cannon' })
  // Charme de garde de Dark Utilities (« écarte les effets négatifs », comme le charme anti-potion de Cyclic juste
  // dessous) : même acte, VI (vu le 2026-12-01 par l'onglet des outils) ; un lingot de calorite au lieu de l'or.
  event.replaceInput({ id: 'darkutils:crafting/charms/charm_pride' }, '#c:ingots/gold', 'ad_astra:calorite_ingot')
  solidificateur('cyclic:solidifier/solidifier_charm_antipotion',
    [{ tag: 'c:nuggets/copper' }, { item: 'ad_astra:calorite_ingot' }, { item: 'minecraft:amethyst_shard' }],
    { rfpertick: 200, ticks: 100 }, { tag: 'c:ender', amount: 2000 }, { count: 1, id: 'cyclic:charm_antipotion' })
  solidificateur('cyclic:solidifier/solidifier_charm_antipotion0',
    [{ tag: 'c:nuggets/copper' }, { item: 'ad_astra:calorite_ingot' }, { item: 'minecraft:ender_pearl' }],
    { rfpertick: 200, ticks: 100 }, { tag: 'c:amethyst', amount: 200 }, { count: 1, id: 'cyclic:charm_antipotion' })
  solidificateur('cyclic:solidifier/solidifier_chorus_spectral',
    [{ item: 'ad_astra:calorite_ingot' }, { item: 'minecraft:chorus_fruit' }, { item: 'minecraft:glowstone_dust' }],
    { rfpertick: 200, ticks: 100 }, { tag: 'c:ender', amount: 100 }, { count: 4, id: 'cyclic:chorus_spectral' })
  // L2 Complements : totem éternel du rêve (totem réutilisable), livre Éternel (objets inusables)
  event.replaceInput({ id: 'l2complements:craft/eternal_totem_of_dream' }, 'l2complements:force_field', 'ad_astra:calorite_ingot')
  event.replaceInput({ id: 'l2complements:enchantments/eternal' }, 'minecraft:lapis_lazuli', 'ad_astra:calorite_ingot')
  // Reliquary : charme de monstre et ceinture (un type de monstre ne vous attaque plus ; boss exclus, coupes.js). Le
  // charme est d'un type propre à Reliquary (replaceInput sans effet) : remove + custom, recette du mod recopiée.
  event.replaceInput({ id: 'reliquary:mob_charm_belt' }, '#c:leathers', 'ad_astra:calorite_ingot')
  event.remove({ id: 'reliquary:mob_charm' })
  event.custom({
    'neoforge:conditions': [{ type: 'reliquary:charm_enabled' }], type: 'reliquary:mob_charm', category: 'misc',
    key: { F: { item: 'reliquary:mob_charm_fragment' }, L: { item: 'ad_astra:calorite_ingot' }, S: { tag: 'c:strings' } },
    pattern: ['FLF', 'FSF', 'F F'], result: { count: 1, id: 'reliquary:mob_charm' }
  }).id('reliquary:mob_charm')

  // L2 Complements (dépendance de L2Hostility, 2026-11-29) : armures de sculkium (30 points, robustesse 16, vie et
  // vitesse en plus ; outils qui cassent tout à la même vitesse) et d'éternium (robustesse 40, presque inusables)
  // faisables dès l'acte I (éclats d'os du Warden, éclat d'explosion, pépites des créatures à traits : modificateurs de
  // butin que le contrôle ne lisait pas). Acte IV : une matière de l'acte IV (#argo:gemme_acte4) dans chaque pièce de sculkium (la voie par
  // gabarit est retirée) et dans le gabarit d'éternité, d'où passent toutes les pièces d'éternium.
  ;[
    ['helmet', ['AGA', 'A A']], ['chestplate', ['A A', 'AGA', 'AAA']], ['leggings', ['AGA', 'A A', 'A A']],
    ['boots', ['A A', 'G A']], ['sword', ['A', 'G', 'B']], ['axe', ['AG', 'AB', ' B']], ['pickaxe', ['AGA', ' B ', ' B ']],
    ['shovel', ['A', 'G', 'B']], ['hoe', ['AA', ' G', ' B']]
  ].forEach(piece => {
    let base = 'l2complements:generated_tools/sculkium/'
    event.remove({ id: base + 'craft/sculkium_' + piece[0] })
    event.remove({ id: base + 'upgrade/sculkium_' + piece[0] })
    let cles = { A: 'l2complements:sculkium_ingot', G: '#argo:gemme_acte4' }
    if (piece[1].join('').indexOf('B') >= 0) cles.B = 'minecraft:netherite_ingot'  // une clé inutilisée fait échouer la recette
    event.shaped('l2complements:sculkium_' + piece[0], piece[1], cles).id(base + 'craft/sculkium_' + piece[0])
  })
  event.replaceInput({ id: 'l2complements:craft/eternal_upgrade_smithing_template' }, 'minecraft:obsidian', '#argo:gemme_acte4')
  // Golems d'éternium de Modular Golems (invulnérables, 1 000 PV ; 2026-12-02) : même verrou que l'équipement, la gemme
  // de l'acte IV (#argo:gemme_acte4), par la plaque d'éternium (startup_scripts/golems_eternium.js), matière des pièces de golem.
  // 9 plaques par fabrication (2026-12-08, demande de l'hôte) : une pièce de golem en demande 9, une fabrication suffit.
  event.shaped('9x argo:plaque_eternium', ['LLL', 'LGL', 'LLL'], {
    L: 'l2complements:eternium_ingot', G: '#argo:gemme_acte4'
  }).id('argo:plaque_eternium')

  // Grimoire d'archimage d'Ars Nouveau (glyphes de rang 3, mana au plus haut) : livre d'apprenti (acte II), étoile du
  // Nether et tribut de la Chimère sauvage, invocable dès l'acte I : faisable dès l'acte II, la magie entière en un
  // acte. Deux gemmes d'Eden au lieu des émeraudes : acte III (2026-11-29). Recette remplacée entière : replaceInput
  // n'agit pas sur ce type (ars_nouveau:book_upgrade), vu dans l'export du jeu.
  event.remove({ id: 'ars_nouveau:archmage_book_upgrade' })
  event.custom({
    type: 'ars_nouveau:book_upgrade', category: 'misc',
    ingredients: [{ item: 'ars_nouveau:apprentice_spell_book' }, { tag: 'c:ender_pearls' }, { tag: 'c:ender_pearls' },
      { tag: 'c:ender_pearls' }, { item: 'divinerpg:eden_gem' }, { item: 'divinerpg:eden_gem' },
      { item: 'minecraft:totem_of_undying' }, { item: 'minecraft:nether_star' }, { item: 'ars_nouveau:wilden_tribute' }],
    result: { id: 'ars_nouveau:archmage_spell_book', count: 1 }
  }).id('ars_nouveau:archmage_book_upgrade')

  // Apothic Enchanting (2026-11-29) : ses niveaux maximaux dépassent ceux du jeu de base (Tranchant IX, Fortune VIII,
  // Protection VIII) et la puissance de la table vient des étagères. Puissance par acte : I 45 (étagères marines, sans
  // infusion), II 65 (Nether ; l'étagère marine infusée exige désormais 50 d'éterna, que seules celles du Nether
  // donnent), III 75 (Deep Dark : une gemme d'Eden dans l'étagère dormante), IV 80 (sculk : deux matières de l'acte IV, #argo:gemme_acte4),
  // V 100 (End, déjà). L'infusion se juge à l'éterna de la table : contrôle à l'œil (le modèle ne lit pas ces exigences).
  event.remove({ id: 'apothic_enchanting:infusion/infused_seashelf' })
  event.custom({
    type: 'apothic_enchanting:infusion', input: { item: 'apothic_enchanting:seashelf' },
    requirements: { eterna: 50.0, quanta: 15.0, arcana: 10.0 },
    result: { id: 'apothic_enchanting:infused_seashelf', count: 1 }
  }).id('apothic_enchanting:infusion/infused_seashelf')
  event.remove({ id: 'apothic_enchanting:dormant_deepshelf' })
  event.shaped('apothic_enchanting:dormant_deepshelf', ['EEE', 'BGB', 'EEE'], {
    E: 'minecraft:cracked_deepslate_tiles', B: 'minecraft:book', G: 'divinerpg:eden_gem'
  }).id('apothic_enchanting:dormant_deepshelf')
  ;[['echoing_sculkshelf', 'echoing_deepshelf'], ['soul_touched_sculkshelf', 'soul_touched_deepshelf']].forEach(e => {
    event.remove({ id: 'apothic_enchanting:' + e[0] })
    event.shaped('apothic_enchanting:' + e[0], ['GTG', 'SBS', 'SCS'], {
      T: 'apothic_enchanting:warden_tendril', B: 'apothic_enchanting:' + e[1], S: 'minecraft:sculk',
      C: 'minecraft:sculk_catalyst', G: '#argo:gemme_acte4'
    }).id('apothic_enchanting:' + e[0])
  })

  // Mystical Agriculture : chaque palier d'essence s'ouvre avec son acte, et avec lui les graines de ressources, les
  // outils et les armures de ce palier (épée d'imperium : 17 dégâts, de supremium : 24 ; netherite : 8). Une matière
  // d'acte par essence : tertium (acte II) poudre de blaze, imperium (III) fragments d'Eden, supremium (IV) fragments
  // de l'acte IV (#argo:fragments_acte4), insanium (V, Mystical Agradditions) carapace de shulker. Le cristal d'infusion s'use comme avant.
  ;[
    ['mysticalagriculture:tertium_essence', 'mysticalagriculture:prudentium_essence', 'minecraft:blaze_powder'],
    ['mysticalagriculture:imperium_essence', 'mysticalagriculture:tertium_essence', 'divinerpg:eden_fragments'],
    ['mysticalagriculture:supremium_essence', 'mysticalagriculture:imperium_essence', '#argo:fragments_acte4'],
    ['mysticalagradditions:insanium_essence', 'mysticalagriculture:supremium_essence', 'minecraft:shulker_shell']
  ].forEach(palier => {
    event.remove({ id: palier[0] })
    event.shaped(palier[0], ['M# ', '#X#', ' # '], {
      M: palier[2], '#': palier[1], X: '#mysticalagriculture:infusion_crystals'
    }).id(palier[0])
  })
  // Fusion de blocs (quatre blocs et le cristal maître, lui-même de l'acte IV) : seule celle de l'insanium sautait son
  // acte ; une carapace de shulker comme pour l'essence.
  event.remove({ id: 'mysticalagradditions:insanium_block_combine' })
  event.shaped('mysticalagradditions:insanium_block', ['SE ', 'ECE', ' E '], {
    S: 'minecraft:shulker_shell', E: 'mysticalagriculture:supremium_block', C: 'mysticalagriculture:master_infusion_crystal'
  }).id('mysticalagradditions:insanium_block_combine')

  // Mekanism par acte (carte ; option B choisie par l'utilisateur au tour 20) : de base à l'acte I (minerais doublés
  // puis triplés), avancé à l'acte II (minerais quadruplés), élite à l'acte III, ultime à l'acte IV, fusion et
  // antimatière à l'acte V. Élite et ultime passent par leurs alliages : l'alliage renforcé s'infuse à partir d'une
  // gemme d'Eden, l'alliage atomique à partir d'une matière de l'acte IV (#argo:gemme_acte4) (au lieu de l'alliage du palier d'avant). Les
  // circuits élite et ultimes faits directement à l'infuseur sautaient ces alliages : retirés.
  event.remove({ id: 'mekanism:metallurgic_infusing/alloy/reinforced' })
  event.custom({
    type: 'mekanism:metallurgic_infusing', per_tick_usage: false,
    item_input: { item: 'divinerpg:eden_gem', count: 1 },
    chemical_input: { tag: 'mekanism:diamond', amount: 20 },
    output: { id: 'mekanism:alloy_reinforced', count: 1 }
  }).id('mekanism:metallurgic_infusing/alloy/reinforced')
  event.remove({ id: 'mekanism:metallurgic_infusing/alloy/atomic' })
  event.custom({
    type: 'mekanism:metallurgic_infusing', per_tick_usage: false,
    item_input: { tag: 'argo:gemme_acte4', count: 1 },
    chemical_input: { tag: 'mekanism:refined_obsidian', amount: 40 },
    output: { id: 'mekanism:alloy_atomic', count: 1 }
  }).id('mekanism:metallurgic_infusing/alloy/atomic')
  event.remove({ id: 'mekanism:control_circuit/infused_elite' })
  event.remove({ id: 'mekanism:control_circuit/infused_ultimate' })
  // Chambre d'injection chimique (minerais quadruplés, acte II) : elle exigeait l'élite ; circuits avancés et bâtons
  // de blaze à la place (son contenu passe de la chambre de purification, comme avant).
  event.remove({ id: 'mekanism:chemical_injection_chamber' })
  event.custom({
    type: 'mekanism:mek_data', category: 'misc', pattern: ['ACA', 'I#I', 'ACA'],
    key: { A: { item: 'minecraft:blaze_rod' }, C: { tag: 'c:circuits/advanced' }, I: { tag: 'c:ingots/gold' },
      '#': { item: 'mekanism:purification_chamber' } },
    result: { id: 'mekanism:chemical_injection_chamber', count: 1 }
  }).id('mekanism:chemical_injection_chamber')
  // Fusion (contrôleur du réacteur : souffle du dragon) et antimatière (port du SPS : carapace de shulker) : acte V.
  event.replaceInput({ id: 'mekanismgenerators:reactor/controller' }, '#c:glass_panes', 'minecraft:dragon_breath')
  event.remove({ id: 'mekanism:sps_port' })
  event.shaped('mekanism:sps_port', ['S# ', '#C#', ' # '], {
    S: 'minecraft:shulker_shell', '#': 'mekanism:sps_casing', C: '#c:circuits/ultimate'
  }).id('mekanism:sps_port')

  // 5. Acte V (End).
  // Cristal nitro de Powah (500 000 FE/t par réacteur, au niveau de la fusion de Mekanism) : souffle du dragon.
  event.remove({ id: 'powah:energizing/nitro_crystal' })
  event.custom({
    type: 'powah:energizing',
    ingredients: [{ tag: 'c:nether_stars' }, { tag: 'c:storage_blocks/redstone' }, { tag: 'c:storage_blocks/redstone' },
      { item: 'powah:blazing_crystal_block' }, { item: 'minecraft:dragon_breath' }],
    energy: 20000000,
    result: { id: 'powah:crystal_nitro', count: 16 }
  }).id('powah:energizing/nitro_crystal')
  // Charme d'antigravité de Cyclic (marcher dans les airs) : une carapace de shulker, au temps des élytres.
  event.remove({ id: 'cyclic:solidifier/solidifier_charm_antigravity' })
  event.custom({
    type: 'cyclic:solidifier',
    ingredients: [{ item: 'minecraft:bone_block' }, { item: 'cyclic:gem_obsidian' }, { item: 'minecraft:shulker_shell' }],
    mix: { tag: 'c:amethyst', amount: 1000 },
    energy: { rfpertick: 200, ticks: 100 },
    result: { id: 'cyclic:charm_antigravity', count: 1 }
  }).id('cyclic:solidifier/solidifier_charm_antigravity')
})
