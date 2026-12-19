// Nuit de horde (demande de l'hôte, 2026-12-12, docs/cadrage.md ; règles : docs/etudes/hordes.md, « Nuit de horde »).
// Un cor de la horde (argo:cor_horde_acteN, actes II à VI) sonné dans le monde normal fait tomber la nuit ; jusqu'à l'aube,
// chaque joueur présent dans le monde normal a sa horde de The Hordes (table de l'acte du cor), qui le traque où qu'il soit.
// - Quota d'équipe (décompte voulu par l'hôte le 2026-12-13 : la défense de la base fait partie du jeu) : créature de la nuit
//   tuée par un joueur, 1 ; par un compagnon (OwnableEntity : golems, servantes, dragons, animaux, à toute distance de son
//   maître ; golem construit par un joueur sans maître enregistré : Golem Overhaul, golem de fer) ou par une tourelle de Mekanism Turrets, 1/3 ; par un bloc piège ou un faux joueur, 0. Compte tenu en tiers
//   (entiers : aucune erreur d'arrondi), affiché arrondi à l'entier inférieur. Part de chaque participant, réduite pour
//   qui arrive en cours de nuit. Compte sur une barre de boss.
// - Victoire : aube, quota atteint, au moins un participant jamais mort : butin de la nuit (argo:nuit/acteN), expérience,
//   marque du serveur argo_nuit_acteN, et aux actes II à VI le sceau argo:sceau_acteN_nuit (chantier A) à qui n'est jamais mort,
//   tant que la clé de cet acte n'a pas été tournée (après, il ne sert plus).
//   Défaite : tous les participants morts une fois (fin immédiate) ou quota manqué.
//   On ne perd que le cor.
// - L'heure appartient à la nuit : lits refusés, et toute autre avance ou arrêt du temps (rituel du lever du soleil d'Ars
//   Nouveau, /time, sacs de couchage, règle doDaylightCycle) est ramenée à l'heure attendue, chaque tick.
// - Vagues : montée de VAGUE_DEBUT à VAGUE_HAUT créatures, une toutes les 30 s, puis une dernière vague immense avec un
//   champion de l'acte, ensuite plus rien jusqu'à l'aube. Réduction du mod à plusieurs joueurs proches gardée.
// - État dans les données du serveur (« argo_nuit ») : survit au redémarrage ; les hordes du mod aussi.
// - Pas de double récompense : hordes.js ne récompense pas une horde de nuit (marque « argo_nuit_horde » du joueur).
const ArgoNuitHordes = Java.loadClass('net.smileycorp.hordes.hordeevent.capability.HordeSavedData')
const ArgoNuitTables = Java.loadClass('net.smileycorp.hordes.hordeevent.data.HordeTableLoader')
const ArgoNuitId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoNuitJoueur = Java.loadClass('net.minecraft.server.level.ServerPlayer')
const ArgoNuitFaux = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayer')
const ArgoNuitProprio = Java.loadClass('net.minecraft.world.entity.OwnableEntity')
const ArgoNuitUUID = Java.loadClass('java.util.UUID')
const ArgoNuitLit = Java.loadClass('net.minecraft.world.entity.player.Player$BedSleepingProblem')
const ArgoNuitTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoNuitEffet = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const ArgoNuitEffets = Java.loadClass('net.minecraft.world.effect.MobEffects')
const ArgoNuitHauteur = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
const ArgoNuitMob = Java.loadClass('net.minecraft.world.entity.Mob')
const ArgoNuitGolem = Java.loadClass('net.minecraft.world.entity.animal.AbstractGolem')
const ArgoNuitObjets = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ITEM
const ArgoNuitAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoNuitModif = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const ArgoNuitOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')

const ARGO_NUIT = {
  debut: 13000,          // heure du jour posée au son du cor (tombée de la nuit)
  duree: 10000,          // jusqu'à l'aube (heure 23000) : 8 min 20 s, la nuit du jeu de base
  intervalle: 600,       // ticks entre deux vagues (réglage du mod)
  vagueDebut: 16,        // créatures de la première vague, avant la réduction du mod à plusieurs joueurs (8 avant le 2026-12-14)
  vagueHaut: 32,         // créatures de l'avant-dernière vague (16 avant le 2026-12-14)
  derniere: 14,          // numéro de la dernière vague (à 7 min), immense : FINALE fois vagueDebut, plus un champion
  finale: 3,
  champion: 10,          // un champion tué compte pour autant de créatures
  porteeChemin: 90,     // portée de suivi ajoutée (celle du mod : +75) : un chemin plus long que la portée est refusé
  noeuds: 16,            // budget de la recherche de chemin multiplié (fixé à la création : portée de base x 16 noeuds)
  // Créatures de la nuit en vie à moins de 160 blocs d'un participant, au plus, avant une vague : plafond, plus plafondAutre par
  // autre participant à moins de 160 blocs (avant le 2026-12-14 : 40 pour toute l'équipe groupée ; TPS, docs/etudes/hordes.md)
  plafond: 50,
  plafondAutre: 25,
  vieChampion: 3,        // vie du champion : multipliée par 1 + ce nombre
  vieMax: 2,             // vie d'une créature de la nuit (hors champion) : au plus vieMax fois la vie plancher de l'acte
  sbires: 8              // sbires (créatures invoquées par celles de la nuit) en vie à 32 blocs, au plus
}
// Par acte : quota d'un participant présent toute la nuit, expérience de la victoire, champion de la dernière vague, niveau de
// L2Hostility imposé aux créatures de la nuit et vie plancher (demande de l'hôte du 2026-12-14 : horde « bien trop faible et trop
// peu nombreuse »). Règles, contrôlées par scripts/hordes.py :
// - niveau : celui des royaumes de l'acte (Nether 15, III 20, IV 30, End 40, planètes 50 ; docs/ETAT.md), pas celui du monde normal ;
// - vie : 3 s de combat du joueur type de l'acte (dégâts des portails : 70 % du plafond de l'acte x 1,25, scripts/portails.py),
//   au plus VIE_MAX fois ce plancher (banc du 2026-12-14 : à l'acte V, Basilisk et Megalith à 930 s'entassaient, 8 tuées en 100 s) ;
// - quota : 55 % de la nuit en combat, au temps moyen par créature de la table (vie, niveau, dureté mesurée des portails).
const ARGO_NUIT_ACTES = {
  2: { quota: 135, xp: 600, champion: 'eternalnether:wither_skeleton_knight', niveau: 15, vie: 75 },
  3: { quota: 60, xp: 1000, champion: 'iceandfire:dread_knight', niveau: 20, vie: 98 },
  4: { quota: 90, xp: 1600, champion: 'cataclysm:aptrgangr', niveau: 30, vie: 154 },
  5: { quota: 75, xp: 2400, champion: 'divinerpg:megalith', niveau: 40, vie: 184 },
  6: { quota: 75, xp: 3200, champion: 'ad_astra:star_crawler', niveau: 50, vie: 221 }
}
// Traits de L2Hostility retirés aux créatures de la nuit : ceux que les portails refusent (portails.py), plus ceux qui créent des
// créatures hors de la nuit (ni comptées ni retirées à l'aube)
const ARGO_NUIT_TRAITS_EXCLUS = ['l2hostility:moonwalk', 'l2hostility:gravity', 'l2hostility:invisible', 'l2hostility:arena',
  'l2hostility:dispell', 'l2hostility:split', 'l2hostility:master']
