// L'épreuve des étoiles (chantier C de la finition, 2026-12-16 ; docs/etudes/oeuvre.md, « L'épreuve des étoiles »).
// Trois constellations différentes allumées sur l'Œuvre (oeuvre.js) ouvrent une dernière épreuve, rejouable : accroupi, clic
// droit sur le socle les mains vides. Les ombres des gardiens des planètes liés aux constellations allumées descendent une à
// une près de l'Œuvre (Carène : Super Lunarian, Voile : Super Mogler, Poupe : Super Golem, Boussole : Super Raptor, Mât : deux
// Super Evoker). Ce sont les boss réglés de l'acte VI (même table de butin, donc mêmes filets : boss_reglages.js, vie par
// joueur, defenses_boss.js, capacites_boss.js, soins), qui ne meurent jamais : le coup qui les tuerait les renvoie aux
// étoiles. Ni butin, ni expérience, ni quête, ni compétence : rien à exploiter.
// - Participants : joueurs à moins de 32 blocs de l'Œuvre au départ, ou qui s'en approchent pendant l'épreuve.
// - Victoire : toutes les ombres vaincues avant la limite (8 min par ombre) : une Étoile d'Argo à chaque participant
//   connecté (objet cosmétique, sans usage ni recette), feux d'artifice, compte des traversées sur l'Œuvre.
// - Défaite : chaque participant tombé une fois (comme la nuit de horde), ou temps écoulé. Quittée : plus personne à moins
//   de 64 blocs pendant 60 s, ou l'Œuvre cassée. Interrompue : redémarrage du serveur. On ne perd rien.
// - État dans les données du serveur (« argo_oeuvre_epreuve », JSON) ; ombres marquées argo_epreuve et du début de leur épreuve,
//   retirées à la fin, ou à leur retour dans le monde si leur chunk était déchargé.
// - Ombres tenues près de l'Œuvre (laisse de 24 blocs) : la base autour n'est pas leur terrain ; aucun de ces gardiens ne
//   casse de bloc.
// Banc : scripts/essais_banc/zz_essai_oeuvre_epreuve.js.
const ArgoEpPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoEpAABB = Java.loadClass('net.minecraft.world.phys.AABB')
const ArgoEpMob = Java.loadClass('net.minecraft.world.entity.Mob')
const ArgoEpParticules = Java.loadClass('net.minecraft.core.particles.ParticleTypes')

const ARGO_EP = {
  requis: 3,            // constellations différentes allumées pour ouvrir l'épreuve
  portee: 32,           // participants : à moins de tant de blocs de l'Œuvre
  abandon: 64,          // plus personne à moins de tant de blocs...
  abandonDelai: 60,     // ... pendant tant de secondes : épreuve quittée
  laisse: 24,           // une ombre plus loin de l'Œuvre y revient
  parOmbre: 480,        // secondes de limite par ombre
  pause: 10,            // secondes entre deux ombres
  repos: 60,            // secondes entre la fin d'une épreuve et la suivante
  barre: 'argo:epreuve_etoiles'
}
// Constellation -> ombre : clé de boss_donnees.js, type, table de butin (reconnaissance du boss), nombre, nom du gardien
const ARGO_EP_OMBRES = {
  recolte: { type: 'ad_astra:corrupted_lunarian', table: 'ad_astra_more_structures:entities/moon_boss', n: 1,
    gardien: 'Super Lunarian' },
  energie: { type: 'ad_astra:zombified_mogler', table: 'ad_astra_more_structures:entities/mercury_boss', n: 1,
    gardien: 'Super Mogler' },
  nuit: { type: 'minecraft:iron_golem', table: 'ad_astra_more_structures:entities/glacio_boss', n: 1,
    gardien: 'Super Golem' },
  exploration: { type: 'ad_astra:martian_raptor', table: 'ad_astra_more_structures:entities/mars_boss', n: 1,
    gardien: 'Super Raptor' },
  contrats: { type: 'minecraft:evoker', table: 'ad_astra_more_structures:entities/venus_boss', n: 2,
    gardien: 'Super Evoker' }
}
const ARGO_EP_CLE = 'argo_oeuvre_epreuve'
const ARGO_EP_FIN = 'argo_oeuvre_epreuve_fin'
const ARGO_EP_TRAVERSEES = 'argo_oeuvre_traversees'
let argoEpEtat = null       // copie de l'état (JSON des données du serveur), null hors épreuve

