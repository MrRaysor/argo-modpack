// Mahou Tsukai par acte (demande d'un joueur, 2026-12-02 ; étude, raisons et mesures : docs/etudes/mahou.md).
// 1. Sorts : chaque sort (trois poudres sur un cercle de sang) s'ouvre à son acte. Le mod relit sa liste de sorts
//    interdits (champ statique MTConfig.SPELL_BLACKLIST) à chaque création ; elle est tenue égale aux sorts des actes
//    pas encore ouverts. Le fichier de réglages (config/mahoutsukai-server.toml) interdit d'office tout ce qui dépasse
//    l'acte I : si ce script ne tournait pas, rien ne s'ouvrirait trop tôt. Le clic qui achèverait un sort fermé est
//    refusé avant que la poudre soit prise, avec l'acte d'ouverture.
// 2. Échange alchimique : blocs du Nether (acte II) et de l'End (acte V) ajoutés à leurs classes à leur acte.
// 3. Boss (tag c:bosses et gardiens des planètes) : hors d'atteinte de Rétribution (échange de vie, qui passe par
//    setHealth) et du Marbre (duel hors du monde), insensibles aux effets qui les lient, les effraient ou les
//    égarent ; bâton de désorientation, Rétribution, Marbre et échange de place refusés à moins de 48 blocs d'un boss.
// 4. Dégâts : ce qu'un joueur inflige par Mahou Tsukai (armes du mod en main, Emrys en main gauche, Autorité
//    empruntée, projectiles et entités du mod) à une même cible en une seconde ne dépasse pas le plafond des armes de
//    l'acte ouvert (I 16, II 29, III 37, IV 58, V 70, VI 84 : ARGO_GOLEM_PLAFONDS, golems_plafond.js).
// 5. Projection : une copie se dissipe dix minutes après sa première apparition dans un inventaire, et ce qui en sort
//    à l'établi (deux copies combinées, copie et objet réparés ensemble) devient une copie qui se dissipe avec elle.
// 6. Chunks revendiqués : le mod casse les blocs (rayon du bâton, ensevelissement...) par un faux joueur qu'il annonce
//    par l'événement de casse ; FTB Chunks laisse les faux joueurs agir chez l'équipe (def_fake_players, pour ses
//    machines). Ce faux joueur-là ne casse rien dans un chunk revendiqué.
// 7. Défenses (2026-12-08, un joueur a encaissé et tué un Warden presque seul ; code lu, docs/etudes/mahou.md) : en combat
//    de boss (soins_combat.js : boss ordinaires, Warden, dragons sauvages), l'échange d'immunité, le jardin du familier et
//    la collection de morts se dissipent (le mod annule le coup ou la mort avant tout autre script : rien à borner après),
//    la Replica ne se lève plus (une recharge jusqu'à la fin du combat, annoncée), un Rho Aias proche disparaît ; leurs
//    parchemins sont refusés à moins de 48 blocs d'un boss
//    ou d'un boss spécial. L'absorption (échange de dégâts) et l'armure renforcée, qui réduisent le coup sans l'annuler,
//    sont bornées par le plancher des protections de boss_coups.js. Les soins (frontière de vie drainée, Caliburn)
//    passent par soins_combat.js.
const ArgoMahouConfig = Java.loadClass('stepsword.mahoutsukai.config.MTConfig')
const ArgoMahouProjection = Java.loadClass('stepsword.mahoutsukai.effects.projection.ProjectionSpellEffect')
const ArgoMahouListe = Java.loadClass('java.util.ArrayList')
const ArgoMahouTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoMahouVivant = Java.loadClass('net.minecraft.world.entity.LivingEntity')
const ArgoMahouComposants = Java.loadClass('net.minecraft.core.component.DataComponents')
const ArgoMahouDonnees = Java.loadClass('net.minecraft.world.item.component.CustomData')
const ArgoMahouNbt = Java.loadClass('net.minecraft.nbt.CompoundTag')
const ArgoMahouEffetResultat = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable$Result')
const ArgoMahouFauxJoueur = Java.loadClass('stepsword.mahoutsukai.entity.butterfly.SafeFakePlayer')
const ArgoMahouChunks = Java.loadClass('dev.ftb.mods.ftbchunks.api.FTBChunksAPI')
const ArgoMahouPosChunk = Java.loadClass('dev.ftb.mods.ftblibrary.math.ChunkDimPos')
const ARGO_MAHOU_ROMAINS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI']

