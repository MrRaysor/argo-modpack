// Golems, compagnons et attaques à distance contre les boss (demande de l'hôte du 2026-12-08, après la Netherite
// Monstrosity : des golems qui encaissent tout et frappent fort, des joueurs à distance sans risque ;
// docs/etudes/equilibrage.md). Contre tout boss (argoEstBoss : #c:bosses et gardiens des planètes, facultatifs compris),
// sauf les boss spéciaux bien plus puissants (Warden, dragons d'Ice and Fire : ARGO_BA_SPECIAUX ; tour 97 de l'hôte) :
//   - dégâts des golems et des compagnons (golems de tous les mods, toute créature à maître, colons, servantes) : -85 % ;
//   - attaques d'un joueur à plus de 6 blocs de la boîte du boss au moment du coup, projectile ou non : -80 %.
// Réduction appliquée avant les plafonds (priorité HIGH ; plafond_joueurs.js et golems_plafond.js agissent à LOWEST).
// Le combat au corps à corps du joueur reste entier : c'est lui qui prend les coups du boss.
// Essai : scripts/essais_banc/zz_essai_boss_allies.js.
// Réserve par seconde des golems et compagnons (2026-12-12, deux golems de witherite de l'hôte qui abattaient Ignis seuls) : le
// Death Beam de Modular Golems (rayon du Harbinger) touche à chaque tick et ignore l'armure ; les flèches de Maledictus
// (maledictio_sagitta) passent l'invulnérabilité de coup et la réserve de dégâts de Cataclysm. -85 % par coup ne retenait rien :
// copie du monde de l'hôte, ses deux golems (attaque 77) retiraient 2,2 PV/s à Ignis, quand le meilleur joueur en retire 3,4
// (873 en 256 s, borné par la réserve de Cataclysm). Désormais, la vie que les golems et compagnons retirent ensemble à un boss en
// une seconde ne dépasse pas 15 % de ce que retire le meilleur joueur : vie max du boss x 0,15 / 256 (règle des 256 s ; Ignis
// 0,5 PV/s), mesurée après armure (LivingDamageEvent.Pre), quels que soient la cadence, l'armure ignorée ou le mod.
// Essai : scripts/essais_banc/zz_essai_golems_boss.js.
// Boss spéciaux (décision de l'hôte du 2026-12-18 : « Oui, tu peux les limiter ») : la réserve vaut aussi contre le Warden et les
// dragons sauvages d'Ice and Fire (sans maître), les -85 % par coup restant hors d'eux (tour 97). Au banc, copie du monde de l'hôte :
// avant, le Warden de niveau 50 tombait en 51 s et un dragon de feu sauvage renforcé en ~70 s sous ses golems de Sculk ; après, ses
// deux meilleurs golems retirent 0,45 PV/s chacun au Warden (réserve 1,03), 0,15 au dragon (0,93), coups entiers (pas de -85 %).
// Dragons apprivoisés : hors de la règle (ni cible ni dégâts entre eux et les alliés, dragons_allies.js). Essai : zz_essai_golems_sculk.js.
// Réserve commune à tous les alliés (2026-12-18, choix de l'agent) : comptée par allié, elle laissait les 24 golems de Sculk de l'hôte
// retirer ensemble 1,5 PV/s au Warden (22 % du meilleur joueur, 6,8) et, en théorie, 24 fois la réserve. Une seule réserve par boss.
// Dragon de l'End (2026-12-09, « sauf Warden et dragons » de l'hôte) : boss volant, qu'on ne touche à moins de 6 blocs que
// posé sur le portail ; le reste du combat se mène à l'arc, comme le veut le jeu (cristaux à abattre, corps qui ne prend
// qu'un quart des coups). Hors de la règle de distance ; golems et compagnons gardent la leur.
const ARGO_BA_VOLANTS = /^minecraft:ender_dragon$/
const ARGO_BA_ALLIES = 0.15
const ARGO_BA_DISTANCE = 0.20
const ARGO_BA_PORTEE = 6
const ARGO_BA_SPECIAUX = /^(minecraft:warden|iceandfire:(fire|ice|lightning)_dragon)$/
// Boss spécial sauvage : Warden, ou dragon d'Ice and Fire sans maître
const argoBASpecialSauvage = e => {
  if (!e || e.isPlayer() || !ARGO_BA_SPECIAUX.test(String(e.type))) return false
  try { if (e.getOwnerUUID && e.getOwnerUUID()) return false } catch (err) { /* sans maître */ }
  return true
}
// Rejetons de Shub-Niggurath (familier d'Occultism, chantier F) : créatures sans maître (PathfinderMob) qui attaquent et
// explosent pour le maître du familier : comptés comme compagnons
const ARGO_BA_MODS = /^(modulargolems|golemoverhaul|minecolonies|touhou_little_maid):|^occultism:shub_niggurath_spawn$/
const ArgoBAGolem = Java.loadClass('net.minecraft.world.entity.animal.AbstractGolem')
const ARGO_BA_FENETRE = 20   // ticks de la réserve des alliés
const ARGO_BA_DUREE = 256    // secondes pour tuer un boss seul au mieux équipé (docs/etudes/equilibrage.md, « Boss »)
let argoBAReserves = {}      // boss -> { t, somme }, commune à tous les alliés
let argoBANombre = 0
const ArgoBAPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')

