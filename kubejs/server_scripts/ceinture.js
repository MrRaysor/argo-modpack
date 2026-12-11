// Ceinture des montures (Seatbelt, choix de l'hôte au tour 128) : attachée par sa touche, elle empêche Sneak de faire
// descendre de la monture (dragon en vol compris : Sneak y démonte, la descente est sur X). Seatbelt annule alors TOUT
// démontage du joueur, y compris ceux que le jeu ou le pack imposent : monture morte ou partie, téléportation, portail,
// mise à terre de Hardcore Revival, sceaux des colosses (colosses.js). Règle du pack : la ceinture ne retient que le
// démontage demandé (Sneak enfoncé, joueur et monture en vie, même monde) ; tout autre démontage la détache d'office,
// avant Seatbelt (priorité la plus haute). Filet chaque seconde : joueur à terre encore monté, ceinture attachée sans
// monture. Les dégâts de chute restent ceux du jeu. Essai : scripts/essais_banc/zz_essai_ceinture.js.
const ArgoCEPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ARGO_CE_ACTIF = Platform.isLoaded('seatbelt')
const ARGO_CE_REVIVAL = Platform.isLoaded('hardcorerevival')
const ArgoCEAttaches = ARGO_CE_ACTIF ? Java.loadClass('b3hav1.seatbelt.Seatbelt').PLAYER_FASTENED : {}
const ArgoCETerre = ARGO_CE_REVIVAL ? Java.loadClass('net.blay09.mods.hardcorerevival.HardcoreRevivalManager') : {}
let argoCEErreur = false
let argoCETicks = 0

const argoCEErr = (ou, err) => {
  if (argoCEErreur) return
  argoCEErreur = true
  console.error('ceinture : ' + ou + ' : ' + err)
}

const argoCEAttachee = joueur => ARGO_CE_ACTIF && ArgoCEAttaches.getOrDefault(joueur.uuid, false) == true

const argoCEDetacher = (joueur, dire) => {
  if (!argoCEAttachee(joueur)) return
  ArgoCEAttaches.remove(joueur.uuid)
  if (dire) joueur.setStatusMessage(Text.translatable('message.seatbelt.unfasten'))
}

// À appeler par un script du pack avant de faire descendre un joueur lui-même (stopRiding)
const argoCeintureDetacher = joueur => {
  try {
    argoCEDetacher(joueur, false)
  } catch (err) {
    argoCEErr('détacher', err)
  }
}

const argoCEATerre = joueur => ARGO_CE_REVIVAL && ArgoCETerre.isKnockedOut(joueur)

const argoCEVoulu = (joueur, monture) => joueur.isShiftKeyDown() && joueur.isAlive() && !joueur.isDeadOrDying()
  && !joueur.isRemoved() && !argoCEATerre(joueur) && monture && monture.isAlive() && !monture.isRemoved()
  && String(monture.level.dimension) === String(joueur.level.dimension)

// Téléportation (commande, perle, chorus) et passage d'un monde à l'autre (du joueur ou de sa monture) : détachée
// avant, même Sneak enfoncé, sinon le joueur resterait sur place, retenu par sa monture.
const argoCEPartir = (entite, ou) => {
  try {
    if (entite.isPlayer()) argoCEDetacher(entite, true)
    entite.getPassengers().forEach(p => { if (p.isPlayer()) argoCEDetacher(p, true) })
  } catch (err) {
    argoCEErr(ou, err)
  }
}

if (ARGO_CE_ACTIF) {
  NativeEvents.onEvent(ArgoCEPriorite.HIGHEST, Java.loadClass('net.neoforged.neoforge.event.entity.EntityMountEvent'), event => {
    try {
      if (!event.isDismounting()) return
      let joueur = event.getEntityMounting()
      if (!joueur || !joueur.isPlayer() || joueur.level.isClientSide() || !argoCEAttachee(joueur)) return
      if (!argoCEVoulu(joueur, event.getEntityBeingMounted())) argoCEDetacher(joueur, true)
    } catch (err) {
      argoCEErr('démontage', err)
    }
  })

  NativeEvents.onEvent(ArgoCEPriorite.LOWEST, Java.loadClass('net.neoforged.neoforge.event.entity.EntityTeleportEvent'), event => {
    if (!event.isCanceled()) argoCEPartir(event.getEntity(), 'téléportation')
  })
  NativeEvents.onEvent(ArgoCEPriorite.LOWEST, Java.loadClass('net.neoforged.neoforge.event.entity.EntityTravelToDimensionEvent'),
    event => { if (!event.isCanceled()) argoCEPartir(event.getEntity(), 'monde') })

  ServerEvents.tick(event => {
    if (++argoCETicks % 20 !== 0) return
    try {
      event.server.players.forEach(joueur => {
        if (!argoCEAttachee(joueur)) return
        if (!joueur.isPassenger()) return argoCEDetacher(joueur, false)
        if (argoCEATerre(joueur) || !joueur.isAlive()) {
          argoCEDetacher(joueur, true)
          joueur.stopRiding()
        }
      })
    } catch (err) {
      argoCEErr('filet', err)
    }
  })

  // Ceinture gardée par le serveur après une déconnexion : rien à garder si le joueur revient sans sa monture
  PlayerEvents.loggedIn(event => {
    try {
      event.server.scheduleInTicks(40, () => { if (!event.player.isPassenger()) argoCEDetacher(event.player, false) })
    } catch (err) {
      argoCEErr('connexion', err)
    }
  })
}
