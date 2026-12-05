// Mutant Monsters (choix de l'hôte, 2026-12-03) : quatre mutants, mini-boss des nuits de lune de sang (Lunar).
// 1. Apparitions : aucune naturelle (tags de biomes du mod, plus bas). Une nuit de lune de sang, deux vagues : un mutant
//    près de chaque groupe de joueurs de la surface, au sol et dans l'obscurité, annoncé par son cri et sa direction. Le
//    moins souvent vaincu vient d'abord, pour que la chasse des quatre (quetes/trophees.toml) se termine. Il ne disparaît
//    pas de la nuit ; ensuite, il suit les règles du jeu (loin des joueurs, il s'en va).
// 2. Boss : barre de vie ; tag c:bosses (kubejs/data/c/tags/entity_type/bosses.json), donc vie et butin selon le nombre
//    de joueurs (boss_joueurs.js), ni capture ni charme (coupes.js). Niveaux de L2Hostility : kubejs/data/mutantmonsters/ (le mod
//    leur imposait le niveau 100).
// 3. Casse : le creeper mutant creuse ses cratères hors des chunks revendiqués seulement (choix de l'hôte). Le coup au sol
//    du zombie mutant arrache les cultures, torches et autres blocs tendres, même dans un chunk revendiqué (il lit la règle
//    mobGriefing sans événement) : accepté par l'hôte.
// 4. Objets : éclat de creeper et petit creeper sous le plafond de dégâts de l'acte (mahou.js) ; main de l'Ender à
//    l'acte III, comme le vol ; bottes et jambières du squelette rendues efficaces (mod sans effet sous NeoForge).
const ArgoMutLunes = Java.loadClass('com.mrbysco.lunar.LunarPhaseData')
const ArgoMutTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoMutId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoMutRegles = Java.loadClass('net.minecraft.world.entity.SpawnPlacements')
const ArgoMutMotif = Java.loadClass('net.minecraft.world.entity.MobSpawnType').EVENT
const ArgoMutRelief = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types').MOTION_BLOCKING_NO_LEAVES
const ArgoMutPos = Java.loadClass('net.minecraft.core.BlockPos')
const ArgoMutFentes = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')

// Type du mutant : cri joué à son arrivée
const ARGO_MUTANTS = {
  mutant_zombie: 'entity.mutant_zombie.roar',
  mutant_skeleton: 'entity.mutant_skeleton.ambient',
  mutant_creeper: 'entity.mutant_creeper.charge',
  mutant_enderman: 'entity.mutant_enderman.scream'
}
const ARGO_MUT_VAGUES = [13800, 16800]  // heure du jour de chaque vague (nuit de Lunar : 13000 à 23000, horde à 18000)
const ARGO_MUT_FIN = 21500              // plus d'arrivée ensuite : l'aube est proche
const ARGO_MUT_PREMIERE = 5             // pas de mutant avant cette nuit (monde neuf : outils de pierre)
const ARGO_MUT_GROUPE = 100             // blocs : joueurs d'un même groupe (même portée que boss_joueurs.js)
const ARGO_MUT_DIRECTIONS = ['à l\'est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l\'ouest', 'au nord-ouest',
  'au nord', 'au nord-est']
let argoMutServis = {}    // uuid du joueur : [nuit, vagues déjà servies]
let argoMutVivants = []   // mutants de la nuit, gardés tant qu'elle dure
let argoMutDernier = ''

const argoMutLuneDeSang = monde => {
  let lune = ArgoMutLunes.get(monde).getActiveLunarEvent()
  return !!lune && String(lune.getID()) === 'lunar:blood_moon'
}

const argoMutHeure = monde => Number(monde.getLevelData().getDayTime())

// Le moins souvent vaincu par des joueurs ; à égalité, au hasard, mais pas deux fois de suite le même
const argoMutChoisir = donnees => {
  let noms = Object.keys(ARGO_MUTANTS)
  let moins = Math.min.apply(null, noms.map(n => donnees.getInt('argo_vaincu_' + n)))
  let choix = noms.filter(n => donnees.getInt('argo_vaincu_' + n) === moins)
  if (choix.length > 1) choix = choix.filter(n => n !== argoMutDernier)
  return choix[Math.floor(Math.random() * choix.length)]
}