const argoEpHorloge = serveur => {
  let n = serveur.overworld()
  try { return Number(n.getLevelData().getGameTime()) } catch (err) { return Number(n.gameTime) }
}

const argoEpSauver = serveur => {
  if (argoEpEtat) serveur.persistentData.putString(ARGO_EP_CLE, JSON.stringify(argoEpEtat))
  else serveur.persistentData.remove(ARGO_EP_CLE)
}

const argoEpNiveau = (serveur, dim) => {
  let trouve = null
  serveur.getAllLevels().forEach(n => { if (String(n.dimension) === dim) trouve = n })
  return trouve
}

const argoEpTexte = (cle, args) => {
  let a = (args || []).map(x => (typeof x === 'string' || typeof x === 'number') ? String(x) : x)
  if (a.length === 1) return Text.translate(cle, a[0])
  if (a.length === 2) return Text.translate(cle, a[0], a[1])
  if (a.length === 3) return Text.translate(cle, a[0], a[1], a[2])
  return Text.translate(cle)
}

// Ombres présentes (entités chargées marquées argo_epreuve) autour de l'Œuvre de l'épreuve
const argoEpOmbres = (niveau, e) => {
  let boite = new ArgoEpAABB(e.x - 96, e.y - 64, e.z - 96, e.x + 97, e.y + 64, e.z + 97)
  let liste = []
  niveau.getEntities(null, boite).forEach(x => { if (x.tags.contains('argo_epreuve')) liste.push(x) })
  return liste
}

// Retire toutes les ombres chargées, de toutes les dimensions (relevées, puis retirées)
const argoEpRetirerTout = serveur => {
  let liste = []
  serveur.getAllLevels().forEach(n => n.getAllEntities().forEach(x => { if (x.tags.contains('argo_epreuve')) liste.push(x) }))
  liste.forEach(x => x.discard())
  return liste.length
}

// Ouvre l'épreuve depuis l'Œuvre en pos (clic accroupi, mains vides) ; vrai si elle commence
const argoEpOuvrir = (joueur, niveau, pos) => {
  let serveur = niveau.server
  let allumees = typeof argoOeuvreAllumees === 'function' ? argoOeuvreAllumees(serveur) : []
  if (argoEpEtat) {
    joueur.setStatusMessage(argoEpTexte('argo.msg.oeuvre.epreuve.deja').yellow())
    return false
  }
  if (allumees.length < ARGO_EP.requis) {
    joueur.setStatusMessage(argoEpTexte('argo.msg.oeuvre.epreuve.peu', [allumees.length, ARGO_EP.requis]).yellow())
    return false
  }
  let maintenant = argoEpHorloge(serveur)
  let fin = Number(serveur.persistentData.getLong(ARGO_EP_FIN))
  if (fin > 0 && maintenant - fin < ARGO_EP.repos * 20 && maintenant >= fin) {
    joueur.setStatusMessage(argoEpTexte('argo.msg.oeuvre.epreuve.repos',
      [Math.ceil((ARGO_EP.repos * 20 - (maintenant - fin)) / 20)]).yellow())
    return false
  }
  argoEpRetirerTout(serveur)
  serveur.runCommandSilent('tag @a remove argo_epreuve_joueur')
  argoEpEtat = {
    dim: String(niveau.dimension), x: pos.x, y: pos.y, z: pos.z, ombres: allumees, rang: 0, en_cours: false,
    debut: maintenant, limite: maintenant + allumees.length * ARGO_EP.parOmbre * 20, suivante: maintenant + 100,
    seul: 0, participants: []
  }
  argoEpParticipants(serveur, niveau)
  argoEpSauver(serveur)
  serveur.tell(argoEpTexte('argo.msg.oeuvre.epreuve.debut', [String(joueur.username), allumees.length]).lightPurple())
  serveur.runCommandSilent('bossbar add ' + ARGO_EP.barre + ' ""')
  serveur.runCommandSilent('bossbar set ' + ARGO_EP.barre + ' color purple')
  serveur.runCommandSilent('execute in ' + argoEpEtat.dim + ' positioned ' + (pos.x + 0.5) + ' ' + (pos.y + 2) + ' '
    + (pos.z + 0.5) + ' run playsound minecraft:block.end_portal.spawn block @a[distance=..48] ~ ~ ~ 0.8 1.4')
  argoEpBarre(serveur)
  console.info('oeuvre_epreuve : ouverte par ' + joueur.username + ' (' + allumees.join(', ') + ')')
  return true
}

