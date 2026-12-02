// Productive Bees dans The Bumblezone, ouvert par acte (principe de l'utilisateur, 2026-11-30 : un verrou s'ouvre avec
// son acte, jamais pour toute la partie ; docs/etudes/verrous.md, « The Bumblezone »).
// Mécanisme (lu dans les jars : The Bumblezone 7.20.0, Productive Bees 13.14.0) :
// - abeilles : une abeille du jeu qui naît dans la dimension (apparition naturelle, couvain, structure, génération)
//   est remplacée, avec la chance spawnrateOfProductiveBeesMobs, par une abeille configurable d'un type tiré de
//   allowedBees (ProductiveBeesCompat.onBeeSpawn : setBeeType puis addFreshEntity, d'où EntityJoinLevelEvent) ;
// - rayons : filons (12 types, paquet de données intégré au jar, posés quel que soit le réglage) et rayons des
//   donjons d'abeilles (allowedCombsForDungeons, si spawnProductiveBeesHoneycombVariants) : blocs
//   productivebees:configurable_comb, type dans leur entité de bloc ; un rayon de blaze passé à la centrifugeuse
//   donne un bâton de blaze une fois sur deux.
// Verrou, tant que l'acte du type est fermé (ARGO_ACTE_OUVERT, actes.js) :
// - une abeille configurable née d'une apparition dans la dimension prend un type d'un acte ouvert, tiré de
//   allowedBees (ses gènes suivent son nouveau type) ;
// - un rayon de ce type ne se récolte pas : refus au joueur sans l'étape de l'acte (message), aucun butin pour une
//   machine, un faux joueur ou une explosion (comme recolte.js). Dans toutes les dimensions (boîte en carton de
//   Mekanism) ; seuls les types du tableau sont concernés.
// Prudence (docs/pieges/outils.md, KubeJS) : gestionnaire natif protégé, type d'entité vérifié d'abord, aucun objet
// Java comparé à null, annulation de la casse hors de toute protection.
let ARGO_PB_ABEILLE = Java.loadClass('cy.jdkdigital.productivebees.common.entity.bee.ConfigurableBee')
let ARGO_PB_RAYON = Java.loadClass('cy.jdkdigital.productivebees.common.block.entity.CombBlockBlockEntity')
let ARGO_PB_BZ = Java.loadClass('com.telepathicgrunt.the_bumblezone.configs.BzModCompatibilityConfigs')
let ARGO_PB_PARAMS = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
let ARGO_PB_FAUX_JOUEUR = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayer')
let ARGO_PB_ACTES_ROMAINS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI']
// Types d'apparition que la dimension passe à Productive Bees (ModdedBeesBeesSpawning), plus le distributeur
let ARGO_PB_APPARITIONS = { NATURAL: true, SPAWNER: true, CHUNK_GENERATION: true, STRUCTURE: true, DISPENSER: true }
let argoPbPossibles = {}  // acte ouvert → types de remplacement (cache)
let argoPbErreurs = 0

// Type d'abeille ou de rayon → acte : premier acte où Productive Bees donne lui-même cette abeille (nids du Nether ou
// de l'End, élevages), jamais avant l'acte de son produit. Détail et variante « acte du produit seul » :
// docs/etudes/verrous.md. Abeilles des listes du Bumblezone absentes du tableau : acte VI (signalées au démarrage) ;
// rayons absents : libres.
const ARGO_PB_ACTES = {
  'productivebees:frosty': 1,
  'productivebees:slimy': 1,
  'productivebees:silky': 1,
  'productivebees:prismarine': 1,
  'productivebees:skeletal': 1,
  'productivebees:sugarbag': 1,
  'productivebees:zombie': 1,
  'productivebees:crystalline': 2,
  'productivebees:iron': 2,
  'productivebees:copper': 2,
  'productivebees:gold': 2,
  'productivebees:coal': 2,
  'productivebees:redstone': 2,
  'productivebees:lapis': 2,
  'productivebees:glowing': 2,
  'productivebees:obsidian': 2,
  'productivebees:magmatic': 2,
  'productivebees:blazing': 2,
  'productivebees:ghostly': 2,
  'productivebees:ender': 5,
  'productivebees:diamond': 5,
  'productivebees:emerald': 5,
  'productivebees:experience': 5,
  'productivebees:amethyst': 5
}

function argoPbErreur(quoi, err) {
  if (++argoPbErreurs <= 10) console.error('abeilles du Bumblezone : ' + quoi + ' : ' + err)
}

