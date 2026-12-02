// Arbres de compétences (Pufferfish's Skills, données dans kubejs/data/argo/puffish_skills ; docs/etudes/competences.md).
// L'expérience est donnée ici (`puffish_skills experience add`), pas par les sources du mod : le test d'objet de sa
// source mine_block ne voit pas le toucher de soie parmi d'autres enchantements (banc du 2026-11-28) et ses limites
// anti-ferme ne couvrent pas tout. Règles : l'activité de l'arbre rapporte, jamais une machine ni une action répétée
// sans risque (plafonds par fenêtre glissante, et par chunk pour les créatures tuées) ; joueur en survie seulement.
const ArgoCompRegistres = Java.loadClass('net.minecraft.core.registries.Registries')
const ArgoCompCle = Java.loadClass('net.minecraft.resources.ResourceKey')
const ArgoCompId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoCompJoueur = Java.loadClass('net.minecraft.world.entity.player.Player')
const ArgoCompProjectile = Java.loadClass('net.minecraft.world.entity.projectile.Projectile')
const ArgoCompProprio = Java.loadClass('net.minecraft.world.entity.OwnableEntity')
const ArgoCompCulture = Java.loadClass('net.minecraft.world.level.block.CropBlock')
const ArgoCompVerrue = Java.loadClass('net.minecraft.world.level.block.NetherWartBlock')
// Culture mûre : cultures (CropBlock, dont celles de Mystical Agriculture et de Farmer's Delight) et verrue du Nether
const argoCompMure = (bloc, etat) => (bloc instanceof ArgoCompCulture && bloc.isMaxAge(etat))
  || (bloc instanceof ArgoCompVerrue && etat.getValue(ArgoCompVerrue.AGE) >= 3)
const argoCompCultureBloc = bloc => bloc instanceof ArgoCompCulture || bloc instanceof ArgoCompVerrue
const ArgoCompComposants = Java.loadClass('net.minecraft.core.component.DataComponents')
const ArgoCompPos = Java.loadClass('net.minecraft.core.BlockPos')
let argoCompSoie = null  // Holder du toucher de soie, résolu au premier usage (registres du serveur)

// --- Outils communs ---
const argoCompJoueurValide = j => !!j && j instanceof ArgoCompJoueur && !j.isCreative() && !j.isSpectator()
// Plafond de niveau par acte (refonte du 2026-12-02, docs/etudes/competences.md) : 25 niveaux par acte ouvert comptent
// pleinement ; au-delà, l'expérience ne vient plus qu'une fois sur dix, pour qu'on n'amasse pas d'avance des points
// que le palier suivant, encore fermé, ne permet pas de dépenser
const ArgoCompSkills = Java.loadClass('net.puffish.skillsmod.api.SkillsAPI')
const ARGO_COMP_NIVEAUX_PAR_ACTE = 25
const argoCompActe = joueur => {
  let n = 1
  for (let k = 2; k <= 6; k++) if (joueur.stages.has('argo_acte' + k)) n = k
  return n
}
const argoCompNiveau = (joueur, arbre) => {
  try {
    let c = ArgoCompSkills.getCategory(ArgoCompId.parse('argo:' + arbre))
    if (!c.isPresent()) return 0
    let e = c.get().getExperience()
    return e.isPresent() ? e.get().getLevel(joueur) : 0
  } catch (err) {
    return 0
  }
}
const argoCompAjouter = (serveur, joueur, arbre, xp) => {
  if (xp < 1) return
  if (argoCompNiveau(joueur, arbre) >= ARGO_COMP_NIVEAUX_PAR_ACTE * argoCompActe(joueur) && Math.random() >= 0.1) return
  serveur.runCommandSilent('puffish_skills experience add ' + joueur.username + ' argo:' + arbre + ' ' + Math.round(xp))
}
// Fenêtre glissante : vrai si xp tient sous max sur les dernières `secondes` pour cette clé (mémoire du serveur)
const argoCompFenetres = {}
const argoCompPermis = (cle, xp, max, secondes) => {
  let t = Date.now()
  let f = (argoCompFenetres[cle] || []).filter(e => t - e[0] < secondes * 1000)
  let somme = f.reduce((a, e) => a + e[1], 0)
  if (somme + xp > max) { argoCompFenetres[cle] = f; return false }
  f.push([t, xp])
  argoCompFenetres[cle] = f
  return true
}
// Source de dégâts : KubeJS l'enveloppe, getEntity() n'y répond pas (auteur null au banc du 2026-11-29) ; ses
// propriétés actual (auteur), immediate (entité directe) et type (identifiant de message : player, arrow,
// indirectMagic...) le font. Méthodes du jeu en repli.
const argoCompAuteur = source => {
  let e = null
  try { e = source.actual } catch (err) { e = null }
  if (!e) { try { e = source.getEntity() } catch (err) { e = null } }
  return e || null
}
const argoCompDirect = source => {
  let e = null
  try { e = source.immediate } catch (err) { e = null }
  if (!e) { try { e = source.getDirectEntity() } catch (err) { e = null } }
  return e || null
}
const argoCompMemeEntite = (a, b) => !!a && !!b && String(a.uuid) === String(b.uuid)
const argoCompTypeDegats = source => {
  let t = ''
  try { t = String(source.typeHolder().unwrapKey().get().location()) } catch (err) { t = '' }
  if (!t) { try { t = String(source.type) } catch (err) { t = '' } }
  return t
}
const argoCompMagique = t => t.startsWith('ars_nouveau') || t === 'minecraft:magic' || t === 'minecraft:indirect_magic'
  || t === 'magic' || t === 'indirectMagic' || t.indexOf('spell') >= 0
