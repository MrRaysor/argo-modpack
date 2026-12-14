// Liaison dynamique des Energizing Rods de Powah (demande de l'hôte, 2026-12-14 ; docs/aide-en-jeu.md, section Powah).
// Powah lie chaque rod à un seul orbe, choisi une fois pour toutes à la pose : avec plusieurs orbes serrés, certains n'en
// reçoivent aucune et restent sans énergie (vu chez l'hôte : 4 orbes en carré, 16 rods, 2 orbes à 0). Ici, chaque seconde,
// les rods à portée d'un orbe qui a une recette en cours sont réparties entre ces orbes : chaque rod va à l'orbe actif à
// sa portée le moins chargé (somme des débits de ses rods), à égalité le plus proche. Une rod sans orbe actif à portée
// garde son lien. Portée : celle de Powah (cube de 4 blocs autour de la rod, `energizing_range`), comme sa liaison d'origine.
// Rien n'est créé : l'énergie vient toujours des rods, chacune limitée à son débit ; la Wrench (mode Liaison) devient inutile.
// Orbes connus : relevés au chargement des chunks, à la pose et autour des joueurs (toutes les 10 s, pour un /reload).
const ArgoPLOrbe = Java.loadClass('owmii.powah.block.energizing.EnergizingOrbTile')
const ArgoPLTige = Java.loadClass('owmii.powah.block.energizing.EnergizingRodTile')
const ArgoPLPowah = Java.loadClass('owmii.powah.Powah')
const ARGO_PL_PERIODE = 20          // ticks entre deux répartitions
const ARGO_PL_RELEVE = 200          // ticks entre deux relevés autour des joueurs
const ARGO_PL_RAYON_RELEVE = 6      // chunks autour de chaque joueur
const argoPLOrbes = {}              // 'dimension|x|y|z' : { niveau, pos }
let argoPLPortee = 0
let argoPLTicks = 0
let argoPLTicksReleve = 0

const argoPLCle = (niveau, pos) => String(niveau.dimension) + '|' + pos.getX() + '|' + pos.getY() + '|' + pos.getZ()

const argoPLNoter = (niveau, pos) => {
  argoPLOrbes[argoPLCle(niveau, pos)] = { niveau: niveau, pos: pos.immutable() }
}

const argoPLRelever = (niveau, troncon) => {
  if (!troncon || typeof troncon.getBlockEntities !== 'function') return
  troncon.getBlockEntities().values().forEach(be => {
    if (be instanceof ArgoPLOrbe) argoPLNoter(niveau, be.getBlockPos())
  })
}

const argoPLReleverJoueurs = serveur => {
  serveur.getPlayerList().getPlayers().forEach(joueur => {
    let niveau = joueur.level
    let source = niveau.getChunkSource()
    let cx = joueur.blockPosition().getX() >> 4
    let cz = joueur.blockPosition().getZ() >> 4
    let r = ARGO_PL_RAYON_RELEVE
    let decalages = []
    for (let i = -r; i <= r; i++) decalages.push(i)
    decalages.forEach(dx => decalages.forEach(dz => argoPLRelever(niveau, source.getChunkNow(cx + dx, cz + dz))))
  })
}

const argoPLDebit = tige => {
  try {
    return Math.max(1, Number(tige.getBlockState().getBlock().getConfig().getTransfer(tige.getVariant())))
  } catch (err) {
    return 1
  }
}

