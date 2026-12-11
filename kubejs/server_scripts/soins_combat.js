// Soins pendant un combat de boss (règle de l'hôte, 2026-12-08 : régénération faible partout, la Saturation exceptée ;
// docs/etudes/equilibrage.md, « Régénération »). Mesuré le même jour face à la Netherite Monstrosity : en mangeant des Mixed
// Salads, un joueur aux compétences de soin prises reprenait environ 4 de vie par seconde (régénération de la Saturation :
// 2 par seconde de base, +30 % de régénération naturelle, +54 % de soins), autant que les coups plafonnés du boss
// (boss_coups.js) : il ne pouvait pas perdre.
// Règle : pendant un combat de boss, un joueur ne reçoit que 25 % de la régénération naturelle (Saturation et faim : la
// récompense des bons repas) et 10 % de tout autre soin (effet Regeneration, potions, vol de vie, enchantements, sorts...).
// Combat : un échange de coups avec un boss (argoEstBoss), à toute distance, ou un boss engagé (une cible, quelle qu'elle
// soit) à 128 blocs ou moins : tous les joueurs présents, pas seulement la cible. Il dure 30 s après le dernier signe (s'éloigner
// pour se soigner coûte cher, demande de l'hôte) et cesse à la mort du boss pour les joueurs à 128 blocs. Hors combat, rien
// ne change. Les boss chargés sont suivis (entrée et sortie du monde, échanges de coups) : pas de fouille d'un grand volume.
// La régénération naturelle se reconnaît à l'état du joueur (l'événement de soin ne dit pas d'où il vient ; la pile d'appel
// est refusée par KubeJS, java.lang.Exception, banc du 2026-12-08 ; Puffish Attributes change le montant avant l'événement) :
// faim d'au moins 18, aucun tick d'effet Regeneration à cet instant, soin de 2,2 au plus (1 de base, compétences comprises),
// et au plus un tous les 10 ticks (son propre rythme) : un vol de vie rapide ne passe pas pour elle.
// Boss spéciaux (Warden, dragons sauvages d'Ice and Fire ; décision de l'hôte du 2026-12-08 : « un nerf, mais moins fort
// qu'aux autres boss », un joueur ayant tué un Warden presque seul) : régénération naturelle à 50 %, autres soins à 25 %,
// pour les joueurs à 128 blocs d'un échange de coups avec l'un d'eux, 30 s après le dernier coup (pas de suivi de leur
// cible : un dragon qui chasse du bétail ne met personne en combat).
// Resistance (2026-12-08, relevé des aliments : la Diamond Apple de Cyclic donne Resistance V, soit plus aucun dégât pendant
// 90 s ; Iron Apple III dès l'acte I, Enchanted Totemic Apple IV) : en combat de boss ou de boss spécial, l'effet Resistance
// d'un joueur est ramené au niveau II (40 %, le niveau d'une balise), durée gardée, deux fois par seconde.
// Hors combat (décision de l'hôte du 2026-12-09 : « réduire tous les soins de façon générale, pour ne pas revenir en pleine
// vie d'un coup ») : tout soin autre que la régénération naturelle compte pour un quart (potions, pommes, Regeneration, vol
// de vie, sorts, objets...) ; la Saturation reste entière (consigne du 2026-12-08). Inventaire des sources : docs/etudes/soins.md.
// Essai : scripts/essais_banc/zz_essai_soins_combat.js ; Resistance : zz_essai_boss_vie_allies.js.
const ARGO_SC_AUTRES_HORS = 0.25
// 2026-12-11 (demande de l'hôte : soins en combat de boss relevés « d'au moins 2x, voire x3 si ça ne permet pas de les
// face tank gratuitement ») : x2, soit 50 % de la régénération naturelle et 20 % des autres soins. Calcul à l'acte IV
// (compétences de soin prises, en mangeant) : ≈ 2,6 de vie par seconde contre ≈ 4,1 reçus d'un boss qui place un plein
// coup toutes les 4 s (trois coups encaissés) ; à x3, ≈ 3,9 plus le vol de vie : le joueur ne perdrait plus. Boss
// spéciaux : 75 % et 40 %, pour rester « un nerf, mais moins fort » (choix de l'agent).
const ARGO_SC_FAIM = 0.50
const ARGO_SC_AUTRES = 0.20
const ARGO_SC_FAIM_SPECIAL = 0.75
const ARGO_SC_AUTRES_SPECIAL = 0.40
const ARGO_SC_SPECIAUX = /^(minecraft:warden|iceandfire:(fire|ice|lightning)_dragon)$/
let argoSCSpecial = {}  // uuid du joueur -> tick de fin du combat contre un boss spécial
const ARGO_SC_DUREE = 600   // ticks (30 s)
const ARGO_SC_PORTEE = 128
const ARGO_SC_RESISTANCE = 1   // amplificateur le plus haut gardé en combat (1 : Resistance II)
const ArgoSCEffet = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const ArgoSCPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoSCEffets = Java.loadClass('net.minecraft.world.effect.MobEffects')
let argoSCCombat = {}   // uuid du joueur -> tick de fin du combat
let argoSCFaim = {}     // uuid du joueur -> tick du dernier soin compté comme régénération naturelle
let argoSCBoss = {}     // uuid -> boss chargé

