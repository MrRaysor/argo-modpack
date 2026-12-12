// Part d'un coup qui passe l'invulnérabilité de coup (2026-12-12, plan de fin de l'équilibrage, point 2 ;
// docs/etudes/equilibrage.md, « Filets dynamiques »). Les filets à réserve (plafond_joueurs.js, golems_plafond.js, premier filet
// de boss_coups.js) bornent le coup en LivingIncomingDamageEvent, avant que le jeu applique l'invulnérabilité de coup (10 ticks
// après une touche : un coup plus faible que le dernier est bloqué, un plus fort ne porte que la différence ; code de
// LivingEntity.hurt lu). Ils prenaient leur part de la réserve même pour un coup bloqué : au banc, un bâton de Vethea tiré tous
// les 4 ticks ne portait que 42 par seconde, sous son tir soutenu de 69. Désormais un filet note ce qu'il permet ; la réserve
// n'est entamée qu'en LivingDamageEvent.Pre (priorité HIGHEST : le coup a passé l'invulnérabilité), de la part qui a porté :
// permis moins la part bloquée (DamageContainer, Reduction.INVULNERABILITY). Un coup entièrement bloqué n'atteint jamais
// LivingDamageEvent.Pre : rien n'est pris. Essai : zz_essai_plafond_joueurs.js (cas 7 et 8), zz_essai_armes_tir.js.
const ArgoIVReduction = Java.loadClass('net.neoforged.neoforge.common.damagesource.DamageContainer$Reduction')
const ArgoIVPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
let argoIVAttente = {}   // uuid de la cible -> { t, e: [{ permis, prendre }] } du coup en cours

const argoIVHorloge = niveau => {
  try {
    return Number(niveau.getLevelData().getGameTime())
  } catch (err) {
    return Number(niveau.gameTime)
  }
}

// Un filet a permis `permis` à ce coup ; prendre(part) sera appelé avec la part qui a porté (0 à permis)
const argoIVAttendre = (cible, permis, prendre) => {
  let k = String(cible.uuid)
  let t = argoIVHorloge(cible.level)
  let l = argoIVAttente[k]
  if (!l || l.t !== t) {
    l = { t: t, e: [] }
    argoIVAttente[k] = l
  }
  l.e.push({ permis: permis, prendre: prendre })
}

// Début de chaque coup : ce qu'un coup précédent bloqué avait noté est oublié
NativeEvents.onEvent(ArgoIVPriorite.HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let k = String(event.getEntity().uuid)
    if (argoIVAttente[k]) delete argoIVAttente[k]
  } catch (err) {
    console.error('coups_invulnerabilite (début) : ' + err)
  }
})

// Le coup porte : chaque filet prend sa part, moins ce que l'invulnérabilité a bloqué
NativeEvents.onEvent(ArgoIVPriorite.HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre'), event => {
  try {
    let cible = event.getEntity()
    let k = String(cible.uuid)
    let l = argoIVAttente[k]
    if (!l) return
    delete argoIVAttente[k]
    if (l.t !== argoIVHorloge(cible.level)) return
    let bloque = Math.max(0, Number(event.getContainer().getReduction(ArgoIVReduction.INVULNERABILITY)))
    l.e.forEach(x => {
      try { x.prendre(Math.max(0, x.permis - bloque)) } catch (err) { console.error('coups_invulnerabilite (part) : ' + err) }
    })
  } catch (err) {
    console.error('coups_invulnerabilite : ' + err)
  }
})

// Mémoire bornée : une cible qui n'a reçu aucun coup portant garde son entrée jusqu'à son prochain coup ; vidée chaque minute
ServerEvents.tick(event => {
  if (event.server.tickCount % 1200 !== 7) return
  argoIVAttente = {}
})

// Flèches et feux d'artifice soumis de nouveau à l'invulnérabilité de coup (2026-12-12, plan de fin de l'équilibrage, point 2) :
// Stellarity range minecraft:arrow et minecraft:fireworks dans #minecraft:bypasses_cooldown (son jar), si bien que toutes les
// flèches du jeu portaient chacune en entier même tirées ensemble (deux flèches du Cursed Bow, Multishot, arcs à plusieurs
// flèches, squelettes en nombre) : le modèle des arcs (armes_distance.py : deux touches par seconde au plus) et la règle de
// base du jeu (consigne de l'hôte du 2026-12-04 : règles de combat de Minecraft intactes) ne tenaient plus. Ses propres types
// (kohara:*, #stellarity:custom_damage) restent.
ServerEvents.tags('damage_type', event => {
  event.remove('minecraft:bypasses_cooldown', ['minecraft:arrow', 'minecraft:fireworks'])
})
