// Dragons apprivoisés et alliés (demande de l'hôte du 2026-12-10 : son dragon ne doit ni attaquer ses golems, ses colons, ses
// animaux et les minions de son Quantum, ni être attaqué par eux). Code d'Ice and Fire CE 2.2.2 lu (docs/aide-en-jeu.md) :
//   - un dragon apprivoisé chasse ses proies (#iceandfire:dragon_targets) quand il a faim, sauf les animaux apprivoisés de la
//     classe TamableAnimal, les golems, les villageois et les joueurs : les chevaux apprivoisés restent des proies. Il attaque
//     aussi ce que son maître frappe, et riposte à qui le frappe ;
//   - son souffle épargne son maître et les TamableAnimal du même maître ; ses boules, son maître seul. Feu (dragon de feu), gel
//     (de glace) et recul (de foudre) s'appliquent même quand les dégâts du souffle sont refusés ;
//   - son cri (stade 4 et plus) affaiblit tout ce qui n'est ni son maître ni un animal de son maître, à (stade - 3) x 30 blocs
//     vers les x, y et z croissants, pendant 50 ticks par bloc de rayon : 75 s au stade 4, 150 s au stade 5.
// Règle, entre un dragon apprivoisé (de tout joueur) et un allié, dans les deux sens : ni cible, ni dégâts (coups, souffle,
// boules, projectiles, coups du cavalier portés par le dragon), ni feu, gel ou recul du souffle, ni affaiblissement du cri.
// Alliés :
//   - créatures non hostiles qui ont un maître : animaux apprivoisés, chevaux, autres dragons, servantes, chiens, familiers et
//     invocations ;
//   - golems non hostiles (classe AbstractGolem : fer, neige, Golem Overhaul, Mutant Snow Golem, golems d'Eternal Starlight et de
//     The Sift...), sauf ceux de Modular Golems, alliés seulement avec un maître (sans maître : golems hostiles des fabriques) ;
//   - golem d'améthyste d'Ars Nouveau ; colons de MineColonies (citoyens et gardes, visiteurs, mercenaires, chevaux de
//     cavalerie) ; minions du Quantum Crystal Monster Pet d'Inventory Pets (des monstres par leur classe).
// Bétail des chunks revendiqués (choix de l'hôte du 2026-12-10, tour 116) : tout animal non hostile dans un chunk revendiqué ou
// à 4 blocs d'un tel chunk (argoIafRevendique, iceandfire.js) est épargné par les dragons apprivoisés comme un allié (ni chassé,
// ni blessé, ni brûlé, gelé, repoussé ou affaibli) ; ailleurs, il reste une proie. Les proies hostiles (pillards, piglins,
// hoglins) restent chassées partout.
// Hors règle : joueurs (combat entre joueurs inchangé), dragons sauvages, proies hors des chunks revendiqués, villageois,
// dégâts sans auteur au-delà du tick du coup (blocs en feu, foudre naturelle).
// Essai : scripts/essais_banc/zz_essai_dragons_allies.js (golems et colons de tous les mods classés, sinon échec).
const ArgoDAPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoDAEnnemi = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const ArgoDAVivant = Java.loadClass('net.minecraft.world.entity.LivingEntity')
const ArgoDAGolem = Java.loadClass('net.minecraft.world.entity.animal.AbstractGolem')
const ArgoDAAnimal = Java.loadClass('net.minecraft.world.entity.animal.Animal')
const ArgoDAProjectile = Java.loadClass('net.minecraft.world.entity.projectile.Projectile')
const ArgoDAPartie = Java.loadClass('net.neoforged.neoforge.entity.PartEntity')
const ArgoDADragonClasse = Java.loadClass('com.iafenvoy.iceandfire.entity.DragonBaseEntity')
const ArgoDAEffet = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable')
const ArgoDAEffetResultat = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable$Result')

// Alliés hors des règles générales (créatures à maître, golems non hostiles)
const ARGO_DA_ALLIES = {
  'ars_nouveau:amethyst_golem': true,
  'minecolonies:citizen': true,
  'minecolonies:visitor': true,
  'minecolonies:mercenary': true,
  'minecolonies:cavalry_horse': true,
  'inventorypets:mini_quantum_blaze_entity': true,
  'inventorypets:mini_quantum_enderman_entity': true
}
// Golems alliés seulement avec un maître
const ARGO_DA_A_MAITRE = {
  'modulargolems:metal_golem': true,
  'modulargolems:humanoid_golem': true,
  'modulargolems:dog_golem': true
}
const ARGO_DA_CRI = { ticks: 50, niveau: 0, stade: 3, pas: 30, recherche: 70 }  // cri : rayon (stade - 3) x 30, Weakness 50 ticks par bloc
let argoDAProteges = {}   // uuid d'une créature touchée par un dragon (coup refusé) -> { e, t, feu } : effets du souffle à défaire
let argoDANProteges = 0
let argoDAErreurs = {}