const ArgoNuitL2H = Java.loadClass('dev.xkmc.l2hostility.init.registrate.LHMiscs')
const ARGO_NUIT_MONDE = 'minecraft:overworld'
const ARGO_NUIT_BARRE = 'argo:nuit_de_horde'
let argoNuitEtat = null      // copie de serveur.persistentData « argo_nuit » (JSON), null hors d'une nuit
let argoNuitAvertiTemps = 0  // dernier message « la nuit ne se laisse pas écourter » (temps du monde)

const argoNuitDire = msg => console.info('nuit de horde : ' + msg)

const argoNuitLire = serveur => {
  if (argoNuitEtat) return argoNuitEtat
  let texte = String(serveur.persistentData.getString('argo_nuit'))
  argoNuitEtat = texte ? JSON.parse(texte) : null
  return argoNuitEtat
}
const argoNuitEcrire = serveur => {
  if (argoNuitEtat) serveur.persistentData.putString('argo_nuit', JSON.stringify(argoNuitEtat))
  else serveur.persistentData.remove('argo_nuit')
}
const argoNuitHorloge = niveau => Number(niveau.getLevelData().getGameTime())
const argoNuitHeure = niveau => Number(niveau.getLevelData().getDayTime())
const argoNuitEcoule = serveur => argoNuitHorloge(serveur.overworld()) - argoNuitEtat.depart

// Horde du mod d'un joueur connecté (surcharge à nommer : docs/pieges/outils.md)
const argoNuitHordeDe = (serveur, joueur) =>
  ArgoNuitHordes.getData(serveur.overworld())['getEvent(net.minecraft.server.level.ServerPlayer)'](joueur)

// Acte le plus haut ouvert pour l'équipe (marques d'actes.js et cles.js), sinon celui du joueur
const argoNuitActeOuvert = (serveur, joueur) => {
  for (let a = 6; a >= 2; a--) {
    if (serveur.persistentData.getBoolean('argo_ouvert_argo_acte' + a) || joueur.stages.has('argo_acte' + a)) return a
  }
  return 1
}

const argoNuitDansLeMonde = joueur => String(joueur.level.dimension) === ARGO_NUIT_MONDE && joueur.isAlive()
  && !joueur.isSpectator() && !joueur.isCreative()

const argoNuitParticipant = (etat, uuid) => {
  let p = null
  etat.participants.forEach(x => { if (x.u === uuid) p = x })
  return p
}

const argoNuitQuota = etat => {
  let q = 0
  etat.participants.forEach(x => { q += x.part })
  return Math.max(1, Math.round(q))
}

// Créatures de la vague n (avant la réduction du mod) ; 0 : pas de vague
const argoNuitVague = n => {
  if (n < ARGO_NUIT.derniere) {
    return Math.round(ARGO_NUIT.vagueDebut + (ARGO_NUIT.vagueHaut - ARGO_NUIT.vagueDebut) * n / (ARGO_NUIT.derniere - 1))
  }
  return n === ARGO_NUIT.derniere ? ARGO_NUIT.vagueDebut * ARGO_NUIT.finale : 0
}

const argoNuitTexte = (cle, args) => {
  let t = Text.translate(cle)
  if (args && args.length === 1) t = Text.translate(cle, String(args[0]))
  if (args && args.length === 2) t = Text.translate(cle, String(args[0]), String(args[1]))
  if (args && args.length === 3) t = Text.translate(cle, String(args[0]), String(args[1]), String(args[2]))
  return t
}