// Valeur d'une créature tuée : un quart de sa vie maximale, entre 1 et 25
const argoCompValeurCreature = c => Math.max(1, Math.min(25, Math.round(c.maxHealth / 4)))

// --- Créatures tuées : combat rapproché, tir, magie, dressage (compagnons) ---
EntityEvents.death(event => {
  let victime = event.entity
  if (!victime || victime.isPlayer()) return
  let source = event.source
  let auteur = argoCompAuteur(source)
  let direct = argoCompDirect(source)
  let serveur = event.server
  let xp = argoCompValeurCreature(victime)
  let chunk = Math.floor(victime.x / 16) + ',' + Math.floor(victime.z / 16)
  if (argoCompJoueurValide(auteur)) {
    let type = argoCompTypeDegats(source)
    let arbre = null
    if (argoCompMagique(type) || (!!direct && String(direct.type).startsWith('ars_nouveau:'))) arbre = 'magie'
    else if (argoCompMemeEntite(direct, auteur)) arbre = 'combat'
    else if (!!direct && direct instanceof ArgoCompProjectile) arbre = 'tir'
    if (!arbre) return
    if (!argoCompPermis(auteur.username + '|' + arbre + '|' + chunk, xp, 60, 600)) return
    argoCompAjouter(serveur, auteur, arbre, xp)
  } else if (!!auteur && auteur instanceof ArgoCompProprio) {
    let maitre = auteur.getOwner()
    if (!argoCompJoueurValide(maitre)) return
    if (!argoCompPermis(maitre.username + '|dressage|' + chunk, xp, 60, 600)) return
    argoCompAjouter(serveur, maitre, 'dressage', xp)
  }
})

// --- Défense : dégâts subis d'une créature (pas des chutes, du feu...) ---
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post'), event => {
  try {
    let joueur = event.entity
    if (!argoCompJoueurValide(joueur)) return
    let auteur = argoCompAuteur(event.source)
    if (!auteur || auteur instanceof ArgoCompJoueur || !auteur.isLiving()) return
    let xp = Math.round(event.getNewDamage())
    if (xp < 1) return
    if (!argoCompPermis(joueur.username + '|defense|' + String(auteur.uuid), xp, 10, 300)) return
    if (!argoCompPermis(joueur.username + '|defense', xp, 80, 600)) return
    argoCompAjouter(joueur.server, joueur, 'defense', xp)
  } catch (err) {
    console.error('compétences (défense) : ' + err)
  }
})

// --- Magie : sorts lancés (Ars Nouveau), selon leur coût en mana ---
NativeEvents.onEvent(Java.loadClass('com.hollingsworth.arsnouveau.api.event.SpellCastEvent'), event => {
  try {
    let joueur = event.entity
    if (!argoCompJoueurValide(joueur)) return
    let xp = Math.max(1, Math.round(event.spell.getCost() / 20))
    if (!argoCompPermis(joueur.username + '|magie|sorts', xp, 60, 600)) return
    argoCompAjouter(joueur.server, joueur, 'magie', xp)
  } catch (err) {
    console.error('compétences (sorts) : ' + err)
  }
})

