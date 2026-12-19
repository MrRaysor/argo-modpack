// The Sift (2026-12-04, choisi par l'hôte : branche facultative de l'acte V). Le cadre des cités antiques s'ouvre avec une corne de
// chèvre et des blocs musicaux. Voyage refusé avant l'acte V par dimensions.js ; mais le mod génère l'arrivée avant de demander le
// voyage (gel du serveur, comme les portails de DivineRPG) : un joueur sans l'étape qui s'approche d'un portail allumé est tenu hors
// de son compte à rebours. Ses failles naturelles n'apparaissent que pour un joueur déjà dans le Sift.
const ArgoSiftPassage = Java.loadClass('mielon.thesift.world.SiftTeleportManager')
const ARGO_SIFT_REGLE = 'the_sift:the_sift'
let argoSiftErreur = false
let argoSiftProches = {}  // joueur tout près d'un portail : tenu hors du compte à rebours jusqu'à ce tick (le mod oublie à chaque tick)

PlayerEvents.tick(event => {
  let j = event.player
  // Les cités antiques sont au plus profond : rien à chercher au-dessus
  if (j.level.isClientSide() || j.y > 0 || String(j.level.dimension) !== 'minecraft:overworld') return
  let regle = ARGO_DIMENSIONS[ARGO_SIFT_REGLE]
  let cle = String(j.uuid)
  let t = j.server.tickCount  // celui du joueur repart de zéro à la réapparition : il resterait tenu dehors
  try {
    if (argoSiftProches[cle] > t) ArgoSiftPassage.suppressUntilExit(j)
    // Recherche d'un portail toutes les demi-secondes, à trois blocs : un coureur n'en parcourt pas autant entre deux
    if (t % 10 !== 0 || j.stages.has(regle[0])) return
    let x = Math.floor(j.x), y = Math.floor(j.y), z = Math.floor(j.z)
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        if (String(j.level.getBlock(x + dx, y + 1, z + dz).id) !== 'the_sift:sift_portal') continue
        ArgoSiftPassage.suppressUntilExit(j)
        argoSiftProches[cle] = t + 12
        j.setStatusMessage(Text.translatable(regle[1]).gold())
        return
      }
    }
  } catch (err) {
    if (!argoSiftErreur) console.error('sift : ' + err)
    argoSiftErreur = true
  }
})