// Place au sol, dans l'obscurité et à la surface, à 30 à 48 blocs du joueur (règles d'apparition du mod) ; null si rien
const argoMutPlace = (monde, joueur, type) => {
  for (let i = 0; i < 30; i++) {
    let angle = Math.random() * 2 * Math.PI
    let distance = 30 + Math.random() * 18
    let x = Math.floor(joueur.x + Math.cos(angle) * distance)
    let z = Math.floor(joueur.z + Math.sin(angle) * distance)
    if (!monde.hasChunk(x >> 4, z >> 4)) continue
    let y = monde.getHeight(ArgoMutRelief, x, z)
    if (Math.abs(y - joueur.y) > 20) continue
    let pos = new ArgoMutPos(x, y, z)
    if (!ArgoMutRegles.isSpawnPositionOk(type, monde, pos)) continue
    if (!ArgoMutRegles.checkSpawnRules(type, monde, ArgoMutMotif, pos, monde.getRandom())) continue
    if (!monde['noCollision(net.minecraft.world.phys.AABB)'](type.getSpawnAABB(x + 0.5, y, z + 0.5))) continue
    return pos
  }
  return null
}

const argoMutArrivee = (monde, joueur, groupe) => {
  let nom = argoMutChoisir(monde.server.persistentData)
  let type = ArgoMutTypes.get(ArgoMutId.parse('mutantmonsters:' + nom))
  let pos = argoMutPlace(monde, joueur, type)
  if (!pos) return false
  let mutant = type.spawn(monde, pos, ArgoMutMotif)
  if (!mutant) return false
  argoMutDernier = nom
  argoMutVivants.push(mutant)
  groupe.forEach(j => {
    let secteur = Math.round(Math.atan2(mutant.z - j.z, mutant.x - j.x) / (Math.PI / 4))
    j.tell(Text.darkRed('Un mutant rôde sous la lune de sang, ' + ARGO_MUT_DIRECTIONS[(secteur + 8) % 8] + '.'))
    monde.server.runCommandSilent('playsound mutantmonsters:' + ARGO_MUTANTS[nom] + ' hostile ' + j.username + ' '
      + mutant.x + ' ' + mutant.y + ' ' + mutant.z + ' 6 0.8')
  })
  console.info('mutants : ' + nom + ' en ' + pos.getX() + ' ' + pos.getY() + ' ' + pos.getZ() + ', ' + groupe.length
    + ' joueur(s), vie ' + Math.round(mutant.maxHealth))
  return true
}

const argoMutNuit = serveur => {
  let monde = serveur.overworld()
  if (!argoMutLuneDeSang(monde)) {
    argoMutVivants = []
    return
  }
  let temps = argoMutHeure(monde)
  let nuit = Math.floor(temps / 24000)
  let heure = temps % 24000
  argoMutVivants = argoMutVivants.filter(m => !m.isRemoved())
  argoMutVivants.forEach(m => m.setNoActionTime(0))
  let attendues = nuit < ARGO_MUT_PREMIERE || heure > ARGO_MUT_FIN ? 0 : ARGO_MUT_VAGUES.filter(h => heure >= h).length
  if (attendues === 0) return
  let dehors = []
  serveur.players.forEach(j => {
    if (String(j.level.dimension) === 'minecraft:overworld' && j.isAlive() && !j.isSpectator()) dehors.push(j)
  })
  dehors.forEach(j => {
    let servi = argoMutServis[String(j.uuid)]
    if (servi && servi[0] === nuit && servi[1] >= attendues) return
    let groupe = dehors.filter(a => a.distanceToSqr(j.x, j.y, j.z) <= ARGO_MUT_GROUPE * ARGO_MUT_GROUPE)
    // Un compagnon déjà servi pour cette vague : son mutant vaut pour tout le groupe
    let partage = groupe.some(a => {
      let s = argoMutServis[String(a.uuid)]
      return s && s[0] === nuit && s[1] >= attendues
    })
    if (partage) argoMutServis[String(j.uuid)] = [nuit, attendues]
    else if (argoMutArrivee(monde, j, groupe)) groupe.forEach(a => { argoMutServis[String(a.uuid)] = [nuit, attendues] })
  })
}