// --- Blocs cassés : minage (minerais), agriculture (cultures mûres) ---
BlockEvents.broken(event => {
  let joueur = event.player
  if (!argoCompJoueurValide(joueur)) return
  let etat = event.block.blockState
  let bloc = etat.getBlock()
  if (argoCompCultureBloc(bloc)) {
    if (!argoCompMure(bloc, etat)) return
    if (!argoCompPermis(joueur.username + '|agriculture', 1, 120, 600)) return
    argoCompAjouter(event.server, joueur, 'agriculture', 1)
    return
  }
  if (!event.block.hasTag('c:ores')) return
  let outil = joueur.mainHandItem
  if (etat.requiresCorrectToolForDrops() && !outil.isCorrectToolForDrops(etat)) return
  if (!argoCompSoie) {
    argoCompSoie = event.server.registryAccess().registryOrThrow(ArgoCompRegistres.ENCHANTMENT)
      .getHolderOrThrow(ArgoCompCle.create(ArgoCompRegistres.ENCHANTMENT, ArgoCompId.parse('minecraft:silk_touch')))
  }
  if (outil.getEnchantmentLevel(argoCompSoie) > 0) return
  // 1 par minerai, 80 par 10 min : FTB Ultimine casse un filon entier d'un coup (692 en 40 min au serveur de l'hôte)
  if (!argoCompPermis(joueur.username + '|minage', 1, 80, 600)) return
  argoCompAjouter(event.server, joueur, 'minage', 1)
})

// --- Élevage : naissances obtenues par le joueur ---
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.BabyEntitySpawnEvent'), event => {
  try {
    let joueur = event.getCausedByPlayer()
    if (!argoCompJoueurValide(joueur)) return
    if (!argoCompPermis(joueur.username + '|elevage', 5, 60, 600)) return
    argoCompAjouter(joueur.server, joueur, 'elevage', 5)
  } catch (err) {
    console.error('compétences (élevage) : ' + err)
  }
})

// --- Dressage : apprivoisements ---
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.AnimalTameEvent'), event => {
  try {
    let joueur = event.getTamer()
    if (!argoCompJoueurValide(joueur)) return
    if (!argoCompPermis(joueur.username + '|dressage|apprivoiser', 20, 80, 600)) return
    argoCompAjouter(joueur.server, joueur, 'dressage', 20)
  } catch (err) {
    console.error('compétences (dressage) : ' + err)
  }
})

// --- Fabrication : cuisine (nourriture), ingénierie (objets des mods de tech, première fabrication en prime) ---
const ARGO_COMP_TECH = ['mekanism', 'mekanismgenerators', 'create', 'refinedstorage', 'industrialforegoing', 'powah',
  'oritech', 'modulargolems', 'pylons']
const argoCompFabrique = (joueur, pile, serveur, cuit) => {
  if (!argoCompJoueurValide(joueur) || pile.isEmpty()) return
  let nourriture = pile.get(ArgoCompComposants.FOOD)
  if (nourriture) {
    let xp = Math.max(1, Math.round(nourriture.nutrition() * pile.count / 2))
    if (argoCompPermis(joueur.username + '|cuisine', xp, 100, 600)) argoCompAjouter(serveur, joueur, 'cuisine', xp)
    return
  }
  if (cuit) return
  let id = String(pile.id)
  if (ARGO_COMP_TECH.indexOf(id.split(':')[0]) < 0) return
  // Première fabrication d'un objet : 5 (variantes de couleur nombreuses : prime modeste), ensuite 1 ; un seul plafond
  let vus = joueur.persistentData.getCompound('argo_ingenierie')
  let xp = vus.getBoolean(id) ? 1 : 5
  if (!argoCompPermis(joueur.username + '|ingenierie', xp, 40, 600)) return
  if (xp === 5) {
    vus.putBoolean(id, true)
    joueur.persistentData.put('argo_ingenierie', vus)
  }
  argoCompAjouter(serveur, joueur, 'ingenierie', xp)
}
ItemEvents.crafted(event => argoCompFabrique(event.player, event.item, event.server, false))
ItemEvents.smelted(event => argoCompFabrique(event.player, event.item, event.server, true))

// --- Exploration : premier passage dans chaque biome et dans chaque structure (toutes les 5 s) ---
PlayerEvents.tick(event => {
  let joueur = event.player
  if (joueur.tickCount % 100 !== 0 || !argoCompJoueurValide(joueur)) return
  try {
    let niveau = joueur.level
    let pos = new ArgoCompPos(Math.floor(joueur.x), Math.floor(joueur.y), Math.floor(joueur.z))
    let vus = joueur.persistentData.getCompound('argo_exploration')
    let gain = 0
    let biome = 'b|' + String(niveau.getBiome(pos).unwrapKey().get().location())
    if (!vus.getBoolean(biome)) { vus.putBoolean(biome, true); gain += 10 }
    let depart = niveau.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,java.util.function.Predicate)'](pos, h => true)
    if (depart && depart.isValid()) {
      let nom = String(niveau.registryAccess().registryOrThrow(ArgoCompRegistres.STRUCTURE).getKey(depart.getStructure()))
      let cle = 's|' + nom + '|' + depart.getChunkPos().x + ',' + depart.getChunkPos().z
      if (!vus.getBoolean(cle)) { vus.putBoolean(cle, true); gain += 15 }
    }
    if (gain > 0) {
      joueur.persistentData.put('argo_exploration', vus)
      argoCompAjouter(event.server, joueur, 'exploration', gain)
    }
  } catch (err) {
    console.error('compétences (exploration) : ' + err)
  }
})

