// Clés d'acte (docs/progression.md, « La clé d'un acte » ; docs/quetes.md, « Clés d'acte »). Chaque clé se fabrique
// avec trois apports, chacun au choix entre plusieurs objets (aucun mod n'est obligatoire) : le butin d'un boss de
// l'acte, un composant de machine et une production de ferme ou de magie. Clic droit : l'acte suivant s'ouvre pour tout
// le serveur (équipe partagée) ; les joueurs présents reçoivent son étape (`argo_acte2`...), ceux qui se connectent plus
// tard aussi. L'étape ouvre les dimensions de l'acte (dimensions.js) et la récolte de ses matières (recolte.js, même
// mémoire du serveur : `argo_ouvert_<étape>`).
let ARGO_CLES = {
  'argo:cle_acte1': { etape: 'argo_acte2', message: "Le Nether s'ouvre : la clé de l'acte I a été tournée par " },
  'argo:cle_acte2': { etape: 'argo_acte3',
    message: "Iceika, Eden et Wildwood s'ouvrent : la clé de l'acte II a été tournée par " },
  'argo:cle_acte3': { etape: 'argo_acte4',
    message: "Apalachia, Skythern, Mortum et Arcana s'ouvrent : la clé de l'acte III a été tournée par " },
  'argo:cle_acte4': { etape: 'argo_acte5', message: "L'End s'ouvre : la clé de l'acte IV a été tournée par " },
  'argo:cle_acte5': { etape: 'argo_acte6', message: "Vethea s'ouvre : la clé de l'acte V a été tournée par " }
}

ServerEvents.tags('item', event => {
  // Acte I : boss au choix (tour 22) : Liche de la nuit, Dragon infernal, Kraken
  event.add('argo:butin_boss_acte1', ['bosses_of_mass_destruction:ancient_anima', 'block_factorys_bosses:dragon_bone',
    'block_factorys_bosses:kraken_tooth'])
  event.add('argo:composant_acte1', ['mekanism:steel_casing', 'create:andesite_casing',
    'industrialforegoing:machine_frame_simple', 'refinedstorage:machine_casing', 'powah:dielectric_casing'])
  event.add('argo:production_acte1', ['mysticalagriculture:prudentium_essence', 'ars_nouveau:source_gem_block',
    'productivebees:honey_treat', 'the_bumblezone:honey_crystal'])
  // Acte II : boss au choix (tour 22) : Gantelet du Nether, Chevalier des enfers, Wither
  event.add('argo:butin_boss_acte2', ['bosses_of_mass_destruction:blazing_eye', 'block_factorys_bosses:knight_sword',
    'minecraft:nether_star'])
  event.add('argo:composant_acte2', ['mekanism:chemical_injection_chamber', 'create:brass_casing',
    'powah:capacitor_blazing', 'industrialforegoing:machine_frame_advanced'])
  // Productions : essence de tertium (cultures), larme de ghast et crème de magma (fermes à créatures), œil de
  // salamandre (Reliquary)
  event.add('argo:production_acte2', ['mysticalagriculture:tertium_essence', 'minecraft:ghast_tear',
    'minecraft:magma_cream', 'reliquary:salamander_eye'])
  // Acte III : boss des royaumes de DivineRPG (Sunstorm à Eden, Termasect à Wildwood ; Iceika n'a pas de boss)
  event.add('argo:butin_boss_acte3', ['divinerpg:eden_heart', 'divinerpg:wildwood_heart'])
  event.add('argo:composant_acte3', ['mekanism:elite_control_circuit', 'mekanism:alloy_reinforced',
    'powah:capacitor_niotic', 'industrialforegoing:range_addon_tier_11'])
  // Productions : essence d'imperium, cultures d'Iceika (baie d'hiver, champignon blanc des glacons) et de Wildwood
  // (moonbulb : ses graines viennent des herbes de Wildwood, d'où son passage de l'acte IV à l'acte III le 2026-11-29)
  event.add('argo:production_acte3', ['mysticalagriculture:imperium_essence', 'divinerpg:winterberry',
    'divinerpg:white_mushroom', 'divinerpg:moonbulb'])
  // Acte IV : Eternal Archer (Apalachia), Experienced Cori (Skythern), boss de Mortum
  event.add('argo:butin_boss_acte4', ['divinerpg:apalachia_heart', 'divinerpg:skythern_heart', 'divinerpg:mortum_heart'])
  event.add('argo:composant_acte4', ['mekanism:ultimate_control_circuit', 'mekanism:alloy_atomic',
    'powah:capacitor_spirited'])
  // Productions : essence de supremium, cultures d'Apalachia (glowbone rose) et de Skythern (fleur du ciel)
  event.add('argo:production_acte4', ['mysticalagriculture:supremium_essence', 'divinerpg:pink_glowbone',
    'divinerpg:sky_flower'])
  // Acte V : Obsidilithe (BOMD), dragon de l'End
  event.add('argo:butin_boss_acte5', ['bosses_of_mass_destruction:obsidian_heart', 'minecraft:dragon_breath'])
  event.add('argo:composant_acte5', ['mekanism:pellet_antimatter', 'powah:capacitor_nitro'])
  event.add('argo:production_acte5', ['mysticalagradditions:insanium_essence', 'minecraft:chorus_fruit',
    'minecraft:shulker_shell'])
})