// Poudres triées -> [bloc du sort, acte] (table tirée du registre des recettes du mod, 53 sorts, docs/etudes/mahou.md)
const ARGO_MAHOU_RECETTES = {
  'iron+iron+quartz': ['mahoutsukai:mahoujin_alarm_barrier', 1],
  'ender+ender+gold': ['mahoutsukai:mahoujin_ascension', 1],
  'emerald+emerald+emerald': ['mahoutsukai:mahoujin_catalyst_exchange', 1],
  'emerald+emerald+quartz': ['mahoutsukai:mahoujin_chronal_exchange', 1],
  'emerald+emerald+ender': ['mahoutsukai:mahoujin_contract', 1],
  'emerald+iron+iron': ['mahoutsukai:mahoujin_drain_life_barrier', 1],
  'diamond+emerald+emerald': ['mahoutsukai:mahoujin_durability_exchange', 1],
  'emerald+gold+iron': ['mahoutsukai:mahoujin_geas', 1],
  'ender+ender+quartz': ['mahoutsukai:mahoujin_mental_displacement', 1],
  'ender+ender+ender': ['mahoutsukai:mahoujin_ordered_displacement', 1],
  'gold+quartz+quartz': ['mahoutsukai:mahoujin_possess_entity', 1],
  'diamond+ender+ender': ['mahoutsukai:mahoujin_projectile_displacement', 1],
  'diamond+diamond+quartz': ['mahoutsukai:mahoujin_projection', 1],
  'ender+ender+iron': ['mahoutsukai:mahoujin_protective_displacement', 1],
  'iron+iron+iron': ['mahoutsukai:mahoujin_raise_enclosure', 1],
  'ender+quartz+quartz': ['mahoutsukai:mahoujin_recall_familiar', 1],
  'quartz+quartz+quartz': ['mahoutsukai:mahoujin_summon_familiar', 1],
  'diamond+iron+iron': ['mahoutsukai:mahoujin_tangible_barrier', 1],
  'emerald+emerald+gold': ['mahoutsukai:mahoujin_alchemical_exchange', 2],
  'diamond+quartz+quartz': ['mahoutsukai:mahoujin_butterfly_effect', 2],
  'ender+iron+iron': ['mahoutsukai:mahoujin_displacement_barrier', 2],
  'emerald+ender+ender': ['mahoutsukai:mahoujin_equivalent_displacement', 2],
  'iron+quartz+quartz': ['mahoutsukai:mahoujin_familiars_garden', 2],
  'eye+eye+eye': ['mahoutsukai:mahoujin_fay_sight', 2],
  'ender+eye+eye': ['mahoutsukai:mahoujin_insight', 2],
  'eye+eye+quartz': ['mahoutsukai:mahoujin_prediction', 2],
  'ender+ender+eye': ['mahoutsukai:mahoujin_scrying', 2],
  'diamond+diamond+iron': ['mahoutsukai:mahoujin_strengthening', 2],
  'emerald+quartz+quartz': ['mahoutsukai:mahoujin_swap_familiar', 2],
  'diamond+diamond+gold': ['mahoutsukai:mahoujin_weapon_shooter', 2],
  'diamond+eye+eye': ['mahoutsukai:mahoujin_black_flame', 3],
  'gold+gold+gold': ['mahoutsukai:mahoujin_borrowed_authority', 3],
  'emerald+gold+gold': ['mahoutsukai:mahoujin_damage_replication', 3],
  'gold+iron+iron': ['mahoutsukai:mahoujin_gravity_barrier', 3],
  'eye+eye+gold': ['mahoutsukai:mahoujin_mystic_eyes', 3],
  'diamond+diamond+emerald': ['mahoutsukai:mahoujin_power_consolidation', 3],
  'diamond+ender+iron': ['mahoutsukai:mahoujin_presence_concealment', 3],
  'diamond+diamond+ender': ['mahoutsukai:mahoujin_proximity_projection', 3],
  'emerald+eye+eye': ['mahoutsukai:mahoujin_reversion_eyes', 3],
  'gold+gold+iron': ['mahoutsukai:mahoujin_rho_aias', 3],
  'ender+gold+gold': ['mahoutsukai:mahoujin_spatial_disorientation', 3],
  'emerald+emerald+iron': ['mahoutsukai:mahoujin_damage_exchange', 4],
  'eye+eye+iron': ['mahoutsukai:mahoujin_death_collection', 4],
  'diamond+emerald+gold': ['mahoutsukai:mahoujin_gandr', 4],
  'emerald+emerald+eye': ['mahoutsukai:mahoujin_immunity_exchange', 4],
  'diamond+emerald+iron': ['mahoutsukai:mahoujin_retribution', 4],
  'emerald+ender+eye': ['mahoutsukai:mahoujin_selective_displacement', 4],
  'gold+gold+quartz': ['mahoutsukai:mahoujin_cup_of_heaven', 5],
  'diamond+gold+gold': ['mahoutsukai:mahoujin_mystic_staff', 5],
  'diamond+gold+quartz': ['mahoutsukai:mahoujin_probability_alter', 5],
  'diamond+diamond+diamond': ['mahoutsukai:mahoujin_reality_marble', 5],
  'diamond+diamond+eye': ['mahoutsukai:mahoujin_treasury_projection', 5],
  'ender+gold+iron': ['mahoutsukai:mahoujin_fallen_down', 6]
}

