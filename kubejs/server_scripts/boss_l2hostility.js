// Cataclysm et L2Hostility (2026-12-08 : deux joueurs bien équipés tués d'un coup par la Netherite Monstrosity de l'hôte).
// L2Hostility livre ses propres réglages pour Cataclysm (data/cataclysm/l2hostility_config/entity/ de son jar) : niveau 200 au
// moins pour les huit boss, 30 à 100 pour dix créatures d'élite (draugrs, kobolediator, wadjet...), traits imposés, sbires
// d'Ignis. Au niveau 200, la Monstrosity avait 20 909 de vie (2 178 prévus) et ses coups x4,2, appliqués après le plafond des
// coups de boss (L2DamageTracker multiplie après l'événement de NeoForge : boss_coups.js).
// Le pack calibre ces boss sans L2Hostility (docs/etudes/acte4.md : vie = 109 s au plafond de dégâts de Cataclysm, coups au
// plafond de l'acte) : ils entrent dans #l2hostility:blacklist (ni bonus de vie ni de dégâts, ni traits). Les dix-huit
// réglages sont vidés (kubejs/data/cataclysm/l2hostility_config/entity/) : les créatures d'élite prennent le niveau de leur
// région, comme toutes les autres (docs/mods.md).
// Ce qui est déjà apparu garde ses bonus (sauvegardés avec la créature). À son entrée dans le monde (chargement de sa zone) :
// un boss qui porte encore des traits ou des modificateurs de L2Hostility les perd (niveau remis à 0) ; une créature d'élite
// au niveau imposé (70 ou 100 au moins, jamais atteint par une région avant la fin du jeu) les perd et L2Hostility la
// réinitialise au niveau de sa région. Vie ramenée à la même part du nouveau maximum. Une créature déjà remise ou apparue
// depuis n'est plus touchée : ses traits ne sont pas retirés à chaque chargement.
// Depuis le 2026-12-12, la même remise vaut pour tout boss réglé par type (ARGO_BOSS_REGLAGES, boss_donnees.js).
// Essai : scripts/essais_banc/zz_essai_boss_l2h.js.
const ARGO_BL_BOSS = ['cataclysm:ignis', 'cataclysm:netherite_monstrosity', 'cataclysm:the_harbinger', 'cataclysm:the_leviathan',
  'cataclysm:ancient_remnant', 'cataclysm:maledictus', 'cataclysm:scylla', 'cataclysm:ender_guardian',
  // Boss d'Eternal Starlight (2026-12-08, banc : vie x2,4 à x2,7 par L2Hostility dans leur dimension ; vie et coups : boss_reglages.js)
  'eternal_starlight:the_gatekeeper', 'eternal_starlight:starlight_golem', 'eternal_starlight:lunar_monstrosity',
  'eternal_starlight:permafrost',
  // Boss des actes IV (royaumes de DivineRPG), V et VI (2026-12-09, boss_reglages.js : vie et coups réglés au banc sans L2Hostility)
  'divinerpg:densos', 'divinerpg:reyvor', 'divinerpg:dramix', 'divinerpg:parasecta', 'divinerpg:eternal_archer', 'divinerpg:experienced_cori',
  'divinerpg:karot', 'divinerpg:soul_fiend', 'divinerpg:twilight_demon', 'divinerpg:vamacheron',
  'minecraft:ender_dragon', 'bosses_of_mass_destruction:obsidilith', 'legendary_monsters:endersent', 'legendary_monsters:shulker_mimic',
  'legendary_monsters:the_obliterator', 'legendary_monsters:annihilation_pursuer', 'divinerpg:ayeraco', 'the_sift:monarch',
  'the_bumblezone:cosmic_crystal_entity', 'divinerpg:karos', 'divinerpg:quadro', 'divinerpg:raglok', 'divinerpg:lady_luna',
  'divinerpg:hive_queen', 'divinerpg:wreck']
