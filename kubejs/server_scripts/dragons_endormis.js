// Dragons endormis jusqu'à l'acte III (tour 93, choix de l'hôte du 2026-12-08 ; docs/cadrage.md). Les nids et les antres
// d'Ice and Fire se trouvent aussi dans le monde normal, selon le climat (structures.js) ; les dragons restent le défi de
// l'acte III. Tant que l'acte III n'est pas ouvert (ARGO_ACTE_OUVERT, actes.js), un dragon sauvage (sans maître, vivant)
// du monde normal :
//   - dort : couché (pose de sommeil d'Ice and Fire, remise deux fois par seconde), sans cible, au sol ;
//   - ne reçoit aucun dégât (sauf /kill et le vide) et n'en inflige aucun ;
//   - ne se laisse ni monter ni nourrir (apprivoisement : acte III, dragons.js).
// Son trésor reste sous les verrous d'acte du butin et de la récolte (butin.js, recolte.js). À l'ouverture de l'acte III,
// rien ne le retient plus : il se réveille avec la force des dragons sauvages (dragons_sauvages.js).
// Les dragons des royaumes de l'acte III ne sont pas concernés (on n'y entre qu'à l'acte III).
// Essai : scripts/essais_banc/zz_essai_dragons_endormis.js.
const ARGO_DE_ACTE = 3
const ARGO_DE_MONDE = 'minecraft:overworld'
const ArgoDEDragon = Java.loadClass('com.iafenvoy.iceandfire.entity.DragonBaseEntity')
const ArgoDEPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoDEInteraction = Java.loadClass('net.minecraft.world.InteractionResult')
const argoDESuivis = {}     // uuid -> dragon chargé
const argoDEPrevenus = {}   // uuid du joueur -> tick du dernier message
let argoDEErreur = false

const argoDEErreurUne = (ou, err) => {
  if (argoDEErreur) return
  argoDEErreur = true
  console.error('dragons endormis (' + ou + ') : ' + err)
}

// Vrai si ce dragon doit dormir : acte III fermé, monde normal, sauvage, vivant
const argoDEEndormi = e => {
  if ((typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1) >= ARGO_DE_ACTE) return false
  if (!e || !(e instanceof ArgoDEDragon)) return false
  if (String(e.level.dimension) !== ARGO_DE_MONDE) return false
  return !e.isTame() && !e.isModelDead()
}

const argoDEPrevenir = joueur => {
  let cle = String(joueur.uuid)
  let t = joueur.server.tickCount
  if (t - (argoDEPrevenus[cle] || -1e9) < 100) return
  argoDEPrevenus[cle] = t
  joueur.tell(Text.gold("Ce dragon dort d'un sommeil que rien ne trouble avant l'acte III."))
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let e = event.getEntity()
    if (e instanceof ArgoDEDragon) argoDESuivis[String(e.uuid)] = e
  } catch (err) {
    argoDEErreurUne('entrée', err)
  }
})

// Sommeil tenu deux fois par seconde
ServerEvents.tick(event => {
  if (event.server.tickCount % 10 !== 5) return
  Object.keys(argoDESuivis).forEach(cle => {
    let d = argoDESuivis[cle]
    try {
      if (d.isRemoved()) {
        delete argoDESuivis[cle]
        return
      }
      if (!argoDEEndormi(d)) return
      if (d.getTarget()) d['setTarget(net.minecraft.world.entity.LivingEntity)'](null)
      if (d.isFlying()) d.setFlying(false)
      if (d.isHovering()) d.setHovering(false)
      if (d.isBreathingFire()) d.setBreathingFire(false)
      if (!d.isSleeping()) d.setInSittingPose(true)
      d.getNavigation().stop()
    } catch (err) {
      argoDEErreurUne('sommeil', err)
    }
  })
})

// Aucune cible
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingChangeTargetEvent'), event => {
  try {
    if (!event.getNewAboutToBeSetTarget()) return
    if (argoDEEndormi(event.getEntity())) event.setCanceled(true)
  } catch (err) {
    argoDEErreurUne('cible', err)
  }
})

// Aucun dégât reçu (sauf /kill et le vide) ni infligé
NativeEvents.onEvent(ArgoDEPriorite.HIGH,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let cible = event.getEntity()
    let source = event.getSource()
    let auteur = typeof argoBossAuteur === 'function' ? argoBossAuteur(source) : null
    if (argoDEEndormi(cible)) {
      let genre = String(source.typeHolder().unwrapKey().get().location())
      if (genre === 'minecraft:generic_kill' || genre === 'minecraft:out_of_world') return
      event.setCanceled(true)
      if (auteur && auteur.isPlayer()) argoDEPrevenir(auteur)
      return
    }
    if (auteur && !auteur.isPlayer() && argoDEEndormi(auteur)) event.setCanceled(true)
  } catch (err) {
    argoDEErreurUne('dégâts', err)
  }
})

// Ni monté ni nourri : tout clic sur lui est refusé
const argoDEClic = event => {
  try {
    if (event.getLevel().isClientSide() || !argoDEEndormi(event.getTarget())) return
    event.setCanceled(true)
    event.setCancellationResult(ArgoDEInteraction.FAIL)
    argoDEPrevenir(event.getEntity())
  } catch (err) {
    argoDEErreurUne('clic', err)
  }
}
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteract'), argoDEClic)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteractSpecific'), argoDEClic)

PlayerEvents.loggedOut(event => {
  delete argoDEPrevenus[String(event.player.uuid)]
})