// Classes de l'échange alchimique : [bloc, acte] (les autres valeurs du mod sont gardées telles quelles)
const ARGO_MAHOU_ALCHIMIE = {
  ALCHEMICAL_DIRT_CLASS: [['minecraft:dirt', 1], ['minecraft:sand', 1], ['minecraft:soul_sand', 2],
    ['minecraft:snow_block', 1]],
  ALCHEMICAL_STONE_CLASS: [['minecraft:stone', 1], ['minecraft:ice', 1], ['minecraft:packed_ice', 1],
    ['minecraft:sandstone', 1], ['minecraft:red_sandstone', 1], ['minecraft:gravel', 1], ['minecraft:end_stone', 5],
    ['minecraft:purpur_block', 5], ['minecraft:magma_block', 2], ['minecraft:netherrack', 2],
    ['minecraft:terracotta', 1]],
  ALCHEMICAL_WOOD_CLASS: [['minecraft:oak_log', 1], ['minecraft:birch_log', 1], ['minecraft:acacia_log', 1],
    ['minecraft:jungle_log', 1], ['minecraft:spruce_log', 1], ['minecraft:dark_oak_log', 1], ['minecraft:cactus', 1],
    ['minecraft:pumpkin', 1], ['minecraft:melon', 1], ['minecraft:brown_mushroom_block', 1],
    ['minecraft:red_mushroom_block', 1], ['minecraft:hay_block', 1], ['minecraft:nether_wart_block', 2]],
  ALCHEMICAL_SPECIAL_CLASS: [['minecraft:prismarine', 1], ['minecraft:glowstone', 2], ['minecraft:sea_lantern', 1],
    ['minecraft:obsidian', 1], ['minecraft:slime_block', 1]]
}

// Effets du mod sans prise sur un boss : lié (regard, Gandr), peur, confusion
const ARGO_MAHOU_EFFETS_BOSS = ['mahoutsukai:bound', 'mahoutsukai:fear', 'mahoutsukai:confusion']
// Sorts refusés près d'un boss (objets tenus en main ; l'échange de place se perd aussi près d'un boss, plus bas)
const ARGO_MAHOU_ANTI_BOSS = ['mahoutsukai:scroll_retribution', 'mahoutsukai:scroll_reality_marble',
  'mahoutsukai:scroll_selective_displacement', 'mahoutsukai:spatial_disorientation_staff',
  'mahoutsukai:scroll_rho_aias', 'mahoutsukai:scroll_immunity_exchange', 'mahoutsukai:scroll_death_collection']
// Défenses dissipées en combat de boss (effets), boss spéciaux comptés comme des boss pour les refus de proximité
const ARGO_MAHOU_DEFENSES = ['mahoutsukai:immunity_exchange', 'mahoutsukai:peaceful_garden', 'mahoutsukai:death_collection_eyes']
const ARGO_MAHOU_SPECIAUX = /^(minecraft:warden|iceandfire:(fire|ice|lightning)_dragon)$/
const ARGO_MAHOU_PORTEE_BOSS = 48
const ARGO_MAHOU_PROJECTION_VIE = 12000  // ticks : dix minutes
const ARGO_MAHOU_FENETRE = 20