ServerEvents.recipes(event => {
  event.shaped('argo:cle_acte1', [' B ', 'PCP', 'O O'], {
    B: '#argo:butin_boss_acte1', C: '#argo:composant_acte1', P: '#argo:production_acte1', O: 'minecraft:obsidian'
  }).id('argo:cle_acte1')
  event.shaped('argo:cle_acte2', [' B ', 'PCP', 'R R'], {
    B: '#argo:butin_boss_acte2', C: '#argo:composant_acte2', P: '#argo:production_acte2', R: 'minecraft:blaze_rod'
  }).id('argo:cle_acte2')
  event.shaped('argo:cle_acte3', [' B ', 'PCP', 'G G'], {
    B: '#argo:butin_boss_acte3', C: '#argo:composant_acte3', P: '#argo:production_acte3', G: 'divinerpg:eden_gem'
  }).id('argo:cle_acte3')
  event.shaped('argo:cle_acte4', [' B ', 'PCP', 'E E'], {
    B: '#argo:butin_boss_acte4', C: '#argo:composant_acte4', P: '#argo:production_acte4', E: 'minecraft:ender_eye'
  }).id('argo:cle_acte4')
  event.shaped('argo:cle_acte5', [' B ', 'PCP', 'S S'], {
    B: '#argo:butin_boss_acte5', C: '#argo:composant_acte5', P: '#argo:production_acte5', S: 'minecraft:end_stone'
  }).id('argo:cle_acte5')
})

function argoOuvrirActe(serveur, etape) {
  serveur.persistentData.putBoolean('argo_ouvert_' + etape, true)
  serveur.players.forEach(j => {
    j.stages.add(etape)
    // Paliers des arbres de compétences de cet acte (competences.js ; à la connexion, competences.js s'en charge)
    if (typeof argoCompPaliers === 'function') argoCompPaliers(serveur, j)
  })
}

// Vrai si la clé a servi (elle est alors consommée par l'appelant)
function argoUtiliserCle(joueur, pile, serveur) {
  let cle = ARGO_CLES[String(pile.id)]
  if (!cle) return false
  if (serveur.persistentData.getBoolean('argo_ouvert_' + cle.etape)) {
    joueur.setStatusMessage(Text.gray('Cet acte est déjà ouvert.'))
    if (!joueur.stages.has(cle.etape)) joueur.stages.add(cle.etape)
    return false
  }
  argoOuvrirActe(serveur, cle.etape)
  serveur.tell(Text.gold(cle.message + joueur.username + '.'))
  console.info('clés : ' + String(pile.id) + ' utilisée par ' + joueur.username + ', étape ' + cle.etape + ' ouverte')
  return true
}

ItemEvents.rightClicked(event => {
  if (!ARGO_CLES[String(event.item.id)]) return
  if (argoUtiliserCle(event.player, event.item, event.server)) event.item.shrink(1)
})

// Joueur qui arrive après l'ouverture d'un acte : il en reçoit l'étape
PlayerEvents.loggedIn(event => {
  Object.keys(ARGO_CLES).forEach(id => {
    let etape = ARGO_CLES[id].etape
    if (event.server.persistentData.getBoolean('argo_ouvert_' + etape) && !event.player.stages.has(etape)) {
      event.player.stages.add(etape)
    }
  })
})
