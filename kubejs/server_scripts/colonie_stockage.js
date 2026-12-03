// Garde-fou des blocs posés dans les colonies (demande de l'hôte, 2026-12-02). Le bâtisseur de MineColonies retire tout
// bloc du volume d'une hutte qui n'est pas dans son plan, à chaque construction ou amélioration, et le contenu d'un
// conteneur (disques d'un lecteur) tombe alors au sol (docs/pieges/compatibilite.md). Rien ne l'en empêche : MineColonies
// n'épargne que ses propres blocs. Ici, les joueurs sont prévenus deux fois : quand l'un d'eux pose un bloc de Refined
// Storage ou un lien de l'addon de compatibilité dans le volume d'une hutte, et quand un chantier est commandé sur un
// volume qui contient leurs machines ou leur stockage.
const ArgoCSColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const ArgoCSBlocs = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').BLOCK

const ARGO_CS_LIENS = ['minecolonies_compatibility:citizen_grid', 'minecolonies_compatibility:common_network_storage']
const argoCSSurveille = id => id.indexOf('refinedstorage') === 0 || ARGO_CS_LIENS.indexOf(id) >= 0

// Nom d'une hutte : clé de traduction de son type, ou nom donné par le joueur (rendu tel quel)
const argoCSNom = hutte => Text.yellow(Text.translate(String(hutte.getBuildingDisplayName())))

BlockEvents.placed(event => {
  try {
    let id = String(event.block.id)
    if (!argoCSSurveille(id)) return
    let joueur = event.entity
    if (!joueur || !joueur.isPlayer()) return
    let pos = event.block.pos
    let colonie = ArgoCSColonies.getInstance().getColonyByPosFromWorld(event.level, pos)
    if (!colonie) return
    let huttes = []
    colonie.getServerBuildingManager().getBuildings().values().forEach(b => { if (b.isInBuilding(pos)) huttes.push(b) })
    if (huttes.length === 0) return
    joueur.tell(Text.gold('Attention : ce bloc est dans le volume de la hutte ').append(argoCSNom(huttes[0]))
      .append(Text.gold(' ; son bâtisseur le retirera à la prochaine construction ou amélioration (contenu jeté au '
        + 'sol). Mieux vaut le poser hors des huttes.')))
    console.info('colonie : ' + id + ' posé par ' + joueur.username + ' dans la hutte ' + huttes[0].getBuildingDisplayName()
      + ' en ' + pos.getX() + ' ' + pos.getY() + ' ' + pos.getZ())
  } catch (err) {
    console.error('colonie (stockage) : ' + err)
  }
})

// Blocs des joueurs dans un volume : machines et stockage des mods, conteneurs du jeu qui ne sont pas vides. Ceux des
// plans de MineColonies (casiers, panneaux, fours et tonneaux vides) ne comptent pas.
const ARGO_CS_PLANS = ['minecolonies', 'domum_ornamentum', 'structurize']
const ARGO_CS_CONTENEURS = ['chest', 'trapped_chest', 'barrel', 'hopper', 'dropper', 'dispenser']
const argoCSBlocs = (niveau, bas, haut) => {
  let trouves = []
  for (let cx = bas[0] >> 4; cx <= haut[0] >> 4; cx++) {
    for (let cz = bas[2] >> 4; cz <= haut[2] >> 4; cz++) {
      if (!niveau.hasChunk(cx, cz)) continue
      niveau.getChunk(cx, cz).getBlockEntities().values().forEach(be => {
        let p = be.getBlockPos()
        if (p.getX() < bas[0] || p.getX() > haut[0] || p.getY() < bas[1] || p.getY() > haut[1] || p.getZ() < bas[2]
          || p.getZ() > haut[2]) return
        let bloc = be.getBlockState().getBlock()
        let id = String(ArgoCSBlocs.getKey(bloc)).split(':')
        if (ARGO_CS_PLANS.indexOf(id[0]) >= 0) return
        if (id[0] === 'minecraft' && (ARGO_CS_CONTENEURS.indexOf(id[1]) < 0 || be.isEmpty())) return
        trouves.push(bloc)
      })
    }
  }
  return trouves
}

// Volume d'un chantier : celui de la hutte (plan le plus grand), ou celui de la décoration, connu une fois son plan lu (un
// bloc au point zéro en attendant)
const argoCSVolume = (colonie, ordre) => {
  let hutte = colonie.getServerBuildingManager().getBuilding(ordre.getLocation())
  if (hutte) {
    let a = hutte.getCorners().getA(), b = hutte.getCorners().getB()
    return [[Math.min(a.getX(), b.getX()), Math.min(a.getY(), b.getY()), Math.min(a.getZ(), b.getZ())],
      [Math.max(a.getX(), b.getX()), Math.max(a.getY(), b.getY()), Math.max(a.getZ(), b.getZ())]]
  }
  let v = ordre.getBoundingBox()
  return v.getXsize() + v.getZsize() < 3 ? null
    : [[v.minX, v.minY, v.minZ].map(n => Math.floor(n)), [v.maxX, v.maxY, v.maxZ].map(n => Math.floor(n))]
}

const argoCSAnnonces = {}
ServerEvents.tick(event => {
  if (event.server.tickCount % 40 !== 37) return
  try {
    ArgoCSColonies.getInstance().getAllColonies().forEach(colonie => {
      colonie.getWorkManager().getWorkOrders().values().forEach(ordre => {
        let cle = colonie.getID() + '/' + ordre.getID()
        if (argoCSAnnonces[cle]) return
        let joueurs = colonie.getImportantMessageEntityPlayers()
        let volume = argoCSVolume(colonie, ordre)
        if (joueurs.isEmpty() || !volume) return
        argoCSAnnonces[cle] = true
        let blocs = argoCSBlocs(colonie.getWorld(), volume[0], volume[1])
        if (blocs.length === 0) return
        let noms = []
        blocs.forEach(b => { if (noms.indexOf(b) < 0) noms.push(b) })
        let message = Text.red('Chantier « ').append(Text.yellow(ordre.getDisplayName())).append(Text.red(' »'))
          .append(Text.red(' : le bâtisseur va retirer ' + blocs.length + ' de vos blocs posés dedans ('))
        noms.slice(0, 4).forEach((b, i) => message.append(Text.yellow((i ? ', ' : '')).append(Text.translate(b.getDescriptionId()))))
        message.append(Text.red((noms.length > 4 ? '...' : '') + ') et jeter leur contenu au sol. Annulez le chantier à la '
          + 'mairie, ou déplacez-les avant.'))
        joueurs.forEach(j => j.tell(message))
        console.info('colonie : chantier ' + cle + ' (' + ordre.getTranslationKey() + '), ' + blocs.length
          + ' blocs de joueurs dans le volume, annoncé à ' + joueurs.size() + ' joueur(s)')
      })
    })
  } catch (err) {
    console.error('colonie (chantier) : ' + err)
  }
})