let argoMahouEtat = { acte: -1, signature: '' }
let argoMahouBossIds = null
let argoMahouFrappes = {}
let argoMahouNombre = 0
let argoMahouTicks = 0

const argoMahouActe = () => typeof ARGO_ACTE_OUVERT === 'number' ? Math.max(1, Math.min(6, ARGO_ACTE_OUVERT)) : 1

// Temps du monde : Rhino ne voit pas Level.getGameTime (« Cannot find function », banc du 2026-12-02)
const argoMahouHorloge = niveau => {
  try {
    return Number(niveau.getLevelData().getGameTime())
  } catch (err) {
    return Number(niveau.gameTime)
  }
}

const argoMahouJava = valeurs => {
  let l = new ArgoMahouListe()
  valeurs.forEach(v => l.add(String(v)))
  return l
}

const argoMahouEstBoss = e => {
  if (!e) return false
  try {
    return typeof argoEstBoss === 'function' ? !!argoEstBoss(e) : false
  } catch (err) {
    return false
  }
}

// Types de boss (tag c:bosses), pour les listes du mod qui ne lisent que des identifiants
const argoMahouTypesBoss = () => {
  if (argoMahouBossIds) return argoMahouBossIds
  let ids = []
  ArgoMahouTypes.forEach(type => {
    try {
      if (type['is(net.minecraft.tags.TagKey)'](ArgoBossTag)) ids.push(String(ArgoMahouTypes.getKey(type)))
    } catch (err) {}
  })
  argoMahouBossIds = ids
  return ids
}

// Listes du mod tenues à l'acte ouvert ; rien ne change tant que l'acte et la liste du mod restent les mêmes (une
// relecture du fichier de réglages par le mod remet sa liste par défaut : on la refait alors)
const argoMahouAppliquer = forcer => {
  let acte = argoMahouActe()
  let signature = ''
  try {
    signature = String(ArgoMahouConfig.SPELL_BLACKLIST)
  } catch (err) {}
  if (!forcer && acte === argoMahouEtat.acte && signature === argoMahouEtat.signature) return
  let interdits = []
  Object.keys(ARGO_MAHOU_RECETTES).forEach(k => {
    if (ARGO_MAHOU_RECETTES[k][1] > acte) interdits.push(ARGO_MAHOU_RECETTES[k][0])
  })
  ArgoMahouConfig.SPELL_BLACKLIST = argoMahouJava(interdits)
  Object.keys(ARGO_MAHOU_ALCHIMIE).forEach(champ => {
    ArgoMahouConfig[champ] = argoMahouJava(ARGO_MAHOU_ALCHIMIE[champ].filter(b => b[1] <= acte).map(b => b[0]))
  })
  let boss = argoMahouTypesBoss()
  ArgoMahouConfig.RETRIBUTION_BLACKLIST = argoMahouJava(boss)
  ArgoMahouConfig.MARBLE_MOB_BLACKLIST = argoMahouJava(boss)
  ArgoMahouConfig.POWER_CONSOLIDATION_FEAR_BLACKLIST = argoMahouJava(boss)
  argoMahouEtat = { acte: acte, signature: String(ArgoMahouConfig.SPELL_BLACKLIST) }
  console.info('mahou : acte ' + acte + ', ' + interdits.length + ' sorts fermés, ' + boss.length + ' boss écartés')
}

ServerEvents.loaded(event => {
  try {
    argoMahouBossIds = null
    argoMahouAppliquer(true)
  } catch (err) {
    console.error('mahou : ' + err)
  }
})

