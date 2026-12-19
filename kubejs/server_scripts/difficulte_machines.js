// L2Hostility : une créature tuée par une machine ne fait plus monter le niveau de sa section de chunk (demande de l'hôte, 2026-12-05 : un farm à
// Cyclops aurait rendu sa zone démesurée). Le mod compte chaque mort attribuée à un joueur, faux joueurs compris (Mob Masher, Cyclic, Deployer de
// Create, tourelles... ; CapabilityEvents.onEntityDeath, lu dans son code) ; le niveau propre du joueur ignore déjà les faux joueurs.
// Le niveau de la section est relevé avant le mod (priorité HIGHEST) et remis après lui (LOWEST) : butin, expérience et succès ne changent pas.
// Le mod n'expose que le niveau : l'expérience de la section garde le surplus de la mort, moins d'un niveau.
// Fausses morts (2026-12-17, spawners de l'hôte : section passée de 54 à 354 en deux heures) : le trait Undying (créatures de niveau 150 et plus)
// annule la mort et rend toute la vie, mais le mod a déjà compté une mort, à chaque coup fatal d'une créature qui ne meurt jamais. Une mort annulée
// n'arrive pas en LOWEST (KubeJS n'écoute pas les événements annulés) : son relevé reste, et le niveau est remis avant la mort suivante et à la fin
// du tick. Une mort annulée ne compte pour personne, joueur compris.
// Essais : scripts/essais_banc/zz_essai_fausses_morts.js, zz_essai_spawners_hote.js (ferme de l'hôte, copie de son monde). Remise à zéro
// d'une zone déjà montée (opérateur, dans la zone) : /hostility region section <position> set_base 0
const ArgoDMFaux = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayer')
const ArgoDMSection = Java.loadClass('dev.xkmc.l2hostility.content.capability.chunk.SectionDifficulty')
const ArgoDMPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoDMMort = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent')
let argoDMActif = true          // coupé par l'essai de banc le temps d'une mesure témoin
let argoDMReleves = {}          // créature dont la mort est en cours ou annulée : { niveau, difficulte, machine }
let argoDMReste = false         // un relevé attend peut-être la fin du tick
let argoDMErreurs = 0

const argoDMErreur = (quoi, err) => {
  argoDMErreurs++
  console.error('difficulté des machines (' + quoi + ') : ' + err + (argoDMErreurs >= 5 ? ' ; coupé jusqu\'au prochain démarrage' : ''))
}

// Remet le niveau des relevés en attente. Une mort de machine peut être encore en cours (mort qui en déclenche une autre) : son relevé est gardé
// jusqu'à son LOWEST ou la fin du tick.
const argoDMRemettre = finDeTick => {
  Object.keys(argoDMReleves).forEach(k => {
    let r = argoDMReleves[k]
    if (r.difficulte.level > r.niveau) r.difficulte.level = r.niveau
    if (finDeTick || !r.machine) delete argoDMReleves[k]
  })
}

NativeEvents.onEvent(ArgoDMPriorite.HIGHEST, ArgoDMMort, event => {
  if (!argoDMActif || argoDMErreurs >= 5) return
  try {
    let mob = event.getEntity()
    let monde = mob.level
    if (monde.isClientSide()) return
    let tueur = mob.getKillCredit()
    if (!tueur) return
    if (argoDMReste) argoDMRemettre(false)
    let pos = mob.blockPosition()
    let section = ArgoDMSection.sectionAt(monde, pos)
    if (!section.isPresent()) return
    let difficulte = section.get().getLevelEditor(monde, pos).difficulty()
    argoDMReleves[String(mob.getId())] = { niveau: difficulte.level, difficulte: difficulte, machine: tueur instanceof ArgoDMFaux }
    argoDMReste = true
  } catch (err) {
    argoDMErreur('relevé', err)
  }
})

NativeEvents.onEvent(ArgoDMPriorite.LOWEST, ArgoDMMort, event => {
  if (!argoDMReste) return
  let cle = String(event.getEntity().getId())
  let releve = argoDMReleves[cle]
  if (!releve) return
  delete argoDMReleves[cle]
  if (!releve.machine) return
  try {
    if (releve.difficulte.level !== releve.niveau) releve.difficulte.level = releve.niveau
  } catch (err) {
    argoDMErreur('remise', err)
  }
})

ServerEvents.tick(event => {
  if (!argoDMReste) return
  argoDMReste = false
  try {
    argoDMRemettre(true)
  } catch (err) {
    argoDMReleves = {}
    argoDMErreur('fausses morts', err)
  }
})