const argoNuitBarre = serveur => {
  let etat = argoNuitEtat
  let quota = argoNuitQuota(etat)
  let reste = Math.max(0, Math.ceil((ARGO_NUIT.duree - argoNuitEcoule(serveur)) / 20))
  let temps = Math.floor(reste / 60) + ':' + ('0' + (reste % 60)).slice(-2)
  let nom = JSON.stringify({ translate: 'argo.nuit.barre', with: [String(argoNuitTues(etat)), String(quota), temps] })
  serveur.runCommandSilent('bossbar add ' + ARGO_NUIT_BARRE + ' ""')
  serveur.runCommandSilent('bossbar set ' + ARGO_NUIT_BARRE + ' name ' + nom)
  serveur.runCommandSilent('bossbar set ' + ARGO_NUIT_BARRE + ' color ' + (argoNuitAtteint(etat) ? 'green' : 'red'))
  serveur.runCommandSilent('bossbar set ' + ARGO_NUIT_BARRE + ' max ' + quota)
  serveur.runCommandSilent('bossbar set ' + ARGO_NUIT_BARRE + ' value ' + Math.min(argoNuitTues(etat), quota))
  serveur.runCommandSilent('bossbar set ' + ARGO_NUIT_BARRE + ' players @a')
}

// Horde de nuit d'un participant, jusqu'à l'aube et au-delà d'une vague (la nuit l'arrête avant le mod)
const argoNuitLancerHorde = (serveur, joueur) => {
  let reste = ARGO_NUIT.duree - argoNuitEcoule(serveur)
  if (reste <= 0) return
  let duree = (Math.ceil(reste / ARGO_NUIT.intervalle) + 1) * ARGO_NUIT.intervalle
  joueur.persistentData.putString('argo_nuit_horde', argoNuitEtat.id)
  serveur.runCommandSilent('hordes start ' + joueur.username + ' ' + duree + ' argo:acte' + argoNuitEtat.acte)
}

const argoNuitAjouter = (serveur, joueur) => {
  let etat = argoNuitEtat
  let ecoule = Math.max(0, argoNuitEcoule(serveur))
  let part = ARGO_NUIT_ACTES[etat.acte].quota * Math.max(0, 1 - ecoule / ARGO_NUIT.duree)
  etat.participants.push({ u: String(joueur.uuid), n: String(joueur.username), part: part, mort: false })
  argoNuitDire(joueur.username + ' participe (part du quota ' + Math.round(part) + ')')
  if (ecoule > 0) serveur.tell(argoNuitTexte('argo.nuit.arrivee', [joueur.username, argoNuitQuota(etat)]).gold())
}

// Le cor : vrai s'il a servi (consommé par l'appelant)
const argoNuitSonner = (joueur, acteCor) => {
  let serveur = joueur.server
  if (argoNuitLire(serveur)) {
    joueur.setStatusMessage(argoNuitTexte('argo.nuit.refus.encours').red())
    return false
  }
  if (String(joueur.level.dimension) !== ARGO_NUIT_MONDE) {
    joueur.setStatusMessage(argoNuitTexte('argo.nuit.refus.monde').red())
    return false
  }
  if (acteCor > argoNuitActeOuvert(serveur, joueur)) {
    joueur.setStatusMessage(argoNuitTexte('argo.nuit.refus.acte').red())
    return false
  }
  let occupe = false
  serveur.players.forEach(p => {
    try {
      let h = argoNuitHordeDe(serveur, p)
      if (h && h.isActive()) occupe = true
    } catch (err) {
      console.error('nuit de horde (horde en cours) : ' + err)
    }
  })
  if (occupe) {
    joueur.setStatusMessage(argoNuitTexte('argo.nuit.refus.horde').red())
    return false
  }
  let niveau = serveur.overworld()
  let jour = Math.floor(argoNuitHeure(niveau) / 24000)
  let heure = jour * 24000 + ARGO_NUIT.debut
  niveau.setDayTime(heure)
  argoNuitEtat = {
    id: String(argoNuitHorloge(niveau)), acte: acteCor, depart: argoNuitHorloge(niveau), heure: heure, jour: jour,
    tiers: 0, participants: [], sonneur: String(joueur.username)
  }
  serveur.players.forEach(p => { if (argoNuitDansLeMonde(p)) argoNuitAjouter(serveur, p) })
  argoNuitEcrire(serveur)
  serveur.tell(argoNuitTexte('argo.nuit.debut', [joueur.username, argoNuitQuota(argoNuitEtat)]).darkRed())
  serveur.runCommandSilent('playsound minecraft:event.raid.horn master @a ~ ~ ~ 1 0.7')
  serveur.players.forEach(p => { if (argoNuitDansLeMonde(p)) argoNuitLancerHorde(serveur, p) })
  argoNuitBarre(serveur)
  argoNuitDire('cor de l\'acte ' + acteCor + ' sonné par ' + joueur.username + ', ' + argoNuitEtat.participants.length
    + ' participants, quota ' + argoNuitQuota(argoNuitEtat))
  return true
}

// Créatures de la nuit encore là (chunks chargés) ; celles des chunks déchargés partent à leur chargement
const argoNuitRetirerCreatures = (serveur, id) => {
  // Relevées d'abord, retirées ensuite : retirer pendant le parcours casse la liste du jeu (vu au banc)
  let liste = []
  serveur.overworld().getAllEntities().forEach(e => {
    if (e && String(e.persistentData.getString('argo_nuit')) === id) liste.push(e)
  })
  liste.forEach(e => e.discard())
  return liste.length
}