// Ajoute les joueurs proches de l'Œuvre ; rend le nombre de participants proches et connectés
const argoEpParticipants = (serveur, niveau) => {
  let e = argoEpEtat
  let proches = 0
  serveur.players.forEach(p => {
    if (String(p.level.dimension) !== e.dim || p.isSpectator()) return
    let d2 = p.distanceToSqr(e.x + 0.5, e.y, e.z + 0.5)
    let deja = e.participants.filter(x => x.u === String(p.uuid))[0]
    if (!deja && d2 <= ARGO_EP.portee * ARGO_EP.portee) {
      e.participants.push({ u: String(p.uuid), nom: String(p.username), mort: false })
      deja = true
    }
    if (deja) p.addTag('argo_epreuve_joueur')
    if (deja && d2 <= ARGO_EP.abandon * ARGO_EP.abandon) proches++
  })
  return proches
}

const argoEpBarre = serveur => {
  let e = argoEpEtat
  if (!e) return
  let total = e.ombres.length
  serveur.runCommandSilent('bossbar set ' + ARGO_EP.barre + ' name ' + JSON.stringify({
    translate: 'argo.msg.oeuvre.epreuve.barre', 'with': [String(Math.min(e.rang + 1, total)), String(total)] }))
  serveur.runCommandSilent('bossbar set ' + ARGO_EP.barre + ' max ' + total)
  serveur.runCommandSilent('bossbar set ' + ARGO_EP.barre + ' value ' + (total - e.rang))
  serveur.runCommandSilent('bossbar set ' + ARGO_EP.barre + ' players @a[tag=argo_epreuve_joueur]')
}

// Place libre (deux blocs d'air sur un sol) près de l'Œuvre, à 6 blocs dans une direction au hasard ; sinon au-dessus d'elle
const argoEpPlace = (niveau, e) => {
  for (let essai = 0; essai < 12; essai++) {
    let a = Math.random() * Math.PI * 2
    let x = Math.floor(e.x + 0.5 + Math.cos(a) * 6)
    let z = Math.floor(e.z + 0.5 + Math.sin(a) * 6)
    for (let dy = -3; dy <= 4; dy++) {
      let y = e.y + dy
      let sol = niveau.getBlock(x, y - 1, z)
      if (!sol.blockState.isSolid()) continue
      if (niveau.getBlock(x, y, z).blockState.canBeReplaced() && niveau.getBlock(x, y + 1, z).blockState.canBeReplaced()
          && niveau.getBlock(x, y + 2, z).blockState.canBeReplaced()) return [x + 0.5, y, z + 0.5]
    }
  }
  return [e.x + 0.5, e.y + 3, e.z + 0.5]
}

