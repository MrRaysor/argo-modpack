// Les golems comptent comme des gardes pour les colons de MineColonies (demande de l'hôte, 2026-12-04 : « l'absence de garde baisse leur
// morale, alors que pourtant ils sont bien protégés »). Sans garde, la sécurité pèse 4 sur un total d'une vingtaine et vaut presque 0.
// 1. Moral : le facteur « security » suit la formule du mod (gardes + 1) / (2/3 des autres colons + 1), au plus 2, golems de la colonie compris.
//    Recompté toutes les 30 s quand le centre de la colonie est chargé ; le mod enregistre et affiche cette valeur comme la sienne.
// 2. Plaintes « pas de tour de garde près de chez moi / de mon travail » : plus de raison d'être avec un golem.
// Comptent : golems de fer, golems de Modular Golems qui ont un maître (ceux des fabriques sont hostiles), golem de netherite.
const ArgoCGColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const ArgoCGGarde = Java.loadClass('com.minecolonies.core.colony.jobs.AbstractJobGuard')
const ArgoCGFacteur = Java.loadClass('com.minecolonies.api.entity.citizen.happiness.StaticHappinessModifier')
const ArgoCGValeur = Java.loadClass('com.minecolonies.api.entity.citizen.happiness.StaticHappinessSupplier')
const ArgoCGPlaintes = Java.loadClass('com.minecolonies.api.colony.interactionhandling.InteractionValidatorRegistry')
const ARGO_CG_PAS = 600
const ARGO_CG_POIDS = 4.0
let argoCGTick = 0
const argoCGGolems = {}  // colonie (dimension et numéro) -> golems à son service

const argoCGCle = colonie => String(colonie.getDimension().location()) + '/' + colonie.getID()

const argoCGEstGarde = e => {
  let id = String(e.type)
  if (id === 'minecraft:iron_golem' || id === 'golemoverhaul:netherite_golem') return true
  return id.indexOf('modulargolems:') === 0 && typeof e.getOwnerUUID === 'function' && !!e.getOwnerUUID()
}

const argoCGCompter = () => {
  ArgoCGColonies.getInstance().getAllColonies().forEach(colonie => {
    let niveau = colonie.getWorld()
    if (!niveau || !niveau.isLoaded(colonie.getCenter())) return
    let golems = 0
    niveau.getEntities().forEach(e => {
      if (argoCGEstGarde(e) && e.isAlive() && colonie.isCoordInColony(niveau, e.blockPosition())) golems++
    })
    argoCGGolems[argoCGCle(colonie)] = golems
    let colons = []
    colonie.getCitizenManager().getCitizens().forEach(c => colons.push(c))
    let gardes = colons.filter(c => c.getJob() instanceof ArgoCGGarde).length
    let facteur = Math.min((1 + gardes + golems) / ((1 + colons.length - gardes) * 2 / 3), 2)
    colons.forEach(c => {
      let moral = c.getCitizenHappinessHandler()
      let actuel = moral.getModifier('security')
      if (actuel && Math.abs(actuel.getFactor(null) - facteur) < 0.01) return
      moral.addModifier(new ArgoCGFacteur('security', ARGO_CG_POIDS, new ArgoCGValeur(facteur)))
    })
  })
}

ServerEvents.tick(event => {
  if (++argoCGTick % ARGO_CG_PAS) return
  try {
    argoCGCompter()
  } catch (err) {
    console.error('colonie_golems : ' + err)
  }
})

const argoCGPlainte = (lieu, batiment) => {
  ArgoCGPlaintes.registerStandardPredicate(Text.translatable('com.minecolonies.coremod.gui.chat.noguardnear' + lieu), colon => {
    let b = batiment(colon)
    return !!b && !b.isGuardBuildingNear() && !argoCGGolems[argoCGCle(colon.getColony())]
  })
}
argoCGPlainte('work', colon => colon.getWorkBuilding())
argoCGPlainte('home', colon => colon.getHomeBuilding())
