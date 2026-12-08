// Golems de Modular Golems en mode suivi (demande de l'hôte, 2026-12-06 : un golem d'Antho resté à 800 blocs, sa zone
// déchargée). Le mod ne téléporte un golem vers son propriétaire que tant que sa zone tourne (moins de 128 blocs d'un
// joueur) : un voyage rapide, une waystone ou un portail le laissaient derrière. Ici, à chaque début de tick (avant que le
// serveur ne décharge les zones quittées), un golem chargé en mode suivi dont le propriétaire est en ligne, à plus de
// 40 blocs ou dans une autre dimension, est téléporté près de lui sur une place libre et solide. Faute de place dans une
// autre dimension, il est rangé dans son Golem Holder (geste du mod), remis au propriétaire. Pas de chargement de zones :
// les golems en garde, en patrouille ou immobiles restent où ils sont, sans coût. Golem monté par un joueur ou propriétaire
// hors ligne : rien. Registre des golems chargés (entrée dans un monde, relevé au démarrage), purgé des golems retirés
// (déchargés, rangés, morts) : rien n'est retenu en mémoire au-delà de leur vie dans le monde.
const ArgoGSGolem = Java.loadClass('dev.xkmc.modulargolems.content.entity.common.AbstractGolemEntity')
const ArgoGSModes = Java.loadClass('dev.xkmc.modulargolems.content.entity.mode.GolemModes')
const ArgoGSPos = Java.loadClass('net.minecraft.core.BlockPos')
const ArgoGSDir = Java.loadClass('net.minecraft.core.Direction')
const ARGO_GS_DISTANCE2 = 40 * 40
const ARGO_GS_RANGER2 = 96 * 96   // sans place (joueur en vol...) : rangé avant que sa zone ne se décharge (~160 blocs)
// Places essayées autour du joueur, des plus proches aux plus lointaines (anneaux de 2 à 6 blocs), à 5 hauteurs : à l'entrée du
// Nether (2026-12-06, 22 h 35), les 20 places d'avant, sur 3 hauteurs, n'avaient rien donné
const ARGO_GS_DECALAGES = []
for (let r = 2; r <= 6; r++) {
  for (let dx = -r; dx <= r; dx++) {
    for (let dz = -r; dz <= r; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r) ARGO_GS_DECALAGES.push([dx, dz])
  }
}
const ARGO_GS_HAUTEURS = [0, 1, -1, 2, -2]
const argoGSGolems = {}     // uuid du golem -> golem chargé
const argoGSAttente = {}    // uuid du golem -> tick avant lequel ne pas réessayer (pas de place libre)
const argoGSPrevenus = {}   // uuid du golem -> propriétaire déjà prévenu (inventaire plein)
let argoGSPret = false
// Golems invisibles après une téléportation (signalé par l'hôte le 2026-12-08, souvent après une waystone ou une warpstone ; son
// jeu notait alors « Received passengers for unknown entity ») : le serveur peut croire qu'un joueur voit encore un golem que
// son jeu a oublié en quittant l'ancien endroit, et ne le lui renvoie plus. 40 ticks après le saut d'un joueur (plus de 48 blocs
// d'un tick à l'autre, ou changement de monde) et après chaque golem amené par ce script, le suivi réseau des golems à moins de
// 128 blocs de lui est refait : retrait puis ajout, le jeu les renvoie à tous les joueurs proches.
const ARGO_GS_SAUT2 = 48 * 48
const ARGO_GS_ZONE2 = 128 * 128
let argoGSPositions = {}   // uuid du joueur -> [monde, x, y, z] au tick précédent
let argoGSARafraichir = {} // uuid du joueur -> tick du rafraîchissement
const argoGSRafraichir = g => {
  let cache = g.level.getChunkSource()
  cache.removeEntity(g)
  cache.addEntity(g)
}
const argoGSSauts = s => {
  let t = s.tickCount
  let joueurs = {}
  s.getPlayerList().getPlayers().forEach(p => {
    let u = String(p.uuid)
    joueurs[u] = p
    let ici = [String(p.level.dimension), p.x, p.y, p.z]
    let avant = argoGSPositions[u]
    argoGSPositions[u] = ici
    if (!avant) return
    let dx = avant[1] - ici[1]
    let dy = avant[2] - ici[2]
    let dz = avant[3] - ici[3]
    let saut = avant[0] !== ici[0] || dx * dx + dy * dy + dz * dz > ARGO_GS_SAUT2
    if (saut) argoGSARafraichir[u] = t + 40
  })
  Object.keys(argoGSARafraichir).forEach(u => {
    if (argoGSARafraichir[u] > t) return
    delete argoGSARafraichir[u]
    let p = joueurs[u]
    if (!p) return
    let n = 0
    Object.keys(argoGSGolems).forEach(cle => {
      let g = argoGSGolems[cle]
      if (g.isRemoved() || String(g.level.dimension) !== String(p.level.dimension) || g.distanceToSqr(p) > ARGO_GS_ZONE2) return
      try {
        argoGSRafraichir(g)
        n++
      } catch (err) {
        argoGSErreurUne(err)
      }
    })
    if (n > 0) console.info('suivi des golems : ' + n + ' golem(s) renvoyé(s) au jeu de ' + p.username + ' après son saut')
  })
}
let argoGSErreur = false

