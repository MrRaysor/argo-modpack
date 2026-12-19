// Life Leech de Cyclic (2026-12-08, remarque de l'hôte pendant le combat contre la Netherite Monstrosity : « Life Leech IV
// nous régénère énormément »). Lu dans son code (LifeLeechEnchant, Cyclic 1.14.2) : à chaque AttackEntityEvent, il rend au
// joueur autant de vie que son niveau, sans regarder la recharge de l'arme ; or cet événement part à chaque clic sur une
// créature, même un clic répété sans charge. Life Leech IV rendait donc 4 de vie par clic, des dizaines par seconde, et
// rendait les boss inoffensifs malgré leurs coups plafonnés (boss_coups.js). À la mort de la cible, il soigne davantage
// (le cinquième de sa vie maximale, 4 au moins).
// Règle de l'hôte (même jour : régénération faible partout, la Saturation seule exceptée ; « très sévère » pour Life Leech) :
// un soin de Life Leech n'est gardé que sur une attaque chargée (au moins 90 %) ou sur la mort de la cible, et au plus un
// toutes les 10 secondes par joueur, attaque et mort confondues. Un soin refusé est repris aussitôt (vie d'avant).
// Seuls les porteurs de Life Leech (arme en main) sont concernés.
// Événement annulé après le soin (2026-12-17 : fausse mort d'une créature Undying de L2Hostility, un cinquième de sa vie à chaque coup fatal) :
// il n'arrive pas en LOWEST ; le soin est jugé avant le relevé suivant du joueur, au plus tard à la fin du tick.
const ArgoLLPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoLLAttaque = Java.loadClass('net.neoforged.neoforge.event.entity.player.AttackEntityEvent')
const ArgoLLMort = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent')
const ArgoLLAide = Java.loadClass('net.minecraft.world.item.enchantment.EnchantmentHelper')
const ARGO_LL_FORCE = 0.9
const ARGO_LL_ECART = 200   // ticks entre deux soins (10 s)
let argoLLActif = true    // coupé par l'essai de banc le temps d'une mesure témoin
let argoLLAvant = {}
let argoLLDernier = {}
let argoLLReste = false   // un relevé attend peut-être la fin du tick

// Niveau de Life Leech de l'arme en main
const argoLLNiveau = j => {
  let pile = j.getMainHandItem()
  if (!pile || pile.isEmpty()) return 0
  let it = ArgoLLAide.getEnchantmentsForCrafting(pile).entrySet().iterator()
  while (it.hasNext()) {
    let entree = it.next()
    if (String(entree.getKey().getRegisteredName()) === 'cyclic:life_leech') return Number(entree.getIntValue())
  }
  return 0
}

// Avant le soin de Cyclic : vie du joueur et droit au soin
const argoLLNoter = (j, charge) => {
  if (!argoLLActif || argoLLNiveau(j) <= 0) return
  argoLLJuger(j)
  argoLLAvant[String(j.uuid)] = { vie: Number(j.getHealth()), charge: charge, joueur: j }
  argoLLReste = true
}

// Après le soin de Cyclic : gardé s'il y a droit et que 10 s sont passées, sinon repris
const argoLLJuger = j => {
  let cle = String(j.uuid)
  let a = argoLLAvant[cle]
  delete argoLLAvant[cle]
  if (!a) return
  if (!(Number(j.getHealth()) > a.vie)) return
  let t = Number(j.level.getLevelData().getGameTime())
  let dernier = argoLLDernier[cle]
  if (a.charge && (dernier === undefined || t - dernier >= ARGO_LL_ECART || t < dernier)) {
    argoLLDernier[cle] = t
    return
  }
  j.setHealth(a.vie)
}

NativeEvents.onEvent(ArgoLLPriorite.HIGHEST, ArgoLLAttaque, event => {
  try {
    let j = event.getEntity()
    argoLLNoter(j, Number(j.getAttackStrengthScale(0.5)) >= ARGO_LL_FORCE)
  } catch (err) {
    console.error('life_leech : ' + err)
  }
})
NativeEvents.onEvent(ArgoLLPriorite.LOWEST, ArgoLLAttaque, event => {
  try {
    argoLLJuger(event.getEntity())
  } catch (err) {
    console.error('life_leech : ' + err)
  }
})

NativeEvents.onEvent(ArgoLLPriorite.HIGHEST, ArgoLLMort, event => {
  try {
    let j = typeof argoBossAuteur === 'function' ? argoBossAuteur(event.getSource()) : null
    if (j && j.isPlayer()) argoLLNoter(j, true)
  } catch (err) {
    console.error('life_leech : ' + err)
  }
})
NativeEvents.onEvent(ArgoLLPriorite.LOWEST, ArgoLLMort, event => {
  try {
    let j = typeof argoBossAuteur === 'function' ? argoBossAuteur(event.getSource()) : null
    if (j && j.isPlayer()) argoLLJuger(j)
  } catch (err) {
    console.error('life_leech : ' + err)
  }
})

ServerEvents.tick(event => {
  if (!argoLLReste) return
  argoLLReste = false
  try {
    Object.keys(argoLLAvant).forEach(k => argoLLJuger(argoLLAvant[k].joueur))
  } catch (err) {
    argoLLAvant = {}
    console.error('life_leech (fin du tick) : ' + err)
  }
})
