// XP Tap de Mob Grinding Utils sensible à la redstone (demande de l'hôte du 2026-12-06). Le mod ne l'ouvre et ne le
// ferme qu'au clic droit (BlockXPTap.useWithoutItem : propriété « powered », puis TileEntityXPTap.setActive ; son
// neighborChanged ne regarde que le réservoir qui le porte). Ici, comme une porte : un signal qui s'allume l'ouvre, un
// signal qui s'éteint le ferme ; le clic droit marche toujours entre deux. Robinets suivis : posés depuis ce script, ou
// cliqués une fois (ceux d'avant) ; liste gardée dans les données du serveur (elle survit au /reload et à l'arrêt).
// Signal relu tous les 2 ticks (une impulsion d'observateur dure 2 ticks) : le coût suit le nombre de robinets suivis,
// pas les mises à jour de blocs du monde. Chunk du robinet ou d'un voisin non chargé : rien (pas de chargement ici).
// Simulation : node scripts/simulations/robinets_xp.js pack/kubejs/server_scripts/robinets_xp.js
const ArgoRXBloc = Java.loadClass('mob_grinding_utils.blocks.BlockXPTap')
const ArgoRXRobinet = Java.loadClass('mob_grinding_utils.tile.TileEntityXPTap')
const ArgoRXCompose = Java.loadClass('net.minecraft.nbt.CompoundTag')
const ArgoRXPos = Java.loadClass('net.minecraft.core.BlockPos')
const ARGO_RX_DONNEES = 'argo_robinets_xp'
const ARGO_RX_PERIODE = 2
let argoRXSuivis = null   // « dimension|x|y|z » → { dim, x, y, z, signal } ; lue au premier besoin
let argoRXNiveaux = {}
let argoRXTicks = 0

const argoRXVrai = x => String(x) === 'true'

const argoRXSauver = serveur => {
  let c = new ArgoRXCompose()
  Object.keys(argoRXSuivis).forEach(k => c.putBoolean(k, argoRXSuivis[k].signal))
  serveur.persistentData.put(ARGO_RX_DONNEES, c)
}

const argoRXLire = serveur => {
  argoRXSuivis = {}
  serveur.getAllLevels().forEach(n => { argoRXNiveaux[String(n.dimension)] = n })
  let c = serveur.persistentData.getCompound(ARGO_RX_DONNEES)
  c.getAllKeys().forEach(k => {
    let m = String(k).match(/^(.+)\|(-?\d+)\|(-?\d+)\|(-?\d+)$/)
    if (m) argoRXSuivis[String(k)] = { dim: m[1], x: Number(m[2]), y: Number(m[3]), z: Number(m[4]), signal: argoRXVrai(c.getBoolean(k)) }
  })
}

const argoRXSuivre = (niveau, pos, signal) => {
  let serveur = niveau.getServer()
  if (argoRXSuivis === null) argoRXLire(serveur)
  let dim = String(niveau.dimension)
  let cle = dim + '|' + pos.getX() + '|' + pos.getY() + '|' + pos.getZ()
  if (argoRXSuivis[cle]) return
  argoRXNiveaux[dim] = niveau
  argoRXSuivis[cle] = { dim: dim, x: pos.getX(), y: pos.getY(), z: pos.getZ(), signal: signal }
  argoRXSauver(serveur)
}

// Posé : signal d'avant tenu pour éteint (posé contre un signal allumé, il s'ouvre, comme une porte). Forme sans filtre,
// celle déjà éprouvée dans le pack (competences.js, colonie_stockage.js).
BlockEvents.placed(event => {
  if (String(event.block.id) !== 'mob_grinding_utils:xp_tap' || event.level.isClientSide()) return
  argoRXSuivre(event.level, event.block.pos, false)
})
// Cliqué : suivi dès lors, avec le signal du moment (le clic l'ouvre ou le ferme ensuite, comme avant)
BlockEvents.rightClicked('mob_grinding_utils:xp_tap', event => {
  if (event.level.isClientSide()) return
  argoRXSuivre(event.level, event.block.pos, argoRXVrai(event.level.hasNeighborSignal(event.block.pos)))
})

ServerEvents.tick(event => {
  if (++argoRXTicks < ARGO_RX_PERIODE) return
  argoRXTicks = 0
  try {
    let serveur = event.server
    if (argoRXSuivis === null) argoRXLire(serveur)
    let change = false
    Object.keys(argoRXSuivis).forEach(cle => {
      let s = argoRXSuivis[cle]
      let niveau = argoRXNiveaux[s.dim]
      if (!niveau) return
      let pos = new ArgoRXPos(s.x, s.y, s.z)
      if (!niveau.isLoaded(pos) || !niveau.isLoaded(pos.east()) || !niveau.isLoaded(pos.west())
        || !niveau.isLoaded(pos.north()) || !niveau.isLoaded(pos.south())) return
      let etat = niveau.getBlockState(pos)
      if (!(etat.getBlock() instanceof ArgoRXBloc)) {
        delete argoRXSuivis[cle]
        change = true
        return
      }
      let signal = argoRXVrai(niveau.hasNeighborSignal(pos))
      if (signal === s.signal) return
      s.signal = signal
      change = true
      if (argoRXVrai(etat.getValue(ArgoRXBloc.POWERED)) === signal) return
      // Ce que fait le clic droit du mod, sans son grincement
      niveau.setBlock(pos, etat.cycle(ArgoRXBloc.POWERED), 3)
      let be = niveau.getBlockEntity(pos)
      if (be instanceof ArgoRXRobinet) be.setActive(signal)
    })
    if (change) argoRXSauver(serveur)
  } catch (err) {
    console.error('robinets XP : ' + err)
  }
})
