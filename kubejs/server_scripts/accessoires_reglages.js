// Accessoires réglés pour l'équilibrage (revue des 203 accessoires, décisions de l'hôte du 2026-12-09, tour 106 ;
// progression/accessoires.json, scripts/accessoires.py ; accessoires.js, à part : butin des accessoires d'Artifacts par
// acte). Le charme de vitesse d'attaque de Cyclic passe à +15 % par sa configuration (config/cyclic-common.toml) ; le
// charme du vide de Cyclic suit la recharge des sauvetages (sauvetages.js).
//   - Charme de critique de Cyclic : il pose les coups critiques à x3 (x1,5 en jeu de base) ; ramenés à x2 après lui.
//   - Charme de défense magique de Cyclic : dégâts magiques (type magic, souvent sans auteur : sorts de plusieurs boss de
//     Cataclysm, poison) et dragon_breath divisés par deux ; sans effet en combat de boss (soins_combat.js) : la moitié
//     retirée est rendue, et l'usure de l'objet aussi.
//   - Cross Necklace d'Artifacts (attribut artifacts:invincibility_ticks : +6 ticks d'invulnérabilité après un coup) :
//     bonus retiré après un coup de boss ou en combat de boss (temps d'invulnérabilité ramené à 20, comme sans elle).
// Essai : scripts/essais_banc/zz_essai_accessoires.js.
const ArgoACPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoACTypes = Java.loadClass('net.minecraft.world.damagesource.DamageTypes')
const ARGO_AC_CYCLIC = Platform.isLoaded('cyclic')
const ARGO_AC_INVULNERABLE = 20   // temps d'invulnérabilité posé par le jeu à chaque coup reçu
let argoACCharmes = null          // { util : CharmUtil de Cyclic, crit, magie : objets }, lus au premier usage

const argoACCyclic = () => {
  if (!ARGO_AC_CYCLIC) return null
  if (argoACCharmes === null) {
    let objets = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ITEM
    let id = Java.loadClass('net.minecraft.resources.ResourceLocation')
    argoACCharmes = {
      util: Java.loadClass('com.lothrazar.cyclic.util.CharmUtil'),
      crit: objets.get(id.parse('cyclic:charm_crit')),
      magie: objets.get(id.parse('cyclic:charm_magicdefense'))
    }
  }
  return argoACCharmes
}

// Charme actif (porté ou dans l'inventaire, allumé) : même test que Cyclic
const argoACActif = (joueur, quel) => {
  let c = argoACCyclic()
  if (!c) return null
  let p = c.util.getIfEnabled(joueur, c[quel])
  return p && !p.isEmpty() ? p : null
}

const argoACEnCombat = joueur => {
  try {
    return (typeof argoSCEnCombat === 'function' && argoSCEnCombat(joueur))
      || (typeof argoSCEnCombatSpecial === 'function' && argoSCEnCombatSpecial(joueur))
  } catch (err) {
    return false
  }
}

const argoACCoupDeBoss = source => {
  try {
    let auteur = typeof argoBossAuteur === 'function' ? argoBossAuteur(source) : null
    return !!auteur && typeof argoEstBoss === 'function' && argoEstBoss(auteur)
  } catch (err) {
    return false
  }
}

// Charme de critique : après Cyclic (priorité normale), x3 ramené à x2 (le reste suit la même proportion)
NativeEvents.onEvent(ArgoACPriorite.LOW,
  Java.loadClass('net.neoforged.neoforge.event.entity.player.CriticalHitEvent'), event => {
  try {
    let m = Number(event.getDamageMultiplier())
    if (m < 2.99) return
    let j = event.getEntity()
    if (!j || !argoACActif(j, 'crit')) return
    event.setDamageMultiplier(m * 2 / 3)
  } catch (err) {
    console.error('accessoires (critique) : ' + err)
  }
})

// Charme de défense magique : après Cyclic, moitié rendue en combat de boss, usure rendue
NativeEvents.onEvent(ArgoACPriorite.LOW,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre'), event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer()) return
    let src = event.getSource()
    if (!src.is(ArgoACTypes.MAGIC) && !src.is(ArgoACTypes.DRAGON_BREATH)) return
    if (!argoACEnCombat(j) && !argoACCoupDeBoss(src)) return
    let p = argoACActif(j, 'magie')
    if (!p) return
    event.setNewDamage(Number(event.getNewDamage()) * 2)
    if (p.isDamageableItem() && p.getDamageValue() > 0) p.setDamageValue(p.getDamageValue() - 1)
  } catch (err) {
    console.error('accessoires (défense magique) : ' + err)
  }
})

// Cross Necklace (et tout bonus d'invulnérabilité) : retiré après un coup de boss ou en combat de boss
NativeEvents.onEvent(ArgoACPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post'), event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || Number(j.invulnerableTime) <= ARGO_AC_INVULNERABLE) return
    if (!argoACEnCombat(j) && !argoACCoupDeBoss(event.getSource())) return
    j.invulnerableTime = ARGO_AC_INVULNERABLE
  } catch (err) {
    console.error('accessoires (invulnérabilité) : ' + err)
  }
})
