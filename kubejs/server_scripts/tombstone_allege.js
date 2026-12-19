// Tombstone allégé (décision de l'utilisateur du 2026-11-27) : on garde la tombe et le réceptacle de familier, avec ce
// qui le fait marcher (aiguille d'os, diamant imprégné, tombes décoratives hantées par une âme, Ankh de prière qui les
// apaise). Le reste est coupé : réglages dans pack/config/tombstone-*.toml (objets, enchantements, potions, alignement,
// gardien des tombes, sièges, fêtes) ; ici les recettes, les enchantements des butins et les succès ; l'écran des
// aptitudes et JEI dans client_scripts/tombstone_masquer.js. Listes tirées du jar de Tombstone 9.5.6 : à revoir à chaque
// mise à jour du mod (docs/mods.md).

const TOMBSTONE_RECETTES_COUPEES = [
  'bone_scepter', 'book_of_disenchantment', 'book_of_magic_impregnation', 'book_of_oblivion', 'book_of_recycling',
  'book_of_repairing', 'book_of_scribe', 'book_of_soulbound', 'dust_of_frost', 'dust_of_vanishing',
  'enchanted_grave_key', 'fishing_rod_of_misadventure', 'scroll_of_aquatic_life', 'scroll_of_feather_fall',
  'scroll_of_frost_resistance', 'scroll_of_knowledge', 'scroll_of_lightning_resistance', 'scroll_of_mercy',
  'scroll_of_preservation', 'scroll_of_purification', 'scroll_of_reach', 'scroll_of_true_sight',
  'scroll_of_unstable_intangibility', 'smoke_ball', 'strange_scroll', 'strange_tablet', 'tablet_of_assistance',
  'tablet_of_cupidity', 'tablet_of_guard', 'tablet_of_home', 'tablet_of_recall', 'voodoo_poppet'
]

