// Ice and Fire (lot AD, docs/mods.md). Placement des dragons et de l'Effroi : structures.js ; valeurs d'équipement et
// casse : config/iceandfire/iaf-common.json et startup_scripts/equipement.js ; matières d'acte : progression/etapes.json.
//
// 1. Montures volantes du pack (hippogriffe, amphithère et dragons d'Ice and Fire, béhémoth du Bumblezone, bourdon de
//    Productive Bees) : le vol s'ouvre à l'acte III (choix de l'utilisateur, 2026-11-29 ; réacteur dorsal, rituel de vol
//    et aéronefs : verrous.js) ; avant, on peut les apprivoiser et les élever, pas les monter. L'amphithère
//    s'apprivoise en le montant : il attend donc lui aussi l'acte III.
// 2. Casse : celle des dragons (souffle, boules, vol), des cyclopes, des serpents de mer et du ver de la mort géant est
//    gardée (demande de l'utilisateur, 2026-11-29), sauf dans les chunks revendiqués de l'équipe (docs/cadrage.md),
//    qu'Ice and Fire ignore (il lit la règle mobGriefing sans l'événement que surveille FTB Chunks) :
//    - contact (vol d'un dragon, cyclope, morsure du ver géant) : son événement GriefBreakBlockEvent, donné avec la
//      position visée, est annulé dans un chunk revendiqué ou à 4 blocs d'un tel chunk ;
//    - souffle et boules des dragons, corps des serpents de mer : décidés par des réglages globaux de sa configuration
//      (dragon.griefing pour tous les dragons, dragon.tamedGriefing pour les apprivoisés en plus, seaSerpent.griefing),
//      sans position. Tous les 2 ticks, le script les coupe en mémoire (le fichier n'est pas réécrit) tant qu'une de ces
//      créatures est à moins de ARGO_IAF_MARGE blocs d'un chunk revendiqué, et les rend quand elle s'en éloigne (16 blocs
//      de plus) : un dragon sauvage ou une boule près d'une base suspend la casse de tous les dragons, un dragon
//      apprivoisé celle des apprivoisés seulement. Le coup du troll crée une explosion qui garde les blocs (KEEP).
// 3. Tête de gorgone (usage unique) : un boss n'est jamais changé en pierre (sinon retiré du monde sans combat ni
//    butin). Ice and Fire épargne c:bosses ; s'y ajoutent les types des boss construits (boss_reglages.js : gardiens des
//    planètes, Impératrice de lumière de Stellarity, un vindicateur).
const ARGO_IAF_VOLANTS = ['iceandfire:hippogryph', 'iceandfire:amphithere', 'iceandfire:fire_dragon',
  'iceandfire:ice_dragon', 'iceandfire:lightning_dragon', 'the_bumblezone:beehemoth', 'productivebees:bumble_bee']
// Revue du vol (2026-12-11) : la liste ne suffit pas (la Saddle Pet d'Inventory Pets fait monter n'importe quelle
// créature, d'autres mods viendront) : toute créature vivante qui vole (sans gravité, animal ou monstre volant,
// navigation aérienne) attend aussi l'acte III. Les sièges et véhicules (non vivants) ne sont pas concernés.
const ArgoIafAnimalVolant = Java.loadClass('net.minecraft.world.entity.animal.FlyingAnimal')
const ArgoIafMonstreVolant = Java.loadClass('net.minecraft.world.entity.FlyingMob')
const ArgoIafNavVolante = Java.loadClass('net.minecraft.world.entity.ai.navigation.FlyingPathNavigation')
const ArgoIafCreature = Java.loadClass('net.minecraft.world.entity.Mob')
const argoIafVole = monture => {
  if (ARGO_IAF_VOLANTS.indexOf(String(monture.type)) >= 0) return true
  if (!monture.isLiving()) return false
  if (monture.isNoGravity() || monture instanceof ArgoIafAnimalVolant || monture instanceof ArgoIafMonstreVolant) return true
  return monture instanceof ArgoIafCreature && monture.getNavigation() instanceof ArgoIafNavVolante
}
const ArgoIafChunks = Java.loadClass('dev.ftb.mods.ftbchunks.api.FTBChunksAPI')
const ArgoIafPosChunk = Java.loadClass('dev.ftb.mods.ftblibrary.math.ChunkDimPos')
const ArgoIafBloc = Java.loadClass('net.minecraft.core.BlockPos')

// 4. Merveille « Le dragon » (l'Œuvre, quetes/oeuvre.toml) : monter son propre dragon adulte (stade 4 ou 5) donne le
//    succès caché argo:oeuvre/dragon_adulte, tâche de la quête.
const ARGO_IAF_DRAGONS = ['iceandfire:fire_dragon', 'iceandfire:ice_dragon', 'iceandfire:lightning_dragon']

