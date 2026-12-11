// Défenses personnelles trop fortes contre les boss (demande de l'hôte du 2026-12-09, tour 108 : brider la survie tirée
// de Mahou Tsukai, le Juggernaut de poche et tout autre élément trop fort).
// Contre un boss (coup dont l'auteur est un boss, ou joueur en combat de boss : soins_combat.js), le temps du coup :
//   - Juggernaut de poche (Inventory Pets, acte VI) : son bouclier annulait tout coup et affaiblissait l'attaquant
//     (Weakness 20 s) ; Creeper de poche (acte III) : il annulait tout dégât d'explosion. Mis de côté (barre d'accès rapide
//     et main gauche) avant le gestionnaire du mod, rendus après lui : ni l'un ni l'autre ne joue contre un boss.
//   - Échange de dégâts de Mahou Tsukai (absorption : cinq coups ramenés à 1, acte IV ; usages gardés sur le joueur,
//     IMahou.getDamageExchangeUses) : usages mis à zéro le temps du coup, puis rendus. Les autres défenses du mod sont déjà
//     sans effet contre un boss (mahou.js, point 7 ; collection de morts : sauvetages.js).
// En combat de boss, l'absorption d'un joueur ne dépasse pas 8 (Absorption II), comme Resistance ramenée au niveau II
// (soins_combat.js) : Iron Golem de poche (Absorption V, 20 à chaque renouvellement), pommes de Totemic Gold, Enchanted
// Golden Apple... En combat de boss, Lune, Soleil et Dubstep de poche (ils soulèvent ou repoussent les boss) se rangent
// dans le sac, remis à leur case après le combat. Hors combat de boss, rien ne change.
// Soins des compagnons : entiers les 5 premières minutes d'un combat de boss, puis en baisse jusqu'à 10 % (plus bas).
// Essai : scripts/essais_banc/zz_essai_defenses_boss.js.
const ArgoDBPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoDBEntrant = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent')
const ARGO_DB_FAMILIERS = ['inventorypets:pet_juggernaut', 'inventorypets:pet_creeper']
const ARGO_DB_ABSORPTION = 8
const ArgoDBMahou = Platform.isLoaded('mahoutsukai') ? Java.loadClass('stepsword.mahoutsukai.util.Utils') : null
let argoDBCaches = {}       // uuid -> [{ slot, pile }] : familiers mis de côté le temps d'un coup
let argoDBMahouUsages = {}  // uuid -> usages d'échange de dégâts suspendus
let argoDBAvertis = {}      // uuid -> temps du dernier message

const argoDBEnCombat = joueur => {
  try {
    return (typeof argoSCEnCombat === 'function' && argoSCEnCombat(joueur))
      || (typeof argoSCEnCombatSpecial === 'function' && argoSCEnCombatSpecial(joueur))
  } catch (err) {
    return false
  }
}

const argoDBCoupDeBoss = source => {
  try {
    let auteur = typeof argoBossAuteur === 'function' ? argoBossAuteur(source) : null
    return !!auteur && typeof argoEstBoss === 'function' && argoEstBoss(auteur)
  } catch (err) {
    return false
  }
}

const argoDBDire = (joueur, texte) => {
  let cle = String(joueur.uuid)
  let t = Number(joueur.level.getLevelData().getGameTime())
  if (argoDBAvertis[cle] !== undefined && t - argoDBAvertis[cle] < 600) return
  argoDBAvertis[cle] = t
  joueur.setStatusMessage(Text.gold(texte))
}

// Rend ce qui a été mis de côté (familiers à leur case, sinon ailleurs, sinon aux pieds ; usages de Mahou)
const argoDBRendre = joueur => {
  let cle = String(joueur.uuid)
  let mis = argoDBCaches[cle]
  if (mis) {
    delete argoDBCaches[cle]
    let inv = joueur.getInventory()
    mis.forEach(m => {
      if (m.main) {
        if (joueur.getOffhandItem().isEmpty()) joueur.setItemSlot('offhand', m.pile)
        else if (!inv.add(m.pile)) joueur.drop(m.pile, false)
      } else if (inv.getItem(m.slot).isEmpty()) inv.setItem(m.slot, m.pile)
      else if (!inv.add(m.pile)) joueur.drop(m.pile, false)
    })
  }
  let usages = argoDBMahouUsages[cle]
  if (usages !== undefined) {
    delete argoDBMahouUsages[cle]
    let m = ArgoDBMahou ? ArgoDBMahou.getPlayerMahou(joueur) : null
    if (m) m.setDamageExchangeUses(Number(m.getDamageExchangeUses()) + usages)
  }
}

