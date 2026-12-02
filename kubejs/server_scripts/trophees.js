// Trophées du Guide de terrain (Field Guide ; chapitre de quêtes « Trophées d'explorateur », quetes/trophees.toml).
// Field Guide tient un carnet par joueur (monde/fieldguide_progress/<uuid>.json) : une entrée par créature
// (« entity:espace/nom ») ou plante (« block:… »), les variantes à part (« …#variante »). À chaque palier de créatures
// enregistrées, le joueur reçoit le succès argo:guide/creatures_<N> (arbre de Field Guide, annoncé dans le tchat) ;
// la quête du palier, qui l'attend, donne le trophée à l'équipe (Trofers). Recompté à chaque nouvelle créature
// (événement de Field Guide pour KubeJS) et deux secondes après la connexion (paliers ajoutés en cours de partie,
// entrées données par commande ou par page copiée). Les trophées ne donnent aucun pouvoir.
const ARGO_GUIDE_PALIERS = [10, 25, 50, 100, 150, 200, 250, 390]  // 390 : 90 % des 432 créatures (banc, 2026-11-30)
const ARGO_GUIDE_CATEGORIES = ['fieldguide:animals', 'fieldguide:monsters', 'fieldguide:bosses']
let argoGuideRepli = false

// Créatures du carnet d'un joueur : entrées d'entités sans variante, comme le compteur du Guide. Repli (prévenu une
// fois) : somme des catégories de créatures, si l'ensemble des entrées ne se parcourt pas depuis KubeJS.
const argoGuideCompter = joueur => {
  let n = 0
  if (!argoGuideRepli) {
    try {
      let it = FieldGuide.getUnlockedEntries(joueur).iterator()
      while (it.hasNext()) {
        let id = String(it.next())
        if (id.indexOf('entity:') === 0 && id.indexOf('#') < 0) n++
      }
      return n
    } catch (err) {
      argoGuideRepli = true
      console.warn('guide : entrées illisibles (' + err + '), comptage par catégories')
    }
  }
  n = 0
  ARGO_GUIDE_CATEGORIES.forEach(c => { n += FieldGuide.getUnlockedCountForCategory(joueur, c) })
  return n
}

// Donne les succès des paliers atteints et pas encore obtenus ; rend le nombre de créatures
const argoGuidePaliers = joueur => {
  let n = argoGuideCompter(joueur)
  ARGO_GUIDE_PALIERS.forEach(p => {
    let succes = 'argo:guide/creatures_' + p
    if (n >= p && !joueur.isAdvancementDone(succes)) {
      joueur.unlockAdvancement(succes)
      console.info('guide : ' + joueur.username + ' atteint ' + p + ' créatures (' + n + ')')
    }
  })
  return n
}

FieldGuideEvents.entryUnlocked(event => {
  try {
    if (String(event.entryIdString).indexOf('entity:') !== 0) return
    argoGuidePaliers(event.player)
  } catch (err) {
    console.error('guide (découverte) : ' + err)
  }
})

PlayerEvents.loggedIn(event => {
  let serveur = event.server
  let uuid = String(event.player.uuid)
  serveur.scheduleInTicks(40, () => {
    try {
      serveur.players.forEach(j => { if (String(j.uuid) === uuid) argoGuidePaliers(j) })
    } catch (err) {
      console.error('guide (connexion) : ' + err)
    }
  })
})