const TOMBSTONE_SUCCES_RETIRES = [
  'adventure/ally_enhancer', 'adventure/almost_unkillable', 'adventure/ambush', 'adventure/ancient_fishing_rod',
  'adventure/ancient_knowledge', 'adventure/ashes_and_bones', 'adventure/bone_crusher',
  'adventure/cancel_ghostly_shape', 'adventure/capture_soul', 'adventure/chain_death', 'adventure/choose_grave_type',
  'adventure/choose_knowledge', 'adventure/color_smoke_ball', 'adventure/combine_in_inventory',
  'adventure/command_undead_servant', 'adventure/consume_soul', 'adventure/create_decorative_grave',
  'adventure/create_familiar_receptacle', 'adventure/create_fishing_rod', 'adventure/create_grave_marble',
  'adventure/create_grave_plate', 'adventure/create_imbued_arrow', 'adventure/create_magic_scroll',
  'adventure/create_magic_tablet', 'adventure/create_smoke_ball', 'adventure/create_spectral_potion',
  'adventure/create_strange_scroll', 'adventure/create_strange_tablet', 'adventure/create_voodoo_poppet',
  'adventure/crime_in_town', 'adventure/discreet_search', 'adventure/disenchanter', 'adventure/drink_me_eat_me',
  'adventure/drink_potion_of_earthly_garden', 'adventure/easy_opening', 'adventure/enchant_fishing_rod',
  'adventure/enchant_grave_key', 'adventure/enchant_voodoo_poppet', 'adventure/engrave_decorative_grave',
  'adventure/engrave_grave_plate', 'adventure/exorcism', 'adventure/find_ancient_tablet',
  'adventure/find_grave_dust', 'adventure/find_lost_tablet', 'adventure/find_lost_tablet_exploration',
  'adventure/find_lost_tablet_treasure', 'adventure/find_lost_tablet_village', 'adventure/first_grave',
  'adventure/first_knowledge', 'adventure/first_pray', 'adventure/fortuitous_militia', 'adventure/free_soul',
  'adventure/funeral_theft', 'adventure/genocide', 'adventure/great_protector', 'adventure/guardian_of_eternity',
  'adventure/impregnated_bone_needle', 'adventure/impregnated_receptacle', 'adventure/impregnator',
  'adventure/knowledge_wasted', 'adventure/magic_siphoner', 'adventure/master_ally_enhancer',
  'adventure/master_disenchanter', 'adventure/master_impregnator', 'adventure/master_of_escape',
  'adventure/master_of_exorcism', 'adventure/master_of_zombify', 'adventure/master_recycler',
  'adventure/master_repairer', 'adventure/master_scribe', 'adventure/master_siphoner',
  'adventure/master_tomb_raider', 'adventure/master_wololo', 'adventure/mastery_1', 'adventure/mastery_2',
  'adventure/mutual_aid', 'adventure/neighborhood_brawl', 'adventure/new_path', 'adventure/pray_of_protection',
  'adventure/prayer_of_empathy', 'adventure/prayer_of_undead', 'adventure/prevent_death_voodoo_poppet',
  'adventure/recycler', 'adventure/repairer', 'adventure/revive_familiar', 'adventure/root', 'adventure/scribe',
  'adventure/servant_of_rest', 'adventure/soul_eater', 'adventure/soul_magic', 'adventure/stolen_magic',
  'adventure/strange_mount', 'adventure/strong_or_careful', 'adventure/strong_undead',
  'adventure/subterfuge_and_discretion', 'adventure/talk_grave_guardian', 'adventure/teleport_to_grave',
  'adventure/tomb_raider', 'adventure/trade_grave_guardian', 'adventure/use_aquatic_life',
  'adventure/use_assistance', 'adventure/use_cupidity', 'adventure/use_disenchantment', 'adventure/use_feather_fall',
  'adventure/use_frost_resistance', 'adventure/use_guard', 'adventure/use_home', 'adventure/use_knowledge',
  'adventure/use_lightning_resistance', 'adventure/use_lost_tablet', 'adventure/use_magic_impregnation',
  'adventure/use_mercy', 'adventure/use_preservation', 'adventure/use_purification', 'adventure/use_reach',
  'adventure/use_recall', 'adventure/use_recycling', 'adventure/use_repairing', 'adventure/use_scribe',
  'adventure/use_soulbound', 'adventure/use_true_sight', 'adventure/use_unstable_intangibility',
  'adventure/vanishing', 'adventure/versatility', 'adventure/village_defender', 'adventure/wololo',
  'adventure/zombify', 'event/candy_sick', 'event/christmas', 'event/drink_earthly_garden', 'event/eat_lollipop',
  'event/expert_tasting', 'event/floral_trading', 'event/get_essence_from_thornveil', 'event/halloween',
  'event/mysterious_gift', 'event/root', 'event/silent_ceremony', 'event/spring_bloom',
  'event/springbloom_plant_10_seed', 'event/springbloom_plant_1_seed', 'event/springbloom_plant_50_seed',
  'event/thornveil_spawn', 'event/thorveil_awakens', 'event/trade_10_lollipop', 'event/trade_50_lollipop',
  'event/trade_lollipop', 'event/trade_lollipop_for_essence', 'event/villager_gift', 'recipe/bone_scepter',
  'recipe/book_of_disenchantment', 'recipe/book_of_magic_impregnation', 'recipe/book_of_oblivion',
  'recipe/book_of_recycling', 'recipe/book_of_repairing', 'recipe/book_of_scribe', 'recipe/book_of_soulbound',
  'recipe/dust_of_frost', 'recipe/dust_of_vanishing', 'recipe/enchanted_grave_key',
  'recipe/fishing_rod_of_misadventure', 'recipe/scroll_of_aquatic_life', 'recipe/scroll_of_feather_fall',
  'recipe/scroll_of_frost_resistance', 'recipe/scroll_of_knowledge', 'recipe/scroll_of_lightning_resistance',
  'recipe/scroll_of_mercy', 'recipe/scroll_of_preservation', 'recipe/scroll_of_purification',
  'recipe/scroll_of_reach', 'recipe/scroll_of_true_sight', 'recipe/scroll_of_unstable_intangibility',
  'recipe/smoke_ball', 'recipe/strange_scroll', 'recipe/strange_tablet', 'recipe/tablet_of_assistance',
  'recipe/tablet_of_cupidity', 'recipe/tablet_of_guard', 'recipe/tablet_of_home', 'recipe/tablet_of_recall',
  'recipe/voodoo_poppet'
]

ServerEvents.recipes(event => {
  TOMBSTONE_RECETTES_COUPEES.forEach(id => event.remove({ id: 'tombstone:' + id }))
})

// Ses enchantements n'entrent plus dans la table d'enchantement, les butins ni les échanges (le mod les y met par ce tag).
ServerEvents.tags('enchantment', event => {
  event.removeAll('tombstone:enchantments')
})

// Ses succès donnaient des points d'aptitude et parlaient d'objets coupés : retirés (condition toujours fausse).
ServerEvents.generateData('after_mods', event => {
  const absent = { 'neoforge:conditions': [{ type: 'neoforge:false' }] }
  TOMBSTONE_SUCCES_RETIRES.forEach(id => event.json('tombstone:advancement/' + id, absent))
})

// Filet de sécurité : aucune aptitude ne reste d'une séance à l'autre (l'écran qui les attribue est bloqué côté client).
PlayerEvents.loggedIn(event => {
  event.server.runCommandSilent('tbknowledge ' + event.player.username + ' reset_perks')
})

