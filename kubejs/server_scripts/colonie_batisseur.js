// Bâtisseur de MineColonies plus rapide sur son chantier (demande de l'hôte, 2026-12-05 : la pose traîne). Le mod lui fait poser un bloc tous les cinq ticks au
// mieux, quel que soit son niveau, et ses réglages n'y changent rien. Ici, quand il travaille vraiment (debout, sur son chantier, en train de poser ou de retirer
// un bloc), son travail avance de quelques pas de plus à chaque tick. Rien d'autre ne change : il marche, mange, dort et paie ses matériaux comme avant.
const ArgoBVColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const ArgoBVHutte = Java.loadClass('com.minecolonies.core.colony.buildings.workerbuildings.BuildingBuilder')
const ARGO_BV_ETATS = ['BUILDING_STEP', 'MINE_BLOCK']   // pose ou retrait d'un bloc
let argoBVPas = 4            // pas de plus à chaque tick (0 : vitesse du mod)
let argoBVEquipe = []        // bâtisseurs des colonies chargées, relevés toutes les cinq secondes
let argoBVErreurs = 0

const argoBVRelever = () => {
  let equipe = []
  ArgoBVColonies.getInstance().getAllColonies().forEach(colonie => {
    colonie.getServerBuildingManager().getBuildings().values().forEach(hutte => {
      if (hutte instanceof ArgoBVHutte && hutte.hasWorkOrder()) hutte.getAllAssignedCitizen().forEach(citoyen => equipe.push(citoyen))
    })
  })
  return equipe
}

const argoBVAvancer = citoyen => {
  let corps = citoyen.getEntity().orElse(null)
  let travail = citoyen.getJob() ? citoyen.getJob().getWorkerAI() : null
  if (!corps || !travail || String(corps.getCitizenAI().getState()).indexOf('WORK') !== 0) return
  for (let i = 0; i < argoBVPas && ARGO_BV_ETATS.indexOf(String(travail.getState())) >= 0; i++) travail.tick()
}

ServerEvents.tick(event => {
  if (argoBVPas < 1 || argoBVErreurs >= 5) return
  try {
    if (event.server.tickCount % 100 === 37) argoBVEquipe = argoBVRelever()
    argoBVEquipe.forEach(argoBVAvancer)
  } catch (err) {
    argoBVErreurs++
    console.error('colonie (vitesse du bâtisseur) : ' + err + (argoBVErreurs >= 5 ? ' ; coupé jusqu\'au prochain démarrage' : ''))
  }
})
