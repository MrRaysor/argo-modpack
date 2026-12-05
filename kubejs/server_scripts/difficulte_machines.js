// L2Hostility : une créature tuée par une machine ne fait plus monter le niveau de sa section de chunk (demande de l'hôte, 2026-12-05 : un farm à
// Cyclops aurait rendu sa zone démesurée). Le mod compte chaque mort attribuée à un joueur, faux joueurs compris (Mob Masher, Cyclic, Deployer de
// Create, tourelles... ; CapabilityEvents.onEntityDeath, lu dans son code) ; le niveau propre du joueur ignore déjà les faux joueurs.
// Le niveau de la section est relevé avant le mod (priorité HIGHEST) et remis après lui (LOWEST) : butin, expérience et succès ne changent pas.
// Le mod n'expose que le niveau : l'expérience de la section garde le surplus de la mort, moins d'un niveau.
// Essai : scripts/essais_banc/zz_essai_difficulte_machines.js. Remise à zéro d'une zone déjà montée (opérateur) :
// /hostility region area <de> <à> set_base 0
const ArgoDMFaux = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayer')
const ArgoDMSection = Java.loadClass('dev.xkmc.l2hostility.content.capability.chunk.SectionDifficulty')
const ArgoDMPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoDMMort = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent')
let argoDMActif = true          // coupé par l'essai de banc le temps d'une mesure témoin
let argoDMReleves = {}          // créature : { niveau, difficulte, tick }
let argoDMErreurs = 0

NativeEvents.onEvent(ArgoDMPriorite.HIGHEST, ArgoDMMort, event => {
  if (!argoDMActif || argoDMErreurs >= 5) return
  try {
    let mob = event.getEntity()
    let monde = mob.level
    if (monde.isClientSide()) return
    let tueur = mob.getKillCredit()
    if (!tueur || !(tueur instanceof ArgoDMFaux)) return
    let pos = mob.blockPosition()
    let section = ArgoDMSection.sectionAt(monde, pos)
    if (!section.isPresent()) return
    let difficulte = section.get().getLevelEditor(monde, pos).difficulty()
    let tick = mob.server.tickCount
    // Relevés restés sans suite (mort annulée par un autre mod) : oubliés au bout de cinq secondes
    Object.keys(argoDMReleves).forEach(k => { if (tick - argoDMReleves[k].tick > 100) delete argoDMReleves[k] })
    argoDMReleves[String(mob.getId())] = { niveau: difficulte.level, difficulte: difficulte, tick: tick }
  } catch (err) {
    argoDMErreurs++
    console.error('difficulté des machines (relevé) : ' + err + (argoDMErreurs >= 5 ? ' ; coupé jusqu\'au prochain démarrage' : ''))
  }
})

NativeEvents.onEvent(ArgoDMPriorite.LOWEST, ArgoDMMort, event => {
  let cle = String(event.getEntity().getId())
  let releve = argoDMReleves[cle]
  if (!releve) return
  delete argoDMReleves[cle]
  try {
    if (releve.difficulte.level !== releve.niveau) releve.difficulte.level = releve.niveau
  } catch (err) {
    argoDMErreurs++
    console.error('difficulté des machines (remise) : ' + err)
  }
})