const argoGSErreurUne = err => {
  if (argoGSErreur) return
  argoGSErreur = true
  console.error('suivi des golems : ' + err)
}

// Place libre et posée sur un bloc solide, autour du joueur, pour la boîte du golem ; null si aucune
const argoGSPlace = (g, niveau, p) => {
  let bb = g.getBoundingBox()
  let bx = Math.floor(p.getX())
  let by = Math.floor(p.getY())
  let bz = Math.floor(p.getZ())
  for (let k = 0; k < ARGO_GS_DECALAGES.length; k++) {
    let d = ARGO_GS_DECALAGES[k]
    for (let h = 0; h < ARGO_GS_HAUTEURS.length; h++) {
      let dy = ARGO_GS_HAUTEURS[h]
      let x = bx + d[0] + 0.5
      let y = by + dy
      let z = bz + d[1] + 0.5
      let sol = ArgoGSPos.containing(x, y - 1, z)
      let etat = niveau.getBlockState(sol)
      if (!etat['isFaceSturdy(net.minecraft.world.level.BlockGetter,net.minecraft.core.BlockPos,net.minecraft.core.Direction)'](niveau, sol, ArgoGSDir.UP)) continue
      let boite = bb.move(x - g.getX(), y - g.getY(), z - g.getZ())
      if (!niveau.noCollision(g, boite) || niveau.containsAnyLiquid(boite)) continue
      return [x, y, z]
    }
  }
  return null
}

// Golem rangé dans son Golem Holder (geste du mod), remis au propriétaire. Inventaire plein : le golem reste où il est (sa zone
// le garde, comme sans ce script) et le propriétaire est prévenu une fois, avec la position ; avant (2026-12-07, signalé par
// l'hôte), le Golem Holder tombait au sol et pouvait disparaître au bout de 5 minutes. Nouvel essai toutes les 10 s.
const argoGSRanger = (g, p, raison, cle, t) => {
  if (p.getInventory().getFreeSlot() < 0) {
    argoGSAttente[cle] = t + 200
    if (!argoGSPrevenus[cle]) {
      argoGSPrevenus[cle] = true
      p.tell(Text.gold('Ton golem n\'a pas pu te suivre et ton inventaire est plein : il est resté en ' + Math.floor(g.getX()) + ' '
        + Math.floor(g.getY()) + ' ' + Math.floor(g.getZ()) + ' (' + g.level.dimension + ').'))
      console.info('suivi des golems : ' + g.type + ' de ' + p.username + ' laissé sur place, inventaire plein (' + raison + ')')
    }
    return
  }
  let pile = g.toItem(p)
  if (!p.getInventory().add(pile)) {
    // Cas imprévu (place prise entre-temps) : au sol, mais sans disparition possible
    let objet = p.drop(pile, false)
    if (objet) objet.setUnlimitedLifetime()
  }
  delete argoGSPrevenus[cle]
  p.tell(Text.gold('Ton golem n\'a pas pu te suivre : il est rangé dans ton inventaire.'))
  console.info('suivi des golems : ' + g.type + ' de ' + p.username + ' rangé (' + raison + ')')
}