// Paliers par acte (choix de l'utilisateur, 2026-11-28) : dans chaque arbre, une compétence « palier_n » qu'aucune
// liaison ne relie au palier précédent ; l'étape de l'acte n la débloque : appel par cles.js quand la clé est tournée,
// et à chaque connexion (retardataires, joueurs qui avaient l'étape avant cette règle). Débloquer deux fois est sans
// effet. Pas d'écouteur PlayerEvents.stageAdded : une étape ajoutée hors événement (tâche différée) le fait échouer
// (« You must specify which script type to post event to », banc du 2026-11-28).
// Étape argo_acteN -> compétence palier_N de chaque arbre (un arbre sans ce palier : commande sans effet)
const ARGO_COMP_ARBRES = ['combat', 'tir', 'magie', 'defense', 'exploration', 'minage', 'agriculture', 'elevage',
  'dressage', 'cuisine', 'ingenierie']
const argoCompPaliers = (serveur, joueur) => {
  for (let n = 2; n <= 6; n++) {
    if (!joueur.stages.has('argo_acte' + n)) continue
    ARGO_COMP_ARBRES.forEach(a => serveur.runCommandSilent('puffish_skills skills unlock ' + joueur.username
      + ' argo:' + a + ' palier_' + n))
    console.info('compétences : paliers ' + n + ' ouverts pour ' + joueur.username)
  }
}
PlayerEvents.loggedIn(event => argoCompPaliers(event.server, event.player))

// Parchemin d'oubli (réinitialisation contre un coût, choix du cadrage) : remet à zéro les 11 arbres, points rendus ;
// la remise à zéro reverrouille aussi les compétences « Palier n », rouvertes aussitôt selon les étapes du joueur.
ServerEvents.recipes(event => {
  event.shaped('argo:parchemin_oubli', [' E ', 'PDP', ' P '], {
    E: 'minecraft:echo_shard', D: 'minecraft:diamond', P: 'minecraft:paper'
  }).id('argo:parchemin_oubli')
})
const argoCompOublier = (serveur, joueur) => {
  ARGO_COMP_ARBRES.forEach(a => serveur.runCommandSilent('puffish_skills skills reset ' + joueur.username + ' argo:' + a))
  argoCompPaliers(serveur, joueur)
  console.info('compétences : arbres de ' + joueur.username + ' remis à zéro (parchemin d\'oubli)')
}
// Refonte des arbres (2026-12-02) : une fois par joueur, à sa connexion, arbres remis à zéro et points rendus
// (recomptés sur la nouvelle courbe) ; message pour qu'il sache pourquoi
PlayerEvents.loggedIn(event => {
  let joueur = event.player
  if (joueur.persistentData.getBoolean('argo_competences_v2')) return
  joueur.persistentData.putBoolean('argo_competences_v2', true)
  argoCompOublier(event.server, joueur)
  joueur.tell(Text.gold('Les arbres de compétences ont été refaits : plus grands, plus chers, avec des choix. '
    + 'Vos compétences sont remises à zéro et vos points vous sont rendus, recomptés.'))
})
ItemEvents.rightClicked('argo:parchemin_oubli', event => {
  if (!argoCompJoueurValide(event.player)) return
  argoCompOublier(event.server, event.player)
  event.item.shrink(1)
  event.player.setStatusMessage(Text.gold('Compétences oubliées : vos points vous sont rendus.'))
})

