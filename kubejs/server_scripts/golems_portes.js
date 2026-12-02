// Golems de Modular Golems, portes et portillons (demande de l'hôte, 2026-12-02 : ils n'en ouvraient aucun).
// - Portes en bois : le golem humanoïde trace déjà ses chemins à travers elles (le mod lui en donne le droit) mais n'a
//   aucun but pour les ouvrir : il s'y cogne. Le chien (0,6 x 0,85) les contourne. Les deux reçoivent ici le but des
//   pillards du jeu de base (OpenDoorGoal : ouvre la porte de son chemin, la referme derrière lui), et le chien le droit
//   d'y passer. Le golem de métal (1,4 x 2,7) ne passe pas une porte : inchangé. Portes en fer : jamais (jeu de base).
// - Portillons en bois : aucun mob du jeu de base ne les franchit (son chemin les tient pour une barrière). Toutes les
//   demi-secondes, un golem bloqué (son chemin n'atteint pas sa destination) qui suit son maître ou son chef
//   d'escouade au-delà de sa distance de suivi, patrouille ou poursuit une cible au corps à corps ouvre le portillon
//   fermé le plus utile à 4 blocs au plus, si sa destination est de l'autre côté et qu'il peut l'atteindre ; il le
//   referme une fois passé et le passage libre, ou au bout de 6 s s'il ne s'en sert pas (puis 10 s sans le rouvrir
//   pour lui). Un golem qui erre, garde, attend ou porte un cavalier n'ouvre rien : un enclos le garde toujours.
//   Golem de métal : seulement par un double portillon, ouvert en entier. Portillon resté ouvert à l'arrêt du serveur
//   (golem en plein passage) : non refermé.
const ArgoGPGolem = Java.loadClass('dev.xkmc.modulargolems.content.entity.common.AbstractGolemEntity')
const ArgoGPOuvrePorte = Java.loadClass('net.minecraft.world.entity.ai.goal.OpenDoorGoal')
const ArgoGPNavSol = Java.loadClass('net.minecraft.world.entity.ai.navigation.GroundPathNavigation')
const ArgoGPPortillon = Java.loadClass('net.minecraft.world.level.block.FenceGateBlock')
const ArgoGPVivant = Java.loadClass('net.minecraft.world.entity.LivingEntity')
const ArgoGPBoite = Java.loadClass('net.minecraft.world.phys.AABB')
const ArgoGPSons = Java.loadClass('net.minecraft.sounds.SoundEvents')
const ArgoGPSources = Java.loadClass('net.minecraft.sounds.SoundSource')
const ArgoGPEvenements = Java.loadClass('net.minecraft.world.level.gameevent.GameEvent')

const ARGO_GP_PORTES = ['modulargolems:humanoid_golem', 'modulargolems:dog_golem']
const ARGO_GP_RAYON = 4          // portillons cherchés autour du golem (blocs)
const ARGO_GP_ATTENTE = 120      // ticks : un portillon ouvert qui n'a pas servi se referme (6 s)
const ARGO_GP_REPOS = 200        // ticks : ensuite, pas rouvert pour ce golem (10 s)
const ARGO_GP_PORTEE = 48        // golems pris en compte autour de chaque joueur (blocs)
let argoGPOuverts = {}           // clé du portillon -> { niveau, pos, golem, nx, nz, cote, t }
let argoGPRepos = {}             // clé du portillon et du golem -> tick de fin du repos
let argoGPBilan = { portes: 0, ouverts: 0, fermes: 0, sansJumeau: 0, inaccessibles: 0 }   // lu par l'essai de banc