// L'ombre (ou les ombres) du rang en cours descend
const argoEpInvoquer = (serveur, niveau) => {
  let e = argoEpEtat
  let domaine = e.ombres[e.rang]
  let o = ARGO_EP_OMBRES[domaine]
  for (let i = 0; i < o.n; i++) {
    let place = argoEpPlace(niveau, e)
    let m = niveau.createEntity(o.type)
    m.setPosition(place[0], place[1], place[2])
    m.mergeNbt({
      Tags: ['argo_epreuve', 'argo_epreuve_r' + e.rang, 'argo_epreuve_n' + e.debut],
      DeathLootTable: o.table,
      PersistenceRequired: true,
      CustomName: JSON.stringify({ translate: 'argo.msg.oeuvre.epreuve.ombre_nom', 'with': [o.gardien] }),
      CustomNameVisible: true
    })
    m.spawn()
    try { m.potionEffects.add('minecraft:glowing', 999999, 0, false, false) } catch (err) { console.warn('oeuvre_epreuve : ' + err) }
    niveau.spawnParticles(ArgoEpParticules.END_ROD, true, place[0], place[1] + 1, place[2], 0.4, 1.2, 0.4, 60, 0.05)
  }
  e.en_cours = true
  serveur.tell(argoEpTexte('argo.msg.oeuvre.epreuve.ombre', [Text.translate('argo.msg.oeuvre.ctl.' + domaine), o.gardien])
    .lightPurple())
  serveur.runCommandSilent('execute in ' + e.dim + ' positioned ' + (e.x + 0.5) + ' ' + (e.y + 2) + ' ' + (e.z + 0.5)
    + ' run playsound minecraft:entity.wither.spawn hostile @a[distance=..48] ~ ~ ~ 0.6 1.6')
  console.info('oeuvre_epreuve : ombre ' + domaine + ' (' + o.type + ' x' + o.n + ')')
}

// Une ombre vaincue (le coup qui l'aurait tuée) : renvoyée aux étoiles ; rang suivant quand toutes celles du rang le sont
const argoEpVaincue = (serveur, ombre) => {
  if (ombre.tags.contains('argo_epreuve_comptee')) return
  ombre.addTag('argo_epreuve_comptee')
  let niveau = ombre.level
  niveau.spawnParticles(ArgoEpParticules.END_ROD, true, ombre.x, ombre.y + 1, ombre.z, 0.5, 1, 0.5, 80, 0.08)
  ombre.discard()
  let e = argoEpEtat
  if (!e || String(niveau.dimension) !== e.dim) return
  let reste = argoEpOmbres(niveau, e).filter(x => x.tags.contains('argo_epreuve_r' + e.rang)
    && !x.tags.contains('argo_epreuve_comptee'))
  if (reste.length) return
  e.rang++
  e.en_cours = false
  e.suivante = argoEpHorloge(serveur) + ARGO_EP.pause * 20
  serveur.tell(argoEpTexte('argo.msg.oeuvre.epreuve.vaincue', [e.rang, e.ombres.length]).lightPurple())
  if (e.rang >= e.ombres.length) argoEpFinir(serveur, 'victoire')
  else {
    argoEpSauver(serveur)
    argoEpBarre(serveur)
  }
}