// Avant les mods : familiers mis de côté, usages de Mahou suspendus ; rendus au plus bas, et au tick suivant si un mod
// a annulé le coup entre-temps (le plus bas ne voit pas un coup annulé)
NativeEvents.onEvent(ArgoDBPriorite.HIGHEST, ArgoDBEntrant, event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || !(event.getAmount() > 0)) return
    if (!argoDBEnCombat(j) && !argoDBCoupDeBoss(event.getSource())) return
    let cle = String(j.uuid)
    let mis = argoDBCaches[cle] || []
    let inv = j.getInventory()
    for (let i = 0; i < 9; i++) {
      let pile = inv.getItem(i)
      if (!pile.isEmpty() && ARGO_DB_FAMILIERS.indexOf(String(pile.id)) >= 0) {
        mis.push({ slot: i, pile: pile.copy() })
        inv.setItem(i, Item.of('minecraft:air'))
      }
    }
    let gauche = j.getOffhandItem()
    if (!gauche.isEmpty() && ARGO_DB_FAMILIERS.indexOf(String(gauche.id)) >= 0) {
      mis.push({ main: true, pile: gauche.copy() })
      j.setItemSlot('offhand', Item.of('minecraft:air'))
    }
    let suspendu = false
    if (ArgoDBMahou) {
      let m = ArgoDBMahou.getPlayerMahou(j)
      let usages = m ? Number(m.getDamageExchangeUses()) : 0
      if (usages > 0) {
        m.setDamageExchangeUses(0)
        argoDBMahouUsages[cle] = (argoDBMahouUsages[cle] || 0) + usages
        suspendu = true
      }
    }
    if (mis.length > 0) argoDBCaches[cle] = mis
    if (mis.length > 0 || suspendu) {
      let serveur = j.server
      serveur.scheduleInTicks(1, () => {
        try {
          serveur.players.forEach(p => { if (String(p.uuid) === cle) argoDBRendre(p) })
        } catch (err) {
          console.error('défenses de boss (filet) : ' + err)
        }
      })
      argoDBDire(j, mis.length > 0 ? 'Face à un boss, le Juggernaut et le Creeper de poche restent sans effet.'
        : 'Face à un boss, l\'échange de dégâts de Mahou Tsukai reste sans effet.')
    }
  } catch (err) {
    console.error('défenses de boss : ' + err)
  }
})

NativeEvents.onEvent(ArgoDBPriorite.LOWEST, ArgoDBEntrant, event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer()) return
    let cle = String(j.uuid)
    if (argoDBCaches[cle] || argoDBMahouUsages[cle] !== undefined) argoDBRendre(j)
  } catch (err) {
    console.error('défenses de boss (rendu) : ' + err)
  }
})

// Absorption plafonnée en combat de boss (chaque demi-seconde)
const argoDBPlafonner = joueur => {
  if (!(Number(joueur.getAbsorptionAmount()) > ARGO_DB_ABSORPTION) || !argoDBEnCombat(joueur)) return
  joueur.setAbsorptionAmount(ARGO_DB_ABSORPTION)
  argoDBDire(joueur, 'Face à un boss, l\'absorption ne dépasse pas quatre cœurs.')
}

// Lune, Soleil et Dubstep de poche (Inventory Pets, acte III) : depuis la barre, ils soulèvent, mettent en orbite ou
// repoussent toute créature proche, boss compris (le mod n'en excepte aucun) : un boss de corps à corps flotterait,
// impuissant. En combat de boss, rangés dans le sac (case libre, sinon échangés avec un objet du sac), remis à leur
// case de la barre une fois le combat fini si elle est libre.
const ARGO_DB_RANGES = ['inventorypets:pet_moon', 'inventorypets:pet_sun', 'inventorypets:pet_dubstep']
let argoDBRanges = {}   // uuid -> [{ de : case de la barre (-1 : main gauche), vers : case du sac }]

