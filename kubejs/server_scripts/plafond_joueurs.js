// Filet de sécurité de l'équilibrage (demande de l'hôte du 2026-12-08 : l'équilibrage est central, aucune faille, effets
// spéciaux compris ; docs/etudes/equilibrage.md). Les contrôles statiques tiennent chaque arme sous le plafond de son acte
// (`progression.py echelle`, `armes_distance.py`) ; ici, au moment du coup, ce qu'un joueur inflige à une même cible ne
// dépasse pas 1,5 fois le plafond de l'acte ouvert par seconde (I 16, II 29, III 37, IV et V 58, VI 84 : coups critiques
// permis), en moyenne glissante : réserve d'une seconde et demie, rechargée en continu, pour qu'une arme lente au plafond
// ne soit jamais bridée. Tout ce qui a le joueur pour auteur y passe : capacités spéciales des armes, projectiles, sorts,
// enchantements, potions, objets obtenus trop tôt ou d'acte inconnu. Dégâts bruts (avant armure), comme les plafonds.
// Les coups bridés sont comptés par objet en main et type de dégâts, et résumés toutes les 5 minutes dans le journal
// (« plafond des joueurs : … ») : ce qui dépasse en vraie partie se repère et se corrige à la source.
// Invulnérabilité de coup (2026-12-12) : la réserve n'est entamée que par la part d'un coup qui porte (coups_invulnerabilite.js) ;
// avant, un tir bloqué par l'invulnérabilité de la cible la vidait sans rien porter.
// Compagnons (créatures à maître : loups, servantes, dragons apprivoisés...), hors golems de Modular Golems, déjà bornés
// par golems_plafond.js : leur propre réserve, au plafond de l'acte sans marge de critique (même règle que les golems).
const ARGO_PJ_FACTEUR = 1.5
const ARGO_PJ_RESERVE = 1.5
let argoPJSoldes = {}
let argoPJNombre = 0
let argoPJBrides = {}
let argoPJCourant = null   // réserve du coup jugé en dernier (filets_l2dt.js)

const argoPJHorloge = niveau => {
  try {
    return Number(niveau.getLevelData().getGameTime())
  } catch (err) {
    return Number(niveau.gameTime)
  }
}

// Montant permis pour ce coup : seau à jetons par joueur et par cible (débit : facteur x plafond par seconde)
const argoPJPermis = (joueur, cible, montant, facteur) => {
  let acte = typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1
  let plafonds = typeof ARGO_GOLEM_PLAFONDS !== 'undefined' ? ARGO_GOLEM_PLAFONDS : [0, 16, 29, 37, 58, 70, 84]
  let debit = plafonds[Math.max(1, Math.min(6, acte))] * facteur
  let capacite = debit * ARGO_PJ_RESERVE
  let t = argoPJHorloge(cible.level)
  let cle = String(joueur.uuid) + '|' + String(cible.uuid)
  let f = argoPJSoldes[cle]
  if (!f || t < f.t) {
    if (!f) argoPJNombre++
    f = { t: t, solde: capacite }
    argoPJSoldes[cle] = f
  } else {
    f.solde = Math.min(capacite, f.solde + debit * (t - f.t) / 20)
    f.t = t
  }
  argoPJCourant = f
  let permis = Math.max(0, Math.min(montant, f.solde))
  // Réserve entamée seulement par la part qui porte (coups_invulnerabilite.js, 2026-12-12) ; sans ce script, tout de suite
  if (typeof argoIVAttendre === 'function') argoIVAttendre(cible, permis, part => { f.solde -= part })
  else f.solde -= permis
  if (argoPJNombre > 400) {
    // Une entrée sans coup depuis 2 s a son seau plein : l'oublier revient au même
    let garde = {}
    let n = 0
    Object.keys(argoPJSoldes).forEach(k => {
      if (t - argoPJSoldes[k].t < 40) {
        garde[k] = argoPJSoldes[k]
        n++
      }
    })
    argoPJSoldes = garde
    argoPJNombre = n
  }
  return permis
}

