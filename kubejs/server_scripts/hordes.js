// Hordes de The Hordes par acte (docs/etudes/hordes.md ; choix de l'utilisateur, tour 35). Le mod construit chaque
// horde puis publie ses événements NeoForge après ses propres scripts de données : ce script a donc le dernier mot.
// - Table : celle de l'acte du joueur (sa plus haute étape argo_acteN), « argo:acteN » dans les données de KubeJS.
//   Acte I : aucune horde (table nulle : le mod la tient pour vide et programme la suivante ; annuler l'événement
//   de départ la ferait au contraire retenter à chaque tick, chaque nuit).
// - Taille de vague, type d'apparition (hors liquides) et messages d'arrivée et de fin propres à l'acte (clés
//   traduites par le client, dans kubejs/assets/argo/lang).
// - Récompense : à la fin naturelle de sa horde, un joueur qui a tué au moins ARGO_HORDES_SEUIL créatures de horde
//   (de n'importe quelle horde : l'équipe se défend ensemble ; celles de ses compagnons comptent pour lui) reçoit
//   le butin de son acte (table « argo:hordes/acteN ») et de l'expérience. Arrêt par commande, horde d'une nuit de horde
//   (nuit_horde.js) : rien ici.
// - Créature de horde : marquée ici à son apparition (donnée « argo_horde » de l'entité). La marque du mod n'est pas
//   fiable : son fournisseur garde une seule instance par type de créature, liée à la première rencontrée
//   (HordeSpawn.Provider, 1.6.3f), si bien que toutes les créatures d'un type partagent la même marque.
const ArgoHordesTables = Java.loadClass('net.smileycorp.hordes.hordeevent.data.HordeTableLoader')
const ArgoHordesTypes = Java.loadClass('net.smileycorp.hordes.hordeevent.HordeSpawnTypes')
const ArgoHordesId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoHordesJoueur = Java.loadClass('net.minecraft.server.level.ServerPlayer')
const ArgoHordesProprio = Java.loadClass('net.minecraft.world.entity.OwnableEntity')

const ARGO_HORDES_SEUIL = 10
// Par acte : créatures par vague (avant la réduction du mod à plusieurs joueurs), expérience de la récompense
const ARGO_HORDES = {
  2: { vague: 10, xp: 300 },
  3: { vague: 10, xp: 500 },
  4: { vague: 10, xp: 800 },
  5: { vague: 10, xp: 1200 },
  6: { vague: 10, xp: 1600 }
}

const argoHordesActe = joueur => {
  for (let a = 6; a >= 2; a--) if (joueur.stages.has('argo_acte' + a)) return a
  return 1
}

NativeEvents.onEvent(Java.loadClass('net.smileycorp.hordes.common.event.HordeStartEvent'), event => {
  try {
    event.getPlayer().persistentData.putInt('argo_hordes_tues', 0)
  } catch (err) {
    console.error('hordes (départ) : ' + err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.smileycorp.hordes.common.event.HordeBuildSpawnDataEvent'), event => {
  try {
    let acte = argoHordesActe(event.getPlayer())
    let donnees = event.getSpawnData()
    let regle = ARGO_HORDES[acte]
    if (!regle) {
      donnees.setTable(null)
      return
    }
    donnees.setTable(ArgoHordesTables.INSTANCE.getTable(ArgoHordesId.parse('argo:acte' + acte)))
    donnees.setSpawnType(ArgoHordesTypes.AVOID_FLUIDS)
    donnees.setSpawnAmount(regle.vague)
    donnees.setStartMessage('argo.hordes.debut.acte' + acte)
    donnees.setEndMessage('argo.hordes.fin')
  } catch (err) {
    console.error('hordes (table) : ' + err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.smileycorp.hordes.common.event.HordeSpawnEntityEvent'), event => {
  try {
    event.getEntity().persistentData.putBoolean('argo_horde', true)
  } catch (err) {
    console.error('hordes (apparition) : ' + err)
  }
})

// Créature de horde tuée : comptée pour le joueur qui l'a tuée, ou pour le maître du compagnon qui l'a tuée
EntityEvents.death(event => {
  try {
    let victime = event.entity
    if (!victime || victime.isPlayer() || !victime.persistentData.getBoolean('argo_horde')) return
    // Auteur du coup : `source.actual` (KubeJS cache getEntity, docs/pieges/outils.md)
    let auteur = event.source.actual
    if (auteur instanceof ArgoHordesProprio && !(auteur instanceof ArgoHordesJoueur)) auteur = auteur.getOwner()
    if (!(auteur instanceof ArgoHordesJoueur)) return
    let pd = auteur.persistentData
    pd.putInt('argo_hordes_tues', pd.getInt('argo_hordes_tues') + 1)
  } catch (err) {
    console.error('hordes (créature tuée) : ' + err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.smileycorp.hordes.common.event.HordeEndEvent'), event => {
  try {
    let joueur = event.getPlayer()
    // Horde d'une nuit de horde (nuit_horde.js) : sa récompense est celle de la nuit, donnée à l'aube
    if (event.wasCommand() || String(joueur.persistentData.getString('argo_nuit_horde'))) return
    let acte = argoHordesActe(joueur)
    let regle = ARGO_HORDES[acte]
    let tues = joueur.persistentData.getInt('argo_hordes_tues')
    joueur.persistentData.putInt('argo_hordes_tues', 0)
    if (!regle) return
    if (tues < ARGO_HORDES_SEUIL) {
      joueur.setStatusMessage(Text.gold('Horde repoussée, mais ' + tues + ' créatures tuées sur les '
        + ARGO_HORDES_SEUIL + ' qui donnent la récompense.'))
      return
    }
    joueur.giveExperiencePoints(regle.xp)
    joueur.server.runCommandSilent('loot give ' + joueur.username + ' loot argo:hordes/acte' + acte)
    joueur.setStatusMessage(Text.gold('Horde repoussée (' + tues + ' créatures tuées) : butin de l\'acte reçu.'))
    console.info('hordes : ' + joueur.username + ', acte ' + acte + ', ' + tues + ' tuées, récompense donnée')
  } catch (err) {
    console.error('hordes (fin) : ' + err)
  }
})