// Troisième poudre d'un sort fermé : refusée avant que le mod la prenne. event.cancel() lève une exception (EventExit) : il
// reste hors du try, sinon le catch l'avale et le cercle prend la poudre malgré le message (journal du serveur de l'hôte,
// 2026-12-07 à 01 h 28).
BlockEvents.rightClicked('mahoutsukai:mahoujin', event => {
  let refus = null
  try {
    let id = String(event.item.id)
    if (id.indexOf('mahoutsukai:powdered_') !== 0) return
    let be = event.block.entity
    if (!be || !be.getCatalysts) return
    let ordre = be.getCatalysts().getOrder()
    if (ordre.size() !== 2) return
    let noms = [String(ordre.get(0)), String(ordre.get(1)), String(event.item.item.getCatalystName())]
      .map(n => n.toLowerCase().replace('powdered_', ''))
    noms.sort()
    let sort = ARGO_MAHOU_RECETTES[noms.join('+')]
    argoMahouAppliquer(false)
    if (!sort || sort[1] <= argoMahouActe()) return
    refus = sort
    event.player.setStatusMessage(Text.gold("Ce sort s'ouvrira à l'acte " + ARGO_MAHOU_ROMAINS[sort[1]] + ' : ')
      .append(Text.yellow(Text.translate('block.' + sort[0].replace(':', '.')))))
  } catch (err) {
    console.error('mahou : cercle : ' + err)
  }
  if (refus) event.cancel()
})

const argoMahouBossProche = joueur => {
  let r = ARGO_MAHOU_PORTEE_BOSS
  let liste = joueur.level.getEntitiesOfClass(ArgoMahouVivant, joueur.boundingBox.inflate(r, r, r))
  for (let i = 0; i < liste.size(); i++) {
    let e = liste.get(i)
    if (argoMahouEstBoss(e)) return true
    if (ARGO_MAHOU_SPECIAUX.test(String(e.type))) {
      let maitre = null
      try { maitre = e.getOwnerUUID ? e.getOwnerUUID() : null } catch (err) { maitre = null }
      if (!maitre) return true
    }
  }
  return false
}

// Replica en combat de boss : une seule recharge jusqu'à la fin du combat (reposée quand il en reste moins d'une
// seconde) et un message la première fois. Avant le 2026-12-09, une recharge de 1,5 s reposée toutes les demi-secondes :
// la barre repartait sans cesse, sans rien qui dise pourquoi (retour de l'hôte).
let argoMahouReplicaFin = {}   // uuid -> tick de fin de la recharge posée
let argoMahouReplicaObjet = null
const argoMahouReplica = j => {
  let cle = String(j.uuid)
  let t = Number(j.level.getLevelData().getGameTime())
  let posee = argoMahouReplicaFin[cle] || 0
  if (posee - t > 20) return
  let fin = Math.max(typeof argoSCCombat !== 'undefined' ? (argoSCCombat[cle] || 0) : 0,
    typeof argoSCSpecial !== 'undefined' ? (argoSCSpecial[cle] || 0) : 0)
  let duree = Math.max(60, fin - t + 20)
  if (argoMahouReplicaObjet === null) argoMahouReplicaObjet = Item.of('mahoutsukai:replica').getItem()
  j.getCooldowns().addCooldown(argoMahouReplicaObjet, duree)
  argoMahouReplicaFin[cle] = t + duree
  if (posee >= t - 100) return
  let inv = j.getInventory()
  for (let i = 0; i < inv.getContainerSize(); i++) {
    if (String(inv.getItem(i).id) !== 'mahoutsukai:replica') continue
    j.setStatusMessage(Text.gold('Face à un boss, la Replica reste en recharge jusqu\'à la fin du combat.'))
    break
  }
}

// Défenses du mod en combat de boss (point 7) : effets dissipés, Replica en recharge, Rho Aias proche retiré
const argoMahouDefenses = (serveur, j) => {
  try {
    if (typeof argoSCEnCombat !== 'function' || typeof argoSCEnCombatSpecial !== 'function') return
    if (!argoSCEnCombat(j) && !argoSCEnCombatSpecial(j)) return
    let retire = false
    ARGO_MAHOU_DEFENSES.forEach(id => {
      if (j.potionEffects.isActive(id)) {
        j.removeEffect(id)
        retire = true
      }
    })
    argoMahouReplica(j)
    serveur.runCommandSilent('execute at ' + j.username + ' run kill @e[type=mahoutsukai:rho_aias_entity,distance=..' + ARGO_MAHOU_PORTEE_BOSS + ']')
    if (retire) j.setStatusMessage(Text.gold('Face à un boss, cette protection se dissipe.'))
  } catch (err) {
    console.error('mahou : défenses : ' + err)
  }
}