// Golem ou compagnon : créature non joueur d'un mod de golems, de colons ou de servantes, golem du jeu, ou créature à maître
const argoBAEstAllie = e => {
  if (!e || e.isPlayer() || !e.isLiving()) return false
  if (ARGO_BA_MODS.test(String(e.type))) return true
  if (e instanceof ArgoBAGolem) return true
  try { if (e.getOwnerUUID && e.getOwnerUUID()) return true } catch (err) { /* sans maître */ }
  try { if (e.getOwner && e.getOwner()) return true } catch (err) { /* sans maître */ }
  return false
}

// Distance entre la boîte du joueur et celle du boss (0 si elles se touchent)
const argoBADistance = (joueur, boss) => {
  let a = joueur.getBoundingBox()
  let b = boss.getBoundingBox()
  let dx = Math.max(0, Number(b.minX) - Number(a.maxX), Number(a.minX) - Number(b.maxX))
  let dy = Math.max(0, Number(b.minY) - Number(a.maxY), Number(a.minY) - Number(b.maxY))
  let dz = Math.max(0, Number(b.minZ) - Number(a.maxZ), Number(a.minZ) - Number(b.maxZ))
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

// Part des dégâts gardée pour ce coup porté à un boss (1 : rien ne change)
const argoBAPart = (boss, source) => {
  if (boss.isPlayer() || typeof argoEstBoss !== 'function' || !argoEstBoss(boss)) return 1
  if (ARGO_BA_SPECIAUX.test(String(boss.type))) return 1
  let auteur = typeof argoBossAuteur === 'function' ? argoBossAuteur(source) : null
  if (!auteur) return 1
  if (auteur.isPlayer()) {
    if (ARGO_BA_VOLANTS.test(String(boss.type))) return 1
    if (String(auteur.level.dimension) !== String(boss.level.dimension)) return ARGO_BA_DISTANCE
    return argoBADistance(auteur, boss) > ARGO_BA_PORTEE ? ARGO_BA_DISTANCE : 1
  }
  return argoBAEstAllie(auteur) ? ARGO_BA_ALLIES : 1
}

// Réserve de dégâts des boss de Cataclysm (2026-12-11, accord de l'hôte pour FieldUtils) : champ privé damageBucket
// de IABoss_monster et LLibrary_Boss_Monster, commun à tous les attaquants (au plus damage_cap d'un coup, rechargé de
// dps_cap par seconde), rempli par le boss AVANT cet événement, du coup entier. Sans retour, un golem ou un tir de loin
// usait toute la réserve pour 15 ou 20 % de dégâts, et les joueurs au contact ne passaient plus. On rend la part retirée
// ici. FieldUtils (Apache Commons Lang, livré avec Minecraft) : getClass et la réflexion de NeoForge sont refusés aux
// scripts. Les coups du tag cataclysm:bypasses_hurt_time n'entrent pas dans la réserve : rien à rendre.
// Essai : scripts/essais_banc/zz_essai_reserve_cataclysm.js.
let ArgoBAReserve = null   // { champ, classes, tag } ; false si indisponible
const argoBAReserveInit = () => {
  if (ArgoBAReserve !== null) return ArgoBAReserve
  try {
    let Cle = Java.loadClass('net.minecraft.tags.TagKey')
    let Registres = Java.loadClass('net.minecraft.core.registries.Registries')
    let Id = Java.loadClass('net.minecraft.resources.ResourceLocation')
    ArgoBAReserve = {
      champ: Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils'),
      flottant: Java.loadClass('java.lang.Float'),
      classes: ['com.github.L_Ender.cataclysm.entity.InternalAnimationMonster.IABossMonsters.IABoss_monster',
        'com.github.L_Ender.cataclysm.entity.AnimationMonster.BossMonsters.LLibrary_Boss_Monster'].map(n => Java.loadClass(n)),
      tag: Cle.create(Registres.DAMAGE_TYPE, Id.parse('cataclysm:bypasses_hurt_time'))
    }
  } catch (err) {
    console.error('boss_allies : réserve de Cataclysm indisponible : ' + err)
    ArgoBAReserve = false
  }
  return ArgoBAReserve
}
const argoBARendre = (boss, source, retire) => {
  let r = argoBAReserveInit()
  if (!r || !(retire > 0) || !r.classes.some(c => boss instanceof c) || source.is(r.tag)) return
  let avant = Number(r.champ.readField(boss, 'damageBucket', true))
  r.champ.writeField(boss, 'damageBucket', r.flottant.valueOf(Math.max(0, avant - retire)), true)
}

// Vie que les golems et compagnons peuvent encore retirer ensemble à ce boss dans sa fenêtre d'une seconde (null : pas un allié)
const argoBAReserveAllie = (boss, source, perte) => {
  let auteur = argoBossAuteur(source)
  if (!auteur || auteur.isPlayer() || !argoBAEstAllie(auteur)) return null
  let reserve = ARGO_BA_ALLIES * Number(boss.getMaxHealth()) / ARGO_BA_DUREE
  let t = Number(boss.level.getLevelData().getGameTime())
  let cle = String(boss.uuid)
  let f = argoBAReserves[cle]
  if (!f || t - f.t >= ARGO_BA_FENETRE || t < f.t) {
    if (!f) argoBANombre++
    f = { t: t, somme: 0 }
    argoBAReserves[cle] = f
  }
  let permis = Math.max(0, Math.min(perte, reserve - f.somme))
  f.somme += permis
  if (argoBANombre > 400) {
    let garde = {}
    argoBANombre = 0
    Object.keys(argoBAReserves).forEach(k => {
      if (t - argoBAReserves[k].t < ARGO_BA_FENETRE) { garde[k] = argoBAReserves[k]; argoBANombre++ }
    })
    argoBAReserves = garde
  }
  return permis
}

NativeEvents.onEvent(ArgoBAPriorite.HIGH,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let montant = event.getAmount()
    if (!(montant > 0)) return
    let part = argoBAPart(event.getEntity(), event.getSource())
    if (part < 1) {
      event.setAmount(montant * part)
      argoBARendre(event.getEntity(), event.getSource(), montant * (1 - part))
    }
  } catch (err) {
    console.error('boss_allies : ' + err)
  }
})