// Garde-fou : une exception dans un gestionnaire d'événement natif fait planter le serveur (« Ticking entity », vu au
// banc le 2026-11-29) ; chaque gestionnaire de ce fichier la rattrape et l'écrit une fois dans le journal de KubeJS.
const argoIafErreurs = {}
const argoIafErreur = (ou, err) => {
  if (argoIafErreurs[ou]) return
  argoIafErreurs[ou] = true
  console.error('iceandfire : ' + ou + ' : ' + err)
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityMountEvent'), event => {
  try {
    if (!event.isMounting()) return
    let joueur = event.getEntityMounting()
    let monture = event.getEntityBeingMounted()
    if (!joueur || !monture || !joueur.isPlayer()) return
    let type = String(monture.type)
    if (!argoIafVole(monture)) return
    if (!joueur.stages.has('argo_acte3')) {
      event.setCanceled(true)
      joueur.setStatusMessage(Text.gold("Les montures volantes se monteront avec la clé de l'acte II."))
      return
    }
    if (ARGO_IAF_DRAGONS.indexOf(type) >= 0 && monture.isOwnedBy(joueur) && monture.getDragonStage() >= 4) {
      joueur.server.runCommandSilent('advancement grant ' + joueur.username + ' only argo:oeuvre/dragon_adulte')
    }
  } catch (err) {
    argoIafErreur('monture', err)
  }
})

const argoIafRevendique = (niveau, x, y, z) => {
  let api = ArgoIafChunks.api()
  if (!api.isManagerLoaded()) return false
  let gestion = api.getManager()
  let revendique = false
  ;[[0, 0], [4, 4], [4, -4], [-4, 4], [-4, -4]].forEach(d => {
    if (!revendique && gestion.getChunk(new ArgoIafPosChunk(niveau, ArgoIafBloc.containing(x + d[0], y, z + d[1])))) {
      revendique = true
    }
  })
  return revendique
}

// Casse globale suspendue près des chunks revendiqués (règle 2) : créatures suivies dès leur entrée dans un monde
const ArgoIafConfig = Java.loadClass('com.iafenvoy.iceandfire.config.IafCommonConfig').INSTANCE
const ARGO_IAF_MARGE = { dragon: 96, charge: 48, serpent: 32 }
const ARGO_IAF_SUIVIS = {
  'iceandfire:fire_dragon': 'dragon', 'iceandfire:ice_dragon': 'dragon', 'iceandfire:lightning_dragon': 'dragon',
  'iceandfire:fire_dragon_charge': 'charge', 'iceandfire:ice_dragon_charge': 'charge',
  'iceandfire:lightning_dragon_charge': 'charge', 'iceandfire:sea_serpent': 'serpent'
}
const argoIafSuivis = {}
let argoIafRevendications = {}  // dimension -> [[x, z] du coin des chunks revendiqués]
let argoIafTick = 0
let argoIafSuspendu = { sauvage: false, apprivoise: false, serpent: false }

// Toutes les entités passent par ces deux événements : le type est lu d'abord, rien d'autre pour les autres
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let e = event.getEntity()
    let genre = ARGO_IAF_SUIVIS[String(e.type)]
    if (!genre) return
    // Bébés dragons errants de Dragon Care (dragons.js) : avec l'acte III. Seuls les jeunes (stades 1 et 2) sont refusés :
    // depuis le tour 93, les nids et antres du monde normal gardent leur dragon (stade 3 et plus à la génération), endormi
    // jusqu'à l'acte III (dragons_endormis.js). Sans cette limite, la règle vidait ces nids à la génération (banc du 2026-12-08).
    if (genre === 'dragon' && ARGO_ACTE_OUVERT < 3 && !event.loadedFromDisk() && !e.isTame() && e.getDragonStage() < 3
        && String(event.getLevel().dimension) === 'minecraft:overworld') {
      event.setCanceled(true)
      return
    }
    // Dragon trouvé dans un réceptacle de Tombstone (tombstone_allege.js) : il naît bébé
    if (genre === 'dragon' && argoDragonTrouve && !event.loadedFromDisk() && e.isTame()) {
      e.setAgeInDays(0)
      e.refreshDirtyAttributes()
    }
    argoIafSuivis[String(e.uuid)] = { e: e, genre: genre }
  } catch (err) {
    argoIafErreur('entrée dans le monde', err)
  }
})
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityLeaveLevelEvent'), event => {
  try {
    let e = event.getEntity()
    if (ARGO_IAF_SUIVIS[String(e.type)]) delete argoIafSuivis[String(e.uuid)]
  } catch (err) {
    argoIafErreur('sortie du monde', err)
  }
})

