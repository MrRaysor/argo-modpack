// Capacités sans dégâts contre les boss (point 3 du plan de fin de l'équilibrage, ordre de l'hôte du 2026-12-12 ; revue et
// classement : docs/etudes/capacites.md, contrôle scripts/capacites.py). Règle (choix de l'agent, sur le précédent du jeu : le
// dragon de l'End ne subit aucun effet) : un boss ne se laisse ni figer, ni ralentir, ni affaiblir, ni éloigner par les joueurs ;
// leurs dégâts sur la durée et leurs anti-soins portent toujours, niveau borné. Boss : argoEstBoss (boss_joueurs.js) et boss
// spéciaux sauvages (argoSCEstSpecial, soins_combat.js : Warden, dragons d'Ice and Fire).
// 1. Effets (MobEffectEvent.Applicable) posés sur un boss par un joueur, son compagnon, son projectile, un nuage, une commande
//    ou un mod sans auteur : tout effet nuisible (catégorie HARMFUL du jeu) est refusé, règle dynamique qui vaut aussi pour les
//    mods ajoutés plus tard ; sauf ARGO_CAP_PERMIS (dégâts sur la durée, anti-soins), dont les dégâts sur la durée sont ramenés
//    au niveau II (ARGO_CAP_NIVEAU : Poison II, 1,7 par seconde ; Wither II, 1 par seconde ; ces dégâts sans auteur ne passent
//    pas par le filet des joueurs). Effets neutres ou bénéfiques qui figent ou pacifient un boss : ARGO_CAP_REFUS. Effets posés
//    par une créature sans maître (le boss lui-même, ses alliés, un autre monstre) : intacts.
// 2. Téléportation par chorus (EntityTeleportEvent.ChorusFruit : munition de chorus du canon à patates de Create) : refusée à un
//    boss. Étiquette c:teleporting_not_supported posée sur les boss : échange de place et Blink d'Ars Nouveau, téléporteur de
//    Mekanism, téléporteurs de SuperMartijn642's Core Lib et de Create la lisent.
// 3. Chambre de stase d'Industrial Foregoing (acte II) : elle coupe l'IA de toute créature posée dessus, boss compris
//    (StasisChamberTile, code lu ; seuls les barres de boss sont traitées à part). L'IA d'un boss marqué par la chambre lui est
//    rendue à la fin de chaque tick (la chambre agit avec les blocs, avant ; le boss n'est jamais figé). Les boss qui coupent
//    eux-mêmes leur IA (gardes endormies de Legendary Monsters, Block Factory's Bosses) ne sont pas touchés.
// 4. Attracteurs de Legendary Monsters (Entity Warper, acte II ; Void Entity Warper, acte V : toutes les créatures proches
//    téléportées sur le joueur) : refusés à moins de 48 blocs d'un boss, comme les sorts d'échange de Mahou Tsukai (mahou.js).
// 5. Joueurs en combat de boss ou de boss spécial (soins_combat.js) : les effets qui rendent invulnérable ou insensible aux
//    effets (ARGO_CAP_DEFENSES) ne s'appliquent pas et se dissipent : Unbreakable de Legendary Monsters (plastron Annihilator,
//    acte V : 4 s où aucun coup ne porte, toutes les 20 s sous la moitié de la vie ; le mod annule le coup avant tout script,
//    hors de portée du plancher des protections), Cleanse de L2 Complements (insensible à tout effet : les effets des boss ne
//    prennent plus). Hors combat de boss, intacts. Même règle que les défenses de Mahou Tsukai (mahou.js).
// Les refus sont résumés toutes les 5 minutes dans le journal (« capacités des boss : … »).
// Essai : scripts/essais_banc/zz_essai_capacites_boss.js.
const ARGO_CAP_NIVEAU = 1   // amplificateur : niveau II
// Effets nuisibles permis contre un boss : dégâts sur la durée (niveau borné) et anti-soins (Curse : décision de l'hôte, tour 103)
const ARGO_CAP_PERMIS = ['minecraft:poison', 'minecraft:wither', 'minecraft:instant_damage', 'l2complements:curse',
  'l2complements:soul_burning', 'apothic_attributes:bleeding', 'apothic_attributes:grievous', 'apothic_attributes:detonation',
  'runiclib:venom', 'runiclib:bleeding', 'runiclib:blood_clot', 'tombstone:incurable', 'dungeonsdelight:serrated',
  'cataclysm:abyssal_burn', 'legendary_monsters:bleeding', 'hybrid_aquatic:bleeding', 'supplementaries:flammable']