const argoDAErreur = (ou, err) => {
  if (argoDAErreurs[ou]) return
  argoDAErreurs[ou] = true
  console.error('dragons et alliés (' + ou + ') : ' + err)
}

const argoDAHorloge = niveau => Number(niveau.getLevelData().getGameTime())

// Dragon d'Ice and Fire apprivoisé, de tout joueur (ARGO_IAF_DRAGONS : iceandfire.js)
const argoDADragon = e => {
  if (!e || typeof ARGO_IAF_DRAGONS === 'undefined' || ARGO_IAF_DRAGONS.indexOf(String(e.type)) < 0) return false
  try {
    return e.isTame()
  } catch (err) {
    return false
  }
}

const argoDAAMaitre = e => {
  if (typeof e.getOwnerUUID !== 'function') return false
  try {
    return e.getOwnerUUID() != null
  } catch (err) {
    return false
  }
}

const argoDAAllie = e => {
  if (!e || !(e instanceof ArgoDAVivant) || e.isPlayer()) return false
  let id = String(e.type)
  if (ARGO_DA_ALLIES[id] === true) return true
  if (e instanceof ArgoDAEnnemi) return false
  if (ARGO_DA_A_MAITRE[id] === true) return argoDAAMaitre(e)
  return e instanceof ArgoDAGolem || argoDAAMaitre(e)
}

// Bétail : animal non hostile près d'un chunk revendiqué (argoIafRevendique : chunk ou 4 blocs autour, iceandfire.js)
const argoDAAnimalPaisible = e => !!e && e instanceof ArgoDAAnimal && !(e instanceof ArgoDAEnnemi)
const argoDABetail = e => {
  if (!argoDAAnimalPaisible(e) || typeof argoIafRevendique !== 'function') return false
  try {
    return argoIafRevendique(e.level, e.x, e.y, e.z)
  } catch (err) {
    argoDAErreur('chunks', err)
    return false
  }
}

// Auteurs d'un coup : cause et entité directe, propriétaire d'un projectile, corps d'une partie (dragons en plusieurs morceaux)
const argoDAAuteurs = source => {
  let r = []
  let vus = {}
  let ajouter = x => {
    if (!x) return
    try {
      if (x instanceof ArgoDAPartie) x = x.getParent()
    } catch (err) {
      return
    }
    if (!x || vus[String(x.uuid)]) return
    vus[String(x.uuid)] = true
    r.push(x)
    if (x instanceof ArgoDAProjectile) {
      let p = null
      try { p = x.getOwner() } catch (err) { p = null }
      ajouter(p)
    }
  }
  // Noms de KubeJS (getEntity et getDirectEntity sont invisibles à Rhino) : actual (cause), immediate (entité directe)
  let cause = null
  let directe = null
  try { cause = source.actual } catch (err) { cause = null }
  try { directe = source.immediate } catch (err) { directe = null }
  ajouter(cause)
  ajouter(directe)
  return r
}

const argoDAMarque = e => {
  let m = argoDAProteges[String(e.uuid)]
  return m && argoDAHorloge(e.level) - m.t <= 1 ? m : null
}

