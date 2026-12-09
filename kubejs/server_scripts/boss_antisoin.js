// Anti-soin sur les boss (décision de l'hôte du 2026-12-09, tour 103 : Ignis se soignait sous Curse ; « je veux que les
// boss puissent en subir les effets et ne plus se soigner du tout, hors effets très spéciaux comme un revive » ; Curse
// jamais posé d'office : aux joueurs de l'infliger : enchantement Cursed Blade, potions et flèches de Curse, ou lien de
// Mahou Tsukai qui partage les effets du joueur avec le boss lié, une potion de Curse bue suffisant alors).
// Curse (l2complements:curse, code lu : MagicEventHandler.onHeal) annule tout soin qui passe par l'événement de soin.
// 1. Un boss (argoEstBoss, et les boss spéciaux de soins_combat.js : Warden, dragons sauvages) accepte Curse quand on le lui
//    inflige, même si son mod refuse les effets (Cataclysm : étiquette cataclysm:effective_for_bosses) : MobEffectEvent.
//    Applicable passé à APPLY pour cet effet seulement.
// 2. Boss que leur code rend insensible à tout effet (banc : dragon de l'End, The Obliterator, Cloud Golem, Possessed
//    Paladin de Legendary Monsters) : un coup de Cursed Blade, une flèche ou une potion jetable de Curse d'un joueur le
//    maudit quand même, pour la même durée (malédiction tenue ici). Le lien de Mahou Tsukai passe par l'effet : sans prise
//    sur ces boss-là.
// 3. Boss maudit : soin de l'événement annulé ; vie posée directement (cristaux du dragon...) : sa part de vie ne remonte
//    pas, relevée à chaque tick. Une remontée d'au moins 40 % de la vie max d'un coup reste permise (renaissance,
//    changement de phase) et s'écrit au journal.
// Essai : scripts/essais_banc/zz_essai_boss_antisoin.js.
const ARGO_AS_EFFET = 'l2complements:curse'
const ARGO_AS_LAME = 'l2complements:cursed_blade'
const ARGO_AS_SAUT = 0.4
const ArgoASPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoASApplicable = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable')
const ArgoASResultat = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable$Result')
const ArgoASAjoute = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Added')
const ArgoASComposants = Java.loadClass('net.minecraft.core.component.DataComponents')
const ArgoASFleche = Java.loadClass('net.minecraft.world.entity.projectile.Arrow')
let argoASSuivis = {}   // uuid du boss -> { e, part (vie / vie max), fin (tick de fin de la malédiction tenue ici, 0 : effet réel) }

const argoASHorloge = e => Number(e.level.getLevelData().getGameTime())

const argoASEstBoss = e => {
  try {
    if (!e || e.isPlayer() || !e.isLiving()) return false
    if (typeof argoEstBoss === 'function' && argoEstBoss(e)) return true
    return typeof argoSCEstSpecial === 'function' && argoSCEstSpecial(e)
  } catch (err) {
    return false
  }
}

const argoASEffetReel = e => {
  try {
    return e.potionEffects.isActive(ARGO_AS_EFFET)
  } catch (err) {
    return false
  }
}

// Vrai si le boss est maudit (effet réel, ou malédiction tenue ici pour un boss insensible aux effets)
const argoASMaudit = e => {
  if (argoASEffetReel(e)) return true
  let s = argoASSuivis[String(e.uuid)]
  return !!(s && s.fin > 0 && argoASHorloge(e) < s.fin)
}

const argoASSuivre = (e, fin) => {
  let cle = String(e.uuid)
  let s = argoASSuivis[cle]
  let part = Number(e.getHealth()) / Math.max(1, Number(e.getMaxHealth()))
  if (!s) argoASSuivis[cle] = { e: e, part: part, fin: fin }
  else if (fin > s.fin) s.fin = fin
}

// 1. Curse accepté par les boss
NativeEvents.onEvent(ArgoASApplicable, event => {
  try {
    let e = event.getEntity()
    if (String(event.getEffectInstance().getEffect().getRegisteredName()) !== ARGO_AS_EFFET || !argoASEstBoss(e)) return
    event.setResult(ArgoASResultat.APPLY)
  } catch (err) {
    console.error('anti-soin des boss (effet) : ' + err)
  }
})
NativeEvents.onEvent(ArgoASAjoute, event => {
  try {
    let e = event.getEntity()
    if (String(event.getEffectInstance().getEffect().getRegisteredName()) === ARGO_AS_EFFET && argoASEstBoss(e)) argoASSuivre(e, 0)
  } catch (err) {
    console.error('anti-soin des boss (suivi) : ' + err)
  }
})