ItemEvents.rightClicked(event => {
  let refus = false
  try {
    if (ARGO_MAHOU_ANTI_BOSS.indexOf(String(event.item.id)) < 0) return
    if (!argoMahouBossProche(event.player)) return
    refus = true
    event.player.setStatusMessage(Text.gold('Un boss est trop proche : ce sort refuse de le toucher.'))
  } catch (err) {
    console.error('mahou : boss : ' + err)
  }
  if (refus) event.cancel()   // hors du try : voir le cercle ci-dessus
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable'), event => {
  try {
    let instance = event.getEffectInstance()
    if (!instance) return
    let effet = String(instance.getEffect().unwrapKey().get().location())
    if (ARGO_MAHOU_EFFETS_BOSS.indexOf(effet) < 0 || !argoMahouEstBoss(event.getEntity())) return
    event.setResult(ArgoMahouEffetResultat.DO_NOT_APPLY)
  } catch (err) {
    console.error('mahou : effet : ' + err)
  }
})

// Casse par le faux joueur du mod : jamais dans un chunk revendiqué (en cas de doute ou d'erreur, refusée)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.level.BlockEvent$BreakEvent'), event => {
  let faux = false
  try {
    faux = event.getPlayer() instanceof ArgoMahouFauxJoueur
  } catch (err) {
    faux = false
  }
  if (!faux) return
  let refuser = true
  try {
    let api = ArgoMahouChunks.api()
    refuser = !api.isManagerLoaded()
      || !!api.getManager().getChunk(new ArgoMahouPosChunk(event.getLevel(), event.getPos()))
  } catch (err) {
    console.error('mahou : casse : ' + err)
  }
  if (refuser) event.setCanceled(true)
})

// --- Dégâts : plafond de l'acte par seconde et par cible

// Auteur et entité directe d'un coup : Rhino ne voit pas DamageSource.getEntity ni getDirectEntity (banc du
// 2026-12-02 : plafond muet) ; KubeJS les donne sous les noms actual et immediate
const argoMahouAuteur = source => {
  let e = null
  try { e = source.actual } catch (err) { e = null }
  if (!e) { try { e = source.getEntity() } catch (err) { e = null } }
  return e || null
}
const argoMahouDirect = source => {
  let e = null
  try { e = source.immediate } catch (err) { e = null }
  if (!e) { try { e = source.getDirectEntity() } catch (err) { e = null } }
  return e || null
}

// Auteur d'un coup d'origine Mahou Tsukai (null sinon)
const argoMahouOrigine = source => {
  let auteur = argoMahouAuteur(source)
  let direct = argoMahouDirect(source)
  if (direct && String(direct.type).indexOf('mahoutsukai:') === 0) return auteur || direct
  if (!auteur || !auteur.isPlayer()) return null
  if (String(auteur.mainHandItem.id).indexOf('mahoutsukai:') === 0) return auteur
  if (String(auteur.offHandItem.id) === 'mahoutsukai:staff_emrys') return auteur
  if (auteur.potionEffects.isActive('mahoutsukai:borrowed_authority')) return auteur
  return null
}

const argoMahouPermis = (auteur, cible, montant) => {
  let plafonds = typeof ARGO_GOLEM_PLAFONDS !== 'undefined' ? ARGO_GOLEM_PLAFONDS : [0, 16, 29, 37, 58, 70, 84]
  let plafond = plafonds[argoMahouActe()]
  let t = argoMahouHorloge(cible.level)
  let cle = String(auteur.uuid) + '|' + String(cible.uuid)
  let f = argoMahouFrappes[cle]
  if (!f || t - f.t >= ARGO_MAHOU_FENETRE || t < f.t) {
    if (!f) argoMahouNombre++
    f = { t: t, somme: 0 }
    argoMahouFrappes[cle] = f
  }
  let permis = Math.max(0, Math.min(montant, plafond - f.somme))
  f.somme += permis
  if (argoMahouNombre > 400) {
    let garde = {}
    let n = 0
    Object.keys(argoMahouFrappes).forEach(k => {
      if (t - argoMahouFrappes[k].t < ARGO_MAHOU_FENETRE) { garde[k] = argoMahouFrappes[k]; n++ }
    })
    argoMahouFrappes = garde
    argoMahouNombre = n
  }
  return permis
}