const argoNuitFinir = (serveur, victoire, raison) => {
  let etat = argoNuitEtat
  let quota = argoNuitQuota(etat)
  // Nuit close d'abord : une erreur plus bas ne la fait pas rejouer à la seconde suivante
  argoNuitEtat = null
  argoNuitEcrire(serveur)
  serveur.players.forEach(p => {
    try {
      if (String(p.persistentData.getString('argo_nuit_horde')) !== etat.id) return
      let h = argoNuitHordeDe(serveur, p)
      if (h && h.isActive()) serveur.runCommandSilent('hordes stop ' + p.username)
      p.persistentData.remove('argo_nuit_horde')
      p.persistentData.remove('argo_nuit_champion')
    } catch (err) {
      console.error('nuit de horde (arrêt d\'une horde) : ' + err)
    }
  })
  let retirees = argoNuitRetirerCreatures(serveur, etat.id)
  serveur.runCommandSilent('bossbar remove ' + ARGO_NUIT_BARRE)
  let morts = 0
  etat.participants.forEach(x => { if (x.mort) morts++ })
  serveur.tell(argoNuitTexte(victoire ? 'argo.nuit.victoire' : 'argo.nuit.defaite.' + raison,
    [argoNuitTues(etat), quota, morts + '/' + etat.participants.length])[victoire ? 'gold' : 'red']())
  if (victoire) {
    serveur.persistentData.putBoolean('argo_nuit_acte' + etat.acte, true)
    let dus = String(serveur.persistentData.getString('argo_nuit_dus'))
    let enAttente = dus ? JSON.parse(dus) : {}
    etat.participants.forEach(x => {
      // Sceau d'acte (chantier A, docs/etudes/plan-sceaux.md) : aux participants jamais morts de la nuit ; code 10 + acte
      let du = x.mort ? etat.acte : 10 + etat.acte
      let p = serveur.getPlayerList().getPlayer(ArgoNuitUUID.fromString(x.u))
      if (p) argoNuitRecompenser(p, du)
      else enAttente[x.u] = (enAttente[x.u] || []).concat([du])
    })
    serveur.persistentData.putString('argo_nuit_dus', JSON.stringify(enAttente))
  }
  // La nuit de horde tient lieu de celle du calendrier si elle tombait cette nuit ou la suivante (hordes_calendrier.js)
  try {
    let jour = Math.floor(argoNuitHeure(serveur.overworld()) / 24000)
    if (Number(serveur.persistentData.getInt('argo_horde_jour')) <= jour + 1) argoHordesCalSuivante(serveur, jour)
  } catch (err) {
    console.error('nuit de horde (calendrier) : ' + err)
  }
  argoNuitDire((victoire ? 'victoire' : 'défaite (' + raison + ')') + ', acte ' + etat.acte + ', ' + (argoNuitTiers(etat) / 3).toFixed(1) + '/' + quota
    + ' tuées, ' + morts + '/' + etat.participants.length + ' morts, ' + retirees + ' créatures retirées')
}

// du : acte de la nuit, plus 10 si le joueur n'y est jamais mort (sceau de l'acte, seulement aux actes de ARGO_NUIT_SCEAUX,
// lus par scripts/quetes.py : un acte sans horde n'a pas de sceau de la nuit ; acte I exclu, sans horde ; acte VI : sceau porté
// à l'Œuvre, server_scripts/oeuvre.js, chantier C)
const ARGO_NUIT_SCEAUX = [2, 3, 4, 5, 6]
const argoNuitRecompenser = (joueur, du) => {
  let acte = du % 10
  joueur.giveExperiencePoints(ARGO_NUIT_ACTES[acte].xp)
  joueur.server.runCommandSilent('loot give ' + joueur.username + ' loot argo:nuit/acte' + acte)
  let sceau = ''
  if (du > 10 && ARGO_NUIT_SCEAUX.indexOf(acte) >= 0 && ARGO_ACTE_OUVERT <= acte) {
    sceau = 'argo:sceau_acte' + acte + '_nuit'
    // Objet créé par un autre chantier : rien s'il n'existe pas encore
    if (ArgoNuitObjets.containsKey(ArgoNuitId.parse(sceau))) joueur.give(Item.of(sceau))
    else sceau += ' (absent du registre)'
  }
  joueur.tell(argoNuitTexte('argo.nuit.recompense').gold())
  argoNuitDire(joueur.username + ' récompensé (acte ' + acte + (sceau ? ', sceau ' + sceau : '') + ')')
}

// Chaque seconde : participants, hordes, morts, barre, aube
const argoNuitSeconde = serveur => {
  let etat = argoNuitEtat
  serveur.players.forEach(p => {
    if (!argoNuitDansLeMonde(p)) return
    if (!argoNuitParticipant(etat, String(p.uuid))) argoNuitAjouter(serveur, p)
    let h = argoNuitHordeDe(serveur, p)
    if (!h || !h.isActive()) argoNuitLancerHorde(serveur, p)
  })
  if (etat.participants.length > 0 && etat.participants.every(x => x.mort)) {
    argoNuitFinir(serveur, false, 'morts')
    return
  }
  if (argoNuitEcoule(serveur) >= ARGO_NUIT.duree) {
    let victoire = argoNuitAtteint(etat) && etat.participants.some(x => !x.mort)
    argoNuitFinir(serveur, victoire, 'quota')
    return
  }
  argoNuitBarre(serveur)
  argoNuitEcrire(serveur)
}

ServerEvents.tick(event => {
  let serveur = event.server
  try {
    if (!argoNuitLire(serveur)) return
    // Heure attendue : départ de la nuit plus le temps écoulé ; tout écart (lit, rituel, commande, règle) est repris
    let niveau = serveur.overworld()
    let attendue = argoNuitEtat.heure + argoNuitEcoule(serveur)
    let heure = argoNuitHeure(niveau)
    if (heure !== attendue) {
      niveau.setDayTime(attendue)
      let maintenant = argoNuitHorloge(niveau)
      if (Math.abs(heure - attendue) > 40 && maintenant - argoNuitAvertiTemps > 200) {
        argoNuitAvertiTemps = maintenant
        serveur.tell(argoNuitTexte('argo.nuit.temps').red())
        argoNuitDire('heure ramenée de ' + heure + ' à ' + attendue)
      }
    }
    if (serveur.tickCount % 20 === 0) argoNuitSeconde(serveur)
  } catch (err) {
    console.error('nuit de horde (tick) : ' + err)
  }
})