// 2. Boss insensible aux effets : coup de Cursed Blade ou flèche de Curse d'un joueur
const argoASNiveauLame = arme => {
  try {
    let ench = arme.get(ArgoASComposants.ENCHANTMENTS)
    if (!ench) return 0
    let n = 0
    ench.entrySet().forEach(x => { if (String(x.getKey().getRegisteredName()) === ARGO_AS_LAME) n = Number(x.getIntValue()) })
    return n
  } catch (err) {
    return 0
  }
}
const argoASFlecheMaudite = f => {
  try {
    if (!(f instanceof ArgoASFleche)) return 0
    let c = f.getPickupItemStackOrigin().get(ArgoASComposants.POTION_CONTENTS)
    if (!c) return 0
    let duree = 0
    c.getAllEffects().forEach(i => { if (String(i.getEffect().getRegisteredName()) === ARGO_AS_EFFET) duree = Number(i.getDuration()) })
    return duree
  } catch (err) {
    return 0
  }
}
NativeEvents.onEvent(ArgoASPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post'), event => {
  try {
    let e = event.getEntity()
    if (!argoASEstBoss(e)) return
    // DamageSource sous KubeJS : getEntity et getDirectEntity masqués, d'où actual et immediate
    let src = event.getSource()
    let auteur = src.actual
    if (!auteur || !auteur.isPlayer()) return
    let direct = src.immediate
    let duree = argoASFlecheMaudite(direct)
    if (duree <= 0 && direct && String(direct.uuid) === String(auteur.uuid)) {   // coup direct du joueur
      let n = argoASNiveauLame(auteur.getMainHandItem())
      if (n > 0) duree = 100 * Math.pow(2, n - 1)   // durée du mod : curseEnchantDuration (100) << (niveau - 1)
    }
    if (duree <= 0) return
    let serveur = e.server
    serveur.scheduleInTicks(1, () => {
      try {
        if (e.isAlive() && !argoASEffetReel(e)) argoASSuivre(e, argoASHorloge(e) + duree)
      } catch (err) {
        console.error('anti-soin des boss (malédiction tenue) : ' + err)
      }
    })
  } catch (err) {
    console.error('anti-soin des boss (coup) : ' + err)
  }
})

// Potion jetable de Curse lancée par un joueur : boss insensibles à 4 blocs de l'impact (les autres reçoivent l'effet du jeu)
const ArgoASPotionJetee = Java.loadClass('net.minecraft.world.entity.projectile.ThrownPotion')
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.ProjectileImpactEvent'), event => {
  try {
    let p = event.getProjectile()
    if (!(p instanceof ArgoASPotionJetee) || p.level.isClientSide()) return
    let lanceur = p.getOwner()
    if (!lanceur || !lanceur.isPlayer()) return
    let c = p.getItem().get(ArgoASComposants.POTION_CONTENTS)
    if (!c) return
    let duree = 0
    c.getAllEffects().forEach(i => { if (String(i.getEffect().getRegisteredName()) === ARGO_AS_EFFET) duree = Number(i.getDuration()) })
    if (duree <= 0) return
    let x = p.getX(), y = p.getY(), z = p.getZ()
    let serveur = p.level.server
    let niveau = p.level
    serveur.scheduleInTicks(1, () => {
      try {
        niveau.getEntities().forEach(e => {
          if (!argoASEstBoss(e) || !e.isAlive() || e.distanceToSqr(x, y, z) > 18) return
          if (!argoASEffetReel(e)) argoASSuivre(e, argoASHorloge(e) + duree)
        })
      } catch (err) {
        console.error('anti-soin des boss (potion, suite) : ' + err)
      }
    })
  } catch (err) {
    console.error('anti-soin des boss (potion) : ' + err)
  }
})

// 3. Soins de l'événement annulés pour la malédiction tenue ici (l'effet réel les annule déjà dans L2 Complements)
NativeEvents.onEvent(ArgoASPriorite.HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingHealEvent'), event => {
  try {
    let e = event.getEntity()
    if (!e.isPlayer() && argoASSuivis[String(e.uuid)] && argoASMaudit(e)) event.setCanceled(true)
  } catch (err) {
    console.error('anti-soin des boss (soin) : ' + err)
  }
})

// Chaque tick : la part de vie d'un boss maudit ne remonte pas (sauf saut de renaissance)
ServerEvents.tick(event => {
  let cles = Object.keys(argoASSuivis)
  if (cles.length === 0) return
  cles.forEach(k => {
    let s = argoASSuivis[k]
    try {
      let e = s.e
      if (!e.isAlive() || e.isRemoved() || !argoASMaudit(e)) {
        delete argoASSuivis[k]
        return
      }
      // Vie de référence : la part relevée, à la vie max du moment (elle monte avec les joueurs) ; seuil absolu de 0,01 de
      // vie (un seuil relatif laissait passer le +1 des cristaux du dragon, 0,03 % de 3 650)
      let max = Math.max(1, Number(e.getMaxHealth()))
      let vie = Number(e.getHealth())
      let ref = s.part * max
      if (vie > ref + 0.01) {
        if ((vie - ref) / max >= ARGO_AS_SAUT) {
          console.info('anti-soin des boss : ' + String(e.type) + ' remonte de ' + Math.round((vie - ref) / max * 100)
            + ' % d\'un coup (renaissance ou phase), permis')
        } else {
          e.setHealth(ref)
          vie = ref
        }
      }
      s.part = vie / max
    } catch (err) {
      delete argoASSuivis[k]
    }
  })
})
