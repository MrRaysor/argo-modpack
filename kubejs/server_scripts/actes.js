// priority: 95
// Actes ouverts (principe de l'utilisateur, 2026-11-30 : un verrou s'ouvre avec son acte, jamais pour toute la
// partie). Un acte est ouvert dès qu'un joueur a son étape (`argo_acte2`... `argo_acte6`, données par les quêtes de
// boss) ; c'est mémorisé dans les données du serveur (clés `argo_ouvert_argo_acteN`, les mêmes que recolte.js), pour
// ce qui se joue sans joueur en ligne (butin des machines, échanges, chunks prégénérés). ARGO_ACTE_OUVERT : le plus
// haut acte ouvert, tenu à jour au démarrage puis toutes les deux secondes ; lu par butin.js et echanges.js.
let ARGO_ACTE_OUVERT = 1
let argoActesTicks = 0

const argoActesMettreAJour = serveur => {
  if (!serveur) return ARGO_ACTE_OUVERT
  let donnees = serveur.persistentData
  serveur.players.forEach(j => {
    for (let a = 2; a <= 6; a++) if (j.stages.has('argo_acte' + a)) donnees.putBoolean('argo_ouvert_argo_acte' + a, true)
  })
  let max = 1
  for (let a = 2; a <= 6; a++) if (donnees.getBoolean('argo_ouvert_argo_acte' + a)) max = a
  if (max !== ARGO_ACTE_OUVERT) console.info('actes : acte ouvert ' + ARGO_ACTE_OUVERT + ' → ' + max)
  ARGO_ACTE_OUVERT = max
  return max
}

ServerEvents.loaded(event => {
  try {
    argoActesMettreAJour(event.server)
  } catch (err) {
    console.error('actes : ' + err)
  }
})

// Effets ouverts par acte (2026-11-30) : potions de vol (vol libre : acte V) et de passe-muraille (acte VI) de Cyclic,
// coupées le 2026-11-27 puis rendues ; avant l'acte du joueur, l'effet s'efface (vérifié toutes les deux secondes).
const ARGO_EFFETS_ACTE = {
  'cyclic:flight': [5, "Le vol libre s'ouvrira à l'acte V."],
  // Revue du vol (2026-12-11, scripts/vol.py) : tout effet de vol créatif ou plané est tenu par ce filet, quelle que
  // soit sa source. La potion de vol de Reliquary se préparait dès l'acte I (plume et aile de chauve-souris, mortier
  // et chaudron d'apothicaire) ; celle d'Apothic Attributes attend le chorus éclaté, le vol angélique de DivineRPG
  // son plastron (acte V), le vol plané d'Ars Nouveau son glyphe (acte V) ; l'effet du rituel de vol d'Ars Nouveau
  // s'ouvre avec lui, à l'acte III.
  'reliquary:flight': [5, "Le vol libre s'ouvrira à l'acte V."],
  'apothic_attributes:flying': [5, "Le vol libre s'ouvrira à l'acte V."],
  'divinerpg:angelic_flight': [5, "Le vol libre s'ouvrira à l'acte V."],
  'ars_nouveau:glide': [5, "Le vol plané s'ouvrira à l'acte V."],
  'ars_nouveau:flight': [3, "Le vol s'ouvrira à l'acte III."],
  'cyclic:noclip': [6, "Traverser les murs s'ouvrira à l'acte VI."],
  'legendary_monsters:unbreakable': [6, "L'invulnérabilité s'ouvrira à l'acte VI."]
}

const argoActesEffets = serveur => {
  serveur.players.forEach(j => {
    Object.keys(ARGO_EFFETS_ACTE).forEach(effet => {
      let regle = ARGO_EFFETS_ACTE[effet]
      if (j.stages.has('argo_acte' + regle[0]) || !j.potionEffects.isActive(effet)) return
      j.removeEffect(effet)
      j.setStatusMessage(Text.gold(regle[1]))
    })
  })
}

ServerEvents.tick(event => {
  if (++argoActesTicks < 40) return
  argoActesTicks = 0
  try {
    argoActesMettreAJour(event.server)
    argoActesEffets(event.server)
  } catch (err) {
    console.error('actes : ' + err)
  }
})