// Répartit les rods d'une dimension entre ses orbes actifs (liste d'objets { pos, charge })
const argoPLRepartir = (niveau, actifs) => {
  let r = argoPLPortee
  let source = niveau.getChunkSource()
  let chunks = {}
  actifs.forEach(o => {
    let x0 = (o.pos.getX() - r) >> 4
    let x1 = (o.pos.getX() + r) >> 4
    let z0 = (o.pos.getZ() - r) >> 4
    let z1 = (o.pos.getZ() + r) >> 4
    let xs = []
    let zs = []
    for (let x = x0; x <= x1; x++) xs.push(x)
    for (let z = z0; z <= z1; z++) zs.push(z)
    xs.forEach(x => zs.forEach(z => { chunks[x + '|' + z] = [x, z] }))
  })
  let tiges = []
  Object.keys(chunks).forEach(k => {
    let troncon = source.getChunkNow(chunks[k][0], chunks[k][1])
    if (!troncon) return
    troncon.getBlockEntities().values().forEach(be => {
      if (!(be instanceof ArgoPLTige)) return
      let p = be.getBlockPos()
      let candidats = actifs.filter(o => Math.abs(o.pos.getX() - p.getX()) <= r
        && Math.abs(o.pos.getY() - p.getY()) <= r && Math.abs(o.pos.getZ() - p.getZ()) <= r)
      if (candidats.length > 0) {
        tiges.push({ be: be, x: p.getX(), y: p.getY(), z: p.getZ(), debit: argoPLDebit(be), candidats: candidats })
      }
    })
  })
  // Les plus contraintes d'abord (moins d'orbes à portée), puis les plus fortes ; ordre fixe à état égal (pas de va-et-vient)
  tiges.sort((a, b) => (a.candidats.length - b.candidats.length) || (b.debit - a.debit)
    || (a.x - b.x) || (a.y - b.y) || (a.z - b.z))
  let changees = 0
  tiges.forEach(t => {
    let meilleur = null
    let meilleureDistance = 0
    t.candidats.forEach(o => {
      let dx = o.pos.getX() - t.x
      let dy = o.pos.getY() - t.y
      let dz = o.pos.getZ() - t.z
      let d = dx * dx + dy * dy + dz * dz
      if (!meilleur || o.charge < meilleur.charge || (o.charge === meilleur.charge && d < meilleureDistance)) {
        meilleur = o
        meilleureDistance = d
      }
    })
    meilleur.charge += t.debit
    let actuel = t.be.getOrbPos()
    if (!actuel || !actuel.equals(meilleur.pos)) {
      t.be.setOrbPos(meilleur.pos)
      changees++
    }
  })
  return changees
}

const argoPLCycle = serveur => {
  if (argoPLPortee <= 0) argoPLPortee = Number(ArgoPLPowah.config().general.energizing_range)
  let parDimension = {}
  Object.keys(argoPLOrbes).forEach(cle => {
    let o = argoPLOrbes[cle]
    if (!o.niveau.isLoaded(o.pos)) return
    let be = o.niveau.getBlockEntity(o.pos)
    if (!be || !(be instanceof ArgoPLOrbe)) {
      delete argoPLOrbes[cle]
      return
    }
    if (!be.containRecipe()) return
    let dim = String(o.niveau.dimension)
    if (!parDimension[dim]) parDimension[dim] = { niveau: o.niveau, actifs: [] }
    parDimension[dim].actifs.push({ pos: o.pos, charge: 0, cle: cle })
  })
  Object.keys(parDimension).forEach(dim => {
    let d = parDimension[dim]
    d.actifs.sort((a, b) => (a.cle < b.cle ? -1 : (a.cle > b.cle ? 1 : 0)))
    argoPLRepartir(d.niveau, d.actifs)
  })
}

const argoPLSur = (nom, f) => function (a) {
  try {
    f(a)
  } catch (err) {
    console.error('powah_liaison : erreur dans ' + nom + ' : ' + err)
  }
}

ServerEvents.tick(argoPLSur('tick', event => {
  if (++argoPLTicksReleve >= ARGO_PL_RELEVE) {
    argoPLTicksReleve = 0
    argoPLReleverJoueurs(event.server)
  }
  if (++argoPLTicks >= ARGO_PL_PERIODE) {
    argoPLTicks = 0
    argoPLCycle(event.server)
  }
}))

// Lecture seule des blocs du chunk chargé (rien n'y est modifié pendant sa promotion)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.level.ChunkEvent$Load'), argoPLSur('chunk', event => {
  if (event.getLevel().isClientSide()) return
  argoPLRelever(event.getLevel(), event.getChunk())
}))

BlockEvents.placed('powah:energizing_orb', argoPLSur('pose', event => {
  argoPLNoter(event.level, event.block.pos)
}))