// --- Capacités données par étiquette (récompense « etiquette » de competences/arbres.json) ---
const ArgoCompBloc = Java.loadClass('net.minecraft.world.level.block.Block')
const ArgoCompOsable = Java.loadClass('net.minecraft.world.level.block.BonemealableBlock')
const ArgoCompAnimal = Java.loadClass('net.minecraft.world.entity.animal.Animal')
const ArgoCompTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoCompLootParams = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
const ArgoCompLootJeux = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParamSets')
const ArgoCompLootConstr = Java.loadClass('net.minecraft.world.level.storage.loot.LootParams$Builder')
const ArgoCompVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const argoCompA = (j, etiquette) => !!j && j.tags.contains(etiquette)
// Chances cumulées des capacités à plusieurs niveaux (une étiquette par compétence, paliers I à VI)
// Palier I refait le 2026-12-02 (étiquettes sans chiffre et en _b, _c, _d, _i...) ; paliers II à VI : les autres
const ARGO_COMP_CHANCES = {
  abondance: { argo_main_verte: 0.05, argo_abondance: 0.05, argo_abondance_b: 0.04, argo_abondance_c: 0.06,
    argo_abondance_2r: 0.01, argo_abondance_2a1: 0.005, argo_abondance_2a2: 0.005, argo_abondance_2a4: 0.01,
    argo_abondance_3r: 0.01, argo_abondance_3a1: 0.005, argo_abondance_3a2: 0.005, argo_abondance_3a4: 0.01,
    argo_abondance_4r: 0.01, argo_abondance_4a1: 0.005, argo_abondance_4a2: 0.005, argo_abondance_4a4: 0.01,
    argo_abondance_5r: 0.01, argo_abondance_5a1: 0.005, argo_abondance_5a2: 0.005, argo_abondance_5a4: 0.01,
    argo_abondance_6r: 0.01, argo_abondance_6a1: 0.005, argo_abondance_6a2: 0.005, argo_abondance_6a4: 0.01 },
  fertile: { argo_fertile: 0.15, argo_fertile_b: 0.1, argo_fertile_c: 0.1, argo_fertile_d: 0.15,
    argo_fertile_2b1: 0.04, argo_fertile_2b2: 0.03, argo_fertile_2b3: 0.02, argo_fertile_2b4: 0.01,
    argo_fertile_3b1: 0.04, argo_fertile_3b2: 0.03, argo_fertile_3b3: 0.02, argo_fertile_3b4: 0.01,
    argo_fertile_4b1: 0.04, argo_fertile_4b2: 0.03, argo_fertile_4b3: 0.02, argo_fertile_4b4: 0.01,
    argo_fertile_5b1: 0.04, argo_fertile_5b2: 0.03, argo_fertile_5b3: 0.02, argo_fertile_5b4: 0.01,
    argo_fertile_6b1: 0.04, argo_fertile_6b2: 0.03, argo_fertile_6b3: 0.02, argo_fertile_6b4: 0.01 },
  jumeaux: { argo_jumeaux: 0.06, argo_troupeau: 0.06, argo_troupeau_b: 0.05, argo_troupeau_c: 0.08,
    argo_jumeaux_2r: 0.01, argo_jumeaux_2a2: 0.01, argo_jumeaux_2a3: 0.01, argo_jumeaux_2a4: 0.01,
    argo_jumeaux_3r: 0.01, argo_jumeaux_3a1: 0.01, argo_jumeaux_3a2: 0.01, argo_jumeaux_3a3: 0.01,
    argo_jumeaux_3a4: 0.01, argo_jumeaux_4r: 0.01, argo_jumeaux_4a2: 0.015, argo_jumeaux_4a3: 0.01,
    argo_jumeaux_4a4: 0.015, argo_jumeaux_5r: 0.01, argo_jumeaux_5a1: 0.01, argo_jumeaux_5a2: 0.015,
    argo_jumeaux_5a3: 0.01, argo_jumeaux_5a4: 0.015, argo_jumeaux_6r: 0.01, argo_jumeaux_6a1: 0.01,
    argo_jumeaux_6a2: 0.02, argo_jumeaux_6a3: 0.01, argo_jumeaux_6a4: 0.02 },
  boucher: { argo_boucher: 0.06, argo_boucher_b: 0.05, argo_boucher_c: 0.05, argo_boucher_d: 0.08,
    argo_boucher_2b1: 0.01, argo_boucher_2b2: 0.01, argo_boucher_2b3: 0.01, argo_boucher_2b4: 0.01,
    argo_boucher_3b1: 0.01, argo_boucher_3b2: 0.01, argo_boucher_3b3: 0.01, argo_boucher_3b4: 0.01,
    argo_boucher_4b1: 0.01, argo_boucher_4b2: 0.01, argo_boucher_4b3: 0.01, argo_boucher_4b4: 0.015,
    argo_boucher_5b1: 0.01, argo_boucher_5b2: 0.01, argo_boucher_5b3: 0.01, argo_boucher_5b4: 0.015,
    argo_boucher_6b1: 0.01, argo_boucher_6b2: 0.01, argo_boucher_6b3: 0.01, argo_boucher_6b4: 0.02 },
  portion: { argo_portion_i: 0.05, argo_portion_ib: 0.04, argo_portion_ic: 0.04, argo_portion_id: 0.06,
    argo_portion_2c1: 0.005, argo_portion_2c2: 0.005, argo_portion_2c3: 0.005, argo_portion_2c4: 0.01,
    argo_portion_3c1: 0.005, argo_portion_3c2: 0.005, argo_portion_3c3: 0.005, argo_portion_3c4: 0.01,
    argo_portion_4c1: 0.005, argo_portion_4c2: 0.005, argo_portion_4c3: 0.005, argo_portion_5c1: 0.005,
    argo_portion_5c2: 0.005, argo_portion_5c3: 0.005, argo_portion_5c4: 0.01, argo_portion_6c1: 0.005,
    argo_portion_6c2: 0.005, argo_portion_6c3: 0.005, argo_portion_6c4: 0.01 }
}
const argoCompChance = (j, nom) => {
  let t = ARGO_COMP_CHANCES[nom]
  let s = 0
  if (!j) return 0
  Object.keys(t).forEach(e => { if (argoCompA(j, e)) s += t[e] })
  return s
}