const argoSCHorloge = niveau => Number(niveau.getLevelData().getGameTime())

const argoSCMarquer = joueur => {
  argoSCCombat[String(joueur.uuid)] = argoSCHorloge(joueur.level) + ARGO_SC_DUREE
}

const argoSCEnCombat = joueur => {
  let fin = argoSCCombat[String(joueur.uuid)]
  if (fin === undefined) return false
  let t = argoSCHorloge(joueur.level)
  if (t <= fin && fin - t <= ARGO_SC_DUREE) return true
  delete argoSCCombat[String(joueur.uuid)]
  return false
}

// Vrai si le soin vient de la régénération naturelle (Saturation ou faim)
const argoSCDeLaFaim = (joueur, montant) => {
  if (montant > 2.2 || Number(joueur.getFoodData().getFoodLevel()) < 18) return false
  let regen = joueur.getEffect(ArgoSCEffets.REGENERATION)
  if (regen) {
    let k = 50 >> Number(regen.getAmplifier())
    if (k <= 0 || Number(regen.getDuration()) % k === 0) return false
  }
  let cle = String(joueur.uuid)
  let t = argoSCHorloge(joueur.level)
  let dernier = argoSCFaim[cle]
  if (dernier !== undefined && t >= dernier && t - dernier < 10) return false
  argoSCFaim[cle] = t
  return true
}

// Boss spécial sauvage (un dragon apprivoisé n'en est pas un)
const argoSCEstSpecial = e => {
  if (!e || e.isPlayer() || !ARGO_SC_SPECIAUX.test(String(e.type))) return false
  try { if (e.getOwnerUUID && e.getOwnerUUID()) return false } catch (err) { /* sans maître */ }
  return true
}

const argoSCEnCombatSpecial = joueur => {
  let fin = argoSCSpecial[String(joueur.uuid)]
  if (fin === undefined) return false
  let t = argoSCHorloge(joueur.level)
  if (t <= fin && fin - t <= ARGO_SC_DUREE) return true
  delete argoSCSpecial[String(joueur.uuid)]
  return false
}

// Échanges de coups avec un boss
NativeEvents.onEvent(ArgoSCPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    if (!(event.getAmount() > 0) || typeof argoEstBoss !== 'function') return
    let cible = event.getEntity()
    let auteur = typeof argoBossAuteur === 'function' ? argoBossAuteur(event.getSource()) : null
    if (!auteur) return
    // Boss mort (animation de mort, tirs encore en vol) : plus de combat (R5, 2026-12-11 : message des compagnons après
    // la mort de Maledictus)
    if (!auteur.isPlayer() && !auteur.isAlive() || !cible.isPlayer() && !cible.isAlive()) return
    let special = cible.isPlayer() ? (argoSCEstSpecial(auteur) ? auteur : null)
      : (auteur.isPlayer() && argoSCEstSpecial(cible) ? cible : null)
    if (special) {
      let fin = argoSCHorloge(special.level) + ARGO_SC_DUREE
      argoSCProches(special).forEach(p => { argoSCSpecial[String(p.uuid)] = fin })
      return
    }
    if (cible.isPlayer() && !auteur.isPlayer() && argoEstBoss(auteur)) {
      argoSCMarquer(cible)
      argoSCBoss[String(auteur.uuid)] = auteur
    } else if (auteur.isPlayer() && !cible.isPlayer() && argoEstBoss(cible)) {
      argoSCMarquer(auteur)
      argoSCBoss[String(cible.uuid)] = cible
    }
  } catch (err) {
    console.error('soins_combat : ' + err)
  }
})