// Fin : victoire, defaite_morts, defaite_temps, quittee, oeuvre, interrompue
const argoEpFinir = (serveur, raison) => {
  let e = argoEpEtat
  if (!e) return
  argoEpEtat = null
  argoEpSauver(serveur)
  serveur.persistentData.putLong(ARGO_EP_FIN, argoEpHorloge(serveur))
  let retirees = argoEpRetirerTout(serveur)
  serveur.runCommandSilent('bossbar remove ' + ARGO_EP.barre)
  serveur.runCommandSilent('tag @a remove argo_epreuve_joueur')
  if (raison === 'victoire') {
    let n = serveur.persistentData.getInt(ARGO_EP_TRAVERSEES) + 1
    serveur.persistentData.putInt(ARGO_EP_TRAVERSEES, n)
    serveur.tell(argoEpTexte('argo.msg.oeuvre.epreuve.victoire', [n]).gold())
    e.participants.forEach(x => {
      let p = serveur.getPlayerList().getPlayerByName(x.nom)
      if (p) p.give(Item.of('argo:etoile_argo'))
    })
    argoOeuvreTitre(serveur, 'times', '20 100 40')
    argoOeuvreTitre(serveur, 'subtitle', JSON.stringify({ translate: 'argo.msg.oeuvre.epreuve.victoire_sous',
      'with': [String(n)], color: 'gold' }))
    argoOeuvreTitre(serveur, 'title', JSON.stringify({ translate: 'argo.msg.oeuvre.epreuve.victoire_titre',
      color: 'light_purple', bold: true }))
    serveur.runCommandSilent('execute as @a at @s run playsound minecraft:ui.toast.challenge_complete master @s ~ ~ ~ 1 1')
    let ou = 'execute in ' + e.dim + ' positioned ' + (e.x + 0.5) + ' ' + (e.y + 1) + ' ' + (e.z + 0.5) + ' run '
    ;[[3, 0], [-3, 0], [0, 3], [0, -3]].forEach(d => serveur.runCommandSilent(ou + 'summon minecraft:firework_rocket ~'
      + d[0] + ' ~ ~' + d[1] + ' {LifeTime:30,FireworksItem:{id:"minecraft:firework_rocket",count:1,components:'
      + '{"minecraft:fireworks":{flight_duration:1,explosions:[{shape:"burst",colors:[I;11141290,5592575],'
      + 'fade_colors:[I;16766720],has_trail:true,has_twinkle:true}]}}}}'))
  } else {
    serveur.tell(argoEpTexte('argo.msg.oeuvre.epreuve.' + raison).red())
  }
  console.info('oeuvre_epreuve : fin (' + raison + '), ' + e.rang + '/' + e.ombres.length + ' ombres, '
    + e.participants.length + ' participants, ' + retirees + ' ombres retirées')
}

// Chaque seconde pendant l'épreuve
const argoEpSeconde = serveur => {
  let e = argoEpEtat
  let niveau = argoEpNiveau(serveur, e.dim)
  if (!niveau) return argoEpFinir(serveur, 'quittee')
  let maintenant = argoEpHorloge(serveur)
  let socle = niveau.getBlock(e.x, e.y, e.z)
  if (!niveau.isLoaded(socle.pos)) return argoEpFinir(serveur, 'quittee')
  if (String(socle.id) !== 'argo:oeuvre_trophee') return argoEpFinir(serveur, 'oeuvre')
  let proches = argoEpParticipants(serveur, niveau)
  e.seul = proches > 0 ? 0 : e.seul + 1
  if (e.seul >= ARGO_EP.abandonDelai) return argoEpFinir(serveur, 'quittee')
  if (e.participants.length && e.participants.every(x => x.mort)) return argoEpFinir(serveur, 'defaite_morts')
  if (maintenant > e.limite) return argoEpFinir(serveur, 'defaite_temps')
  if (!e.en_cours) {
    if (maintenant >= e.suivante) argoEpInvoquer(serveur, niveau)
  } else {
    let ombres = argoEpOmbres(niveau, e).filter(x => !x.tags.contains('argo_epreuve_comptee'))
    // Ombre disparue sans être vaincue (retirée par un autre mod) : elle redescend
    if (!ombres.length) argoEpInvoquer(serveur, niveau)
    ombres.forEach(o => {
      if (o.distanceToSqr(e.x + 0.5, e.y, e.z + 0.5) > ARGO_EP.laisse * ARGO_EP.laisse) {
        let place = argoEpPlace(niveau, e)
        o.teleportTo(place[0], place[1], place[2])
      }
      if (!(o instanceof ArgoEpMob)) return
      let cible = o.getTarget()
      if (cible && cible.isPlayer() && !cible.isSpectator() && !cible.isCreative()) return
      let proche = null
      let d = ARGO_EP.portee * ARGO_EP.portee
      serveur.players.forEach(p => {
        if (String(p.level.dimension) !== e.dim || p.isSpectator() || p.isCreative()) return
        let dd = p.distanceToSqr(o.x, o.y, o.z)
        if (dd < d) { d = dd; proche = p }
      })
      if (proche) o.setTarget(proche)
    })
  }
  argoEpSauver(serveur)
  argoEpBarre(serveur)
}