// Agriculture : récolte doublée (nouveau tirage de la table du bloc), replantation
BlockEvents.broken(event => {
  let joueur = event.player
  if (!argoCompJoueurValide(joueur)) return
  let etat = event.block.blockState
  let bloc = etat.getBlock()
  if (!argoCompMure(bloc, etat)) return
  let niveau = event.level
  let pos = event.block.pos
  let chance = argoCompChance(joueur, 'abondance')
  if (chance > 0 && Math.random() < chance) {
    ArgoCompBloc.getDrops(etat, niveau, pos, null, joueur, joueur.mainHandItem)
      .forEach(pile => ArgoCompBloc.popResource(niveau, pos, pile))
  }
  if (argoCompA(joueur, 'argo_semeur')) {
    let graine = bloc.getCloneItemStack(niveau, pos, etat)
    event.server.scheduleInTicks(1, () => {
      if (!niveau.getBlockState(pos).isAir()) return
      let fente = joueur.inventory.findSlotMatchingItem(graine)
      if (fente < 0) return
      joueur.inventory.removeItem(fente, 1)
      niveau.setBlock(pos, bloc.defaultBlockState(), 3)
    })
  }
})

// Agriculture : poudre d'os, 25 % de chances d'un second effet (sans poudre en plus)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.BonemealEvent'), event => {
  try {
    let joueur = event.getPlayer()
    let chanceOs = argoCompChance(joueur, 'fertile')
    if (chanceOs <= 0 || Math.random() >= chanceOs) return
    let niveau = event.getLevel()
    let pos = event.getPos()
    niveau.server.scheduleInTicks(1, () => {
      let etat = niveau.getBlockState(pos)
      let bloc = etat.getBlock()
      if (bloc instanceof ArgoCompOsable && bloc.isValidBonemealTarget(niveau, pos, etat)) {
        bloc.performBonemeal(niveau, niveau.random, pos, etat)
      }
    })
  } catch (err) {
    console.error('compétences (poudre d\'os) : ' + err)
  }
})

// Élevage : jumeaux, croissance plus rapide
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.BabyEntitySpawnEvent'), event => {
  try {
    let joueur = event.getCausedByPlayer()
    let petit = event.getChild()
    if (!petit || !argoCompJoueurValide(joueur)) return
    // Le petit n'est pas encore placé (le jeu le met ensuite à la place du parent et remet son âge) : le jumeau prend
    // la place du parent, et l'âge se règle au tick suivant
    let parent = event.getParentA()
    let petits = [petit]
    let chance = argoCompChance(joueur, 'jumeaux')
    if (chance > 0 && Math.random() < chance) {
      let jumeau = ArgoCompTypes.get(ArgoCompId.parse(String(petit.type))).create(parent.level)
      if (jumeau) {
        jumeau.setBaby(true)
        jumeau.setPosition(parent.x, parent.y, parent.z)
        parent.level.addFreshEntity(jumeau)
        petits.push(jumeau)
      }
    }
    let facteur = argoCompA(joueur, 'argo_croissance_3') ? 0.25 : argoCompA(joueur, 'argo_croissance_2') ? 0.5
      : argoCompA(joueur, 'argo_croissance') ? 0.75 : 1
    if (facteur < 1) {
      joueur.server.scheduleInTicks(1, () => petits.forEach(p => { if (p.isBaby()) p.setAge(Math.round(p.getAge() * facteur)) }))
    }
  } catch (err) {
    console.error('compétences (naissance) : ' + err)
  }
})

