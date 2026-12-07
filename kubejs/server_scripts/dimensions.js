// Verrou des dimensions (carte de progression, docs/progression.md) : chaque acte s'ouvre par la « clé » que donne le
// boss de l'acte précédent. La clé est une étape KubeJS du joueur (`argo_acte2`...), donnée par la quête du boss (FTB
// Quests, récompense d'étape d'équipe, par FTB XMod Compat) ; un opérateur peut la donner à la main :
// `/kubejs stages add <joueur> argo_acte2`. Tout voyage d'un joueur (portail, téléporteur, pierre de waystone,
// commande) vers une dimension d'un acte qu'il n'a pas ouvert est refusé, avec un message. Éprouvé au banc le
// 2026-11-27 : refus sans l'étape, passage avec l'étape (journal des décisions) ; le voyage lui-même se juge en jeu.
const ARGO_DIMENSIONS = {
  'minecraft:the_nether': ['argo_acte2', "Le Nether s'ouvrira avec la clé de l'acte I."],
  'divinerpg:iceika': ['argo_acte3', "Iceika s'ouvrira avec la clé de l'acte II."],
  'divinerpg:eden': ['argo_acte3', "Eden s'ouvrira avec la clé de l'acte II."],
  'divinerpg:wildwood': ['argo_acte3', "Wildwood s'ouvrira avec la clé de l'acte II."],
  'divinerpg:apalachia': ['argo_acte4', "Apalachia s'ouvrira avec la clé de l'acte III."],
  'divinerpg:skythern': ['argo_acte4', "Skythern s'ouvrira avec la clé de l'acte III."],
  'divinerpg:mortum': ['argo_acte4', "Mortum s'ouvrira avec la clé de l'acte III."],
  'divinerpg:arcana': ['argo_acte4', "Arcana s'ouvrira avec la clé de l'acte III."],
  // Eternal Starlight (acte IV refait, tour 85) : portail réparé à l'Orb of Prophecy, n'importe où
  'eternal_starlight:starlight': ['argo_acte4', "La dimension de Starlight s'ouvrira avec la clé de l'acte III."],
  'minecraft:the_end': ['argo_acte5', "L'End s'ouvrira avec la clé de l'acte IV."],
  'the_sift:the_sift': ['argo_acte5', "Le Sift s'ouvrira avec la clé de l'acte IV."],
  'divinerpg:vethea': ['argo_acte6', "Vethea s'ouvrira avec la clé de l'acte V."],
  // Ad Astra (acte VI) : planètes et orbites, station de l'orbite terrestre comprise
  'ad_astra:earth_orbit': ['argo_acte6', "L'orbite de la Terre s'ouvrira avec la clé de l'acte V."],
  'ad_astra:moon': ['argo_acte6', "La Lune s'ouvrira avec la clé de l'acte V."],
  'ad_astra:moon_orbit': ['argo_acte6', "L'orbite de la Lune s'ouvrira avec la clé de l'acte V."],
  'ad_astra:mars': ['argo_acte6', "Mars s'ouvrira avec la clé de l'acte V."],
  'ad_astra:mars_orbit': ['argo_acte6', "L'orbite de Mars s'ouvrira avec la clé de l'acte V."],
  'ad_astra:venus': ['argo_acte6', "Vénus s'ouvrira avec la clé de l'acte V."],
  'ad_astra:venus_orbit': ['argo_acte6', "L'orbite de Vénus s'ouvrira avec la clé de l'acte V."],
  'ad_astra:mercury': ['argo_acte6', "Mercure s'ouvrira avec la clé de l'acte V."],
  'ad_astra:mercury_orbit': ['argo_acte6', "L'orbite de Mercure s'ouvrira avec la clé de l'acte V."],
  'ad_astra:glacio': ['argo_acte6', "Glacio s'ouvrira avec la clé de l'acte V."],
  'ad_astra:glacio_orbit': ['argo_acte6', "L'orbite de Glacio s'ouvrira avec la clé de l'acte V."]
}

