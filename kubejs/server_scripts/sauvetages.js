// Sauvetages de la mort (remarque de l'hôte du 2026-12-08 ; règle approuvée le même jour, docs/etudes/equilibrage.md).
// La Soulstone de Cyclic (cyclic:soulstone : totems, Nether Star et Netherite Nuggets, toutes matières sans fin avec des
// fermes) rejoue le rituel du Totem of Undying depuis l'inventaire, sans être tenue, autant de fois que sa durabilité le
// permet (code lu : ItemEventHandler.onPlayerDeath annule la mort, vie à 1, Regeneration II 45 s, Absorption II 5 s) :
// avec quelques pierres, un joueur ne mourait plus.
// Règle :
//   - en combat de boss (soins_combat.js : boss ordinaires et boss spéciaux), un seul sauvetage par joueur et par combat,
//     Totem of Undying compris ; le combat dure jusqu'à 30 s après son dernier signe ;
//   - la Soulstone se recharge 10 minutes après chaque sauvetage, en combat ou non (ARGO_SV_RECHARGE) ;
//   - hors combat de boss, le Totem of Undying garde la règle du jeu de base.
// Moyen : le totem se refuse par LivingUseTotemEvent ; la Soulstone, par son propre interrupteur (éteinte juste avant que
// Cyclic la consulte, rallumée ensuite dans l'inventaire du joueur ; une pierre partie dans une tombe se rallume d'un clic
// droit), jar intact.
// Essai : scripts/essais_banc/zz_essai_sauvetages.js.
const ARGO_SV_RECHARGE = 12000   // ticks (10 min)
const ArgoSVPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoSVObjets = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ITEM
const ArgoSVId = Java.loadClass('net.minecraft.resources.ResourceLocation')
let argoSVEtat = {}      // uuid -> { combat: sauvetage déjà pris dans le combat en cours, pierre: tick du dernier sauvetage par la pierre }
let argoSVCharme = null  // CharmUtil de Cyclic, lu à la première mort
let argoSVPierre = null

const argoSVHorloge = joueur => Number(joueur.level.getLevelData().getGameTime())

const argoSVEnCombat = joueur => {
  try {
    return (typeof argoSCEnCombat === 'function' && argoSCEnCombat(joueur))
      || (typeof argoSCEnCombatSpecial === 'function' && argoSCEnCombatSpecial(joueur))
  } catch (err) {
    return false
  }
}

// Vrai si ce sauvetage est refusé (pierre : vrai pour la Soulstone, faux pour un totem)
const argoSVRefuse = (joueur, pierre) => {
  let e = argoSVEtat[String(joueur.uuid)]
  if (!e) return false
  if (e.combat && argoSVEnCombat(joueur)) return true
  if (pierre && e.pierre !== undefined) {
    let t = argoSVHorloge(joueur)
    if (t >= e.pierre && t - e.pierre < ARGO_SV_RECHARGE) return true
  }
  return false
}

const argoSVNoter = (joueur, pierre) => {
  let cle = String(joueur.uuid)
  let e = argoSVEtat[cle] || {}
  if (argoSVEnCombat(joueur)) e.combat = true
  if (pierre) e.pierre = argoSVHorloge(joueur)
  argoSVEtat[cle] = e
}

// Fin du combat : le sauvetage du combat est rendu (une fois par seconde)
ServerEvents.tick(event => {
  if (event.server.tickCount % 20 !== 11) return
  try {
    event.server.players.forEach(p => {
      let e = argoSVEtat[String(p.uuid)]
      if (e && e.combat && !argoSVEnCombat(p)) e.combat = false
    })
  } catch (err) {
    console.error('sauvetages : ' + err)
  }
})

// Soulstones éteintes de l'inventaire d'un joueur : rallumées
const argoSVRallumer = (serveur, uuid) => {
  try {
    serveur.players.forEach(p => {
      if (String(p.uuid) !== uuid) return
      let inv = p.getInventory()
      for (let i = 0; i < inv.getContainerSize(); i++) {
        let pile = inv.getItem(i)
        if (!pile.isEmpty() && String(pile.id) === 'cyclic:soulstone' && !pile.getItem().isOn(pile)) pile.getItem().toggle(p, pile)
      }
    })
  } catch (err) {
    console.error('sauvetages (rallumage) : ' + err)
  }
}

// Totem of Undying
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingUseTotemEvent'), event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer()) return
    if (argoSVRefuse(j, false)) {
      event.setCanceled(true)
      j.tell(Text.red('Un seul sauvetage par combat de boss : le Totem of Undying reste sans effet.'))
    } else {
      argoSVNoter(j, false)
    }
  } catch (err) {
    console.error('sauvetages (totem) : ' + err)
  }
})

// Soulstone : avant Cyclic (priorité normale chez lui)
NativeEvents.onEvent(ArgoSVPriorite.HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || !Platform.isLoaded('cyclic')) return
    if (!argoSVCharme) {
      argoSVCharme = Java.loadClass('com.lothrazar.cyclic.util.CharmUtil')
      argoSVPierre = ArgoSVObjets.get(ArgoSVId.parse('cyclic:soulstone'))
    }
    let pile = argoSVCharme.getIfEnabled(j, argoSVPierre)
    if (!pile || pile.isEmpty()) return
    if (!argoSVRefuse(j, true)) {
      // Sauvetage confirmé au tick suivant (un autre mod peut prendre la mort avant Cyclic) : pierre usée ou brisée
      let usure = Number(pile.getDamageValue())
      let serveur = j.server
      serveur.scheduleInTicks(1, () => {
        try {
          if (pile.isEmpty() || Number(pile.getDamageValue()) > usure) argoSVNoter(j, true)
        } catch (err) {
          console.error('sauvetages (suite) : ' + err)
        }
      })
      return
    }
    // Refusé : toutes les pierres allumées sont éteintes le temps de cette mort
    for (let i = 0; i < 60; i++) {
      let p = argoSVCharme.getIfEnabled(j, argoSVPierre)
      if (!p || p.isEmpty()) break
      p.getItem().toggle(j, p)
    }
    let e = argoSVEtat[String(j.uuid)]
    let reste = e && e.pierre !== undefined ? Math.ceil((ARGO_SV_RECHARGE - (argoSVHorloge(j) - e.pierre)) / 1200) : 0
    j.tell(Text.red((e && e.combat && argoSVEnCombat(j)
      ? 'Un seul sauvetage par combat de boss : la Soulstone reste sans effet.'
      : 'La Soulstone se recharge encore (' + Math.max(1, reste) + ' min).')
      + ' Si elle revient éteinte (tombe), un clic droit la rallume.'))
    // Rallumage : le joueur réapparu est un nouvel objet, ses piles aussi ; on rallume ce qu'il porte encore
    let uuid = String(j.uuid)
    let serveur = j.server
    serveur.scheduleInTicks(2, () => argoSVRallumer(serveur, uuid))
    serveur.scheduleInTicks(40, () => argoSVRallumer(serveur, uuid))
  } catch (err) {
    console.error('sauvetages (pierre) : ' + err)
  }
})