// Élevage : boucher, 10 % de chances d'un second tirage du butin d'un animal tué
EntityEvents.death(event => {
  let victime = event.entity
  if (!(victime instanceof ArgoCompAnimal)) return
  let joueur = argoCompAuteur(event.source)
  let chanceB = argoCompChance(joueur, 'boucher')
  if (!argoCompJoueurValide(joueur) || chanceB <= 0 || Math.random() >= chanceB) return
  let niveau = victime.level
  let table = niveau.server.reloadableRegistries().getLootTable(victime.getLootTable())
  let params = new ArgoCompLootConstr(niveau)
    .withParameter(ArgoCompLootParams.THIS_ENTITY, victime)
    .withParameter(ArgoCompLootParams.ORIGIN, new ArgoCompVec(victime.x, victime.y, victime.z))
    .withParameter(ArgoCompLootParams.DAMAGE_SOURCE, event.source)
    .withOptionalParameter(ArgoCompLootParams.ATTACKING_ENTITY, joueur)
    .withOptionalParameter(ArgoCompLootParams.DIRECT_ATTACKING_ENTITY, argoCompDirect(event.source))
    .withParameter(ArgoCompLootParams.LAST_DAMAGE_PLAYER, joueur)
    .create(ArgoCompLootJeux.ENTITY)
  table.getRandomItems(params).forEach(pile => victime['spawnAtLocation(net.minecraft.world.item.ItemStack)'](pile))
})

// --- Capacités des paliers III à VI (docs/etudes/competences.md) ---
const ArgoCompTige = Java.loadClass('net.minecraft.world.level.block.StemBlock')
const ArgoCompBaies = Java.loadClass('net.minecraft.world.level.block.SweetBerryBushBlock')
const ArgoCompMouton = Java.loadClass('net.minecraft.world.entity.animal.Sheep')
const ArgoCompCisailles = Java.loadClass('net.minecraft.world.item.ShearsItem')
const ArgoCompTagsDegats = Java.loadClass('net.minecraft.tags.DamageTypeTags')
const argoCompHasard = n => Math.floor(Math.random() * (2 * n + 1)) - n
// Heure du monde en ticks, qui survit aux redémarrages (getGameTime n'est pas exposé par KubeJS sur le niveau)
const argoCompHorloge = niveau => {
  try {
    return Number(niveau.getLevelData().getGameTime())
  } catch (err) {
    return Number(niveau.gameTime)
  }
}
// Listes Java (joueurs, entités) parcourues par forEach : pas de find ni de filter de JavaScript sur elles
const argoCompChoisir = (liste, test) => {
  let r = []
  liste.forEach(x => { if (test(x)) r.push(x) })
  return r
}

// Agriculture : rosée. Des ticks aléatoires en plus, tirés comme ceux du jeu (environ un bloc sur 50 par seconde) :
// les cultures à 3 blocs poussent à peu près deux fois plus vite ; rosée 2 : 5 blocs, tirages plus nombreux
PlayerEvents.tick(event => {
  let joueur = event.player
  if (joueur.tickCount % 20 !== 7) return
  let grande = argoCompA(joueur, 'argo_rosee_2')
  if (!grande && !argoCompA(joueur, 'argo_rosee')) return
  if (!argoCompJoueurValide(joueur)) return
  try {
    let niveau = joueur.level
    let rayon = grande ? 5 : 3
    let x0 = Math.floor(joueur.x), y0 = Math.floor(joueur.y), z0 = Math.floor(joueur.z)
    for (let i = 0; i < (grande ? 9 : 3); i++) {
      let pos = new ArgoCompPos(x0 + argoCompHasard(rayon), y0 + argoCompHasard(1), z0 + argoCompHasard(rayon))
      let etat = niveau.getBlockState(pos)
      let bloc = etat.getBlock()
      if ((argoCompCultureBloc(bloc) || bloc instanceof ArgoCompTige || bloc instanceof ArgoCompBaies)
        && etat.isRandomlyTicking()) etat.randomTick(niveau, pos, niveau.random)
    }
  } catch (err) {
    console.error('compétences (rosée) : ' + err)
  }
})

// Élevage : tondeur, une laine de plus par tonte (tondeur 2 : encore une)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$EntityInteract'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let joueur = event.getEntity()
    let cible = event.getTarget()
    let n = (argoCompA(joueur, 'argo_tondeur') ? 1 : 0) + (argoCompA(joueur, 'argo_tondeur_2') ? 1 : 0)
    if (n <= 0 || !(cible instanceof ArgoCompMouton) || !(event.getItemStack().getItem() instanceof ArgoCompCisailles)) return
    if (!argoCompJoueurValide(joueur) || !cible.readyForShearing()) return
    joueur.server.scheduleInTicks(1, () => argoCompTonte(cible, n))
  } catch (err) {
    console.error('compétences (tonte) : ' + err)
  }
})
const argoCompTonte = (mouton, n) => {
  if (!mouton.isAlive() || !mouton.isSheared()) return
  mouton['spawnAtLocation(net.minecraft.world.item.ItemStack)'](Item.of('minecraft:' + mouton.getColor().getName() + '_wool', n))
}

