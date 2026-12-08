// Anciens joueurs retenus en mémoire (fuite relevée du 2026-12-05 au 2026-12-08 : 6 à 22 ServerPlayer après ramasse-miettes
// en fin de partie ; vidage du 2026-12-08 lu par scripts/fuites.py --chemins, run/resultats/fuites/). Chaîne trouvée : le mod
// Hordes garde, pour chaque type de créature, la dernière créature dont il a lu la capacité (HordeSpawn$Provider.instance →
// HordeSpawn$Impl.entity), même morte ou déchargée ; cette créature garde sa cible, son dernier attaquant et son journal de
// combat, donc l'ancien corps d'un joueur (avant sa mort ou son départ), avec son inventaire. Une créature par type : la
// retenue est bornée, mais chaque joueur retenu pèse plusieurs mégaoctets.
// Remède sans toucher au jar : quand une créature quitte un monde (mort, déchargement), ses références à d'autres
// entités sont effacées (cible, dernier attaquant, dernier joueur qui l'a frappée, journal de combat). Rien de cela n'est
// enregistré avec elle : une créature rechargée repart sans cible, comme dans le jeu de base.
// Essai : scripts/essais_banc/zz_essai_memoire_cibles.js (avec témoin sans le remède).
let ARGO_MC_ACTIF = true
const ArgoMCMob = Java.loadClass('net.minecraft.world.entity.Mob')
let argoMCErreur = false

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityLeaveLevelEvent'), event => {
  try {
    if (!ARGO_MC_ACTIF || event.getLevel().isClientSide()) return
    let e = event.getEntity()
    if (!(e instanceof ArgoMCMob)) return
    if (e.getTarget()) e['setTarget(net.minecraft.world.entity.LivingEntity)'](null)
    e.setLastHurtByPlayer(null)
    e.setLastHurtByMob(null)
    e.getCombatTracker().recheckStatus()
  } catch (err) {
    if (!argoMCErreur) {
      argoMCErreur = true
      console.error('mémoire (cibles) : ' + err)
    }
  }
})