// Le voyageur ou les joueurs qu'il porte (fusée d'Ad Astra, monture, wagonnet...) : un seul joueur sans l'étape suffit
// à refuser le voyage
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityTravelToDimensionEvent'), event => {
  let entite = event.entity
  let cible = String(event.dimension.location())
  let regle = ARGO_DIMENSIONS[cible]
  if (!regle) return
  let refuses = []
  if (entite.isPlayer()) {
    if (!entite.stages.has(regle[0])) refuses.push(entite)
  } else {
    entite.getIndirectPassengers().forEach(p => { if (p.isPlayer() && !p.stages.has(regle[0])) refuses.push(p) })
  }
  if (refuses.length === 0) return
  console.info('dimensions : voyage de ' + refuses.map(j => j.username).join(', ') + (entite.isPlayer() ? '' : ' (portés par '
    + entite.type + ')') + ' vers ' + cible + ' refusé (étape ' + regle[0] + ' absente)')
  event.setCanceled(true)
  refuses.forEach(j => j.setStatusMessage(Text.gold(regle[1])))
})

// Portail du Nether éteint tant que personne n'a ouvert l'acte II (journal du serveur de l'hôte, 2026-12-02 : gel de
// 4,5 s). En 1.21.1, le jeu crée le portail d'arrivée et génère le Nether autour avant de demander le voyage : le refus
// ci-dessus venait après coup. Le portail ne s'allume que si un joueur connecté a l'étape argo_acte2 (elle s'ouvre pour
// toute l'équipe) ; sinon, les joueurs à 16 blocs reçoivent le même message qu'au voyage refusé.
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.level.BlockEvent$PortalSpawnEvent'), event => {
  try {
    let niveau = event.getLevel()
    if (niveau.isClientSide()) return
    let ouvert = false
    niveau.server.players.forEach(p => { if (p.stages.has('argo_acte2')) ouvert = true })
    if (ouvert) return
    event.setCanceled(true)
    let pos = event.getPos()
    console.info('dimensions : portail du Nether resté éteint en ' + pos.getX() + ' ' + pos.getY() + ' ' + pos.getZ()
      + ' (étape argo_acte2 absente)')
    niveau.players.forEach(p => {
      let dx = Number(p.getX()) - pos.getX() - 0.5
      let dy = Number(p.getY()) - pos.getY() - 0.5
      let dz = Number(p.getZ()) - pos.getZ() - 0.5
      if (dx * dx + dy * dy + dz * dz <= 256) p.setStatusMessage(Text.gold(ARGO_DIMENSIONS['minecraft:the_nether'][1]))
    })
  } catch (err) {
    console.error('dimensions (portail) : ' + err)
  }
})

// Portails des autres dimensions (DivineRPG surtout) : là aussi, la dimension est générée avant que le jeu demande le
// voyage, refusé plus haut (gel du serveur). Ces portails s'allument de plusieurs façons (globe de neige, horloge, objet
// jeté au feu) : un joueur sans l'étape est plutôt tenu hors du portail, dont le compte à rebours ne démarre jamais.
const argoPortailVers = (bloc, dimension) => {
  let m = /^divinerpg:(\w+)_(portal|rift)$/.exec(bloc)
  let cible = m ? 'divinerpg:' + m[1] : bloc === 'minecraft:nether_portal' ? 'minecraft:the_nether' : ''
  return cible === dimension ? '' : cible
}

PlayerEvents.tick(event => {
  let joueur = event.player
  let passage = joueur.portalProcess
  if (!passage) return
  try {
    let cible = argoPortailVers(String(joueur.level.getBlock(passage.getEntryPosition()).id), String(joueur.level.dimension))
    let regle = ARGO_DIMENSIONS[cible]
    if (!regle || joueur.stages.has(regle[0])) return
    joueur.setPortalCooldown()
    joueur.portalProcess = null
    joueur.setStatusMessage(Text.gold(regle[1]))
  } catch (err) {
    console.error('dimensions (portail) : ' + err)
  }
})