// Créatures d'élite : niveau minimum que le réglage de L2Hostility leur imposait (le draugr simple, imposé à 30, n'est pas
// repris : sa région donne autant)
const ARGO_BL_ELITES = {
  'cataclysm:royal_draugr': 70, 'cataclysm:elite_draugr': 70, 'cataclysm:kobolediator': 100, 'cataclysm:wadjet': 100,
  'cataclysm:ender_golem': 100, 'cataclysm:aptrgangr': 100, 'cataclysm:amethyst_crab': 100, 'cataclysm:ignited_berserker': 100,
  'cataclysm:clawdian': 100
}
const ArgoBLMiscs = Java.loadClass('dev.xkmc.l2hostility.init.registrate.LHMiscs')
const ArgoBLAttributs = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ATTRIBUTE
let argoBLListeAttributs = null

// Retire les modificateurs de L2Hostility ; rend leur nombre
const argoBLRetirer = e => {
  let retires = 0
  if (!argoBLListeAttributs) argoBLListeAttributs = ArgoBLAttributs.holders().toList()
  for (let i = 0; i < argoBLListeAttributs.size(); i++) {
    let inst = e.getAttribute(argoBLListeAttributs.get(i))
    if (!inst) continue
    let mods = inst.getModifiers().toArray()
    for (let k = 0; k < mods.length; k++) {
      let mid = mods[k].id()
      if (String(mid.getNamespace()) !== 'l2hostility') continue
      // Surcharge nommée : Rhino ne départage pas removeModifier seul (docs/pieges/outils.md)
      inst['removeModifier(net.minecraft.resources.ResourceLocation)'](mid)
      retires++
    }
  }
  return retires
}

// Remet la créature sans les bonus de L2Hostility dus aux anciens réglages ; rend un bilan, ou null si rien à faire
const argoBLRemettre = e => {
  let id = String(e.type)
  // Tout boss réglé par type (boss_donnees.js) aussi : les 28 boss des actes I à III réglés le 2026-12-12 en gardaient les bonus
  let boss = ARGO_BL_BOSS.indexOf(id) >= 0 || (typeof ARGO_BOSS_REGLAGES === 'object' && !!ARGO_BOSS_REGLAGES[id])
  let seuil = ARGO_BL_ELITES[id]
  if (!boss && !seuil) return null
  let opt = ArgoBLMiscs.MOB.type().getExisting(e)
  let cap = opt.isPresent() ? opt.get() : null
  let traits = cap ? Number(cap.traits.size()) : 0
  let niveau = cap ? Number(cap.lv) : 0
  if (!boss && niveau < seuil) return null
  let vieAvant = Number(e.getHealth())
  let maxAvant = Number(e.getMaxHealth())
  let retires = argoBLRetirer(e)
  if (boss && traits === 0 && retires === 0) return null
  if (cap && boss) {
    cap.traits.clear()
    cap.lv = 0
    cap.syncToClient(e)
  } else if (cap) {
    cap.deinit()   // L2Hostility la réinitialise au niveau de sa région
  }
  let maxApres = Number(e.getMaxHealth())
  if (maxAvant > 0) e.setHealth(Math.max(1, Math.min(maxApres, maxApres * vieAvant / maxAvant)))
  return id + ' en ' + Math.round(e.x) + ' ' + Math.round(e.y) + ' ' + Math.round(e.z) + ' : niveau ' + niveau + ', ' + traits
    + ' trait(s), ' + retires + ' modificateur(s) retiré(s), vie ' + Math.round(vieAvant) + '/' + Math.round(maxAvant) + ' -> '
    + Math.round(Number(e.getHealth())) + '/' + Math.round(maxApres)
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let bilan = argoBLRemettre(event.getEntity())
    if (bilan) console.info('Cataclysm et L2Hostility : ' + bilan)
  } catch (err) {
    console.error('boss_l2hostility : ' + err)
  }
})