// Anti-soins : niveau sans effet sur leur force, laissés tels quels
const ARGO_CAP_ANTISOINS = ['l2complements:curse', 'apothic_attributes:grievous', 'runiclib:bleeding', 'runiclib:blood_clot',
  'tombstone:incurable']
// Effets neutres ou bénéfiques refusés à un boss (figent, pacifient, alourdissent, ou accélèrent ses effets : Tempus)
const ARGO_CAP_REFUS = ['iceandfire:frozen', 'l2hostility:gravity', 'reliquary:pacification', 'runiclib:tempus', 'mahoutsukai:bound',
  'mahoutsukai:fear', 'mahoutsukai:confusion',
  // Flesh Overgrowth de L2 Artifacts (2026-12-18, chantier E) : effet NEUTRAL posé à chaque coup par la panoplie, « vie max et dégâts
  // subis augmentés » : un amplificateur de dégâts contre un boss
  'l2artifacts:flesh_overgrowth']
// Effets de défense d'un joueur dissipés en combat de boss
const ARGO_CAP_DEFENSES = ['legendary_monsters:unbreakable', 'l2complements:cleanse']
const ARGO_CAP_ATTRACTEURS = ['legendary_monsters:entity_warper', 'legendary_monsters:void_entity_warper']
const ARGO_CAP_PORTEE = 48
const ArgoCapResultat = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable$Result')
const ArgoCapInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const ArgoCapVivant = Java.loadClass('net.minecraft.world.entity.LivingEntity')
const ArgoCapMob = Java.loadClass('net.minecraft.world.entity.Mob')
let argoCapRefus = {}     // « effet » ou « genre » -> nombre de refus depuis le dernier résumé
let argoCapBoss = {}      // uuid -> boss suivi (chambre de stase, attracteurs)

const argoCapEstBoss = e => {
  try {
    if (!e || e.isPlayer() || !(e instanceof ArgoCapVivant)) return false
    if (typeof argoEstBoss === 'function' && argoEstBoss(e)) return true
    return typeof argoSCEstSpecial === 'function' && argoSCEstSpecial(e)
  } catch (err) {
    return false
  }
}

const argoCapCompter = cle => { argoCapRefus[cle] = (argoCapRefus[cle] || 0) + 1 }

const argoCapEnCombat = joueur => {
  try {
    return (typeof argoSCEnCombat === 'function' && argoSCEnCombat(joueur))
      || (typeof argoSCEnCombatSpecial === 'function' && argoSCEnCombatSpecial(joueur))
  } catch (err) {
    return false
  }
}

// Effet venu du camp des joueurs : sans auteur, joueur, créature à maître, ou objet (nuage, projectile) dont le lanceur l'est
const argoCapCampJoueur = (s, profondeur) => {
  if (!s) return true
  try {
    if (s.isPlayer()) return true
    if (s instanceof ArgoCapVivant) {
      let u = null
      try { u = s.getOwnerUUID ? s.getOwnerUUID() : null } catch (err) { u = null }
      return !!u
    }
    let lanceur = null
    try { lanceur = s.getOwner ? s.getOwner() : null } catch (err) { lanceur = null }
    if (!lanceur || profondeur > 2) return true
    return argoCapCampJoueur(lanceur, profondeur + 1)
  } catch (err) {
    return true
  }
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable'), event => {
  try {
    let instance = event.getEffectInstance()
    if (!instance) return
    let cible = event.getEntity()
    if (cible.isPlayer()) {
      let id = String(instance.getEffect().unwrapKey().get().location())
      if (ARGO_CAP_DEFENSES.indexOf(id) < 0 || !argoCapEnCombat(cible)) return
      event.setResult(ArgoCapResultat.DO_NOT_APPLY)
      argoCapCompter(id + ' (joueur)')
      return
    }
    if (!argoCapEstBoss(cible)) return
    let source = event.getEffectSource()
    if (source === cible || !argoCapCampJoueur(source, 0)) return
    let holder = instance.getEffect()
    let effet = String(holder.unwrapKey().get().location())
    if (ARGO_CAP_PERMIS.indexOf(effet) >= 0) {
      if (ARGO_CAP_ANTISOINS.indexOf(effet) >= 0 || instance.getAmplifier() <= ARGO_CAP_NIVEAU) return
      // Dégâts sur la durée : refusés à ce niveau, reposés au niveau II par le boss lui-même (source permise ci-dessus)
      event.setResult(ArgoCapResultat.DO_NOT_APPLY)
      cible.addEffect(new ArgoCapInstance(holder, instance.getDuration(), ARGO_CAP_NIVEAU, instance.isAmbient(),
        instance.isVisible(), instance.showIcon()), cible)
      argoCapCompter(effet + ' (niveau)')
      return
    }
    let nuisible = String(holder.value().getCategory()) === 'HARMFUL'
    if (!nuisible && ARGO_CAP_REFUS.indexOf(effet) < 0) return
    event.setResult(ArgoCapResultat.DO_NOT_APPLY)
    argoCapCompter(effet)
  } catch (err) {
    console.error('capacités des boss (effets) : ' + err)
  }
})