const argoDBRanger = joueur => {
  let cle = String(joueur.uuid)
  let inv = joueur.getInventory()
  let enCombat = argoDBEnCombat(joueur)
  if (!enCombat) {
    let faits = argoDBRanges[cle]
    if (!faits) return
    delete argoDBRanges[cle]
    faits.forEach(f => {
      let pile = inv.getItem(f.vers)
      if (pile.isEmpty() || ARGO_DB_RANGES.indexOf(String(pile.id)) < 0) return
      if (f.de < 0) {
        if (!joueur.getOffhandItem().isEmpty()) return
        joueur.setItemSlot('offhand', pile.copy())
      } else {
        if (!inv.getItem(f.de).isEmpty()) return
        inv.setItem(f.de, pile.copy())
      }
      inv.setItem(f.vers, Item.of('minecraft:air'))
    })
    return
  }
  let faits = argoDBRanges[cle] || []
  let place = depuis => {
    for (let v = 9; v < 36; v++) if (inv.getItem(v).isEmpty()) return v
    for (let v = 35; v >= 9; v--) if (ARGO_DB_RANGES.indexOf(String(inv.getItem(v).id)) < 0) return v
    return -1
  }
  let ranges = 0
  for (let i = -1; i < 9; i++) {
    let pile = i < 0 ? joueur.getOffhandItem() : inv.getItem(i)
    if (pile.isEmpty() || ARGO_DB_RANGES.indexOf(String(pile.id)) < 0) continue
    let v = place(i)
    if (v < 0) continue
    let autre = inv.getItem(v).copy()
    inv.setItem(v, pile.copy())
    if (i < 0) joueur.setItemSlot('offhand', autre)
    else inv.setItem(i, autre)
    faits.push({ de: i, vers: v })
    ranges++
  }
  if (ranges > 0) {
    argoDBRanges[cle] = faits
    argoDBDire(joueur, 'Face à un boss, la Lune, le Soleil et le Dubstep de poche se rangent dans le sac.')
  }
}

ServerEvents.tick(event => {
  try {
    if (event.server.tickCount % 10 !== 4) return
    event.server.players.forEach(p => {
      argoDBPlafonner(p)
      argoDBRanger(p)
    })
  } catch (err) {
    console.error('défenses de boss (absorption, familiers) : ' + err)
  }
})

// Effets qui figent un boss sur place, posés par des sorts ou des objets de joueur : refusés sur les boss (comme les
// effets de Mahou Tsukai, mahou.js) : Snared d'Ars Nouveau (Glyph of Snare), Paralyze de Cyclic, Incarceration de L2
// Complements, Frozen d'Ice and Fire (acier de dragon de glace, souffle des dragons de glace apprivoisés), Paralyzed de
// Bumblezone. Stun de Cataclysm et effets de Legendary Monsters laissés : leurs boss s'en servent eux-mêmes.
const ARGO_DB_FIGEANTS = ['ars_nouveau:snared', 'cyclic:stun', 'l2complements:incarceration', 'iceandfire:frozen',
  'the_bumblezone:paralyzed']
const ArgoDBResultat = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable$Result')

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable'), event => {
  try {
    let instance = event.getEffectInstance()
    if (!instance || typeof argoEstBoss !== 'function') return
    let effet = String(instance.getEffect().unwrapKey().get().location())
    if (ARGO_DB_FIGEANTS.indexOf(effet) < 0 || !argoEstBoss(event.getEntity())) return
    event.setResult(ArgoDBResultat.DO_NOT_APPLY)
  } catch (err) {
    console.error('défenses de boss (effets) : ' + err)
  }
})

