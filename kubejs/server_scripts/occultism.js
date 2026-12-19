// Occultism (chantier F, docs/etudes/occultism.md) : règles de jeu que la configuration et les données ne tiennent pas.
// Principe de l'utilisateur (2026-11-30) : un verrou s'ouvre avec son acte, jamais pour toute la partie.
// 1. Marchand errant d'Occultism (Wondering Trader : rituel du Djinni, ou 5 % des marchands ambulants remplacés) : ses
//    offres viennent d'une table statique du mod (WonderingTrades), hors de WandererTradesEvent, donc hors d'echanges.js.
//    Il vendait dès l'acte I élytres, étoile du Nether, carapaces de shulker, souffle et tête de dragon, essences d'Afrit et
//    de Marid, mineurs, œufs de familiers. Quand un joueur lui parle, ses offres d'un acte pas encore ouvert sont retirées
//    (matières et objets surveillés de butin_donnees.js, actes d'Occultism de ARGO_OCC_ACTES).
// 2. Esquive de la momie (effet occultism:mummy_dodge) : (niveau + 1) x 10 % des coups de créature annulés ; le familier
//    amélioré donne le niveau II (20 %). Ramené au niveau I (10 %, comme l'esquive des Dead Cells de L2 Artifacts, réglée par
//    le chantier E).
// 3. Familier sans tête (Headless) : dégâts doublés contre le type de créature dont il a volé la tête. Contre un boss (une
//    victoire suffit à prendre sa tête), le doublement est retiré (après Occultism, avant les plafonds du pack).
// 4. Enclume d'iesnium (rituel du Marid, acte III) : rien à faire ici, enclume.js la bride (fin de ce fichier). Les objets restent
//    aussi bridés par enchantements_brides.js.
// Essai : scripts/essais_banc/zz_essai_occultism.js.
const ArgoOccPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoOccObjets = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ITEM
const ArgoOccEffet = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
let ArgoOccFamiliers = null
let ArgoOccEntites = null
try {
  ArgoOccFamiliers = Java.loadClass('com.klikli_dev.occultism.util.FamiliarUtil')
  ArgoOccEntites = Java.loadClass('com.klikli_dev.occultism.registry.OccultismEntities')
} catch (err) {
  console.error('occultism : classes absentes : ' + err)
}
let argoOccTicks = 0
let argoOccErreurs = {}

const argoOccSignaler = (ou, err) => {
  if (argoOccErreurs[ou]) return
  argoOccErreurs[ou] = true
  console.error('occultism : ' + ou + ' : ' + err)
}

// Acte d'un objet vendu : matière d'acte, objet surveillé (butin_donnees.js) ou objet d'Occultism (occultism_donnees.js)
const argoOccActe = id => Math.max(ARGO_MATIERES_ACTE[id] || 0, ARGO_ATTENDUS_ACTE[id] || 0, ARGO_OCC_ACTES[id] || 0)

const argoOccFiltrer = offres => {
  let retirees = 0
  if (!offres) return 0
  for (let i = offres.size() - 1; i >= 0; i--) {
    let id = String(ArgoOccObjets.getKey(offres.get(i).getResult().getItem()))
    if (argoOccActe(id) > ARGO_ACTE_OUVERT) {
      offres.remove(i)
      retirees++
    }
  }
  return retirees
}

NativeEvents.onEvent(ArgoOccPriorite.HIGH,
  Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteract'), event => {
  try {
    let cible = event.getTarget()
    if (!cible || String(cible.type) !== 'occultism:wondering_trader' || cible.level.isClientSide()) return
    let n = argoOccFiltrer(cible.getOffers())   // tire les offres si besoin, communes et rares comprises
    n += argoOccFiltrer(cible.getCommonOffers())
    n += argoOccFiltrer(cible.getOtherOffers())
    if (n > 0) console.info('occultism : marchand errant, ' + n + ' offre(s) d\'un acte fermé retirée(s)')
  } catch (err) {
    argoOccSignaler('marchand errant', err)
  }
})

// Esquive de la momie : niveau I au plus (vérifié toutes les deux secondes, durée gardée)
ServerEvents.tick(event => {
  if (++argoOccTicks < 40) return
  argoOccTicks = 0
  try {
    event.server.players.forEach(j => {
      let e = j.getEffect('occultism:mummy_dodge')
      if (!e || Number(e.getAmplifier()) < 1) return
      let duree = Number(e.getDuration())
      j.removeEffect('occultism:mummy_dodge')
      j.addEffect(new ArgoOccEffet(e.getEffect(), duree, 0, e.isAmbient(), e.isVisible()))
    })
  } catch (err) {
    argoOccSignaler('esquive de la momie', err)
  }
})

// Familier sans tête contre un boss : doublement retiré (Occultism double à NORMAL ; on divise par deux à LOW)
NativeEvents.onEvent(ArgoOccPriorite.LOW,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  let cible = null
  let auteur = null
  try {
    if (!ArgoOccFamiliers) return
    cible = event.getEntity()
    auteur = event.getSource().actual
    if (!auteur || !auteur.isPlayer() || typeof argoEstBoss !== 'function' || !argoEstBoss(cible)) return
    let sansTete = ArgoOccEntites.HEADLESS_FAMILIAR.get()
    if (!ArgoOccFamiliers.isFamiliarEnabled(auteur, sansTete)) return
    let type = String(cible.getType())
    let tetes = ArgoOccFamiliers.getAllFamiliars(auteur, sansTete)
    let double = false
    for (let i = 0; i < tetes.size(); i++) if (String(tetes.get(i).getHeadType()) === type) double = true
    if (double) event.setAmount(Number(event.getAmount()) / 2)
  } catch (err) {
    argoOccSignaler('familier sans tête', err)
  }
})

// Enclume d'iesnium : rien ici. Son menu publie AnvilUpdateEvent (onIesniumAnvilChange, lu dans le jar 1.228.0) : enclume.js la bride
// comme l'enclume du jeu. Une boucle par tick le refaisait jusqu'au 2026-12-18 ; elle lisait le menu de chaque joueur et chargeait une
// classe cliente au serveur (ERROR RecipeBookCategories à la connexion). Essai : zz_essai_occultism.js, cas 13.