// Réserve des alliés sur la vie retirée (après armure et invulnérabilité de coup), boss spéciaux sauvages compris ; la part retirée
// est rendue à la réserve de Cataclysm (approchée : elle compte avant armure)
// Priorité LOWEST depuis le 2026-12-19 (LOW avant) : un mod qui écoute à LOWEST doublait l'onde sonique d'une faux de sculk après la
// réserve (Ignis : 1,023 au lieu de 0,5115 par coup, 0,56 PV/s au lieu de 0,51) ; à priorité égale, les scripts passent après les mods
NativeEvents.onEvent(ArgoBAPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre'), event => {
  try {
    let boss = event.getEntity()
    let perte = Number(event.getNewDamage())
    if (!(perte > 0) || boss.isPlayer()) return
    // Boss ordinaires et, depuis le 2026-12-18, boss spéciaux sauvages ; dragons apprivoisés exclus
    if (ARGO_BA_SPECIAUX.test(String(boss.type))) {
      if (!argoBASpecialSauvage(boss)) return
    } else if (typeof argoEstBoss !== 'function' || !argoEstBoss(boss)) return
    let source = event.getContainer().getSource()
    // Multiplicateurs de L2DamageTracker encore à venir (filets_l2dt.js, 2026-12-19)
    let apres = typeof argoFLFacteur === 'function' ? Math.max(1, argoFLFacteur(event.getContainer(), 'defenseModifiers')) : 1
    let permis = argoBAReserveAllie(boss, source, perte * apres)
    if (permis === null) return
    permis /= apres
    if (permis >= perte) return
    event.setNewDamage(permis)
    argoBARendre(boss, source, perte - permis)
  } catch (err) {
    console.error('boss_allies (réserve des alliés) : ' + err)
  }
})