// Soins des compagnons en combat de boss, progressifs (règle de l'hôte du 2026-12-10, qui remplace le dixième fixe du
// tour 108) : un compagnon (créature dont le maître est un joueur : animaux apprivoisés et de Redomesticate, dragons,
// golems de Modular Golems, invocations...) garde ses soins entiers pendant les 5 premières minutes de combat de boss de
// son maître ; ensuite, 18 % de moins par tranche de 30 s, jusqu'à 10 % (5 min 30 : 82 %, 6 min : 64 %, 6 min 30 : 46 %,
// 7 min : 28 %, 7 min 30 et après : 10 %). Hors combat de boss, soins entiers.
// Temps de combat du maître : chaque seconde où il est lui-même en combat de boss ou de boss spécial (soins_combat.js) ; il
// repart de zéro à sa mort ou sa mise à terre (chaque tentative compte à part : l'hôte, le 2026-12-10, « le nerf de soin ne s'arrête jamais »
// pendant un combat contre Ignis en plusieurs tentatives), après 60 s sans combat de boss, ou à la mort d'un boss à 128
// blocs (si aucun combat ne reprend dans les 2 s). Compagnons qui se battent sans leur maître (ils échangent des coups avec
// un boss, lui hors combat : armée laissée seule) : leur propre temps, compté seulement en son absence, remis à zéro après
// 60 s sans coup échangé ou à la mort du boss ; même baisse.
// Toutes les sources : l'événement de soin (effets, Healing Aura et Rejuvenation de Redomesticate, régénération et Pickup
// Mending des golems, nourriture...) ; la vie posée directement, relevée à chaque tick comme celle des joueurs (réparations
// des golems : Mechanic Repair Arm et matières, AbstractGolemEntity.repair écrit la vie gardée du golem sans événement ; une
// vie de golem refuse toute baisse par setHealth et se corrige par setGuardedDataImpl, le chemin de ses propres soins ;
// setHealth des autres mods) ; le golem rangé dans son objet (soin de l'objet chaque seconde, GolemHolder.inventoryTick).
const ARGO_DB_GRACE = 6000      // ticks : 5 minutes de soins entiers
const ARGO_DB_TRANCHE = 600     // ticks : 30 s
const ARGO_DB_BAISSE = 0.18
const ARGO_DB_PLANCHER = 0.10
const ARGO_DB_OUBLI = 1200      // ticks sans combat de boss avant que le compte reparte de zéro (60 s)
const ARGO_DB_MEUTE = 600       // ticks : combat d'une meute après son dernier échange de coups avec un boss
const ARGO_DB_REPRISE = 40      // ticks : délai du contrôle après la mort d'un boss
const ARGO_DB_RAYON = 64        // blocs : compagnons suivis autour d'un maître dont les soins baissent
const ARGO_DB_PORTEE = 128      // blocs : maîtres et compagnons concernés par la mort d'un boss
const ArgoDBVivant = Java.loadClass('net.minecraft.world.entity.LivingEntity')
const ArgoDBPorteur = Platform.isLoaded('modulargolems')
  ? Java.loadClass('dev.xkmc.modulargolems.content.item.golem.GolemHolder') : null
let argoDBDuree = {}    // uuid du maître -> { t : ticks de combat comptés, vu : dernier tick en combat, mort : tick du
                        // contrôle d'après la mort d'un boss, part : dernière part annoncée }
let argoDBMeute = {}    // uuid du maître -> tick de fin du combat de ses compagnons
let argoDBMeuteDuree = {} // uuid du maître -> { t, vu } : temps de combat de ses compagnons sans lui
let argoDBSuivis = {}   // uuid du compagnon -> { e, id, maitre, v : vie au relevé, soins : soins de l'événement depuis }
let argoDBObjets = {}   // uuid du joueur -> { case : { id, v } } : golems rangés, vie relevée au tick d'avant leur soin
let argoDBRetraits = { n: 0, vie: 0 }
let argoDBRebelles = {} // types dont la vie n'a pas pu être corrigée (signalés une fois)

const argoDBHorloge = niveau => Number(niveau.getLevelData().getGameTime())

// Maître joueur d'une créature, sinon null
const argoDBMaitre = e => {
  if (!e || e.isPlayer() || typeof e.getOwner !== 'function') return null
  let m = null
  try { m = e.getOwner() } catch (err) { m = null }
  return m && typeof m.isPlayer === 'function' && m.isPlayer() ? m : null
}

const argoDBEstBoss = e => {
  if (!e || e.isPlayer()) return false
  try {
    return (typeof argoEstBoss === 'function' && argoEstBoss(e))
      || (typeof argoSCEstSpecial === 'function' && argoSCEstSpecial(e))
  } catch (err) {
    return false
  }
}

// Boss vivant à 128 blocs : l'annonce de la baisse des soins n'est faite que pendant un combat (R5, 2026-12-11 : reçue après
// la mort de Maledictus)
const argoDBBossVivant = joueur => {
  try {
    let vivant = false
    joueur.level.getEntitiesOfClass(ArgoDBVivant, joueur.boundingBox.inflate(ARGO_DB_PORTEE)).forEach(e => {
      if (!vivant && !e.isPlayer() && e.isAlive() && argoDBEstBoss(e)) vivant = true
    })
    return vivant
  } catch (err) {
    return true
  }
}