ServerEvents.recipes(event => {
  // Cor de chevre au centre, deux composants de machine, quatre productions et deux matières propres à l'acte (tags de cles.js)
  let recettes = {
    2: { C: '#argo:composant_acte2', P: '#argo:production_acte2', X: 'minecraft:blaze_rod' },
    3: { C: '#argo:composant_acte3', P: '#argo:production_acte3', X: 'iceandfire:dread_shard' },
    4: { C: '#argo:composant_acte4', P: '#argo:production_acte4', X: '#argo:gemme_acte4' },
    5: { C: '#argo:composant_acte5', P: '#argo:production_acte5', X: 'minecraft:shulker_shell' },
    6: { C: '#argo:composant_acte5', P: 'ad_astra:ostrum_ingot', X: 'ad_astra:calorite_ingot' }
  }
  Object.keys(recettes).forEach(a => {
    let r = recettes[a]
    event.shaped('argo:cor_horde_acte' + a, ['CPC', 'PHP', 'XPX'], { C: r.C, P: r.P, X: r.X, H: 'minecraft:goat_horn' })
      .id('argo:cor_horde_acte' + a)
  })
})

ItemEvents.rightClicked(event => {
  let id = String(event.item.id)
  if (id.indexOf('argo:cor_horde_acte') !== 0) return
  let servi = false
  try {
    servi = argoNuitSonner(event.player, Number(id.slice(-1)))
  } catch (err) {
    console.error('nuit de horde (cor) : ' + err)
  }
  if (servi) event.item.shrink(1)
})

// Table, messages et marque des hordes de nuit (après hordes.js, qui a posé la table de l'acte du joueur)
NativeEvents.onEvent(Java.loadClass('net.smileycorp.hordes.common.event.HordeBuildSpawnDataEvent'), event => {
  try {
    let etat = argoNuitLire(event.getPlayer().server)
    if (!etat || String(event.getPlayer().persistentData.getString('argo_nuit_horde')) !== etat.id) return
    let donnees = event.getSpawnData()
    donnees.setTable(ArgoNuitTables.INSTANCE.getTable(ArgoNuitId.parse('argo:acte' + etat.acte)))
    donnees.setStartMessage('argo.nuit.traque')
    donnees.setEndMessage('argo.nuit.fin_horde')
  } catch (err) {
    console.error('nuit de horde (table) : ' + err)
  }
})

// Taille de chaque vague, d'après le temps écoulé de la nuit (même rythme pour qui arrive en cours de nuit)
NativeEvents.onEvent(Java.loadClass('net.smileycorp.hordes.common.event.HordeStartWaveEvent'), event => {
  try {
    let joueur = event.getPlayer()
    let etat = argoNuitLire(joueur.server)
    if (!etat || String(joueur.persistentData.getString('argo_nuit_horde')) !== etat.id) return
    let n = Math.round(argoNuitEcoule(joueur.server) / ARGO_NUIT.intervalle)
    let voulu = argoNuitVague(n)
    if (voulu <= 0) {
      event.setCanceled(true)
      return
    }
    // Réduction du mod à plusieurs joueurs proches (getMobCount) gardée en proportion
    let base = Number(event.getSpawnData().getSpawnAmount())
    let reduit = base > 0 ? Number(event.getCount()) / base : 1
    let compte = Math.max(1, Math.round(voulu * reduit))
    // Plafond de créatures de la nuit en vie autour du joueur (TPS : à trois joueurs sans plafond, 3 TPS au banc) ; une équipe qui
    // tue garde des vagues entières, une équipe qui laisse s'entasser n'en reçoit pas plus
    let vivantes = joueur.serverLevel().getEntitiesOfClass(ArgoNuitMob, joueur.getBoundingBox().inflate(160)).stream()
      .filter(e => e.isAlive() && e.persistentData.contains('argo_nuit')).count()
    let proches = 0
    joueur.server.players.forEach(p => {
      if (String(p.uuid) !== String(joueur.uuid) &&argoNuitDansLeMonde(p) && argoNuitParticipant(etat, String(p.uuid))
        && joueur.distanceToSqr(p.getX(), p.getY(), p.getZ()) <= 160 * 160) proches++
    })
    compte = Math.min(compte, ARGO_NUIT.plafond + ARGO_NUIT.plafondAutre * proches - Number(vivantes))
    if (n === ARGO_NUIT.derniere) {
      joueur.persistentData.putBoolean('argo_nuit_champion', true)
      joueur.server.scheduleInTicks(40, () => {
        try { argoNuitChampionSecours(joueur) } catch (err) { console.error('nuit de horde (champion) : ' + err) }
      })
      joueur.tell(argoNuitTexte('argo.nuit.derniere').darkRed())
    }
    if (compte <= 0) event.setCanceled(true)
    else event.setCount(compte)
  } catch (err) {
    console.error('nuit de horde (vague) : ' + err)
  }
})