// Portes en bois : but d'ouverture une fois par golem chargé (les buts ne sont pas sauvegardés). Seulement avec la
// navigation au sol (dans l'eau, le mod passe à une navigation amphibie que le but refuse) : sinon, au passage suivant.
const argoGPEquiper = golem => {
  if (ARGO_GP_PORTES.indexOf(String(golem.type)) < 0) return
  let nav = golem.getNavigation()
  if (!(nav instanceof ArgoGPNavSol)) return
  let equipe = false
  golem.goalSelector.getAvailableGoals().forEach(b => {
    if (b.getGoal() instanceof ArgoGPOuvrePorte) equipe = true
  })
  if (equipe) return
  nav.setCanOpenDoors(true)
  golem.goalSelector.addGoal(1, new ArgoGPOuvrePorte(golem, true))
  argoGPBilan.portes++
}

const argoGPCle = (niveau, pos) => String(niveau.dimension) + ' ' + pos.getX() + ' ' + pos.getY() + ' '
  + pos.getZ()
const argoGPFerme = etat => etat.getBlock() instanceof ArgoGPPortillon && !etat.getValue(ArgoGPPortillon.OPEN)
// Orientation d'un portillon par son nom : Rhino ne trouve pas les méthodes d'une Direction lue dans un état de bloc
// (« Cannot find function getStepX in object north », banc du 2026-12-02). Passage le long de l'orientation (n),
// portillon jumeau d'un double portillon de part et d'autre, en travers (t)
const ARGO_GP_AXES = {
  north: { n: [0, -1], t: [1, 0] }, south: { n: [0, 1], t: [1, 0] },
  east: { n: [1, 0], t: [0, 1] }, west: { n: [-1, 0], t: [0, 1] }
}
const argoGPAxe = etat => ARGO_GP_AXES[String(etat.getValue(ArgoGPPortillon.FACING))]
// Côté d'un point par rapport au portillon, le long de son passage (l'axe de son orientation) : signe et distance
const argoGPCote = (pos, nx, nz, x, z) => (x - pos.getX() - 0.5) * nx + (z - pos.getZ() - 0.5) * nz
const argoGPEcart = (pos, x, z) => Math.sqrt((x - pos.getX() - 0.5) * (x - pos.getX() - 0.5)
  + (z - pos.getZ() - 0.5) * (z - pos.getZ() - 0.5))

// Destination d'un golem qui a une raison de passer : sa cible au corps à corps, son maître ou son chef (suivre,
// escouade) au-delà de la distance où il se met à le suivre (en deçà, il ne bouge pas : rien à ouvrir), son point de
// patrouille. Errer, garder, attendre, tirer de loin : aucune.
const argoGPDestination = golem => {
  let gx = Number(golem.getX())
  let gz = Number(golem.getZ())
  let cible = golem.getTarget()
  if (cible && cible.isAlive()) {
    return golem.isInRangedMode() ? null : { x: Number(cible.getX()), z: Number(cible.getZ()) }
  }
  let mode = golem.getMode()
  let cle = String(mode.key)
  if (cle === 'follow' || cle === 'squad') {
    let chef = golem.getFollowTarget()
    if (!chef || !chef.isAlive()) return null
    let x = Number(chef.getX())
    let z = Number(chef.getZ())
    let d = Number(mode.getStartFollowDistance(golem))
    return (x - gx) * (x - gx) + (z - gz) * (z - gz) > d * d ? { x: x, z: z } : null
  }
  if (cle === 'patrol') {
    let but = golem.getNavigation().getTargetPos()
    return but ? { x: but.getX() + 0.5, z: but.getZ() + 0.5 } : null
  }
  return null
}

const argoGPSon = (niveau, pos, ouvert, auteur) => {
  try {
    niveau['playSound(net.minecraft.world.entity.player.Player,net.minecraft.core.BlockPos,net.minecraft.sounds.SoundEvent,net.minecraft.sounds.SoundSource,float,float)'](
      null, pos, ouvert ? ArgoGPSons.FENCE_GATE_OPEN : ArgoGPSons.FENCE_GATE_CLOSE, ArgoGPSources.BLOCKS, 1.0,
      0.9 + Math.random() * 0.1)
  } catch (err) {
    console.error('golems (portillons, son) : ' + err)
  }
  try {
    niveau['gameEvent(net.minecraft.world.entity.Entity,net.minecraft.core.Holder,net.minecraft.core.BlockPos)'](
      auteur, ouvert ? ArgoGPEvenements.BLOCK_OPEN : ArgoGPEvenements.BLOCK_CLOSE, pos)
  } catch (err) {
    console.error('golems (portillons, vibration) : ' + err)
  }
}