// Combat de boss du maître, ou de sa meute
const argoDBCombatMaitre = joueur => {
  if (argoDBEnCombat(joueur)) return true
  let cle = String(joueur.uuid)
  let fin = argoDBMeute[cle]
  if (fin === undefined) return false
  let t = argoDBHorloge(joueur.level)
  if (t <= fin && fin - t <= ARGO_DB_MEUTE) return true
  delete argoDBMeute[cle]
  return false
}

// Part des soins que gardent les compagnons d'un joueur (1 : soins entiers)
const argoDBPartDe = d => {
  if (!d || d.t < ARGO_DB_GRACE + ARGO_DB_TRANCHE) return 1
  return Math.max(ARGO_DB_PLANCHER, 1 - ARGO_DB_BAISSE * Math.floor((d.t - ARGO_DB_GRACE) / ARGO_DB_TRANCHE))
}

const argoDBPart = joueur => {
  if (!joueur || !argoDBCombatMaitre(joueur)) return 1
  let cle = String(joueur.uuid)
  return argoDBEnCombat(joueur) ? argoDBPartDe(argoDBDuree[cle]) : argoDBPartDe(argoDBMeuteDuree[cle])
}

const argoDBSuivre = e => {
  let cle = String(e.uuid)
  let s = argoDBSuivis[cle]
  if (s && s.id === Number(e.getId())) return s
  let m = argoDBMaitre(e)
  s = { e: e, id: Number(e.getId()), maitre: m ? String(m.uuid) : '', v: Number(e.getHealth()), soins: 0 }
  argoDBSuivis[cle] = s
  return s
}

// Vie gagnée hors de l'événement de soin depuis le relevé : ramenée à la part du maître
const argoDBCorriger = s => {
  let e = s.e
  let vie = Number(e.getHealth())
  let gain = vie - s.v - s.soins
  if (gain > 0.05) {
    let part = argoDBPart(argoDBMaitre(e))
    if (part < 1) {
      let cible = vie - gain * (1 - part)
      if (typeof e.setGuardedDataImpl === 'function') e.setGuardedDataImpl(cible, true, false)
      else e.setHealth(cible)
      let apres = Number(e.getHealth())
      argoDBRetraits.n++
      argoDBRetraits.vie += vie - apres
      if (apres > cible + 0.05 && !argoDBRebelles[String(e.type)]) {
        argoDBRebelles[String(e.type)] = true
        console.warn('soins des compagnons : vie de ' + e.type + ' non corrigée (' + apres.toFixed(1) + ' au lieu de '
          + cible.toFixed(1) + ')')
      }
    }
  }
  s.v = Number(e.getHealth())
  s.soins = 0
}

// Événement de soin d'un compagnon : part du maître ; compté pour le relevé
NativeEvents.onEvent(ArgoDBPriorite.LOWEST, Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingHealEvent'), event => {
  try {
    let e = event.getEntity()
    if (e.isPlayer() || !(event.getAmount() > 0)) return
    let maitre = argoDBMaitre(e)
    if (!maitre || !argoDBCombatMaitre(maitre)) return
    let part = argoDBPart(maitre)
    if (part < 1) event.setAmount(Number(event.getAmount()) * part)
    argoDBSuivre(e).soins += Number(event.getAmount())
  } catch (err) {
    console.error('défenses de boss (soins des compagnons) : ' + err)
  }
})

// Coup reçu par une créature : relevé de sa vie juste avant (une réparation du même tick y passe) ; compagnon qui échange
// des coups avec un boss : combat de la meute de son maître
NativeEvents.onEvent(ArgoDBPriorite.LOWEST, ArgoDBEntrant, event => {
  try {
    let cible = event.getEntity()
    if (cible.isPlayer() || !(event.getAmount() > 0)) return
    let s = argoDBSuivis[String(cible.uuid)]
    if (s) argoDBCorriger(s)
    let auteur = typeof argoBossAuteur === 'function' ? argoBossAuteur(event.getSource()) : null
    if (!auteur) return
    let compagnon = argoDBEstBoss(auteur) ? cible : (argoDBEstBoss(cible) ? auteur : null)
    if (!compagnon || compagnon.isPlayer()) return
    if (!(compagnon === cible ? auteur : cible).isAlive()) return   // boss mort : la meute ne rentre pas en combat (R5)
    let maitre = argoDBMaitre(compagnon)
    if (!maitre) return
    argoDBMeute[String(maitre.uuid)] = argoDBHorloge(compagnon.level) + ARGO_DB_MEUTE
    argoDBSuivre(compagnon)
  } catch (err) {
    console.error('défenses de boss (meute) : ' + err)
  }
})