// Maître d'un compagnon (null : sans maître, ou golem de Modular Golems)
const argoPJMaitre = e => {
  try {
    if (String(e.type).indexOf('modulargolems:') === 0) return null
    let u = e.getOwnerUUID ? e.getOwnerUUID() : null
    return u ? String(u) : null
  } catch (err) {
    return null
  }
}

// Mob Masher de Mob Grinding Utils (décision de l'hôte du 2026-12-09) : sa broyeuse frappe au nom d'un faux joueur qui tient
// l'épée interne du mod (mob_grinding_utils:null_sword) ; le filet la bridait 3 853 fois dans la partie du 2026-12-08. Sans
// limite de dégâts contre les créatures ; contre un boss, le filet reste (un boss attiré sur la broyeuse ne fond pas).
const ArgoPJFauxJoueur = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayer')
const argoPJBroyeuse = joueur => {
  try {
    return joueur instanceof ArgoPJFauxJoueur && String(joueur.mainHandItem.id) === 'mob_grinding_utils:null_sword'
  } catch (err) {
    return false
  }
}

const argoPJCompter = (joueur, source, retire) => {
  let objet = 'main vide'
  let genre = '?'
  try { objet = joueur.isPlayer() ? String(joueur.mainHandItem.id) : 'compagnon ' + String(joueur.type) } catch (err) { /* inconnu */ }
  try { genre = String(source.getType()) } catch (err) { /* genre inconnu */ }
  let cle = objet + ' / ' + genre
  let b = argoPJBrides[cle] || { coups: 0, retire: 0 }
  b.coups++
  b.retire += retire
  argoPJBrides[cle] = b
}

// Priorité la plus basse : après les mods et scripts qui changent les dégâts entrants (armes_distance.js compris).
NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let montant = event.getAmount()
    if (!(montant > 0)) return
    let cible = event.getEntity()
    if (cible.isPlayer()) return
    let source = event.getSource()
    let auteur = source.actual
    if (!auteur) return
    let facteur = ARGO_PJ_FACTEUR
    if (!auteur.isPlayer()) {
      if (!argoPJMaitre(auteur)) return
      facteur = 1
    } else if (argoPJBroyeuse(auteur) && !(typeof argoEstBoss === 'function' && argoEstBoss(cible))) {
      return
    }
    // Multiplicateurs de L2DamageTracker encore à venir (filets_l2dt.js, 2026-12-19) : le filet juge le coup qu'ils feront, jamais
    // moins que le coup d'ici (une réduction à venir ne donne pas de marge)
    let apres = typeof argoFLFacteur === 'function' ? Math.max(1, argoFLFacteur(event.getContainer(), 'offenseModifiers')) : 1
    let permis = argoPJPermis(auteur, cible, montant * apres, facteur) / apres
    if (typeof argoFLBorner === 'function') {
      let passe = Math.min(montant, permis) * apres
      let f = argoPJCourant
      argoFLBorner(event.getContainer(), passe)
      argoFLNoter(event, passe, f.solde - passe, part => { f.solde -= part })
    }
    if (permis >= montant) return
    event.setAmount(permis)
    // Compté seulement si le coup porte (un coup bloqué par l'invulnérabilité n'a rien perdu au filet)
    if (typeof argoIVAttendre === 'function') argoIVAttendre(cible, 0, () => argoPJCompter(auteur, source, montant - permis))
    else argoPJCompter(auteur, source, montant - permis)
  } catch (err) {
    console.error('plafond des joueurs : ' + err)
  }
})

ServerEvents.tick(event => {
  if (event.server.tickCount % 6000 !== 0) return
  let cles = Object.keys(argoPJBrides)
  if (cles.length === 0) return
  cles.sort((a, b) => argoPJBrides[b].retire - argoPJBrides[a].retire)
  let total = 0
  cles.forEach(k => { total += argoPJBrides[k].coups })
  console.info('plafond des joueurs : ' + total + ' coups bridés en 5 min (acte ' + ARGO_ACTE_OUVERT + ') ; '
    + cles.slice(0, 6).map(k => k + ' : ' + argoPJBrides[k].coups + ' coups, ' + Math.round(argoPJBrides[k].retire) + ' retirés').join(' ; '))
  argoPJBrides = {}
})
