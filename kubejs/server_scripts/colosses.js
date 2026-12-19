// Colosses de l'acte IV (tour 85, docs/etudes/acte4.md) : un verrou s'ouvre avec son acte (ARGO_ACTE_OUVERT, actes.js).
//  - Structures de boss de L_Ender's Cataclysm scellées avant leur acte : une fois par seconde, un joueur (ni créatif ni
//    spectateur) entré dans une pièce de l'une d'elles est ramené à sa dernière position hors d'elle dans la même dimension,
//    à défaut à son point de réapparition, avec un message (au plus toutes les 10 s). Les pièces seules comptent, pas la
//    boîte entière : les abords restent libres.
//  - The Gatekeeper d'Eternal Starlight (ruines du portail, à la surface) : son dialogue (défi, échange) est refusé avant
//    l'acte IV ; assis, il pare tous les coups.
//  - Boss de Cataclysm : aucun dégât avant leur acte (sauf /kill et le vide), pour qu'un boss éveillé de loin ne se farme pas.
const ArgoColId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoColRegistres = Java.loadClass('net.minecraft.core.registries.Registries')
const ArgoColInteraction = Java.loadClass('net.minecraft.world.InteractionResult')
const ARGO_COL_STRUCTURES = [
  ['cataclysm:burning_arena', 4, 'argo.msg.colosse.burning_arena'],
  ['cataclysm:soul_black_smith', 4, 'argo.msg.colosse.soul_black_smith'],
  ['cataclysm:ancient_factory', 4, 'argo.msg.colosse.ancient_factory'],
  ['cataclysm:sunken_city', 4, 'argo.msg.colosse.sunken_city'],
  ['cataclysm:cursed_pyramid', 4, 'argo.msg.colosse.cursed_pyramid'],
  ['cataclysm:frosted_prison', 4, 'argo.msg.colosse.frosted_prison'],
  ['cataclysm:acropolis', 4, 'argo.msg.colosse.acropolis']
].map(s => [ArgoColId.parse(s[0]), s[1], s[2]])
let argoColObjets = null   // structures du registre, résolues au premier contrôle (null si absente)
const ARGO_COL_BOSS = { 'cataclysm:ender_guardian': 5 }   // les autres boss de Cataclysm : acte IV
const ARGO_COL_ROMAINS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI']
const argoColSur = {}       // uuid du joueur -> [dimension, x, y, z] : dernière position hors des structures scellées
const argoColPrevenu = {}   // uuid du joueur -> tick du dernier message
let argoColTicks = 0
let argoColErreur = false

const argoColErreurUne = (ou, err) => {
  if (argoColErreur) return
  argoColErreur = true
  console.error('colosses (' + ou + ') : ' + err)
}

// Structure scellée qui contient cette position : [clé, acte, nom] ou null
const argoColScellee = (niveau, pos) => {
  if (!argoColObjets) {
    let registre = niveau.registryAccess().registryOrThrow(ArgoColRegistres.STRUCTURE)
    argoColObjets = ARGO_COL_STRUCTURES.map(s => registre.get(s[0]))
  }
  let gestion = niveau.structureManager()
  for (let i = 0; i < ARGO_COL_STRUCTURES.length; i++) {
    let s = ARGO_COL_STRUCTURES[i]
    if (s[1] <= ARGO_ACTE_OUVERT || !argoColObjets[i]) continue
    // Surcharge nommée (2026-12-07 : la variante à ResourceKey n'existe pas en 1.21.1)
    let debut = gestion['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.world.level.levelgen.structure.Structure)'](pos,
      argoColObjets[i])
    if (debut && debut.isValid()) return s
  }
  return null
}

const argoColRamener = (p, s, t) => {
  let cle = String(p.uuid)
  let dim = String(p.level.dimension)
  let sur = argoColSur[cle]
  argoCeintureDetacher(p)  // ceinture.js : sinon Seatbelt retiendrait le joueur sur sa monture
  p.stopRiding()
  if (sur && sur[0] === dim) {
    p['teleportTo(double,double,double)'](sur[1], sur[2], sur[3])
  } else {
    let niveau = p.server.getLevel(p.getRespawnDimension()) || p.server.overworld()
    let lit = p.getRespawnPosition() || niveau.getSharedSpawnPos()
    p['teleportTo(net.minecraft.server.level.ServerLevel,double,double,double,float,float)'](niveau, lit.x + 0.5, lit.y + 0.1,
      lit.z + 0.5, p.yRot, p.xRot)
  }
  p.resetFallDistance()
  if (t - (argoColPrevenu[cle] || -1e9) >= 200) {
    argoColPrevenu[cle] = t
    p.tell(Text.translatable(s[2], ARGO_COL_ROMAINS[s[1]]).gold())
  }
}

ServerEvents.tick(event => {
  if (++argoColTicks % 20 !== 0) return
  let t = argoColTicks
  event.server.players.forEach(p => {
    try {
      if (p.isSpectator() || p.isCreative()) return
      let s = argoColScellee(p.level, p.blockPosition())
      if (s) argoColRamener(p, s, t)
      else argoColSur[String(p.uuid)] = [String(p.level.dimension), p.x, p.y, p.z]
    } catch (err) {
      argoColErreurUne('structures', err)
    }
  })
})

PlayerEvents.loggedOut(event => {
  delete argoColSur[String(event.player.uuid)]
  delete argoColPrevenu[String(event.player.uuid)]
})

// The Gatekeeper : dialogue refusé avant l'acte IV (clic simple et clic précis sur l'entité)
const argoColGardien = event => {
  try {
    if (ARGO_ACTE_OUVERT >= 4 || event.getLevel().isClientSide()) return
    if (String(event.getTarget().type) !== 'eternal_starlight:the_gatekeeper') return
    event.setCanceled(true)
    event.setCancellationResult(ArgoColInteraction.FAIL)
    let p = event.getEntity()
    let t = p.server.tickCount
    let cle = String(p.uuid)
    if (t - (argoColPrevenu[cle] || -1e9) >= 100) {
      argoColPrevenu[cle] = t
      p.tell(Text.translatable('argo.msg.colosse.gatekeeper').gold())
    }
  } catch (err) {
    argoColErreurUne('gatekeeper', err)
  }
}
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteract'), argoColGardien)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteractSpecific'), argoColGardien)

// Boss de Cataclysm : aucun dégât avant leur acte, sauf /kill et le vide
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let cible = event.getEntity()
    let type = String(cible.type)
    if (type.indexOf('cataclysm:') !== 0 || !argoEstBoss(cible)) return   // boss_joueurs.js (surcharge de « is » nommée)
    if ((ARGO_COL_BOSS[type] || 4) <= ARGO_ACTE_OUVERT) return
    let genre = String(event.getSource().typeHolder().unwrapKey().get().location())
    if (genre === 'minecraft:generic_kill' || genre === 'minecraft:out_of_world') return
    event.setCanceled(true)
  } catch (err) {
    argoColErreurUne('dégâts', err)
  }
})