// Champion de l'acte, à la dernière vague, là où est apparue sa première créature ; si le plafond du mod (100 créatures en
// vie) empêche toute la vague, en surface à 40 blocs du joueur, deux secondes plus tard
const argoNuitChampion = (joueur, x, y, z) => {
  let etat = argoNuitEtat
  if (!etat || !joueur.persistentData.getBoolean('argo_nuit_champion')) return
  joueur.persistentData.remove('argo_nuit_champion')
  let type = ArgoNuitTypes.get(ArgoNuitId.parse(ARGO_NUIT_ACTES[etat.acte].champion))
  let champion = type.create(joueur.serverLevel())
  if (!champion) return
  champion.setPos(x, y, z)
  champion.persistentData.putString('argo_nuit', etat.id)
  champion.persistentData.putBoolean('argo_horde', true)
  champion.persistentData.putBoolean('argo_nuit_champion', true)
  champion.setCustomName(argoNuitTexte('argo.nuit.champion'))
  champion.setCustomNameVisible(true)
  champion.setPersistenceRequired()
  joueur.serverLevel().addFreshEntity(champion)
  argoNuitRenforcer(champion, etat.acte)
  let vie = champion.getAttribute(ArgoNuitAttributs.MAX_HEALTH)
  if (vie) {
    vie.addPermanentModifier(new ArgoNuitModif(ArgoNuitId.parse('argo:nuit_champion'), ARGO_NUIT.vieChampion,
      ArgoNuitOperation.ADD_MULTIPLIED_TOTAL))
    champion.setHealth(champion.getMaxHealth())
  }
  argoNuitTraque(champion)
  // Lueur toute la nuit (setGlowingTag est invisible pour KubeJS)
  champion.addEffect(new ArgoNuitEffet(ArgoNuitEffets.GLOWING, ARGO_NUIT.duree, 0, false, false))
  // Le mod lui donne sa traque du joueur, comme aux autres créatures de la horde
  argoNuitHordeDe(joueur.server, joueur).registerEntity(champion, joueur)
  argoNuitDire('champion ' + ARGO_NUIT_ACTES[etat.acte].champion + ' pour ' + joueur.username + ' en '
    + Math.round(x) + ' ' + Math.round(y) + ' ' + Math.round(z))
}

const argoNuitChampionSecours = joueur => {
  if (!joueur.persistentData.getBoolean('argo_nuit_champion') || !joueur.isAlive()) return
  let niveau = joueur.serverLevel()
  let angle = Math.random() * 2 * Math.PI
  let x = Math.floor(joueur.getX() + 40 * Math.cos(angle)), z = Math.floor(joueur.getZ() + 40 * Math.sin(angle))
  let y = niveau.getHeight(ArgoNuitHauteur.MOTION_BLOCKING_NO_LEAVES, x, z)
  argoNuitChampion(joueur, x + 0.5, y, z + 0.5)
}

// Recherche de chemin des créatures de la nuit (2026-12-13, base de l'hôte : escalier en colimaçon à 24 blocs sous terre) :
// avec les réglages du mod, 0 chemin depuis le haut de l'escalier ; avec ceux-ci, 7 sur 7 jusqu'à 75 blocs
const argoNuitTraque = creature => {
  creature.getNavigation().setMaxVisitedNodesMultiplier(ARGO_NUIT.noeuds)
  let suivi = creature.getAttribute(ArgoNuitAttributs.FOLLOW_RANGE)
  if (suivi && !suivi.hasModifier(ArgoNuitId.parse('argo:nuit_traque'))) suivi.addPermanentModifier(new ArgoNuitModif(
    ArgoNuitId.parse('argo:nuit_traque'), ARGO_NUIT.porteeChemin, ArgoNuitOperation.ADD_VALUE))
}

// Niveau de L2Hostility de l'acte (au lieu de celui du monde normal, où la nuit se joue), traits exclus retirés, vie plancher de
// l'acte, filet des élites (étiquette lue par boss_coups.js : au plus ~1/6 de la vie du joueur type par coup). Même méthode que
// portails.js : modificateurs de L2Hostility retirés (argoBLRetirer, boss_l2hostility.js), puis reinit au niveau voulu (la
// difficulté propre au joueur le plus proche s'y ajoute, comme partout).
const argoNuitRenforcer = (creature, acte) => {
  let regle = ARGO_NUIT_ACTES[acte]
  if (!creature.isAlive() || !regle) return
  creature.addTag('argo_nuit_vague')
  let cap = ArgoNuitL2H.MOB.type().getOrCreate(creature)
  if (cap.isInitialized() && typeof argoBLRetirer === 'function') argoBLRetirer(creature)
  cap.reinit(creature, regle.niveau, false)
  let traits = cap.traits.keySet().toArray()
  for (let i = 0; i < traits.length; i++) {
    if (ARGO_NUIT_TRAITS_EXCLUS.indexOf(String(traits[i])) >= 0) cap.removeTrait(traits[i])
  }
  cap.syncToClient(creature)
  let vie = creature.getAttribute(ArgoNuitAttributs.MAX_HEALTH)
  let id = ArgoNuitId.parse('argo:nuit_vie')
  let cible = Math.min(Math.max(Number(creature.getMaxHealth()), regle.vie), regle.vie * ARGO_NUIT.vieMax)
  if (vie && !vie.hasModifier(id) && Math.abs(cible - Number(creature.getMaxHealth())) > 0.5) {
    vie.addPermanentModifier(new ArgoNuitModif(id, cible / Number(creature.getMaxHealth()) - 1,
      ArgoNuitOperation.ADD_MULTIPLIED_TOTAL))
  }
  creature.setHealth(creature.getMaxHealth())
}