ServerEvents.loaded(event => {
  let serveur = event.server
  let texte = String(serveur.persistentData.getString(ARGO_EP_CLE))
  if (!texte) return
  try { argoEpEtat = JSON.parse(texte) } catch (err) { argoEpEtat = null }
  if (argoEpEtat) argoEpFinir(serveur, 'interrompue')
})

ServerEvents.tick(event => {
  let serveur = event.server
  if (serveur.tickCount % 20 !== 7) return
  try {
    if (argoEpEtat) argoEpSeconde(serveur)
  } catch (err) {
    console.error('oeuvre_epreuve : ' + err)
  }
})

// Ombre d'une épreuve finie, restée dans un chunk déchargé (Œuvre quittée, redémarrage) : retirée dès qu'elle rentre dans le
// monde, quel que soit le moment où son chunk se recharge (2026-12-17 : un ménage de la zone en trois passages de 10 s
// manquait les entités chargées plus tard, sur disque froid). Une ombre appartient à l'épreuve en cours par sa marque
// argo_epreuve_n<début>.
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    let o = event.getEntity()
    if (event.getLevel().isClientSide() || !o.tags.contains('argo_epreuve')) return
    if (argoEpEtat && o.tags.contains('argo_epreuve_n' + argoEpEtat.debut)) return
    o.server.scheduleInTicks(1, () => o.discard())
  } catch (err) {
    console.error('oeuvre_epreuve (ombre orpheline) : ' + err)
  }
})

// Le coup qui tuerait une ombre la renvoie aux étoiles : elle ne meurt pas (ni butin, ni expérience, ni quête, ni compétence)
NativeEvents.onEvent(ArgoEpPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre'), event => {
  try {
    let o = event.getEntity()
    if (!o.tags.contains('argo_epreuve')) return
    let vie = Number(o.getHealth())
    if (Number(event.getNewDamage()) < vie - 0.01) return
    event.setNewDamage(Math.max(0, vie - 1))
    let serveur = o.server
    serveur.scheduleInTicks(1, () => argoEpVaincue(serveur, o))
  } catch (err) {
    console.error('oeuvre_epreuve (coup fatal) : ' + err)
  }
})

// Filet : une mort qui contourne les dégâts (vie posée à zéro) est annulée de même
NativeEvents.onEvent(ArgoEpPriorite.HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  let annuler = false
  let o = null
  try {
    o = event.getEntity()
    annuler = !o.isPlayer() && o.tags.contains('argo_epreuve')
  } catch (err) {
    annuler = false
  }
  if (!annuler) return
  event.setCanceled(true)
  o.setHealth(1)
  let serveur = o.server
  serveur.scheduleInTicks(1, () => argoEpVaincue(serveur, o))
})

// Participant tombé
NativeEvents.onEvent(ArgoEpPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  try {
    let p = event.getEntity()
    if (!argoEpEtat || !p.isPlayer()) return
    let x = argoEpEtat.participants.filter(q => q.u === String(p.uuid))[0]
    if (!x || x.mort) return
    x.mort = true
    argoEpSauver(p.server)
    p.server.tell(argoEpTexte('argo.msg.oeuvre.epreuve.mort', [String(p.username)]).red())
  } catch (err) {
    console.error('oeuvre_epreuve (mort) : ' + err)
  }
})

// Vex appelés par une ombre (Super Evoker) : ni expérience ni butin, sinon l'épreuve en donnerait à chaque reprise
const argoEpVex = o => {
  if (String(o.type) !== 'minecraft:vex') return false
  let maitre = o.getOwner()
  return !!maitre && maitre.tags.contains('argo_epreuve')  // jamais d'objet Java comparé à null (docs/pieges/outils.md)
}
;['net.neoforged.neoforge.event.entity.living.LivingExperienceDropEvent',
  'net.neoforged.neoforge.event.entity.living.LivingDropsEvent'].forEach(classe => {
  NativeEvents.onEvent(ArgoEpPriorite.HIGHEST, Java.loadClass(classe), event => {
    let vex = false
    try { vex = argoEpVex(event.getEntity()) } catch (err) { console.error('oeuvre_epreuve (vex) : ' + err) }
    if (vex) event.setCanceled(true)
  })
})