// Après un coup : nouveau relevé
NativeEvents.onEvent(ArgoDBPriorite.LOWEST, Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post'), event => {
  try {
    let e = event.getEntity()
    if (e.isPlayer()) return
    let s = argoDBSuivis[String(e.uuid)]
    if (!s) {
      let maitre = argoDBMaitre(e)
      if (!maitre || !argoDBCombatMaitre(maitre)) return
      s = argoDBSuivre(e)
    }
    s.v = Number(e.getHealth())
    s.soins = 0
  } catch (err) {
    console.error('défenses de boss (relevé des compagnons) : ' + err)
  }
})

// Chaque tick : vie des compagnons suivis (oubliés hors combat de boss de leur maître)
ServerEvents.tick(event => {
  try {
    Object.keys(argoDBSuivis).forEach(k => {
      let s = argoDBSuivis[k]
      let maitre = null
      try {
        if (!s.e.isAlive() || s.e.isRemoved()) {
          delete argoDBSuivis[k]
          return
        }
        maitre = argoDBMaitre(s.e)
      } catch (err) {
        delete argoDBSuivis[k]
        return
      }
      if (!maitre || !argoDBCombatMaitre(maitre)) {
        delete argoDBSuivis[k]
        return
      }
      argoDBCorriger(s)
    })
  } catch (err) {
    console.error('défenses de boss (vie des compagnons) : ' + err)
  }
})

// Chaque seconde : temps de combat de chaque maître, compagnons proches suivis dès que leurs soins baissent, annonce
ServerEvents.tick(event => {
  if (event.server.tickCount % 20 !== 11) return
  try {
    event.server.players.forEach(p => {
      let cle = String(p.uuid)
      let t = argoDBHorloge(p.level)
      // Mise à terre (Hardcore Revival : la mort d'un joueur passe d'abord par là) : nouvelle tentative, comme la mort
      try { if (typeof argoSVKO === 'function' && argoSVKO(p)) delete argoDBDuree[cle] } catch (err) { /* sans Hardcore Revival */ }
      let lui = argoDBEnCombat(p)
      let meute = !lui && argoDBCombatMaitre(p)   // ses compagnons se battent sans lui
      // Compte de chacun : avance en combat, repart de zéro 2 s après la mort d'un boss sans autre combat, ou après 60 s sans
      // combat ; compte du maître remis à zéro aussi à sa mort (gestionnaire plus bas)
      let compter = (table, enCours) => {
        let d = table[cle]
        if (d && d.mort !== undefined && t >= d.mort) {
          if (enCours) delete d.mort
          else {
            delete table[cle]
            d = null
          }
        }
        if (enCours) {
          if (!d) {
            d = { t: 0, vu: t, part: 1 }
            table[cle] = d
          }
          d.t += 20
          d.vu = t
        } else if (d && d.mort === undefined && t - d.vu > ARGO_DB_OUBLI) {
          delete table[cle]
          d = null
        }
        return d
      }
      let dm = compter(argoDBMeuteDuree, meute)
      let d = compter(argoDBDuree, lui)
      if (!lui && !meute) return
      if (!lui) d = dm
      let part = argoDBPart(p)
      if (part < 1) {
        p.level.getEntitiesOfClass(ArgoDBVivant, p.boundingBox.inflate(ARGO_DB_RAYON)).forEach(e => {
          if (e.isPlayer()) return
          let m = argoDBMaitre(e)
          if (m && String(m.uuid) === cle) argoDBSuivre(e)
        })
      }
      if (part !== d.part) {
        d.part = part
        let compagnons = 0
        Object.keys(argoDBSuivis).forEach(k => { if (argoDBSuivis[k].maitre === cle) compagnons++ })
        if (part < 1 && compagnons > 0 && argoDBBossVivant(p)) {
          p.setStatusMessage(Text.gold('Combat de boss de plus de 5 minutes : les compagnons ne gardent que '
            + Math.round(part * 100) + ' % de leurs soins.'))
        }
      }
    })
  } catch (err) {
    console.error('défenses de boss (temps de combat) : ' + err)
  }
})