// Créature de la nuit : marquée, renforcée au tick suivant (dans le monde, à sa place) ; à la dernière vague, la première est
// accompagnée du champion de l'acte
NativeEvents.onEvent(Java.loadClass('net.smileycorp.hordes.common.event.HordeSpawnEntityEvent'), event => {
  try {
    let joueur = event.getPlayer()
    let etat = argoNuitLire(joueur.server)
    if (!etat || String(joueur.persistentData.getString('argo_nuit_horde')) !== etat.id) return
    let creature = event.getEntity()
    creature.persistentData.putString('argo_nuit', etat.id)
    argoNuitTraque(creature)
    let acte = etat.acte
    joueur.server.scheduleInTicks(1, () => {
      try {
        argoNuitRenforcer(creature, acte)
      } catch (err) {
        console.error('nuit de horde (renfort) : ' + err)
      }
    })
    // Position de la créature lue au tick suivant (encore 0 0 0 pendant l'événement, vu au banc)
    if (joueur.persistentData.getBoolean('argo_nuit_champion')) joueur.server.scheduleInTicks(1, () => {
      try {
        if (creature.isAlive()) argoNuitChampion(joueur, creature.getX(), creature.getY(), creature.getZ())
      } catch (err) {
        console.error('nuit de horde (champion) : ' + err)
      }
    })
  } catch (err) {
    console.error('nuit de horde (apparition) : ' + err)
  }
})

// Créature de la nuit transformée (Pygro Brute d'Ad Astra en zombified pygro dans le monde normal, banc du 2026-12-14 ; zombie
// noyé...) : la nouvelle garde la nuit (compte, retrait à l'aube, traque, renfort), sinon elle sortait du jeu de la nuit
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingConversionEvent$Post'), event => {
  try {
    let avant = event.getEntity()
    let id = String(avant.persistentData.getString('argo_nuit'))
    if (!id) return
    let etat = argoNuitLire(avant.server)
    if (!etat || etat.id !== id) return
    let apres = event.getOutcome()
    apres.persistentData.putString('argo_nuit', id)
    apres.persistentData.putBoolean('argo_horde', true)
    if (avant.persistentData.getBoolean('argo_nuit_champion')) apres.persistentData.putBoolean('argo_nuit_champion', true)
    argoNuitTraque(apres)
    argoNuitRenforcer(apres, etat.acte)
  } catch (err) {
    console.error('nuit de horde (transformation) : ' + err)
  }
})

// Créature née d'une créature de la nuit (banc du 2026-12-14 : sbires de la Dread Lich, qui portent l'identifiant de leur maître ;
// tangled_skull d'Eternal Starlight ; sans filet, coups jusqu'à 30 % de la vie, jamais retirés à l'aube) : sbire de la nuit. Pendant
// une nuit, toute créature hostile qui apparaît dans le monde normal à 3 blocs au plus d'une créature de la nuit (vivante ou
// mourante), ou dont le maître en est une. Lue au tick suivant (maître et position posés autour de l'apparition). Filet des
// élites, traque, retrait à l'aube ; ni renfort ni compte (banc du 2026-12-14, acte III : sbires renforcés, 8,8 PV/s reçus au
// lieu de 2,5, et une Lich devenait une source de quota sans fin).
const ArgoNuitEnnemi = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const argoNuitParent = (e, id) => {
  try {
    let m = e.getCommander ? e.getCommander() : null
    if (m && String(m.persistentData.getString('argo_nuit')) === id) return true
  } catch (err) { /* sans maître lisible */ }
  return e.level.getEntitiesOfClass(ArgoNuitMob, e.getBoundingBox().inflate(3)).stream()
    .anyMatch(x => x !== e && String(x.persistentData.getString('argo_nuit')) === id)
}
EntityEvents.spawned(event => {
  try {
    let e = event.entity
    if (!e || e.isPlayer() || !(e instanceof ArgoNuitEnnemi) || String(e.level.dimension) !== ARGO_NUIT_MONDE) return
    let etat = argoNuitLire(event.server)
    if (!etat || e.persistentData.contains('argo_nuit')) return
    let id = etat.id
    // Transformation sans l'événement de NeoForge (Pygro Brute d'Ad Astra : convertTo puis retrait ; banc du 2026-12-14) :
    // l'ancienne créature est encore là, à la même place, quand la nouvelle entre dans le monde
    let ancienne = e.level.getEntitiesOfClass(ArgoNuitMob, e.getBoundingBox().inflate(0.3)).stream()
      .filter(x => String(x.persistentData.getString('argo_nuit')) === id && String(x.type) !== String(e.type)).findFirst()
    if (ancienne.isPresent()) {
      let a = ancienne.get()
      e.persistentData.putString('argo_nuit', id)
      e.persistentData.putBoolean('argo_horde', true)
      if (a.persistentData.getBoolean('argo_nuit_champion')) e.persistentData.putBoolean('argo_nuit_champion', true)
      if (a.persistentData.getBoolean('argo_nuit_sbire')) e.persistentData.putBoolean('argo_nuit_sbire', true)
      event.server.scheduleInTicks(1, () => {
        try {
          argoNuitTraque(e)
          if (e.persistentData.getBoolean('argo_nuit_sbire')) e.addTag('argo_nuit_vague')
          else argoNuitRenforcer(e, etat.acte)
        } catch (err) {
          console.error('nuit de horde (transformation) : ' + err)
        }
      })
      return
    }
    event.server.scheduleInTicks(1, () => {
      try {
        if (!e.isAlive() || e.persistentData.contains('argo_nuit') || !argoNuitParent(e, id)) return
        // Au plus ARGO_NUIT.sbires sbires en vie à 32 blocs (banc, acte III : la Lich portait les coups reçus à 18 % de la vie par
        // seconde, plus qu'aux actes IV et V) ; les suivants sont retirés
        let sbires = e.level.getEntitiesOfClass(ArgoNuitMob, e.getBoundingBox().inflate(32)).stream()
          .filter(x => x.isAlive() && x.persistentData.getBoolean('argo_nuit_sbire')).count()
        if (Number(sbires) >= ARGO_NUIT.sbires) {
          e.discard()
          return
        }
        e.persistentData.putString('argo_nuit', id)
        e.persistentData.putBoolean('argo_nuit_sbire', true)
        e.addTag('argo_nuit_vague')
        argoNuitTraque(e)
      } catch (err) {
        console.error('nuit de horde (invocation) : ' + err)
      }
    })
  } catch (err) {
    console.error('nuit de horde (invocation) : ' + err)
  }
})