// Boss chargés : suivis à leur entrée dans le monde et oubliés à leur sortie
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide() || typeof argoEstBoss !== 'function') return
    let e = event.getEntity()
    if (e.isLiving() && !e.isPlayer() && argoEstBoss(e)) argoSCBoss[String(e.uuid)] = e
  } catch (err) {
    console.error('soins_combat : ' + err)
  }
})
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityLeaveLevelEvent'), event => {
  try {
    delete argoSCBoss[String(event.getEntity().uuid)]
  } catch (err) {
    console.error('soins_combat : ' + err)
  }
})

// Joueurs à portée d'un boss (même monde)
const argoSCProches = b => {
  let dim = String(b.level.dimension)
  let liste = []
  b.server.players.forEach(p => {
    if (String(p.level.dimension) === dim && p.isAlive() && !p.isSpectator()
        && p.distanceToSqr(b.x, b.y, b.z) <= ARGO_SC_PORTEE * ARGO_SC_PORTEE) liste.push(p)
  })
  return liste
}

// Boss engagés (une cible, quelle qu'elle soit) : tous les joueurs à portée, une fois par seconde
ServerEvents.tick(event => {
  if (event.server.tickCount % 20 !== 7) return
  try {
    Object.keys(argoSCBoss).forEach(k => {
      let b = argoSCBoss[k]
      let cible = null
      try {
        if (!b.isAlive() || b.isRemoved()) {
          delete argoSCBoss[k]
          return
        }
        cible = b.getTarget()
      } catch (err) {
        delete argoSCBoss[k]
        return
      }
      if (cible) argoSCProches(b).forEach(p => argoSCMarquer(p))
    })
  } catch (err) {
    console.error('soins_combat : ' + err)
  }
})

// Mort d'un boss : fin du combat pour les joueurs à portée (un autre boss engagé les y remet dans la seconde)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  try {
    let b = event.getEntity()
    if (b.isPlayer() || typeof argoEstBoss !== 'function') return
    if (argoSCEstSpecial(b)) {
      argoSCProches(b).forEach(p => delete argoSCSpecial[String(p.uuid)])
      return
    }
    if (!argoEstBoss(b)) return
    delete argoSCBoss[String(b.uuid)]
    argoSCProches(b).forEach(p => delete argoSCCombat[String(p.uuid)])
  } catch (err) {
    console.error('soins_combat : ' + err)
  }
})

// Soins : après les autres mods (leurs bonus compris), part gardée selon l'origine
NativeEvents.onEvent(ArgoSCPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingHealEvent'), event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || !(event.getAmount() > 0)) return
    let montant = Number(event.getAmount())
    if (argoSCEnCombat(j)) {
      event.setAmount(montant * (argoSCDeLaFaim(j, montant) ? ARGO_SC_FAIM : ARGO_SC_AUTRES))
    } else if (argoSCEnCombatSpecial(j)) {
      event.setAmount(montant * (argoSCDeLaFaim(j, montant) ? ARGO_SC_FAIM_SPECIAL : ARGO_SC_AUTRES_SPECIAL))
    } else if (!argoSCDeLaFaim(j, montant)) {
      event.setAmount(montant * ARGO_SC_AUTRES_HORS)
    }
    let s = argoSCVie[String(j.uuid)]
    if (s) s.soins += Number(event.getAmount())
  } catch (err) {
    console.error('soins_combat : ' + err)
  }
})

