// Une seule nuit de horde pour toute l'équipe, toutes les quarante nuits environ, sans rattrapage (demande de l'hôte, 2026-12-04 : les rendre au
// moins quatre fois plus rares). The Hordes 1.6.3f tient un calendrier par joueur, compté depuis sa propre dernière horde : un joueur absent
// pendant 80 jours de jeu subissait à son retour une horde chaque nuit, jusqu'à rattraper toutes les dates passées, et personne ne pouvait plus
// dormir. Ici, une date commune (donnée du serveur « argo_horde_jour ») est posée à chaque joueur à partir de l'acte II ; elle avance quand la horde
// part. Une nuit prévue mais passée au lit reporte la horde à la nuit suivante (règle du mod). Acte I, sans horde : hordes_acte1.js.
const ArgoHordesCalDonnees = Java.loadClass('net.smileycorp.hordes.hordeevent.capability.HordeSavedData')
const ARGO_HORDES_CAL_ECART = 40   // jours entre deux nuits de horde
const ARGO_HORDES_CAL_HASARD = 8   // jours de plus, au hasard

const argoHordesCalJour = serveur => Math.floor(Number(serveur.overworld().getLevelData().getDayTime()) / 24000)
const argoHordesCalDate = serveur => Number(serveur.persistentData.getInt('argo_horde_jour'))

const argoHordesCalSuivante = (serveur, jour) => {
  let date = jour + ARGO_HORDES_CAL_ECART + Math.floor(Math.random() * (ARGO_HORDES_CAL_HASARD + 1))
  serveur.persistentData.putInt('argo_horde_jour', date)
  console.info('hordes : jour ' + jour + ', prochaine nuit de horde au jour ' + date)
  return date
}

const argoHordesCalAligner = (serveur, joueur) => {
  if (argoHordesActe(joueur) < 2) return
  let donnees = ArgoHordesCalDonnees.getData(serveur.overworld())
  let horde = donnees['getEvent(net.minecraft.server.level.ServerPlayer)'](joueur)
  if (!horde || horde.isActive()) return
  let jour = argoHordesCalJour(serveur)
  let date = argoHordesCalDate(serveur)
  if (date < 1) date = argoHordesCalSuivante(serveur, jour)
  // Le jour venu, le mod fait le reste
  if (jour >= date || Number(horde.getNextDay()) === date) return
  horde.setNextDay(date)
  donnees.setDirty()
  horde.sync(joueur, jour)
}

ServerEvents.tick(event => {
  let serveur = event.server
  if (serveur.tickCount % 100 !== 50) return
  serveur.players.forEach(joueur => {
    try {
      argoHordesCalAligner(serveur, joueur)
    } catch (err) {
      console.error('hordes (calendrier) : ' + err)
    }
  })
})

NativeEvents.onEvent(Java.loadClass('net.smileycorp.hordes.common.event.HordeStartEvent'), event => {
  try {
    let joueur = event.getPlayer()
    if (event.wasCommand() || argoHordesActe(joueur) < 2) return
    let jour = argoHordesCalJour(joueur.server)
    if (jour >= argoHordesCalDate(joueur.server)) argoHordesCalSuivante(joueur.server, jour)
  } catch (err) {
    console.error('hordes (date suivante) : ' + err)
  }
})
