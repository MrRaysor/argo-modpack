// Boss réglés au banc (actes V et VI, 2026-12-09 ; docs/etudes/equilibrage.md, « Boss ») : valeurs dans boss_donnees.js,
// généré par scripts/boss.py depuis progression/boss.json (mesures, raisons, décisions de chaque boss du jeu).
// - Reconnaissance : par type (ARGO_BOSS_REGLAGES), ou boss construit d'une créature ordinaire (ARGO_BOSS_CONSTRUITS :
//   étiquette posée par Stellarity, table de butin d'Ad Astra: More Structures). Un boss construit reçoit l'étiquette
//   argo_boss : boss pour toutes les règles du pack (boss_joueurs.js : vie et butin par joueur ; boss_coups.js : plein coup
//   de l'acte ; soins_combat.js, sauvetages.js, boss_allies.js).
// - Vie : base posée une fois (drapeau dans ses données), vie pleine ; boss_joueurs.js ajoute 100 % de cette base par joueur.
//   Stellarity lit la vie de ses boss dans son réglage (config) : il reçoit la même valeur au démarrage, et la barre de boss
//   de Stellarity suit la vie maximale (barre).
// - Coups : chaque coup dont le boss est l'auteur (projectiles compris) compte `degats` fois ; boss_coups.js borne le haut.
// - Soins du boss : `soins` fois (10 % : même règle que les joueurs en combat de boss) ; boss de Cataclysm : 10 % aussi.
// - L2Hostility : les types réglés sont dans #l2hostility:blacklist ; un boss construit (créature ordinaire, qu'on ne peut
//   exclure par type) perd niveau, traits et modificateurs de L2Hostility dès qu'elle les lui a donnés.
// Essai : scripts/essais_banc/zz_essai_boss_v_vi.js.
const ArgoBRegAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoBRegMob = Java.loadClass('net.minecraft.world.entity.Mob')
const ArgoBRegListeAttributs = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ATTRIBUTE
const ARGO_BREG_DRAPEAU = 'argo_boss_regle'
const ARGO_BREG_CLE = 'argo_boss_cle'
const ARGO_BREG_L2H = 'argo_boss_sans_l2h'
let argoBRegEntres = []
let argoBRegSuivis = {}     // uuid -> boss réglé vivant (barre de Stellarity, L2Hostility des boss construits)
let argoBRegErreurs = {}

const argoBRegErreur = (ou, err) => {
  if (argoBRegErreurs[ou]) return
  argoBRegErreurs[ou] = true
  console.error('boss réglés (' + ou + ') : ' + err)
}

// Clé de réglage d'une créature (type réglé, ou boss construit reconnu), sinon null
const argoBRegCle = e => {
  let id = String(e.type)
  let deja = e.persistentData.getString(ARGO_BREG_CLE)
  if (deja) return deja
  if (ARGO_BOSS_REGLAGES[id]) return id
  for (let i = 0; i < ARGO_BOSS_CONSTRUITS.length; i++) {
    let c = ARGO_BOSS_CONSTRUITS[i]
    if (c.type !== id) continue
    if (c.etiquette && e.tags.contains(c.etiquette)) return c.cle
    if (c.table && e instanceof ArgoBRegMob) {
      let t = e.getLootTable()
      if (t && String(t.location()) === c.table) return c.cle
    }
  }
  return null
}

// Réglage d'un boss réglé (par sa clé gardée dans ses données), sinon null
const argoBRegRegle = e => {
  if (!e || e.isPlayer()) return null
  let cle = e.persistentData.getString(ARGO_BREG_CLE)
  return cle ? (ARGO_BOSS_REGLAGES[cle] || null) : null
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let e = event.getEntity()
    if (!e.isLiving() || e.isPlayer()) return
    let cle = argoBRegCle(e)
    if (!cle || !ARGO_BOSS_REGLAGES[cle]) return
    e.persistentData.putString(ARGO_BREG_CLE, cle)
    if (!ARGO_BOSS_REGLAGES[String(e.type)]) e.addTag('argo_boss')
    argoBRegEntres.push(e)
  } catch (err) {
    argoBRegErreur('entrée', err)
  }
})

// L2Hostility retiré d'un boss construit, une fois qu'elle l'a initialisé : rend vrai quand c'est fait
const argoBRegSansL2H = e => {
  let opt = Java.loadClass('dev.xkmc.l2hostility.init.registrate.LHMiscs').MOB.type().getExisting(e)
  let cap = opt.isPresent() ? opt.get() : null
  if (!cap || !cap.isInitialized()) return false
  let max = Number(e.getMaxHealth())
  let part = max > 0 ? Number(e.getHealth()) / max : 1
  let liste = ArgoBRegListeAttributs.holders().toList()
  for (let i = 0; i < liste.size(); i++) {
    let inst = e.getAttribute(liste.get(i))
    if (!inst) continue
    let mods = inst.getModifiers().toArray()
    for (let k = 0; k < mods.length; k++) {
      let mid = mods[k].id()
      if (String(mid.getNamespace()) === 'l2hostility') inst['removeModifier(net.minecraft.resources.ResourceLocation)'](mid)
    }
  }
  cap.traits.clear()
  cap.lv = 0
  cap.syncToClient(e)
  e.setHealth(Math.max(1, part * Number(e.getMaxHealth())))
  return true
}

