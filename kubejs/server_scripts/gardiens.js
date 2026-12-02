// Gardiens des planètes (Ad Astra: More Structures, acte VI ; docs/mods.md, lot AB). Ses donjons posent des créatures
// nommées (« Super Golem »...) à 250 points de vie et au butin de minerais : trop faibles pour des boss du dernier acte.
// À leur entrée dans le monde, celles dont la table de butin est ad_astra_more_structures:entities/<planète>_boss
// deviennent de vrais boss : vie, armure, dégâts, résistance au recul, nom visible ; étiquette argo_boss
// (boss_joueurs.js : vie et butin selon le nombre de joueurs présents). Une seule fois par créature (mémoire de
// l'entité). Valeurs à juger en jeu, L2Hostility s'ajoutant par-dessus.
const ARGO_GARDIENS = {
  'ad_astra_more_structures:entities/moon_boss': { vie: 1000, degats: 6.0, armure: 10 },
  'ad_astra_more_structures:entities/mars_boss': { vie: 1200, degats: 2.0, armure: 12 },
  'ad_astra_more_structures:entities/venus_boss': { vie: 900, degats: 2.0, armure: 12 },  // deux évocateurs
  'ad_astra_more_structures:entities/mercury_boss': { vie: 1500, degats: 2.5, armure: 14 },
  'ad_astra_more_structures:entities/glacio_boss': { vie: 2000, degats: 2.5, armure: 16 }
}
const ArgoGardAttr = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoGardMob = Java.loadClass('net.minecraft.world.entity.Mob')

const argoGardien = mob => {
  if (!(mob instanceof ArgoGardMob) || mob.persistentData.getBoolean('argo_gardien')) return false
  let cle = mob.getLootTable()
  let regle = cle ? ARGO_GARDIENS[String(cle.location())] : null
  if (!regle) return false
  let vie = mob.getAttribute(ArgoGardAttr.MAX_HEALTH)
  if (vie) vie.setBaseValue(regle.vie)
  let armure = mob.getAttribute(ArgoGardAttr.ARMOR)
  if (armure) armure.setBaseValue(armure.getBaseValue() + regle.armure)
  let degats = mob.getAttribute(ArgoGardAttr.ATTACK_DAMAGE)
  if (degats) degats.setBaseValue(degats.getBaseValue() * regle.degats)
  let recul = mob.getAttribute(ArgoGardAttr.KNOCKBACK_RESISTANCE)
  if (recul) recul.setBaseValue(0.8)
  mob.setHealth(mob.getMaxHealth())
  mob.setPersistenceRequired()
  mob.setCustomNameVisible(true)
  mob.addTag('argo_boss')
  mob.persistentData.putBoolean('argo_gardien', true)
  return true
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    if (argoGardien(event.getEntity())) console.info('gardiens : ' + event.getEntity().type + ' renforcé ('
      + event.getEntity().getLootTable().location() + ')')
  } catch (err) {
    console.error('gardiens : ' + err)
  }
})
