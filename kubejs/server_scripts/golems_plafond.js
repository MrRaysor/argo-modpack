// Golems de Modular Golems sous le plafond de dégâts par seconde de l'acte ouvert (choix de l'utilisateur, tour 41 :
// même plafond que les armes ; docs/etudes/verrous.md, section Compagnons). Les données (matières des bras,
// pack/kubejs/data/*/modulargolems_config/materials/) et les armes de golem (startup_scripts/golems_armes.js) tiennent
// déjà un golem de métal de l'acte de ses matières sous ce plafond, amélioration d'attaque (+10) et meilleure arme de
// golem comprises. Restent hors de portée des données : le golem humanoïde, qui tient les armes des joueurs à un coup
// par seconde (+10 de l'amélioration en plus de l'arme), les canons et arcs d'épaule, le cri sonique, la foudre de
// l'acier de dragon, la force mécanique de Create (+20 % par niveau avec du carburant), le conduit (+20 % dans l'eau),
// les bonus contre certaines créatures, les potions. Ici, la somme des dégâts bruts (avant armure) qu'un golem inflige
// à une même cible en une seconde ne dépasse pas le plafond de l'acte ouvert : I 16, II 29, III 37, IV et V 58, VI 84.
// Acte V relevé de 58 à 70 le 2026-12-11 (réponse 2 de l'hôte, tour 134 ; scripts/armes_distance.py, PLAFOND_ACTE)
const ARGO_GOLEM_PLAFONDS = [0, 16, 29, 37, 58, 70, 84]
// Occultism (chantier F, 2026-12-17) : golem d'iesnium (attaque 100, rituel du Marid, acte III), familiers, partenaires
// démoniaques, rejetons de Shub-Niggurath et esprits sous le même plafond que les golems
const ARGO_GOLEM_OCC = /^occultism:(iesnium_golem|.*_familiar|otherworld_bird|demonic_(wife|husband)|shub_niggurath_spawn|foliot|djinni|afrit|marid)$/
const ARGO_GOLEM_FENETRE = 20
let argoGolemFrappes = {}
let argoGolemNombre = 0
let argoGolemCourant = null   // fenêtre du coup jugé en dernier, reste permis (filets_l2dt.js)

const argoGolemHorloge = niveau => {
  try {
    return Number(niveau.getLevelData().getGameTime())
  } catch (err) {
    return Number(niveau.gameTime)
  }
}

const argoGolemNettoyer = t => {
  let garde = {}
  let n = 0
  Object.keys(argoGolemFrappes).forEach(k => {
    if (t - argoGolemFrappes[k].t < ARGO_GOLEM_FENETRE) {
      garde[k] = argoGolemFrappes[k]
      n++
    }
  })
  argoGolemFrappes = garde
  argoGolemNombre = n
}

// Montant permis pour ce coup (null : pas un golem)
const argoGolemPermis = (auteur, cible, montant) => {
  if (!auteur || auteur.isPlayer()) return null
  if (String(auteur.type).indexOf('modulargolems:') !== 0 && !ARGO_GOLEM_OCC.test(String(auteur.type))) return null
  let acte = typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1
  let plafond = ARGO_GOLEM_PLAFONDS[Math.max(1, Math.min(6, acte))]
  let t = argoGolemHorloge(cible.level)
  let cle = String(auteur.uuid) + '|' + String(cible.uuid)
  let f = argoGolemFrappes[cle]
  if (!f || t - f.t >= ARGO_GOLEM_FENETRE || t < f.t) {
    if (!f) argoGolemNombre++
    f = { t: t, somme: 0 }
    argoGolemFrappes[cle] = f
  }
  argoGolemCourant = { f: f, reste: plafond - f.somme }
  let permis = Math.max(0, Math.min(montant, plafond - f.somme))
  // Fenêtre remplie seulement par la part qui porte (coups_invulnerabilite.js, 2026-12-12 : un coup bloqué par l'invulnérabilité
  // de coup de la cible la remplissait sans rien porter)
  if (typeof argoIVAttendre === 'function') argoIVAttendre(cible, permis, part => { f.somme += part })
  else f.somme += permis
  if (argoGolemNombre > 400) argoGolemNettoyer(t)
  return permis
}

// Priorité la plus basse : après les mods qui changent les dégâts entrants.
NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let montant = event.getAmount()
    if (!(montant > 0)) return
    // Multiplicateurs de L2DamageTracker encore à venir (filets_l2dt.js, 2026-12-19 : rayons et missiles de Modular Golems)
    let apres = typeof argoFLFacteur === 'function' ? Math.max(1, argoFLFacteur(event.getContainer(), 'offenseModifiers')) : 1
    let permis = argoGolemPermis(event.getSource().actual, event.getEntity(), montant * apres)
    if (permis === null) return
    permis /= apres
    if (typeof argoFLBorner === 'function') {
      let passe = Math.min(montant, permis) * apres
      let g = argoGolemCourant
      argoFLBorner(event.getContainer(), passe)
      argoFLNoter(event, passe, g.reste - passe, part => { g.f.somme += part })
    }
    if (permis >= montant) return
    event.setAmount(permis)
  } catch (err) {
    console.error('golems_plafond : ' + err)
  }
})