// Barre de boss : joueurs à moins de 48 blocs du mutant (à zéro pendant qu'un zombie mutant est à terre)
const ArgoMutBarre = Java.loadClass('net.minecraft.server.level.ServerBossEvent')
const ArgoMutCouleur = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor').RED
const ArgoMutCrans = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay').NOTCHED_6
const argoMutBarres = {}  // uuid du mutant : { mob, barre }

const argoMutAfficher = serveur => Object.keys(argoMutBarres).forEach(cle => {
  let mob = argoMutBarres[cle].mob
  let barre = argoMutBarres[cle].barre
  if (mob.isRemoved()) {
    barre.removeAllPlayers()
    delete argoMutBarres[cle]
    return
  }
  barre.setProgress(Math.max(0, Math.min(1, mob.health / mob.maxHealth)))
  // Ancien objet d'un joueur mort (le jeu en crée un neuf à la réapparition) : retiré, sinon la barre le garde en mémoire tant que le mutant
  // vit (AllTheLeaks : une douzaine de joueurs retenus le 2026-12-05, à peu près un par mort)
  let anciens = []
  barre.getPlayers().forEach(p => { if (p.isRemoved()) anciens.push(p) })
  anciens.forEach(p => barre.removePlayer(p))
  serveur.players.forEach(j => {
    let pres = String(j.level.dimension) === String(mob.level.dimension) && j.distanceToSqr(mob.x, mob.y, mob.z) <= 2304
    if (pres) barre.addPlayer(j)
    else barre.removePlayer(j)
  })
})

// Bottes et jambières du squelette mutant : saut et vitesse II. Le mod compare l'emplacement porté à un numéro que
// NeoForge compte autrement (21.1.1) : sans ceci, elles n'ont aucun effet
const argoMutArmure = serveur => serveur.players.forEach(j => {
  if (String(j.getItemBySlot(ArgoMutFentes.FEET).id) === 'mutantmonsters:mutant_skeleton_boots') {
    j.potionEffects.add('minecraft:jump_boost', 100, 1, false, false)
  }
  if (String(j.getItemBySlot(ArgoMutFentes.LEGS).id) === 'mutantmonsters:mutant_skeleton_leggings') {
    j.potionEffects.add('minecraft:speed', 100, 1, false, false)
  }
})

ServerEvents.tick(event => {
  let t = event.server.tickCount
  try {
    if (t % 100 === 53) argoMutNuit(event.server)
    if (t % 10 === 3) argoMutAfficher(event.server)
    if (t % 40 === 13) argoMutArmure(event.server)
  } catch (err) {
    console.error('mutants : ' + err)
  }
})

// Mutant vaincu par un joueur : compté pour le choix du suivant
Object.keys(ARGO_MUTANTS).forEach(nom => EntityEvents.death('mutantmonsters:' + nom, event => {
  let auteur = event.source.actual
  if (!auteur || !auteur.isPlayer()) return
  let donnees = event.server.persistentData
  donnees.putInt('argo_vaincu_' + nom, donnees.getInt('argo_vaincu_' + nom) + 1)
}))

// --- Explosions : le creeper mutant creuse ses cratères, sauf dans les chunks revendiqués (FTB Chunks, comme toute
// explosion). L'éclat de creeper ne casse rien : explosion de rayon 7 qui se recharge en frappant, il viderait la pierre
// par centaines de blocs dès l'acte I. Sa source directe est le joueur lui-même (la dynamite allumée a la sienne)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.level.ExplosionEvent$Detonate'), event => {
  try {
    let source = event.getExplosion().getDirectSourceEntity()
    if (!source || !source.isPlayer()) return
    let eclat = [source.mainHandItem, source.offHandItem].some(o => String(o.id) === 'mutantmonsters:creeper_shard')
    if (eclat) event.getAffectedBlocks().clear()
  } catch (err) {
    console.error('mutants (explosion) : ' + err)
  }
})