ServerEvents.tick(event => {
  // Au tick suivant l'entrée : attributs prêts ; vie de base posée une fois, vie pleine
  while (argoBRegEntres.length > 0) {
    let e = argoBRegEntres.pop()
    try {
      if (e.isRemoved()) continue
      let r = argoBRegRegle(e)
      if (!r) continue
      argoBRegSuivis[String(e.uuid)] = e
      if (e.persistentData.getBoolean(ARGO_BREG_DRAPEAU)) continue
      e.getAttribute(ArgoBRegAttributs.MAX_HEALTH).setBaseValue(r.vie)
      if (r.armure) {
        let a = e.getAttribute(ArgoBRegAttributs.ARMOR)
        if (a) a.setBaseValue(Number(a.getBaseValue()) + r.armure)
      }
      if (r.recul) {
        let k = e.getAttribute(ArgoBRegAttributs.KNOCKBACK_RESISTANCE)
        if (k) k.setBaseValue(r.recul)
      }
      if (e instanceof ArgoBRegMob) {
        e.setPersistenceRequired()
        if (e.getCustomName()) e.setCustomNameVisible(true)
      }
      e.persistentData.putBoolean(ARGO_BREG_DRAPEAU, true)
      e.setHealth(e.getMaxHealth())
    } catch (err) {
      argoBRegErreur('vie', err)
    }
  }
  if (event.server.tickCount % 20 !== 7) return
  Object.keys(argoBRegSuivis).forEach(u => {
    let e = argoBRegSuivis[u]
    try {
      if (!e || e.isRemoved() || !e.isAlive()) {
        delete argoBRegSuivis[u]
        return
      }
      let r = argoBRegRegle(e)
      if (!r) return
      if (!ARGO_BOSS_REGLAGES[String(e.type)]) {
        if (!e.persistentData.getBoolean(ARGO_BREG_L2H) && argoBRegSansL2H(e)) e.persistentData.putBoolean(ARGO_BREG_L2H, true)
        // Boss construit d'une créature peu agressive (Super Lunarian : aucun but de cible au banc, 2026-12-09) : il vise le
        // joueur le plus proche à 24 blocs quand il n'a pas de cible
        if (e instanceof ArgoBRegMob) {
          let cible = e.getTarget()
          if (!cible || !cible.isAlive()) {
            let p = e.level.getNearestPlayer(e, 24)
            if (p && !p.isSpectator() && !p.isCreative()) e.setTarget(p)
            cible = e.getTarget()
          }
          // Frappe de secours (option « frappe ») : le Super Lunarian, armé d'un but d'attaque au contact, n'a jamais frappé
          // au banc (2026-12-09) ; une cible à portée de bras prend son coup du jeu (doHurtTarget : son attaque, multipliée
          // par « degats » et plafonnée par boss_coups.js), une fois toutes les 2 s (à chaque seconde, 7,8 de vie par seconde au
          // banc : plus que les autres gardiens, 2 à 5)
          if (r.frappe && event.server.tickCount % 40 === 7 && cible && cible.isAlive() && e.distanceToSqr(cible.x, cible.y, cible.z) <= 9) {
            e.swing(Java.loadClass('net.minecraft.world.InteractionHand').MAIN_HAND)
            e.doHurtTarget(cible)
          }
        }
      }
      if (r.barre) {
        let max = Math.round(Number(e.getMaxHealth()))
        if (e.persistentData.getInt('argo_boss_barre') !== max) {
          event.server.runCommandSilent('bossbar set ' + r.barre + ' max ' + max)
          e.persistentData.putInt('argo_boss_barre', max)
        }
      }
    } catch (err) {
      argoBRegErreur('suivi', err)
    }
  })
})

// Vie des boss de Stellarity : son propre réglage, lu quand il fait apparaître le boss (barre comprise)
ServerEvents.loaded(event => {
  Object.keys(ARGO_BOSS_REGLAGES).forEach(k => {
    let r = ARGO_BOSS_REGLAGES[k]
    if (!r.config) return
    try {
      event.server.runCommandSilent('scoreboard players set #stellarity.config stellarity.config.' + r.config + ' ' + Math.round(r.vie))
    } catch (err) {
      argoBRegErreur('réglage de Stellarity', err)
    }
  })
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let r = argoBRegRegle(argoBossAuteur(event.getSource()))   // boss_joueurs.js
    if (r && r.degats !== 1) event.setAmount(event.getAmount() * r.degats)
  } catch (err) {
    argoBRegErreur('coups', err)
  }
})

// Boss de Cataclysm (réglés par leur configuration, sans règle ici) : soins à 10 % aussi (2026-12-10, banc : Ignis se
// soignait de 273 en une minute en frappant, autant que les coups du joueur ; Harbinger 122)
const ARGO_BREG_SOINS_CATACLYSM = 0.1

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingHealEvent'), event => {
  try {
    let e = event.getEntity()
    let r = argoBRegRegle(e)
    if (r && r.soins !== 1) event.setAmount(event.getAmount() * r.soins)
    else if (!r && String(e.type).indexOf('cataclysm:') === 0 && typeof argoEstBoss === 'function' && argoEstBoss(e)) {
      event.setAmount(event.getAmount() * ARGO_BREG_SOINS_CATACLYSM)
    }
  } catch (err) {
    argoBRegErreur('soins', err)
  }
})