// Types de remplacement à l'acte a : ceux du tableau ouverts et permis par le réglage du Bumblezone (allowedBees)
function argoPbRemplacants(a) {
  if (!argoPbPossibles[a]) {
    let permises = ARGO_PB_BZ.allowedBees
    argoPbPossibles[a] = Object.keys(ARGO_PB_ACTES).filter(t => ARGO_PB_ACTES[t] <= a && permises.contains(t))
  }
  return argoPbPossibles[a]
}

// Abeille configurable qui entre dans la dimension : vrai s'il faut l'annuler (aucun type ouvert)
function argoPbAbeille(ent, niveau) {
  if (niveau.isClientSide() || String(niveau.dimension) !== 'the_bumblezone:the_bumblezone') return false
  let rl = ent.getBeeType()
  if (!rl) return false
  let type = String(rl)
  let acte = ARGO_PB_ACTES[type] || 6
  if (acte <= ARGO_ACTE_OUVERT) return false
  if (!ARGO_PB_APPARITIONS[String(ent.getSpawnType())]) return false
  let possibles = argoPbRemplacants(ARGO_ACTE_OUVERT)
  if (possibles.length === 0) {
    console.info('abeilles du Bumblezone : ' + type + ' (acte ' + acte + ') annulée, aucun type ouvert')
    return true
  }
  let nouveau = possibles[Math.floor(Math.random() * possibles.length)]
  ent.setBeeType(nouveau)
  ent.setDefaultAttributes()
  console.info('abeilles du Bumblezone : ' + type + ' (acte ' + acte + ') changée en ' + nouveau)
  return false
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  let annuler = false
  try {
    let ent = event.getEntity()
    if (!(ent instanceof ARGO_PB_ABEILLE)) return
    annuler = argoPbAbeille(ent, event.getLevel())
  } catch (err) {
    argoPbErreur('apparition', err)
  }
  if (annuler) event.setCanceled(true)
})

// Acte du rayon d'une entité de bloc (0 : libre)
function argoPbActeRayon(be) {
  if (!be || !(be instanceof ARGO_PB_RAYON)) return 0
  return ARGO_PB_ACTES[String(be.getCombType())] || 0
}

// Vrai si la casse doit être refusée (le message part au joueur) ; l'annulation se fait hors de toute protection
function argoPbRefuserCasse(event) {
  let joueur = event.player
  if (!joueur || joueur.isCreative()) return false
  let acte = argoPbActeRayon(event.block.entity)
  if (acte <= 1 || joueur.stages.has('argo_acte' + acte)) return false
  joueur.setStatusMessage(Text.gold('Ce rayon vient de plus loin : il se récoltera une fois l\'acte '
    + ARGO_PB_ACTES_ROMAINS[acte] + ' ouvert.'))
  return true
}

function argoPbButinRayon(contexte, butin) {
  let acte = argoPbActeRayon(contexte.getParamOrNull(ARGO_PB_PARAMS.BLOCK_ENTITY))
  if (acte <= 1) return
  let casseur = contexte.getParamOrNull(ARGO_PB_PARAMS.THIS_ENTITY)
  if (casseur && casseur.isPlayer() && !(casseur instanceof ARGO_PB_FAUX_JOUEUR)) {
    if (casseur.stages.has('argo_acte' + acte)) return
  } else if (ARGO_ACTE_OUVERT >= acte) return
  console.info('abeilles du Bumblezone : rayon d\'acte ' + acte + ' cassé sans butin ('
    + (casseur ? String(casseur.type) : 'sans casseur') + ')')
  butin.clear()
}

function argoPbSur(quoi, f, a, b) {
  try {
    return f(a, b)
  } catch (err) {
    argoPbErreur(quoi, err)
    return false
  }
}

BlockEvents.broken('productivebees:configurable_comb', event => {
  if (argoPbSur('casse', argoPbRefuserCasse, event)) event.cancel()
})

LootJS.modifiers(event => {
  event.addTableModifier('productivebees:blocks/configurable_comb')
    .customAction((contexte, butin) => { argoPbSur('butin', argoPbButinRayon, contexte, butin) })
})

// Types des listes du Bumblezone absents du tableau (abeilles : acte VI ; rayons : libres) : à classer
ServerEvents.loaded(event => {
  try {
    let manquants = []
    let voir = t => {
      let s = String(t)
      if (!ARGO_PB_ACTES[s] && manquants.indexOf(s) < 0) manquants.push(s)
    }
    ARGO_PB_BZ.allowedBees.forEach(voir)
    ARGO_PB_BZ.allowedCombsForDungeons.forEach(voir)
    if (manquants.length > 0) console.warn('abeilles du Bumblezone : types sans acte : ' + manquants.join(', '))
    argoPbPossibles = {}
  } catch (err) {
    argoPbErreur('démarrage', err)
  }
})