// Priorité la plus basse : après les bonus du mod (renforcement, Clarent, Morgan...)
NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let montant = event.getAmount()
    if (!(montant > 0)) return
    let auteur = argoMahouOrigine(event.getSource())
    if (!auteur) return
    let permis = argoMahouPermis(auteur, event.getEntity(), montant)
    if (permis < montant) event.setAmount(permis)
  } catch (err) {
    console.error('mahou : dégâts : ' + err)
  }
})

// --- Projection : copies passagères

const argoMahouProjetee = pile => {
  try {
    return !pile.isEmpty() && !!ArgoMahouProjection.getProjected(pile)
  } catch (err) {
    return false
  }
}

const argoMahouDateProjection = pile => {
  let donnees = pile.get(ArgoMahouComposants.CUSTOM_DATA)
  let tag = donnees ? donnees.copyTag() : null
  return tag && tag.contains('argo_projection') ? Number(tag.getLong('argo_projection')) : null
}

const argoMahouDater = (pile, t) => {
  let donnees = pile.get(ArgoMahouComposants.CUSTOM_DATA)
  let tag = donnees ? donnees.copyTag() : new ArgoMahouNbt()
  tag.putLong('argo_projection', t)
  pile['set(net.minecraft.core.component.DataComponentType,java.lang.Object)'](ArgoMahouComposants.CUSTOM_DATA,
    ArgoMahouDonnees.of(tag))
}

const argoMahouProjections = serveur => {
  let t = argoMahouHorloge(serveur.overworld())
  serveur.players.forEach(j => {
    let inv = j.inventory
    let dissipee = false
    for (let i = 0; i < inv.getContainerSize(); i++) {
      let pile = inv.getItem(i)
      if (!argoMahouProjetee(pile)) continue
      let date = argoMahouDateProjection(pile)
      if (date === null) argoMahouDater(pile, t)
      else if (t - date > ARGO_MAHOU_PROJECTION_VIE || t < date) {
        pile.setCount(0)
        dissipee = true
      }
    }
    if (dissipee) j.setStatusMessage(Text.gold('Une projection se dissipe.'))
  })
}

// Ce qui sort de l'établi avec une copie en ingrédient devient une copie, datée comme la plus ancienne
ItemEvents.crafted(event => {
  try {
    let resultat = event.item
    if (!resultat || resultat.isEmpty()) return
    let grille = event.inventory
    let plusAncienne = null
    let trouvee = false
    for (let i = 0; i < grille.getSlots(); i++) {
      let pile = grille.getStackInSlot(i)
      if (!argoMahouProjetee(pile)) continue
      trouvee = true
      let date = argoMahouDateProjection(pile)
      if (date !== null && (plusAncienne === null || date < plusAncienne)) plusAncienne = date
    }
    if (!trouvee) return
    ArgoMahouProjection.setProjected(resultat)
    argoMahouDater(resultat, plusAncienne === null ? argoMahouHorloge(event.server.overworld()) : plusAncienne)
    event.player.setStatusMessage(Text.gold('Une projection ne se répare pas : le résultat se dissipera avec elle.'))
  } catch (err) {
    console.error('mahou : établi : ' + err)
  }
})

// Toutes les deux secondes : liste des sorts si l'acte a changé, copies trop vieilles ; échange de place perdu près
// d'un boss (toutes les demi-secondes)
ServerEvents.tick(event => {
  argoMahouTicks++
  try {
    if (argoMahouTicks % 10 === 0) {
      event.server.players.forEach(j => argoMahouDefenses(event.server, j))
      event.server.players.forEach(j => {
        if (j.potionEffects.isActive('mahoutsukai:selective_displacement') && argoMahouBossProche(j)) {
          j.removeEffect('mahoutsukai:selective_displacement')
          j.setStatusMessage(Text.gold("Un boss est trop proche : l'échange de place se dissipe."))
        }
      })
    }
    if (argoMahouTicks % 40 === 0) {
      argoMahouAppliquer(false)
      argoMahouProjections(event.server)
    }
  } catch (err) {
    console.error('mahou : ' + err)
  }
})