// Dégâts : refusés entre un dragon apprivoisé et un allié ; un allié touché par un dragon est marqué pour ce tick et le suivant
NativeEvents.onEvent(ArgoDAPriorite.HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let v = event.getEntity()
    let vDragon = argoDADragon(v)
    let vAllie = vDragon || argoDAAllie(v)
    let vAnimal = !vAllie && argoDAAnimalPaisible(v)
    if (!vAllie && !vAnimal) return
    let auteurs = argoDAAuteurs(event.getSource())
    let cle = String(v.uuid)
    if (auteurs.length === 0) {
      // Sans auteur (feu, gel, foudre) dans la foulée d'un coup de dragon refusé
      if (argoDAMarque(v)) event.setCanceled(true)
      return
    }
    let parDragon = false
    let refuse = false
    auteurs.forEach(a => {
      if (String(a.uuid) === cle) return
      let d = argoDADragon(a)
      if (d) parDragon = true
      if (vDragon ? argoDAAllie(a) : d) refuse = true
    })
    // Animal sans maître : épargné seulement près d'un chunk revendiqué (contrôlé ici, après le coup de dragon trouvé)
    if (refuse && vAnimal && !argoDABetail(v)) refuse = false
    if (!refuse) return
    event.setCanceled(true)
    if (!parDragon) return
    let t = argoDAHorloge(v.level)
    let m = argoDAProteges[cle]
    if (!m || m.t !== t) {
      argoDAProteges[cle] = { e: v, t: t, feu: Number(v.getRemainingFireTicks()) }
      argoDANProteges++
    }
  } catch (err) {
    argoDAErreur('dégâts', err)
  }
})

// Feu du souffle (posé après les dégâts refusés) : ramené à ce qu'il était avant le coup ; marques de plus de 2 ticks oubliées
ServerEvents.tick(event => {
  if (argoDANProteges === 0) return
  try {
    let garde = {}
    let n = 0
    Object.keys(argoDAProteges).forEach(k => {
      let m = argoDAProteges[k]
      try {
        if (m.e.isRemoved()) return
        if (Number(m.e.getRemainingFireTicks()) > m.feu) m.e.setRemainingFireTicks(m.feu)
        if (argoDAHorloge(m.e.level) - m.t <= 1) {
          garde[k] = m
          n++
        }
      } catch (err) {
        argoDAErreur('feu', err)
      }
    })
    argoDAProteges = garde
    argoDANProteges = n
  } catch (err) {
    argoDAErreur('feu', err)
  }
})

// Recul du souffle de foudre
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingKnockBackEvent'), event => {
  if (argoDANProteges === 0) return
  try {
    if (argoDAMarque(event.getEntity())) event.setCanceled(true)
  } catch (err) {
    argoDAErreur('recul', err)
  }
})

// Vrai si cet affaiblissement est le cri d'un dragon apprivoisé (stade 4 ou plus) : sa durée et sa zone (code d'Ice and Fire)
const argoDACriProche = (e, duree) => {
  let trouve = false
  e.level.getEntitiesOfClass(ArgoDADragonClasse, e.boundingBox.inflate(ARGO_DA_CRI.recherche)).forEach(d => {
    if (trouve || !d.isTame() || String(d.uuid) === String(e.uuid)) return
    let stade = Number(d.getDragonStage())
    if (stade <= ARGO_DA_CRI.stade) return
    let r = (stade - ARGO_DA_CRI.stade) * ARGO_DA_CRI.pas
    if (duree !== ARGO_DA_CRI.ticks * r) return
    if (d.boundingBox.expandTowards(r, r, r).intersects(e.boundingBox)) trouve = true
  })
  return trouve
}

// Gel du souffle de glace ; affaiblissement du cri
NativeEvents.onEvent(ArgoDAEffet, event => {
  try {
    let effet = event.getEffectInstance()
    if (!effet) return
    let id = String(effet.getEffect().unwrapKey().get().location())
    let e = event.getEntity()
    if (id === 'iceandfire:frozen') {
      if (argoDANProteges > 0 && argoDAMarque(e)) event.setResult(ArgoDAEffetResultat.DO_NOT_APPLY)
      return
    }
    if (id !== 'minecraft:weakness' || Number(effet.getAmplifier()) !== ARGO_DA_CRI.niveau) return
    if (!argoDAAllie(e) && !argoDABetail(e)) return
    if (argoDACriProche(e, Number(effet.getDuration()))) event.setResult(ArgoDAEffetResultat.DO_NOT_APPLY)
  } catch (err) {
    argoDAErreur('effets', err)
  }
})

// Cibles : ni le dragon ne vise un allié, ni un allié le dragon
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingChangeTargetEvent'), event => {
  try {
    let cible = event.getNewAboutToBeSetTarget()
    if (!cible) return
    let qui = event.getEntity()
    if (argoDADragon(qui) && (argoDAAllie(cible) || argoDABetail(cible))) event.setCanceled(true)
    else if (argoDADragon(cible) && argoDAAllie(qui)) event.setCanceled(true)
  } catch (err) {
    argoDAErreur('cibles', err)
  }
})