const argoGSSuivre = (s, cle, g) => {
  if (g.getMode().getID() !== ArgoGSModes.FOLLOW.getID() || g.isVehicle() || g.isPassenger()) return
  let proprio = g.getOwnerUUID()
  if (!proprio) return
  let p = s.getPlayerList().getPlayer(proprio)
  if (!p || !p.isAlive() || p.isSpectator()) return
  // Mondes comparés par leur nom : deux enveloppes de Rhino d'un même monde ne sont pas forcément égales
  let meme = String(p.level.dimension) === String(g.level.dimension)
  if (meme && g.distanceToSqr(p) <= ARGO_GS_DISTANCE2) return
  let t = s.tickCount
  if ((argoGSAttente[cle] || 0) > t) return
  let place = argoGSPlace(g, p.level, p)
  if (!place) {
    if (meme && g.distanceToSqr(p) < ARGO_GS_RANGER2) {
      argoGSAttente[cle] = t + 20
      return
    }
    // Autre dimension ou bientôt hors de portée, aucune place sûre : rangé dans son Golem Holder, remis au propriétaire
    argoGSRanger(g, p, 'aucune place en ' + p.level.dimension, cle, t)
    return
  }
  g.getNavigation().stop()
  if (meme) {
    g['teleportTo(double,double,double)'](place[0], place[1], place[2])
    delete argoGSPrevenus[cle]
    argoGSARafraichir[String(p.uuid)] = t + 40
    return
  }
  // Par la commande /tp du jeu, qui passe d'une dimension à l'autre : les teleportTo de KubeJS masquent celui du jeu, même nommé
  // (« Can't find method EntityKJS.teleportTo » le 2026-12-06 à 22 h 38 ; « Cannot find function teleportTo(ServerLevel,…) » au banc
  // le 2026-12-08 : aucun golem n'avait encore changé de dimension). Le jeu recrée le golem là-bas : l'ancien objet est retiré.
  // Échec : rangé plutôt que laissé derrière.
  let de = String(g.level.dimension)
  let fait = false
  try {
    s.runCommandSilent('execute in ' + String(p.level.dimension) + ' run tp ' + String(g.uuid) + ' ' + place[0] + ' ' + place[1] + ' '
      + place[2])
    fait = g.isRemoved()
  } catch (err) {
    argoGSErreurUne(err)
  }
  if (fait) {
    delete argoGSPrevenus[cle]
    argoGSARafraichir[String(p.uuid)] = t + 40
    console.info('suivi des golems : ' + g.type + ' de ' + p.username + ' amené de ' + de + ' en ' + p.level.dimension)
  } else if (!g.isRemoved()) {
    argoGSRanger(g, p, 'passage de ' + de + ' en ' + p.level.dimension + ' impossible', cle, t)
  }
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let e = event.getEntity()
    if (e instanceof ArgoGSGolem) argoGSGolems[String(e.uuid)] = e
  } catch (err) {
    argoGSErreurUne(err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.tick.ServerTickEvent$Pre'), event => {
  let s = event.getServer()
  if (!argoGSPret) {
    // Golems déjà chargés avant ce script (démarrage, /reload)
    argoGSPret = true
    try {
      s.getAllLevels().forEach(n => n.getAllEntities().forEach(e => {
        if (e instanceof ArgoGSGolem) argoGSGolems[String(e.uuid)] = e
      }))
      console.info('suivi des golems : ' + Object.keys(argoGSGolems).length + ' golems chargés suivis')
    } catch (err) {
      argoGSErreurUne(err)
    }
  }
  try {
    argoGSSauts(s)
  } catch (err) {
    argoGSErreurUne(err)
  }
  Object.keys(argoGSGolems).forEach(cle => {
    let g = argoGSGolems[cle]
    try {
      if (g.isRemoved()) {
        delete argoGSGolems[cle]
        delete argoGSAttente[cle]
        delete argoGSPrevenus[cle]
        return
      }
      argoGSSuivre(s, cle, g)
    } catch (err) {
      argoGSErreurUne(err)
    }
  })
})