// Soins posés directement sur la vie (setHealth, hors de l'événement de soin : Purplicious Cow et Wither Pet d'Inventory
// Pets, Rewind d'Ars Nouveau, Ghostly Shape de Tombstone... ; inventaire : docs/etudes/soins.md). À chaque tick du joueur,
// la vie gagnée depuis le relevé précédent, au-delà des soins de l'événement (déjà comptés ci-dessus), reçoit la même part :
// 25 % hors combat, 10 % en combat de boss, 25 % face à un boss spécial. Un coup reçu refait le relevé ; une chute à 0 de vie
// (sauvetage de la mort, sauvetages.js), une réapparition, une mise à terre (Hardcore Revival) ou le mode créatif l'ignorent.
// Les réductions sont résumées toutes les 5 minutes dans le journal (« soins hors événement : … »).
let argoSCVie = {}       // uuid -> { id (entité), v (vie au relevé), soins (de l'événement depuis), ignorer, ko }
let argoSCRetraits = { n: 0, vie: 0 }

const argoSCIgnorer = joueur => {
  let s = argoSCVie[String(joueur.uuid)]
  if (s) s.ignorer = true
}

const argoSCAterre = joueur => {
  try {
    return typeof argoSVKO === 'function' && argoSVKO(joueur)
  } catch (err) {
    return false
  }
}

NativeEvents.onEvent(ArgoSCPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post'), event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer()) return
    let s = argoSCVie[String(j.uuid)]
    if (!s) return
    s.v = Number(j.getHealth())
    s.soins = 0
    if (s.v <= 0) s.ignorer = true
  } catch (err) {
    console.error('soins_combat (relevé) : ' + err)
  }
})

PlayerEvents.tick(event => {
  try {
    let j = event.player
    let cle = String(j.uuid)
    let s = argoSCVie[cle]
    let vie = Number(j.getHealth())
    let ko = argoSCAterre(j)
    if (!s || s.id !== Number(j.getId()) || s.ignorer || s.ko || ko || !j.isAlive() || j.isCreative() || j.isSpectator()) {
      argoSCVie[cle] = { id: Number(j.getId()), v: vie, soins: 0, ignorer: false, ko: ko }
      return
    }
    let gain = vie - s.v - s.soins
    if (gain > 0.05) {
      let part = argoSCEnCombat(j) ? ARGO_SC_AUTRES : (argoSCEnCombatSpecial(j) ? ARGO_SC_AUTRES_SPECIAL : ARGO_SC_AUTRES_HORS)
      j.setHealth(vie - gain * (1 - part))
      argoSCRetraits.n++
      argoSCRetraits.vie += gain * (1 - part)
    }
    s.v = Number(j.getHealth())
    s.soins = 0
  } catch (err) {
    console.error('soins_combat (soins hors événement) : ' + err)
  }
})

ServerEvents.tick(event => {
  if (event.server.tickCount % 6000 !== 0 || argoSCRetraits.n === 0) return
  console.info('soins hors événement : ' + argoSCRetraits.n + ' soins réduits, ' + argoSCRetraits.vie.toFixed(1)
    + ' de vie retirée (5 dernières minutes)')
  argoSCRetraits = { n: 0, vie: 0 }
})

// Resistance au-dessus du niveau II : ramenée au niveau II pour les joueurs en combat de boss
const argoSCBornerResistance = joueur => {
  let e = joueur.getEffect(ArgoSCEffets.DAMAGE_RESISTANCE)
  if (!e || Number(e.getAmplifier()) <= ARGO_SC_RESISTANCE) return false
  let duree = Number(e.getDuration())
  let ambiant = e.isAmbient()
  let visible = e.isVisible()
  joueur.removeEffect(ArgoSCEffets.DAMAGE_RESISTANCE)
  joueur.addEffect(new ArgoSCEffet(ArgoSCEffets.DAMAGE_RESISTANCE, duree, ARGO_SC_RESISTANCE, ambiant, visible))
  return true
}

ServerEvents.tick(event => {
  if (event.server.tickCount % 10 !== 3) return
  try {
    event.server.players.forEach(p => {
      if (!argoSCEnCombat(p) && !argoSCEnCombatSpecial(p)) return
      if (argoSCBornerResistance(p)) p.setStatusMessage(Text.gold('Face à un boss, Resistance ne dépasse pas le niveau II.'))
    })
  } catch (err) {
    console.error('soins_combat (résistance) : ' + err)
  }
})
