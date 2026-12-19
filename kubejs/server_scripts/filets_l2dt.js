// priority: 90
// Multiplicateurs de L2DamageTracker qui passent APRÈS les filets du pack (2026-12-19, « aucune faille » ; docs/etudes/equilibrage.md).
// L2DamageTracker (dans L2Library) enveloppe LivingIncomingDamageEvent et LivingDamageEvent.Pre : tout l'événement, nos filets en priorité
// LOWEST compris, n'est qu'une étape (EVENT) de sa chaîne PRE_NONLINEAR, PRE_MULTIPLICATIVE, PRE_ADDITIVE, POST_MULT_BASE, EVENT,
// POST_MULTIPLICATIVE, POST_NONLINEAR, POST_ADDITIVE, END_NONLINEAR (code lu). Un « multTotal » agit donc sur le coup déjà plafonné. Au
// banc (zz_essai_panoplies.js, acte VI) : magie x1,52 au-dessus du filet des joueurs (Wrath et Mage de L2 Artifacts), explosion x1,21,
// mêlée x1,13 ; en défense, six ou sept coups de boss encaissés au lieu de trois (couronne Never Falling, Perfection, Saint, Ancient).
// Ici, lecture de ces multiplicateurs au moment du filet (liste privée du coup en cours, FieldUtils comme dans boss_allies.js) : chaque
// filet divise ce qu'il permet par leur produit. Les étapes non linéaires (bornes : Ring of Life...) ne sont pas lues.
const ArgoFLExtra = Platform.isLoaded('l2damagetracker')
  ? Java.loadClass('dev.xkmc.l2damagetracker.contents.attack.DamageContainerExtra') : null
const ArgoFLChamps = Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils')
const ArgoFLFlottant = Java.loadClass('java.lang.Float')
let argoFLErreur = false

// Produit des multiplicateurs encore à venir sur ce coup ; etage : 'offenseModifiers' (LivingIncomingDamageEvent, donnés par l'auteur)
// ou 'defenseModifiers' (LivingDamageEvent.Pre, donnés surtout par la cible). 1 si rien ou illisible.
const argoFLFacteur = (conteneur, etage) => {
  if (!ArgoFLExtra) return 1
  try {
    let extra = ArgoFLExtra.get(conteneur)
    let liste = ArgoFLChamps.readField(ArgoFLChamps.readField(extra, etage, true), 'modifiers', true)
    let f = 1
    for (let i = 0; i < liste.size(); i++) {
      let m = liste.get(i)
      if (String(m.order()) === 'POST_MULTIPLICATIVE') f *= Number(m.modify(1))
    }
    return f > 0 && f === f ? f : 1
  } catch (err) {
    if (!argoFLErreur) console.error('filets_l2dt : multiplicateurs illisibles : ' + err)
    argoFLErreur = true
    return 1
  }
}

// Coup d'origine que L2DamageTracker garde pour Void Touch (L2 Complements, « ignore l'armure et les protections », 5 % des coups) : il le
// rendait entier après l'armure, filet et réductions du pack oubliés (banc : coups de 300 au lieu de 63). Ramené ici à ce que le filet a
// permis : l'enchantement ignore toujours l'armure, plus le plafond. À appeler en dernier, quand le montant du coup est arrêté.
const argoFLBorner = (conteneur, montant) => {
  if (!ArgoFLExtra) return
  try {
    let extra = ArgoFLExtra.get(conteneur)
    if (Number(extra.getDamageOriginal()) > montant) ArgoFLChamps.writeField(extra, 'originalDamage', ArgoFLFlottant.valueOf(montant), true)
  } catch (err) {
    if (!argoFLErreur) console.error('filets_l2dt : coup d\'origine illisible : ' + err)
    argoFLErreur = true
  }
}

// Coup qui grossit après le filet, au moment où la vie va baisser (LivingDamageEvent.Pre) : Aftershock de DivineRPG le double au hasard en
// priorité LOWEST (onde sonique d'une faux de sculk contre Ignis, 2026-12-19), l'atout Gladiator de Tombstone ajoute 5 % par niveau. Chaque
// filet note ici le coup permis et ce qui restait dans sa réserve : la hausse passe dans la limite de ce reste, et l'entame.
let argoFLCoups = []   // { c : conteneur, t, montant, reste, prendre, base }
const argoFLHorloge = e => Number(e.level.getLevelData().getGameTime())
const argoFLNoter = (event, montant, reste, prendre) => {
  let t = argoFLHorloge(event.getEntity())
  argoFLCoups = argoFLCoups.filter(x => x.t === t)
  if (montant > 0) argoFLCoups.push({ c: event.getContainer(), t: t, montant: montant, reste: Math.max(0, reste), prendre: prendre, base: -1 })
}
const ArgoFLPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoFLPre = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre')
const argoFLTrouver = event => {
  if (argoFLCoups.length === 0) return null
  let c = event.getContainer()
  return argoFLCoups.find(x => x.c === c) || null
}
NativeEvents.onEvent(ArgoFLPriorite.HIGHEST, ArgoFLPre, event => {
  let x = argoFLTrouver(event)
  if (x) x.base = Number(event.getNewDamage())
})
NativeEvents.onEvent(ArgoFLPriorite.LOWEST, ArgoFLPre, event => {
  try {
    let x = argoFLTrouver(event)
    if (!x) return
    argoFLCoups = argoFLCoups.filter(y => y !== x)
    let fin = Number(event.getNewDamage())
    if (!(x.base > 0) || fin <= x.base * 1.0001) return
    let permis = Math.min(fin, x.base * (1 + x.reste / x.montant))
    x.prendre(x.montant * (permis / x.base - 1))
    if (permis < fin) event.setNewDamage(permis)
  } catch (err) {
    console.error('filets_l2dt (hausse après le filet) : ' + err)
  }
})

// Points de vie qu'un coup perd d'avance par les artefacts de L2 Artifacts (attribut l2damagetracker:damage_absorption : Mage x4, 2 au
// rang 5, retirés avant l'étape EVENT, donc avant nos filets) : rendus par boss_coups.js contre un boss, une élite ou un boss spécial
let argoFLAbsorption = null
const argoFLRetenu = joueur => {
  if (!ArgoFLExtra) return 0
  try {
    if (!argoFLAbsorption) {
      argoFLAbsorption = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ATTRIBUTE['getHolder(net.minecraft.resources.ResourceLocation)'](
        Java.loadClass('net.minecraft.resources.ResourceLocation').parse('l2damagetracker:damage_absorption')).get()
    }
    let inst = joueur.getAttribute(argoFLAbsorption)
    let s = 0
    if (inst) inst.getModifiers().forEach(m => { if (String(m.id().getNamespace()) === 'l2artifacts') s += Number(m.amount()) })
    return Math.max(0, s)
  } catch (err) {
    if (!argoFLErreur) console.error('filets_l2dt : absorption illisible : ' + err)
    argoFLErreur = true
    return 0
  }
}