// Mort d'un boss : contrôle 2 s plus tard pour les maîtres à 128 blocs et ceux de ses adversaires
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  try {
    let b = event.getEntity()
    // Mort du maître : nouvelle tentative, son temps de combat repart de zéro
    if (b.isPlayer()) {
      delete argoDBDuree[String(b.uuid)]
      return
    }
    if (!argoDBEstBoss(b)) return
    let t = argoDBHorloge(b.level) + ARGO_DB_REPRISE
    let maitres = {}
    b.level.getEntitiesOfClass(ArgoDBVivant, b.boundingBox.inflate(ARGO_DB_PORTEE)).forEach(e => {
      let m = e.isPlayer() ? e : argoDBMaitre(e)
      if (m) maitres[String(m.uuid)] = true
    })
    Object.keys(maitres).forEach(cle => {
      delete argoDBMeute[cle]
      if (argoDBDuree[cle]) argoDBDuree[cle].mort = t
      if (argoDBMeuteDuree[cle]) argoDBMeuteDuree[cle].mort = t
    })
  } catch (err) {
    console.error('défenses de boss (mort d\'un boss) : ' + err)
  }
})

// Golems rangés dans leur objet : leur objet les soigne quand le tick du porteur est un multiple de 20
// (GolemHolder.inventoryTick) ; vie relevée au tick d'avant, gain ramené à la part du porteur
const argoDBEstPorteur = pile => {
  let id = String(pile.id)
  return id.indexOf('modulargolems:') === 0 && id.indexOf('_holder') > 0
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.tick.PlayerTickEvent$Post'), event => {
  if (!ArgoDBPorteur) return
  try {
    let j = event.getEntity()
    if (j.level.isClientSide()) return
    let n = Number(j.tickCount) % 20
    if (n !== 19 && n !== 0) return
    let cle = String(j.uuid)
    let part = argoDBPart(j)
    if (part >= 1) {
      delete argoDBObjets[cle]
      return
    }
    let inv = j.getInventory()
    if (n === 19) {
      let releve = {}
      for (let i = 0; i < inv.getContainerSize(); i++) {
        let p = inv.getItem(i)
        if (!p.isEmpty() && argoDBEstPorteur(p)) releve[i] = { id: String(p.id), v: Number(ArgoDBPorteur.getHealth(p)) }
      }
      argoDBObjets[cle] = releve
      return
    }
    let releve = argoDBObjets[cle]
    delete argoDBObjets[cle]
    if (!releve) return
    Object.keys(releve).forEach(i => {
      let p = inv.getItem(Number(i))
      if (p.isEmpty() || String(p.id) !== releve[i].id) return
      let gain = Number(ArgoDBPorteur.getHealth(p)) - releve[i].v
      if (!(gain > 0.05)) return
      ArgoDBPorteur.setHealth(p, releve[i].v + gain * part)
      argoDBRetraits.n++
      argoDBRetraits.vie += gain * (1 - part)
    })
  } catch (err) {
    console.error('défenses de boss (golems rangés) : ' + err)
  }
})

ServerEvents.tick(event => {
  if (event.server.tickCount % 6000 !== 0 || argoDBRetraits.n === 0) return
  console.info('soins des compagnons : ' + argoDBRetraits.n + ' soins réduits, ' + argoDBRetraits.vie.toFixed(1)
    + ' de vie retirée (5 dernières minutes)')
  argoDBRetraits = { n: 0, vie: 0 }
})

// Explosion Immunity (enchantement de L2 Complements, immunité à toute explosion, boss compris, sans équivalent au jeu de
// base, livre fait d'Explosion Shards de l'acte I et de livres de protection IV) : recette repoussée à l'acte VI par un
// Calorite Ingot à la place de l'obsidienne pleureuse. Fire Immunity reste libre : la potion de résistance au feu de
// l'acte II fait déjà de même.
ServerEvents.recipes(event => {
  event.replaceInput({ id: 'l2complements:enchantments/explosion_immunity' }, 'minecraft:crying_obsidian', 'ad_astra:calorite_ingot')
})

// Reconnexion : familiers ou usages restés de côté (déconnexion dans le tick même d'un coup)
PlayerEvents.loggedIn(event => {
  try {
    argoDBRendre(event.player)
  } catch (err) {
    console.error('défenses de boss (reconnexion) : ' + err)
  }
})