// Chorus (canon à patates de Create, et tout ce qui passe par l'événement du chorus)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityTeleportEvent$ChorusFruit'), event => {
  try {
    if (!argoCapEstBoss(event.getEntity())) return
    event.setCanceled(true)
    argoCapCompter('téléportation par chorus')
  } catch (err) {
    console.error('capacités des boss (chorus) : ' + err)
  }
})

ServerEvents.tags('entity_type', event => {
  event.add('c:teleporting_not_supported', ['#c:bosses', 'minecraft:warden', 'minecraft:elder_guardian'])
})

// Boss suivis : entrée et sortie du monde, plus une ronde (boss construits, étiquetés après leur entrée)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    let e = event.getEntity()
    if (event.getLevel().isClientSide() || !(e instanceof ArgoCapMob) || !argoCapEstBoss(e)) return
    argoCapBoss[String(e.uuid)] = e
  } catch (err) {
    console.error('capacités des boss (suivi) : ' + err)
  }
})

const argoCapRonde = server => {
  server.players.forEach(p => {
    let boite = p.boundingBox.inflate(96)
    p.level.getEntitiesOfClass(ArgoCapMob, boite).forEach(e => {
      if (!(String(e.uuid) in argoCapBoss) && argoCapEstBoss(e)) argoCapBoss[String(e.uuid)] = e
    })
  })
}

ServerEvents.tick(event => {
  try {
    let server = event.server
    if (server.tickCount % 100 === 7) argoCapRonde(server)
    if (server.tickCount % 5 === 2) {
      server.players.forEach(j => {
        if (!argoCapEnCombat(j)) return
        let retire = false
        ARGO_CAP_DEFENSES.forEach(id => {
          if (!j.potionEffects.isActive(id)) return
          j.removeEffect(id)
          argoCapCompter(id + ' (joueur)')
          retire = true
        })
        if (retire) j.setStatusMessage(Text.translatable('argo.msg.boss.protection_dissipee').gold())
      })
    }
    Object.keys(argoCapBoss).forEach(u => {
      let e = argoCapBoss[u]
      if (!e || e.isRemoved()) {
        delete argoCapBoss[u]
        return
      }
      if (!e.isNoAi()) return
      let donnees = e.getPersistentData()
      if (!donnees.contains('StasisChamberTime')) return
      e.setNoAi(false)
      donnees.remove('StasisChamberTime')
      argoCapCompter('chambre de stase')
    })
    if (server.tickCount % 6000 === 0) {
      let cles = Object.keys(argoCapRefus)
      if (cles.length > 0) {
        console.info('capacités des boss : ' + cles.map(k => k + ' : ' + argoCapRefus[k]).join(' ; '))
        argoCapRefus = {}
      }
    }
  } catch (err) {
    console.error('capacités des boss (tick) : ' + err)
  }
})

// Attracteurs près d'un boss
const argoCapBossProche = joueur => {
  let proche = null
  let dim = String(joueur.level.dimension)
  Object.keys(argoCapBoss).forEach(u => {
    let e = argoCapBoss[u]
    if (proche || !e || e.isRemoved() || !e.isAlive() || String(e.level.dimension) !== dim) return
    if (e.distanceToSqr(joueur) <= ARGO_CAP_PORTEE * ARGO_CAP_PORTEE) proche = e
  })
  return proche
}

ItemEvents.rightClicked(event => {
  let refus = false
  try {
    if (ARGO_CAP_ATTRACTEURS.indexOf(String(event.item.id)) < 0) return
    if (!argoCapBossProche(event.player)) return
    event.player.tell(Text.translatable('argo.msg.boss.attraction').gray())
    argoCapCompter('attracteur')
    refus = true
  } catch (err) {
    console.error('capacités des boss (attracteurs) : ' + err)
  }
  if (refus) event.cancel()   // hors du try : event.cancel() sort par une exception
})
