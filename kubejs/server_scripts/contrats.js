// Contrats (docs/etudes/plan-sceaux.md, G ; 2026-12-13) : quêtes répétables du chapitre « Contrats » (quetes/contrats.toml),
// une par jour de jeu au plus (délai de FTB Quests, 20 h réelles, par équipe). Chaque contrat porte une récompense
// « custom » (« Compte pour le sceau des contrats ») ; sa prise, une fois par équipe et par fois, déclenche ce script :
// l'id du contrat entre dans la série de son acte (serveur.persistentData « argo_contrats_acteN », liste JSON sans
// doublon : un contrat refait ne compte pas deux fois). À ARGO_CONTRATS_SERIE[acte] contrats différents, le joueur qui
// prend la récompense reçoit le sceau argo:sceau_acteN_contrats et la série repart de zéro (un sceau perdu se regagne
// par une nouvelle série entière ; le nombre de sceaux remis est gardé dans « argo_contrats_sceaux_acteN »).
// Table quête -> contrat : contrats_donnees.js (écrit par scripts/quetes.py generer). Banc : zz_essai_contrats.js.
// Serveur entier, pas par équipe FTB : les joueurs sont tous dans l'équipe « Argo » (equipe.js), comme la clé d'acte.
// Série par acte (2026-12-16 : actes I à III, série réduite en proportion du jeu actif voulu, ~1 h, 2 h et 3 h ; huit
// contrats chacun ; calcul : docs/serveur-eteint.md)
// Acte VI (chantier C, 2026-12-16) : sceau porté à l'Œuvre (server_scripts/oeuvre.js), série de 8 comme aux actes IV et V
const ARGO_CONTRATS_SERIE = { 1: 3, 2: 4, 3: 6, 4: 8, 5: 8, 6: 8 }

const argoContratsLire = (serveur, acte) => {
  let texte = String(serveur.persistentData.getString('argo_contrats_acte' + acte))
  try {
    let liste = JSON.parse(texte || '[]')
    return Array.isArray(liste) ? liste : []
  } catch (err) {
    return []
  }
}

// Compte un contrat pour le joueur qui prend la récompense ; renvoie l'état (pour le banc)
const argoContratsCompter = (joueur, quete) => {
  let c = ARGO_CONTRATS[quete]
  if (!c) return null
  let serveur = joueur.server
  let acte = c.acte
  let n = ARGO_CONTRATS_SERIE[acte]
  let faits = argoContratsLire(serveur, acte)
  let nouveau = faits.indexOf(c.id) < 0
  if (nouveau) faits.push(c.id)
  let sceau = false
  if (faits.length >= n) {
    joueur.give(Item.of('argo:sceau_acte' + acte + '_contrats'))
    let cle = 'argo_contrats_sceaux_acte' + acte
    serveur.persistentData.putInt(cle, serveur.persistentData.getInt(cle) + 1)
    joueur.tell(Text.translate('argo.contrats.sceau', String(acte)).gold())
    console.info('contrats : sceau de l\'acte ' + acte + ' remis à ' + joueur.username + ' (série : ' + faits.join(', ') + ')')
    faits = []
    sceau = true
  } else {
    joueur.tell(Text.translate(nouveau ? 'argo.contrats.compte' : 'argo.contrats.deja', String(faits.length), String(n),
      String(acte)).yellow())
  }
  serveur.persistentData.putString('argo_contrats_acte' + acte, JSON.stringify(faits))
  return { acte: acte, id: c.id, nouveau: nouveau, compte: faits.length, sceau: sceau }
}

FTBQuestsEvents.customReward(event => {
  try {
    let quete = String(event.getReward().getQuest().getCodeString()).toUpperCase()
    argoContratsCompter(event.getPlayer(), quete)
  } catch (err) {
    console.error('contrats : ' + err)
  }
})