// Portillons voisins de même axe (double portillon), pour un golem trop large pour un seul
const argoGPVoisins = (niveau, pos, etat) => {
  let axe = argoGPAxe(etat)
  let sortie = []
  let cotes = [1, -1]
  cotes.forEach(s => {
    let p = pos.offset(s * axe.t[0], 0, s * axe.t[1])
    let e = niveau.getBlockState(p)
    if (argoGPFerme(e) && argoGPAxe(e).t[0] === axe.t[0]) sortie.push(p)
  })
  return sortie
}

// Ouvert sans changer son orientation (un joueur le fait pivoter pour qu'il s'écarte de lui : détail d'aspect)
const argoGPOuvrir = (niveau, pos, golem, nx, nz, cote, t) => {
  let etat = niveau.getBlockState(pos)
  if (!argoGPFerme(etat)) return
  niveau.setBlock(pos, etat.cycle(ArgoGPPortillon.OPEN), 10)
  argoGPSon(niveau, pos, true, golem)
  argoGPOuverts[argoGPCle(niveau, pos)] = { niveau: niveau, pos: pos, golem: golem, nx: nx, nz: nz, cote: cote, t: t }
  argoGPBilan.ouverts++
}

// Golem bloqué devant un portillon fermé qui mène à sa destination : l'ouvrir (et son jumeau pour un golem large)
const argoGPPasser = (niveau, golem, t) => {
  if (golem.isVehicle() || golem.isPassenger()) return
  let dest = argoGPDestination(golem)
  if (!dest) return
  let nav = golem.getNavigation()
  let chemin = nav.getPath()
  if (chemin == null || chemin.canReach()) return
  let gx = Number(golem.getX())
  let gz = Number(golem.getZ())
  if ((dest.x - gx) * (dest.x - gx) + (dest.z - gz) * (dest.z - gz) < 9) return
  let base = golem.blockPosition()
  let meilleur = null
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -ARGO_GP_RAYON; dx <= ARGO_GP_RAYON; dx++) {
      for (let dz = -ARGO_GP_RAYON; dz <= ARGO_GP_RAYON; dz++) {
        let pos = base.offset(dx, dy, dz)
        let etat = niveau.getBlockState(pos)
        if (!argoGPFerme(etat)) continue
        let axe = argoGPAxe(etat)
        if (!axe) continue
        let nx = axe.n[0]
        let nz = axe.n[1]
        let cg = argoGPCote(pos, nx, nz, gx, gz)
        let cd = argoGPCote(pos, nx, nz, dest.x, dest.z)
        if (cg * cd >= 0 || Math.abs(cg) < 0.6 || Math.abs(cd) < 0.6) continue
        let cle = argoGPCle(niveau, pos)
        if (argoGPOuverts[cle] || (argoGPRepos[cle + ' ' + golem.uuid] || 0) > t) continue
        let cout = argoGPEcart(pos, gx, gz) + argoGPEcart(pos, dest.x, dest.z)
        if (!meilleur || cout < meilleur.cout) {
          meilleur = { pos: pos, etat: etat, nx: nx, nz: nz, cg: cg, cout: cout }
        }
      }
    }
  }
  if (!meilleur) return
  let jumeaux = Number(golem.getBbWidth()) > 1 ? argoGPVoisins(niveau, meilleur.pos, meilleur.etat) : []
  if (Number(golem.getBbWidth()) > 1 && jumeaux.length === 0) {
    argoGPBilan.sansJumeau++
    return
  }
  // Le golem doit pouvoir atteindre la case devant le portillon, de son côté, à un bloc près (un golem large n'arrive
  // jamais pile sur une case). Sonde à part : un chemin calculé par sa propre navigation deviendrait sa destination
  // (recomputePath repart de la dernière cible demandée)
  let devant = meilleur.pos.offset(meilleur.cg > 0 ? meilleur.nx : -meilleur.nx, 0,
    meilleur.cg > 0 ? meilleur.nz : -meilleur.nz)
  let sonde = new ArgoGPNavSol(golem, niveau)
  let acces = sonde['createPath(net.minecraft.core.BlockPos,int)'](devant, 1)
  if (acces == null || !acces.canReach()) {
    argoGPBilan.inaccessibles++
    return
  }
  let tous = [meilleur.pos].concat(jumeaux)
  tous.forEach(p => argoGPOuvrir(niveau, p, golem, meilleur.nx, meilleur.nz, meilleur.cg, t))
  nav.recomputePath()
}