// Objets gardés : la clé de la tombe, le réceptacle de familier et ce qui le fait marcher, la décoration des tombes.
// Le mod distribue les autres par des chemins sans réglage (récits et flûte des rituels lâchés par les morts-vivants,
// trouvés dans les tombes abandonnées ou en archéologie ; tapis volant en récompense) : ils sont retirés du butin des
// créatures et de tout inventaire de joueur. Même liste dans client_scripts/tombstone_masquer.js (JEI).
const TOMBSTONE_GARDES = /^tombstone:(receptacle_of_familiar|receptacle_of_soul|impregnated_diamond|bone_needle|bone_needle_filled|ankh_of_prayer|grave_dust|essence_of_undeath|grave_key|grave_plate|engraved_grave_plate|decorative_\w+|(dark|white|blue|green|carmin)_marble(_slab|_stairs|_wall)?)$/
const tombstoneCoupe = id => id.startsWith('tombstone:') && !TOMBSTONE_GARDES.test(id)

PlayerEvents.inventoryChanged(event => {
  const id = String(event.item.id)
  if (!tombstoneCoupe(id)) return
  const joueur = event.player
  event.server.scheduleInTicks(1, () => {
    event.server.runCommandSilent('clear ' + joueur.username + ' ' + id)
    joueur.setStatusMessage(Text.translatable('argo.msg.tombstone.absent').gray())
  })
})

// Retrait à la connexion aussi (chantier D, 2026-12-18) : serveur vide, les mondes sont suspendus (The Hordes, pauseEventServer) et
// avec eux les tâches de KubeJS. Un objet ramassé dans le tick où son porteur part restait dans son inventaire si un autre joueur se
// reconnectait d'abord (la tâche ci-dessus vise un joueur absent).
PlayerEvents.loggedIn(event => {
  let vus = {}
  event.player.inventory.items.forEach(pile => {
    let id = String(pile.id)
    if (!pile.isEmpty() && tombstoneCoupe(id)) vus[id] = true
  })
  Object.keys(vus).forEach(id => event.server.runCommandSilent('clear ' + event.player.username + ' ' + id))
})

// Priorité la plus basse : passe après Tombstone, qui ajoute ses objets au butin des créatures (joueurs exclus : leur
// inventaire part dans la tombe).
NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDropsEvent'), event => {
    if (event.entity.isPlayer()) return
    event.drops.removeIf(e => tombstoneCoupe(String(e.item.id)))
  })

// Familier trouvé tout fait dans un réceptacle (tombes abandonnées, coffres, boss morts-vivants) : le mod y met au hasard
// n'importe quelle créature apprivoisable ou mort-vivante du pack, dragons compris. Celles d'un acte fermé se raniment
// avec leur acte ; d'ici là, le réceptacle se garde. Liste : celles, hors boss, qui vivent à l'acte III ou après (classes
// des mods et run/resultats/monde/monde_calcule.json, 2026-12-05 ; les autres se trouvent ou s'achètent avant).
const TOMBSTONE_FAMILIERS_ACTE = {
  'iceandfire:fire_dragon': 3, 'iceandfire:ice_dragon': 3, 'iceandfire:lightning_dragon': 3,
  'iceandfire:dread_beast': 3, 'iceandfire:dread_ghoul': 3, 'iceandfire:dread_horse': 3, 'iceandfire:dread_knight': 3,
  'iceandfire:dread_lich': 3, 'iceandfire:dread_thrall': 3, 'divinerpg:dolossal': 3, 'divinerpg:frozen_flesh': 3,
  'divinerpg:glinthop': 3, 'divinerpg:moon_wolf': 3, 'divinerpg:pale_archer': 3, 'the_sift:blub': 5,
  'ad_astra:corrupted_lunarian': 6, 'ad_astra:martian_raptor': 6
}
const TOMBSTONE_CLES = { 3: 'II', 4: 'III', 5: 'IV', 6: 'V' }
const TombstoneComposants = Java.loadClass('ovh.corail.tombstone.registry.ModDataComponents')
// Vrai pendant le tick où un dragon trouvé se ranime : iceandfire.js le fait naître bébé (le mod lui donne de 1 à 80 jours,
// donc parfois un adulte à monter aussitôt, merveille « Le dragon » comprise)
let argoDragonTrouve = false

BlockEvents.rightClicked(event => {
  let acte = 0
  try {
    if (String(event.block.id).indexOf('tombstone:decorative_') !== 0) return
    ;[event.player.mainHandItem, event.player.offHandItem].forEach(pile => {
      if (String(pile.id) !== 'tombstone:receptacle_of_familiar') return
      let type = String(pile.get(TombstoneComposants.ENTITY_TYPE))
      acte = Math.max(acte, TOMBSTONE_FAMILIERS_ACTE[type] || 0)
      if (/^iceandfire:\w+_dragon$/.test(type) && String(pile.get(TombstoneComposants.IS_LOOT_NO_SYNC)) === 'true') {
        argoDragonTrouve = true
        event.server.scheduleInTicks(1, () => { argoDragonTrouve = false })
      }
    })
  } catch (err) {
    console.error('tombstone_allege : réceptacle : ' + err)
  }
  if (acte <= ARGO_ACTE_OUVERT) return
  event.player.setStatusMessage(Text.translatable('argo.msg.tombstone.receptacle', TOMBSTONE_CLES[acte]).gold())
  event.cancel()
})
