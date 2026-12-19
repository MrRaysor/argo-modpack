// Protection pendant le chargement du client (demande de l'hôte, 2026-12-04 : ne pas mourir pendant qu'il charge). À la
// connexion, à la réapparition et après un changement de dimension, le joueur est invulnérable et les monstres l'ignorent
// jusqu'à son premier geste, puis trois secondes de répit. Frapper, poser, casser ou utiliser un objet y met fin aussitôt ;
// sans geste, une minute et demie au plus à la connexion, trente secondes ailleurs. Pas après une simple téléportation.
// Pas de mod : « Login Protection » laisse se battre cinquante secondes après chaque téléportation, sans tourner la tête.
const ArgoChTerre = Java.loadClass('net.blay09.mods.hardcorerevival.HardcoreRevivalManager')
const ARGO_CH_CONNEXION = 1800  // ticks
const ARGO_CH_AILLEURS = 600
const ARGO_CH_REPIT = 60
const argoChProteges = {}       // joueur : où il était et où il regardait, fin de la protection

const argoChFinir = cle => {
  let p = argoChProteges[cle]
  delete argoChProteges[cle]
  if (p) p.joueur.setInvulnerable(false)
}

const argoChProteger = (joueur, duree) => {
  try {
    joueur.setInvulnerable(false)  // reste d'un arrêt brutal du serveur : l'état est gardé avec le joueur
    if (joueur.isCreative() || joueur.isSpectator() || ArgoChTerre.isKnockedOut(joueur)) return
    joueur.setInvulnerable(true)
    argoChProteges[String(joueur.uuid)] = { joueur: joueur, fin: joueur.server.tickCount + duree, geste: false,
      x: joueur.x, z: joueur.z, lacet: joueur.yaw, tangage: joueur.pitch }
  } catch (err) {
    console.error('chargement : ' + err)
  }
}

const argoChSuivre = (cle, t) => {
  let p = argoChProteges[cle]
  let j = p.joueur
  if (t >= p.fin || j.isRemoved() || j.swinging || j.isUsingItem()) {
    argoChFinir(cle)
    return
  }
  if (p.geste) return
  if (Math.abs(j.yaw - p.lacet) > 1 || Math.abs(j.pitch - p.tangage) > 1 || Math.abs(j.x - p.x) > 0.5 || Math.abs(j.z - p.z) > 0.5) {
    p.geste = true
    p.fin = Math.min(p.fin, t + ARGO_CH_REPIT)
  } else if (t % 40 === 0) {
    j.setStatusMessage(Text.translatable('argo.msg.protege_connexion').gray())
  }
}

ServerEvents.tick(event => {
  let cles = Object.keys(argoChProteges)
  if (cles.length === 0) return
  cles.forEach(cle => {
    try {
      argoChSuivre(cle, event.server.tickCount)
    } catch (err) {
      console.error('chargement : ' + err)
      argoChFinir(cle)
    }
  })
})

PlayerEvents.loggedIn(event => argoChProteger(event.player, ARGO_CH_CONNEXION))
PlayerEvents.respawned(event => argoChProteger(event.player, ARGO_CH_AILLEURS))
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerEvent$PlayerChangedDimensionEvent'),
  event => argoChProteger(event.getEntity(), ARGO_CH_AILLEURS))
// Avant l'enregistrement du joueur : rien ne doit en rester
PlayerEvents.loggedOut(event => argoChFinir(String(event.player.uuid)))