// Un golem ou un joueur dans le passage : on ne referme pas sur lui (un animal, si : il est repoussé d'un côté)
const argoGPOccupe = (niveau, pos) => {
  let occupe = false
  niveau.getEntitiesOfClass(ArgoGPVivant, new ArgoGPBoite(pos)).forEach(e => {
    if (e.isPlayer() || e instanceof ArgoGPGolem) occupe = true
  })
  return occupe
}

const argoGPFermer = t => {
  Object.keys(argoGPOuverts).forEach(cle => {
    let o = argoGPOuverts[cle]
    if (!o.niveau.isLoaded(o.pos)) return   // pas de chargement de chunk ici : refermé au retour d'un joueur
    let etat = o.niveau.getBlockState(o.pos)
    if (!(etat.getBlock() instanceof ArgoGPPortillon) || !etat.getValue(ArgoGPPortillon.OPEN)) {
      delete argoGPOuverts[cle]
      return
    }
    let g = o.golem
    let parti = !g || g.isRemoved() || !g.isAlive()
    let passe = parti || (argoGPCote(o.pos, o.nx, o.nz, Number(g.getX()), Number(g.getZ())) * o.cote < 0
      && argoGPEcart(o.pos, Number(g.getX()), Number(g.getZ())) >= 1.5)
    if (!passe && t - o.t < ARGO_GP_ATTENTE) return
    if (argoGPOccupe(o.niveau, o.pos)) return
    o.niveau.setBlock(o.pos, etat.cycle(ArgoGPPortillon.OPEN), 10)
    argoGPSon(o.niveau, o.pos, false, parti ? null : g)
    if (!passe) argoGPRepos[cle + ' ' + g.uuid] = t + ARGO_GP_REPOS
    delete argoGPOuverts[cle]
    argoGPBilan.fermes++
  })
  Object.keys(argoGPRepos).forEach(k => {
    if (argoGPRepos[k] <= t) delete argoGPRepos[k]
  })
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    let e = event.getEntity()
    if (e instanceof ArgoGPGolem && !event.getLevel().isClientSide()) argoGPEquiper(e)
  } catch (err) {
    console.error('golems (portes, arrivée) : ' + err)
  }
})

ServerEvents.tick(event => {
  let serveur = event.server
  if (serveur.tickCount % 10 !== 0) return
  let t = serveur.tickCount
  try {
    argoGPFermer(t)
  } catch (err) {
    console.error('golems (portillons, fermeture) : ' + err)
  }
  let vus = {}
  serveur.players.forEach(joueur => {
    let niveau = joueur.level
    let boite = joueur.boundingBox.inflate(ARGO_GP_PORTEE, ARGO_GP_PORTEE / 2, ARGO_GP_PORTEE)
    niveau.getEntitiesOfClass(ArgoGPGolem, boite).forEach(golem => {
      let id = String(golem.uuid)
      if (vus[id]) return
      vus[id] = true
      try {
        argoGPEquiper(golem)
        argoGPPasser(niveau, golem, t)
      } catch (err) {
        console.error('golems (portes) : ' + err)
      }
    })
  })
})