// Éclat de creeper (jusqu'à 99 de dégâts à bout portant) et petit creeper apprivoisé : même plafond par seconde et par
// cible que les armes de l'acte. Priorité la plus basse : après les bonus des autres mods.
NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let source = event.getSource()
    let direct = source.immediate
    if (!direct) return
    let eclat = direct.isPlayer() && String(source.getType()).indexOf('explosion') === 0
    if (!eclat && String(direct.type) !== 'mutantmonsters:creeper_minion') return
    let permis = argoMahouPermis(direct, event.getEntity(), event.getAmount())
    if (permis < event.getAmount()) event.setAmount(permis)
  } catch (err) {
    console.error('mutants (dégâts) : ' + err)
  }
})

// --- Main de l'Ender (saut à vue de 256 blocs) : acte III, comme le vol
const argoMutMainFermee = joueur => {
  if (!joueur || joueur.isCreative() || joueur.stages.has('argo_acte3')) return false
  joueur.setStatusMessage(Text.gold('La main de l\'Ender ne répondra qu\'à l\'acte III.'))
  return true
}
ItemEvents.rightClicked('mutantmonsters:endersoul_hand', event => {
  if (argoMutMainFermee(event.player)) event.cancel()
})
BlockEvents.rightClicked(event => {
  if (String(event.item.id) === 'mutantmonsters:endersoul_hand' && argoMutMainFermee(event.player)) event.cancel()
})

// L'enderman mutant ne porte pas de bloc d'acte : lancé, il tomberait en objet (verrou de recolte.js). La main de l'Ender
// n'en porte aucun : quand un autre mod annule sa prise (colle de Create dans l'autre main, colonie de MineColonies), le jeu
// remet le bloc en place et la main le garde aussi (copie à volonté, vue au banc le 2026-12-03).
ServerEvents.tags('block', event => {
  event.add('mutantmonsters:mutant_enderman_holdable_immune', Object.keys(ARGO_BLOCS_ACTE))
  event.add('mutantmonsters:endersoul_hand_holdable_immune', /.*/)
})

// --- Deux plantages connus du mod, toujours ouverts (tickets 135 et 137)
// 1. Sa riposte compare la distance à une cible absente quand un autre mod a refusé la sienne (cape de Reliquary...) : le
//    serveur s'arrête. Remplacée par celle du jeu de base à l'arrivée de la créature, relue du disque comprise (événement
//    natif : EntityEvents.spawned de KubeJS ignore celles-là).
const ArgoMutRiposte = Java.loadClass('net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal')
const argoMutEquiper = (mob, nom) => {
  let buts = mob.targetSelector
  if (!buts.getAvailableGoals().stream().anyMatch(b => String(b.getGoal()) === 'HurtByNearestTargetGoal')) return
  buts.removeAllGoals(but => String(but) === 'HurtByNearestTargetGoal')
  buts.addGoal(nom === 'creeper_minion' ? 1 : 0, new ArgoMutRiposte(mob, []))
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    let e = event.getEntity()
    let id = String(e.type)
    if (id.indexOf('mutantmonsters:') !== 0 || event.getLevel().isClientSide()) return
    let nom = id.substring(15)
    if (ARGO_MUTANTS[nom] || nom === 'mutant_snow_golem' || nom === 'creeper_minion') argoMutEquiper(e, nom)
    if (ARGO_MUTANTS[nom]) argoMutBarres[String(e.uuid)] = { mob: e, barre: new ArgoMutBarre(e.getName(), ArgoMutCouleur, ArgoMutCrans) }
  } catch (err) {
    console.error('mutants (arrivée) : ' + err)
  }
})
// 2. Deux œufs de petit creeper portés sur la tête : un clic droit sur le second le fait monter sur lui-même. Un œuf déjà
//    porté ne se reprend pas
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteract'), event => {
  let refuser = false
  try {
    let cible = event.getTarget()
    refuser = String(cible.type) === 'mutantmonsters:creeper_minion_egg' && !!cible.getVehicle()
  } catch (err) {
    console.error('mutants (œuf) : ' + err)
  }
  if (refuser) event.setCanceled(true)
})

// Aucune apparition naturelle, dans aucune dimension
ServerEvents.tags('worldgen/biome', event => {
  Object.keys(ARGO_MUTANTS).forEach(nom => event.add('mutantmonsters:without_' + nom + '_spawns', /.*/))
})
