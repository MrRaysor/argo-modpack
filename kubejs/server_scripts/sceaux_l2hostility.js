// Gamme de L2Hostility ouverte et rangée par acte (demande de l'hôte du 2026-12-09, tour 101 : « avoir accès à toute la
// gamme », les objets trop forts « accessibles après l'acte final » ; étude : docs/etudes/l2hostility.md).
// 1. La gamme s'obtient tôt (code lu, 2026-12-09) : le lingot de chaos se fabrique dès l'acte II (Captured Wind : Wind
//    Capturing Bottle de l'acte I et une chute ; Soul Flame d'un ghast) ; les charmes, malédictions et anneaux suivent.
// 2. Chaque objet fort a son étape (ARGO_L2H_ETAPES) : tenu par un joueur qui ne l'a pas, il est mis sous scellés
//    (argo:objet_scelle, recolte.js) et se libère tout seul quand l'étape arrive ; porté en Curios, il en sort scellé.
//    Après l'acte final : étape argo_oeuvre, donnée à tous les joueurs dès que l'un d'eux tient l'Œuvre (mémorisée dans
//    les données du serveur, rendue à la connexion).
// Contrôle : scripts/l2hostility.py verifier (chaque objet de L2Hostility a une décision ici ou dans sa liste libre).
const ARGO_L2H_FIN = 'argo_oeuvre'
const ARGO_L2H_ETAPES = {
  // Acte V : clés de fabrication et objets modestes
  'l2hostility:charm_of_looting_3': 'argo_acte5',
  'l2hostility:curse_of_envy': 'argo_acte5',          // objets de trait au butin, +50 niveaux de difficulté
  'l2hostility:curse_of_gluttony': 'argo_acte5',      // Bottles of Curse au butin
  'l2hostility:curse_of_sloth': 'argo_acte5',         // la difficulté ne monte plus aux morts
  'l2hostility:divinity_cross': 'argo_acte5',         // Cleanse garde les effets bénéfiques de niveau I
  'l2hostility:pocket_of_restoration': 'argo_acte5',  // descelle les objets scellés par le trait Ragnarok (coupé)
  'l2hostility:oddeyes_glasses': 'argo_acte5',
  'l2hostility:witch_charge': 'argo_acte5',
  // Acte VI : effets marqués
  'l2hostility:charm_of_looting_4': 'argo_acte6',
  'l2hostility:curse_of_greed': 'argo_acte6',         // butin de L2Hostility x2
  'l2hostility:curse_of_lust': 'argo_acte6',          // toutes les pièces d'équipement des créatures tuées
  'l2hostility:curse_of_wrath': 'argo_acte6',         // +2 % d'attaque par niveau d'écart (borné par plafond_joueurs.js)
  'l2hostility:divinity_light': 'argo_acte6',         // niveau adaptatif tenu à 0
  'l2hostility:ring_of_corrosion': 'argo_acte6',
  'l2hostility:ring_of_healing': 'argo_acte6',        // soin par seconde (au quart hors combat, soins_combat.js)
  'l2hostility:ring_of_ocean': 'argo_acte6',          // toujours mouillé (Totem of the Sea toujours prêt, recharge gardée)
  'l2hostility:ring_of_reflection': 'argo_acte6',
  'l2hostility:abyssal_thorn': 'argo_acte6',          // créatures à tous les traits possibles (ferme)
  'l2hostility:flaming_thorn': 'argo_acte6',
  'l2hostility:triple_strip_cape': 'argo_acte6',
  'l2hostility:witch_wand': 'argo_acte6',
  'l2hostility:eternal_witch_charge': 'argo_acte6',
  'l2hostility:hostility_beacon': 'argo_acte6',
  // Après l'acte final (l'Œuvre) : trop forts pour une partie en cours
  'l2hostility:ring_of_life': ARGO_L2H_FIN,           // jamais plus d'une part de la vie d'un coup : règle des trois coups
  'l2hostility:ring_of_divinity': ARGO_L2H_FIN,       // insensible aux dégâts magiques, Cleanse permanent
  'l2hostility:ring_of_incarceration': ARGO_L2H_FIN,  // immobilise tout à portée, boss compris selon le mod
  'l2hostility:platinum_star': ARGO_L2H_FIN,          // coups de mêlée sans temps d'invulnérabilité
  'l2hostility:imagine_breaker': ARGO_L2H_FIN,        // coups de mêlée à travers les protections magiques
  'l2hostility:infinity_glove': ARGO_L2H_FIN,
  'l2hostility:abrahadabra': ARGO_L2H_FIN,            // effets des traits renvoyés aux créatures, +100 niveaux
  'l2hostility:curse_of_pride': ARGO_L2H_FIN,         // +0,5 % de vie et d'attaque par niveau de difficulté
  'l2hostility:greed_of_nidhoggur': ARGO_L2H_FIN,     // butin multiplié selon le niveau des créatures
  'l2hostility:book_of_reprint': ARGO_L2H_FIN,        // copie d'enchantements, face au bridage par acte
  'l2hostility:book_of_omniscience': ARGO_L2H_FIN
}
const ArgoL2HCurios = Platform.isLoaded('curios') ? Java.loadClass('top.theillusivec4.curios.api.CuriosApi') : null