// Compte de la nuit, en tiers de créature (joueur 3, compagnon ou tourelle 1) ; « tues » des nuits d'avant la 0.3.48
const argoNuitTiers = etat => (etat.tiers === undefined ? 3 * (etat.tues || 0) : etat.tiers)
const argoNuitTues = etat => Math.floor(argoNuitTiers(etat) / 3)
const argoNuitAtteint = etat => argoNuitTiers(etat) >= 3 * argoNuitQuota(etat)

// Créature de la nuit tuée : 1 par un joueur réel, 1/3 par un compagnon ou une tourelle, 0 autrement
EntityEvents.death(event => {
  try {
    let victime = event.entity
    if (!victime || victime.isPlayer()) return
    let etat = argoNuitLire(event.server)
    if (!etat || String(victime.persistentData.getString('argo_nuit')) !== etat.id) return
    if (victime.persistentData.getBoolean('argo_nuit_sbire')) return
    let type = String(event.source.getType())
    let auteur = event.source.actual
    let tiers = 0
    if (type.indexOf('mekanism_turrets') === 0) tiers = 1
    else if (auteur instanceof ArgoNuitJoueur) tiers = auteur instanceof ArgoNuitFaux ? 0 : 3
    else if (auteur instanceof ArgoNuitProprio && auteur.getOwnerUUID()) tiers = 1
    // Golems construits par un joueur sans maître enregistré (Golem Overhaul, golem de fer) : compagnons aussi
    else if (auteur instanceof ArgoNuitGolem && auteur.isPlayerCreated && auteur.isPlayerCreated()) tiers = 1
    if (tiers === 0) return
    let valeur = victime.persistentData.getBoolean('argo_nuit_champion') ? ARGO_NUIT.champion : 1
    etat.tiers = argoNuitTiers(etat) + tiers * valeur
  } catch (err) {
    console.error('nuit de horde (créature tuée) : ' + err)
  }
})

// Vraie mort d'un participant (une mise à terre de Hardcore Revival annule l'événement avant cette priorité) ; confirmée
// au tick suivant (un sauvetage peut encore rendre de la vie)
NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
    try {
      let joueur = event.getEntity()
      if (!(joueur instanceof ArgoNuitJoueur) || joueur instanceof ArgoNuitFaux) return
      let serveur = joueur.server
      let etat = argoNuitLire(serveur)
      if (!etat) return
      let p = argoNuitParticipant(etat, String(joueur.uuid))
      if (!p || p.mort) return
      serveur.scheduleInTicks(1, () => {
        try {
          if (!argoNuitEtat || argoNuitEtat.id !== etat.id || !(joueur.isDeadOrDying() || joueur.isRemoved())) return
          p.mort = true
          argoNuitEcrire(serveur)
          argoNuitDire(p.n + ' mort')
        } catch (err) {
          console.error('nuit de horde (mort confirmée) : ' + err)
        }
      })
    } catch (err) {
      console.error('nuit de horde (mort) : ' + err)
    }
  })

// Lits, sacs de couchage et hamacs refusés jusqu'à l'aube
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.CanPlayerSleepEvent'), event => {
  try {
    if (!argoNuitLire(event.getEntity().server)) return
    event.setProblem(ArgoNuitLit.OTHER_PROBLEM)
    event.getEntity().setStatusMessage(argoNuitTexte('argo.nuit.lit').red())
  } catch (err) {
    console.error('nuit de horde (lit) : ' + err)
  }
})

// Créature d'une nuit finie, chargée avec son chunk : retirée
EntityEvents.spawned(event => {
  try {
    let e = event.entity
    if (!e || e.isPlayer()) return
    let id = String(e.persistentData.getString('argo_nuit'))
    if (!id) return
    let etat = argoNuitLire(event.server)
    if (etat && etat.id === id) return
    event.server.scheduleInTicks(1, () => { if (e.isAlive()) e.discard() })
  } catch (err) {
    console.error('nuit de horde (créature restante) : ' + err)
  }
})

// Connexion : horde d'une nuit finie arrêtée, récompense due donnée
PlayerEvents.loggedIn(event => {
  let joueur = event.player
  let serveur = event.server
  try {
    let id = String(joueur.persistentData.getString('argo_nuit_horde'))
    let etat = argoNuitLire(serveur)
    if (id && (!etat || etat.id !== id)) {
      joueur.persistentData.remove('argo_nuit_horde')
      joueur.persistentData.remove('argo_nuit_champion')
      serveur.scheduleInTicks(20, () => {
        let h = argoNuitHordeDe(serveur, joueur)
        if (h && h.isActive()) serveur.runCommandSilent('hordes stop ' + joueur.username)
      })
    }
    let dus = String(serveur.persistentData.getString('argo_nuit_dus'))
    if (!dus) return
    let enAttente = JSON.parse(dus)
    let actes = enAttente[String(joueur.uuid)]
    if (!actes) return
    delete enAttente[String(joueur.uuid)]
    serveur.persistentData.putString('argo_nuit_dus', JSON.stringify(enAttente))
    actes.forEach(a => argoNuitRecompenser(joueur, a))
  } catch (err) {
    console.error('nuit de horde (connexion) : ' + err)
  }
})
