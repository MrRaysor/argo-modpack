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

// Soins des compagnons (créatures à maître : animaux de Redomesticate et leurs Rejuvenation, Healing Aura, Health Siphon,
// dragons, servantes...) quand leur maître est en combat de boss : comme ceux des joueurs (soins_combat.js), 10 %, ou 25 %
// contre un boss spécial (Warden, dragons sauvages). Golems de Modular Golems exceptés : leurs réparations sont réglées
// avec l'hôte (bras réparateur, vitesse 0,5). Décision prise sans l'hôte (tour 108, « soins à brider partout »).
const ARGO_DB_SOINS_COMPAGNON = 0.10
const ARGO_DB_SOINS_COMPAGNON_SPECIAL = 0.25

NativeEvents.onEvent(ArgoDBPriorite.LOW, Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingHealEvent'), event => {
  try {
    let e = event.getEntity()
    if (e.isPlayer() || typeof e.getOwner !== 'function' || String(e.type).indexOf('modulargolems:') === 0) return
    let maitre = null
    try { maitre = e.getOwner() } catch (err) { maitre = null }
    if (!maitre || typeof maitre.isPlayer !== 'function' || !maitre.isPlayer()) return
    let ordinaire = typeof argoSCEnCombat === 'function' && argoSCEnCombat(maitre)
    let special = !ordinaire && typeof argoSCEnCombatSpecial === 'function' && argoSCEnCombatSpecial(maitre)
    if (!ordinaire && !special) return
    event.setAmount(Number(event.getAmount()) * (ordinaire ? ARGO_DB_SOINS_COMPAGNON : ARGO_DB_SOINS_COMPAGNON_SPECIAL))
  } catch (err) {
    console.error('défenses de boss (soins des compagnons) : ' + err)
  }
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