const argoL2HFinie = serveur => serveur.persistentData.getBoolean('argo_ouvert_' + ARGO_L2H_FIN)

// Objet d'une étape que le joueur n'a pas : la pile scellée à mettre à sa place, sinon null
const argoL2HSceau = (joueur, pile) => {
  if (!pile || pile.isEmpty() || joueur.isCreative() || typeof argoSceller !== 'function') return null
  let etape = ARGO_L2H_ETAPES[String(pile.id)]
  if (!etape || joueur.stages.has(etape)) return null
  return argoSceller(pile, etape, joueur.server)
}

PlayerEvents.inventoryChanged(event => {
  try {
    let j = event.player
    let sceau = argoL2HSceau(j, event.item)
    if (!sceau) return
    let inv = j.getInventory()
    for (let i = 0; i < inv.getContainerSize(); i++) {
      if (String(inv.getItem(i).id) === String(event.item.id) && !inv.getItem(i).isEmpty()) {
        let s = argoL2HSceau(j, inv.getItem(i))
        if (s) inv.setItem(i, s)
      }
    }
    j.setStatusMessage(Text.gold(ARGO_L2H_ETAPES[String(event.item.id)] === ARGO_L2H_FIN
      ? 'Objet scellé jusqu\'à l\'Œuvre : trop fort pour une partie en cours.' : 'Objet scellé jusqu\'à son acte.'))
  } catch (err) {
    console.error('sceaux de L2Hostility : ' + err)
  }
})

PlayerEvents.loggedIn(event => {
  try {
    if (argoL2HFinie(event.server) && !event.player.stages.has(ARGO_L2H_FIN)) event.player.stages.add(ARGO_L2H_FIN)
  } catch (err) {
    console.error('sceaux de L2Hostility (connexion) : ' + err)
  }
})

// Toutes les deux secondes : l'Œuvre tenue ouvre l'après-partie ; objets scellés sortis des Curios
ServerEvents.tick(event => {
  if (event.server.tickCount % 40 !== 13) return
  try {
    let serveur = event.server
    if (typeof ARGO_ACTES_ROMAINS === 'object' && !ARGO_ACTES_ROMAINS[ARGO_L2H_FIN]) ARGO_ACTES_ROMAINS[ARGO_L2H_FIN] = 'final, après l\'Œuvre'
    let finie = argoL2HFinie(serveur)
    serveur.players.forEach(j => {
      if (!finie && j.getInventory().countItem(Item.of('argo:oeuvre').getItem()) > 0) {
        serveur.persistentData.putBoolean('argo_ouvert_' + ARGO_L2H_FIN, true)
        finie = true
        console.info('sceaux de L2Hostility : Œuvre tenue par ' + j.username + ', après-partie ouverte')
      }
    })
    serveur.players.forEach(j => {
      if (finie && !j.stages.has(ARGO_L2H_FIN)) j.stages.add(ARGO_L2H_FIN)
      if (!ArgoL2HCurios || j.isCreative()) return
      let o = ArgoL2HCurios.getCuriosInventory(j)
      if (!o.isPresent()) return
      let h = o.get().getEquippedCurios()
      for (let i = 0; i < h.getSlots(); i++) {
        let s = argoL2HSceau(j, h.getStackInSlot(i))
        if (!s) continue
        h.setStackInSlot(i, Item.of('minecraft:air'))
        if (!j.getInventory().add(s)) j.drop(s, false)
        j.setStatusMessage(Text.gold('Un accessoire de L2Hostility est scellé jusqu\'à son acte.'))
      }
    })
  } catch (err) {
    console.error('sceaux de L2Hostility (passe) : ' + err)
  }
})