// Monde d'une entité : KubeJS remplace la méthode level() par une propriété (vu au banc le 2026-11-29)
const argoIafMonde = e => (typeof e.level === 'function' ? e.level() : e.level)

const argoIafLireRevendications = () => {
  let api = ArgoIafChunks.api()
  let parDim = {}
  if (api.isManagerLoaded()) {
    api.getManager().getAllClaimedChunks().forEach(c => {
      let p = c.getPos()
      let d = String(p.dimension().location())
      if (!parDim[d]) parDim[d] = []
      parDim[d].push([p.x() * 16, p.z() * 16])
    })
  }
  argoIafRevendications = parDim
}

// Un chunk revendiqué de la dimension à au plus marge blocs (par axe) de la position
const argoIafPres = (niveau, x, z, marge) => {
  let d = niveau.dimension
  let liste = argoIafRevendications[String(d.location ? d.location() : d)]
  if (!liste) return false
  for (let i = 0; i < liste.length; i++) {
    let cx = liste[i][0]
    let cz = liste[i][1]
    let dx = x < cx ? cx - x : (x > cx + 16 ? x - cx - 16 : 0)
    let dz = z < cz ? cz - z : (z > cz + 16 ? z - cz - 16 : 0)
    if (dx <= marge && dz <= marge) return true
  }
  return false
}

// La valeur lue est un java.lang.Boolean, objet pour Rhino (toujours vrai pour Boolean()) : comparée en texte
const argoIafRegler = (entree, permis, raison) => {
  if (String(entree.getValue()) === String(permis)) return
  entree.setValue(permis)
  console.info('iceandfire : ' + raison + (permis ? ' rendue' : " suspendue (près d'un chunk revendiqué)"))
}

// En cas d'erreur, la casse est suspendue (prudence : les bases d'abord), puis le calcul reprend au tick suivant
ServerEvents.tick(event => {
  argoIafTick++
  if (argoIafTick % 2) return
  let pres = { sauvage: true, apprivoise: true, serpent: true }
  try {
    if (argoIafTick % 40 === 2) argoIafLireRevendications()
    pres = { sauvage: false, apprivoise: false, serpent: false }
    Object.keys(argoIafSuivis).forEach(k => {
      let s = argoIafSuivis[k]
      let e = s.e
      if (e.isRemoved()) {
        delete argoIafSuivis[k]
        return
      }
      let cle = s.genre === 'serpent' ? 'serpent' : (s.genre === 'dragon' && e.isTame() ? 'apprivoise' : 'sauvage')
      if (pres[cle]) return
      // Hystérésis : une casse suspendue le reste jusqu'à 16 blocs de plus que la marge
      let marge = ARGO_IAF_MARGE[s.genre] + (argoIafSuspendu[cle] ? 16 : 0)
      if (argoIafPres(argoIafMonde(e), e.getX(), e.getZ(), marge)) pres[cle] = true
    })
  } catch (err) {
    pres = { sauvage: true, apprivoise: true, serpent: true }
    argoIafErreur('suivi des dragons', err)
  }
  argoIafSuspendu = pres
  argoIafRegler(ArgoIafConfig.dragon.griefing, !pres.sauvage, 'casse des dragons')
  argoIafRegler(ArgoIafConfig.dragon.tamedGriefing, !pres.apprivoise, 'casse des dragons apprivoisés')
  argoIafRegler(ArgoIafConfig.seaSerpent.griefing, !pres.serpent, 'casse des serpents de mer')
})

// En cas d'erreur, le coup ne casse rien (prudence)
NativeEvents.onEvent(Java.loadClass('com.iafenvoy.iceandfire.event.GriefBreakBlockEvent'), event => {
  try {
    let auteur = event.getGriefer()
    if (!auteur || String(auteur.type) === 'iceandfire:troll') return
    if (argoIafRevendique(argoIafMonde(auteur), event.getTargetX(), event.getTargetY(), event.getTargetZ())) {
      event.setCanceled(true)
    }
  } catch (err) {
    event.setCanceled(true)
    argoIafErreur('casse au contact', err)
  }
})

ServerEvents.tags('entity_type', event => {
  event.add('iceandfire:immune_to_gorgon_stone', ['ad_astra:corrupted_lunarian', 'ad_astra:martian_raptor',
    'ad_astra:zombified_mogler', 'minecraft:evoker', 'minecraft:iron_golem', 'minecraft:vindicator'])
})