// Dressage : soin de la meute, vos compagnons à moins de 16 blocs regagnent 1 point de vie toutes les 5 s
const argoCompMeute = joueur => argoCompChoisir(joueur.level.getEntitiesWithin(joueur.boundingBox.inflate(16)), e =>
  e instanceof ArgoCompProprio && !!e.getOwnerUUID() && String(e.getOwnerUUID()) === String(joueur.uuid) && e.isAlive())
PlayerEvents.tick(event => {
  let joueur = event.player
  if (joueur.tickCount % 100 !== 13 || !argoCompA(joueur, 'argo_soin_meute') || !argoCompJoueurValide(joueur)) return
  try {
    argoCompMeute(joueur).forEach(e => { if (e.getHealth() < e.getMaxHealth()) e.heal(1) })
  } catch (err) {
    console.error('compétences (soin de la meute) : ' + err)
  }
})

// Dressage : fidèle, un coup fatal laisse le compagnon en vie (un quart de sa vie, régénération), une fois toutes les
// 10 min par compagnon ; pas contre /kill ni le vide
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  try {
    let e = event.getEntity()
    if (!(e instanceof ArgoCompProprio) || e.level.isClientSide()) return
    let maitre = e.getOwner()
    if (!maitre || !argoCompA(maitre, 'argo_fidele')) return
    if (event.getSource().is(ArgoCompTagsDegats.BYPASSES_INVULNERABILITY)) return
    let maintenant = argoCompHorloge(e.level)
    let dernier = e.persistentData.getLong('argo_fidele')
    if (dernier > 0 && maintenant - dernier < 12000) return
    event.setCanceled(true)
    e.setHealth(Math.max(1, e.getMaxHealth() / 4))
    e.persistentData.putLong('argo_fidele', maintenant)
    e.potionEffects.add('minecraft:regeneration', 100, 1)
    maitre.setStatusMessage(Text.gold('Votre compagnon tient bon !'))
  } catch (err) {
    console.error('compétences (fidèle) : ' + err)
  }
})

// Défense : dernier rempart, sous 30 % de vie, Résistance II et 4 cœurs d'absorption pendant 6 s (toutes les 90 s)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post'), event => {
  try {
    let j = event.entity
    if (!(j instanceof ArgoCompJoueur) || !argoCompA(j, 'argo_rempart') || !argoCompJoueurValide(j)) return
    if (j.getHealth() <= 0 || j.getHealth() >= j.getMaxHealth() * 0.3) return
    let maintenant = argoCompHorloge(j.level)
    let dernier = j.persistentData.getLong('argo_rempart')
    if (dernier > 0 && maintenant - dernier < 1800) return
    j.persistentData.putLong('argo_rempart', maintenant)
    j.potionEffects.add('minecraft:resistance', 120, 1)
    j.potionEffects.add('minecraft:absorption', 120, 1)
    j.setStatusMessage(Text.gold('Dernier rempart !'))
  } catch (err) {
    console.error('compétences (dernier rempart) : ' + err)
  }
})

// Cuisine : portions, à la cuisson prise à la main (four, fumoir...) : chance d'une portion de plus par plat.
// La fabrication est exclue : des recettes réversibles (bloc et fioles de miel, bloc d'algues séchées) la
// multiplieraient sans fin ; un four vidé par un entonnoir ne compte pas (pas de joueur).
const argoCompPortions = (joueur, pile) => {
  let chance = argoCompChance(joueur, 'portion')
  if (chance <= 0 || !argoCompJoueurValide(joueur) || pile.isEmpty() || !pile.get(ArgoCompComposants.FOOD)) return 0
  let n = 0
  for (let i = 0; i < pile.count; i++) if (Math.random() < chance) n++
  if (n > 0) joueur.give(pile.copyWithCount(n))
  return n
}
ItemEvents.smelted(event => argoCompPortions(event.player, event.item))

// Cuisine : repas en commun, un coéquipier qui mange à moins de 8 blocs d'un cuisinier gagne un quart de la
// nourriture en plus (même rapport de saturation que le plat)
const argoCompRepasCommun = (mangeur, pile, joueurs) => {
  if (!argoCompJoueurValide(mangeur)) return 0
  let aliment = pile.get(ArgoCompComposants.FOOD)
  if (!aliment || aliment.nutrition() <= 0) return 0
  let cuisiniers = argoCompChoisir(joueurs || mangeur.server.players, p => !argoCompMemeEntite(p, mangeur)
    && argoCompA(p, 'argo_repas_commun') && p.level === mangeur.level && p.distanceToEntity(mangeur) <= 8)
  if (cuisiniers.length === 0) return 0
  let bonus = Math.max(1, Math.round(aliment.nutrition() / 4))
  mangeur.foodData.eat(bonus, aliment.saturation() / (2 * aliment.nutrition()))
  return bonus
}
ItemEvents.foodEaten(event => argoCompRepasCommun(event.player, event.item))
