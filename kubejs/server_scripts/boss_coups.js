// Coups des boss obligatoires (tour 90, règle de l'hôte du 2026-12-08 : « mal équipés, ils devraient perdre ; bien
// équipés, ils devraient survivre au moins 3/4 coups » ; boss spéciaux facultatifs comme le Warden ou les dragons, bien
// plus puissants, hors de cette règle ; docs/etudes/equilibrage.md). Joueur type de l'acte : meilleure armure, compétences
// de défense et de magie jusqu'au palier de l'acte, implants d'Oritech de l'acte (acte IV : 49 de vie, armure 49,5/16).
// Un coup brut de boss (avant armure, après les réglages du pack) ne dépasse pas ARGO_BC_COUP[acte ouvert] : le coup qui
// lui retire 28 % de sa vie (il survit à trois coups, pas au quatrième), par la formule d'armure du pack vérifiée au banc
// (part reçue = a / (a + armure + robustesse / 2), a = brut / 2 au-delà de 20 ; zz_essai_calibrage_boss.js). Rafales,
// rayons et poisons continus : réserve par boss et par joueur, un plein coup rechargé toutes les 1,5 s. Les multiplicateurs
// des boss (config de Cataclysm, boss_reglages.js) sont réglés pour que leurs grands coups atteignent ce plafond : un
// joueur mal équipé, qui encaisse davantage du même coup, perd.
// Second filet, après l'armure (2026-12-08, Netherite Monstrosity de niveau 200 : un coup plafonné à 47 rendu x4,2 par
// L2Hostility, morts d'un coup sous la meilleure armure) : L2DamageTracker applique ses multiplicateurs (niveau de
// L2Hostility, traits, effets de L2 Complements) après l'événement où agit le premier filet. Au moment où la vie va baisser
// (LivingDamageEvent.Pre), un coup de boss ne retire pas plus que ce qu'un plein coup brut aurait retiré à travers l'armure
// et la robustesse du joueur touché (même formule, même réserve rechargée en 1,5 s). Bien équipé, il survit donc à trois
// coups quoi que fassent les multiplicateurs et même face à un coup qui ignore l'armure ; mal équipé, son plafond est plus
// haut et il perd. Hors filets : dégâts sans auteur (feu, lave).
// Créatures d'élite (2026-12-08, un joueur tué par un Aptrgangr de Cataclysm ; règle de l'hôte : « de la même manière, de tous
// les mods », la régénération restant permise contre elles) : toute créature hostile, sans maître, hors boss, d'au moins
// 100 de vie de base (Aptrgangr 160, Kobolediator 180, Ravager 100...), ou de #argo:elites. Second filet seul, à 59 % du plein
// coup après armure d'un boss : un joueur type bien équipé en encaisse environ 6 (16,5 % de sa vie), un mal équipé moins.
// Vie max du joueur (règle approuvée par l'hôte le 2026-12-08, « l'armure doit toujours compter beaucoup ») : la vie en plus
// (Heart Container de Cyclic, Crystal Heart, augments, effets... : docs/etudes/survie.md) ne doit pas changer le nombre de
// coups encaissés. Après l'armure, les dégâts d'un boss ou d'une élite et leurs plafonds sont multipliés par
// r = max(1, vie max du joueur / vie du joueur type de l'acte ouvert) : l'armure réduit d'abord comme avant, puis le coup
// retire la même part de la vie quel que soit le total. Boss spéciaux (Warden, dragons) : même rapport, sans plafond.
// ARGO_BC_VIE : joueur type par acte (20, compétences de défense et de magie du palier, implants d'Oritech de l'acte),
// calculé et contrôlé par `scripts/survie.py type`.
// Plancher des protections (2026-12-08, revue de Mahou Tsukai : absorption qui ramène cinq coups à 1, armure renforcée) :
// entre le coup brut (relevé en priorité HIGHEST) et les filets (LOWEST), les protections des mods ne retirent pas plus de
// la moitié d'un coup de boss, d'élite ou de boss spécial ; l'armure, les enchantements et les effets du jeu agissent
// ensuite comme avant. Les coups relevés sont résumés toutes les 5 minutes (« plancher des protections : … »). Un mod qui
// annule le coup avant tout script (échange d'immunité de Mahou) n'y passe pas : mahou.js dissipe ces défenses en combat.
// Planètes sans air (2026-12-09) : hors de -50 à 70 °C et sans oxygène, seule une combinaison d'Ad Astra y fait vivre ; la
// meilleure (jet suit, 24/20) protège moins que l'armure de l'acte VI (cristal de Cyclic, 35/24). Le plein coup s'y calcule
// pour le joueur type en combinaison (compétences et implants compris : armure 37, robustesse 26, 64 de vie) : 52 au lieu de
// 60, le joueur bien équipé encaisse toujours trois coups. Glacio (air, -20 °C) garde le plein coup de l'acte.
// Resistance II comptée (décision de l'hôte du 2026-12-09, tour 100), actes IV à VI : le joueur type survit à trois pleins coups
// sous Resistance II (le plus permis en combat de boss, soins_combat.js), donc à deux sans la potion. Plein coup brut : celui qui
// retire 28 % / 0,6 de sa vie à travers son armure (survie.md : IV 49 de vie, 43/20 ; V 58, 48/19 ; VI 64, 48/30 ; combinaison
// 37/26) : IV 62, V 71, VI 78, planètes sans air 72. Actes I à III (passés) inchangés. Les créatures d'élite gardent l'ancien
// plein coup (ARGO_BC_COUP_ELITE : la décision portait sur les boss).
// Armures des actes V et VI relevées le 2026-12-11 (difficulté d'obtention, docs/etudes/armes-actes-5-6.md) : joueur type V
// 59/21 (Annihilator 47/16), VI 66,1/30 (Crystal 53,1/24), combinaison 66,1/26 (jet suit 53,1/20) ; même calcul : V 76, VI 86,
// planètes sans air 85 (au lieu de 71, 78, 72).
const ARGO_BC_COUP_SANS_AIR = 85
const ARGO_BC_SANS_AIR = /^ad_astra:((moon|mars|venus|mercury)(_orbit)?|earth_orbit|glacio_orbit)$/
// Vethea (2026-12-10) : l'inventaire du monde réel y est échangé contre l'équipement de rêve (armures Glistening, Demonized,
// Tormented : 20 d'armure et 16 à 24 de robustesse ; avec compétences et implants 33 et 22 à 30 ; ni potion ni Resistance) :
// le plein coup de l'acte VI, calculé pour l'armure de cristal et Resistance II, n'y vaut rien. Deux pleins coups, un par filet :
// avant armure 90 (à 48, armure et compétences ramenaient les coups ordinaires à 9 % de la vie, passe D du banc ; à 150, un
// coup usait chaque pièce de 34 et l'armure cassait en plein combat, passe E) ; après armure 48, soit 25 à 27 % de la vie du
// joueur type (64), même pour un coup qui ignore l'armure (à 150, Karos en portait un de 148 % : passe C). Les multiplicateurs
// de chaque boss (progression/boss.json) portent ses grands coups jusqu'à ce plafond.
const ARGO_BC_COUP_VETHEA = 90         // premier filet, avant armure
// Armures de rêve relevées le 2026-12-11 (classe facile de l'acte VI, protection 62,2 à 62,8 : avec compétences et implants
// 63,8 à 67,2 d'armure et 22 à 30 de robustesse) : 60 au lieu de 48 pour garder 26 % de la vie du joueur type.
const ARGO_BC_COUP_VETHEA_APRES = 60   // second filet, après armure
const ARGO_BC_VETHEA = /^divinerpg:vethea$/
// Plancher après l'armure (2026-12-12, plan de fin de l'équilibrage, point 1) : l'ensemble Tormented de DivineRPG multiplie
// chaque coup reçu par 0,348 en LivingDamageEvent.Pre (ArmorAbilitiesEvent, code lu ; Glistening 0,7, Demonized 0,625 ; effet
// PROJECTILE_PROTECTION 0,34 contre les projectiles), après l'armure et hors du plancher d'avant l'armure : les quatre boss de
// Vethea ne retiraient que 18 % de la vie en Tormented (cinq coups encaissés). Même règle qu'avant l'armure : les protections des
// mods ne retirent pas plus de la moitié de ce qui reste d'un coup de boss, d'élite ou de boss spécial après l'armure et les
// effets du jeu (relevé en priorité HIGHEST, plancher en LOWEST avant le second filet). Sauvetages laissés à sauvetages.js :
// coup mortel ramené à 0 ou à 1 de vie (Last Stand de Cyclic, Slime de poche), prière de Tombstone.
const ARGO_BC_PLANCHER_APRES = 0.5
// Usure de l'armure de rêve (2026-12-12) : un grand coup de boss (90 avant armure) usait chaque pièce de 22 (un quart du coup,
// règle du jeu) : le casque Glistening (385) cassait au 18e. Un combat entier en encaisse jusqu'à ~46 (64 de vie et 2,6 de
// vie par seconde en mangeant pendant 256 s, docs/etudes/equilibrage.md, « Régénération », pour des coups de 16) : à Vethea,
// un coup de boss use chaque pièce de rêve de 8 au plus (48 grands coups pour le casque Glistening, 61 pour le Tormented).
const ARGO_BC_USURE_VETHEA = 8
const ARGO_BC_ARMURE_REVE = /^divinerpg:(degraded|finished|glistening|demonized|tormented)_(helmet|mask|hood|chestplate|leggings|boots)$/

// Armure du second filet sans les malus (2026-12-10, banc : Blazing Brand d'Ignis, -20 % d'armure et de robustesse par
// niveau, armure à 0 au niveau V, un coup retirait 76 % de la vie) : le plafond se calcule sur l'armure de l'équipement et
// des bonus ; les malus jouent encore sous ce plafond. Calcul du jeu (AttributeInstance) sans les modificateurs négatifs.
const argoBCSansMalus = (joueur, attribut) => {
  let inst = joueur.getAttribute(attribut)
  if (!inst) return 0
  let d = Number(inst.getBaseValue())
  let base = 0
  let total = 1
  inst.getModifiers().forEach(m => {
    let v = Number(m.amount())
    if (!(v > 0)) return
    let op = String(m.operation()).toUpperCase()
    if (op === 'ADD_VALUE') d += v
    else if (op === 'ADD_MULTIPLIED_BASE') base += v
    else total *= 1 + v
  })
  return Math.max(0, d * (1 + base) * total)
}
const ARGO_BC_PLANCHER = 0.5
// Actes I à III recalculés le 2026-12-12 (armures de ces actes baissées, docs/etudes/armes-actes-1-4.md ; joueur type I 18,7/8,
// II 20,9/12, III 25,2/12) : 23, 27, 36 au lieu de 25, 29, 38 ; élites de ces actes de même. Calcul : survie.py type.
const ARGO_BC_COUP = [0, 23, 27, 36, 62, 76, 86]
const ARGO_BC_COUP_ELITE = [0, 23, 27, 36, 47, 54, 60]
const ARGO_BC_COUP_ELITE_SANS_AIR = 52
const ARGO_BC_VIE = [0, 26, 30, 40, 49, 58, 64]
const ARGO_BC_RECHARGE = 30   // ticks pour un plein coup
const ARGO_BC_SPECIAUX = /^(minecraft:warden|iceandfire:(fire|ice|lightning)_dragon)$/
const ARGO_BC_ELITE = 0.59
const ARGO_BC_ELITE_VIE = 100
const ArgoBCAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoBCPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoBCSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')
const ArgoBCResistance = Java.loadClass('net.minecraft.world.effect.MobEffects').DAMAGE_RESISTANCE
const ArgoBCEnnemi = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const ArgoBCTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoBCEliteTag = Java.loadClass('net.minecraft.tags.TagKey').create(
  Java.loadClass('net.minecraft.core.registries.Registries').ENTITY_TYPE,
  Java.loadClass('net.minecraft.resources.ResourceLocation').parse('argo:elites'))
let argoBCSoldes = {}    // avant l'armure : coups bruts
let argoBCSoldes2 = {}   // après l'armure : vie retirée
let argoBCNombre = 0
let argoBCElites = {}    // type -> créature d'élite ?
let argoBCBruts = {}     // uuid du joueur -> { t, m, a } : coup brut relevé avant les autres mods
let argoBCPlanchers = {} // type de l'attaquant -> coups relevés au plancher

const argoBCHorloge = niveau => {
  try {
    return Number(niveau.getLevelData().getGameTime())
  } catch (err) {
    return Number(niveau.gameTime)
  }
}

// Boss obligatoire auteur d'un coup reçu par un joueur, sinon null
// Coups sans auteur pendant un combat de boss (2026-12-10, banc : gel de Permafrost, 89 % de la vie, hors des deux filets
// faute d'auteur) : dégâts d'un mod (espace de noms autre que minecraft) ou gel, sur un joueur en combat de boss (soins_combat.js)
// : comptés au boss suivi le plus proche (64 blocs, même monde). Chute, lave, feu, noyade et effets du jeu restent hors règle.
const argoBCSansAuteur = (joueur, source) => {
  let id = ''
  try { id = String(source.typeHolder().unwrapKey().get().location()) } catch (err) { return null }
  if (id.indexOf('minecraft:') === 0 && id !== 'minecraft:freeze') return null
  // Hardcore Revival (2026-12-11, partie de l'hôte : face à Maledictus, un joueur à terre non relevé s'est remis debout,
  // journal « Failed to apply knockout timeout damage ») : le coup de fin du compte à rebours (not_rescued_in_time),
  // sans auteur et d'un mod, était compté au boss et borné à un plein coup ; il doit tuer.
  if (id.indexOf('hardcorerevival:') === 0) return null
  if (typeof argoSCEnCombat !== 'function' || !argoSCEnCombat(joueur) || typeof argoSCBoss !== 'object') return null
  let proche = null
  let d = 64 * 64
  Object.keys(argoSCBoss).forEach(k => {
    let b = argoSCBoss[k]
    try {
      if (!b.isAlive() || String(b.level.dimension) !== String(joueur.level.dimension)) return
      let dd = b.distanceToSqr(joueur.x, joueur.y, joueur.z)
      if (dd < d) {
        d = dd
        proche = b
      }
    } catch (err) { /* boss parti */ }
  })
  return proche
}

const argoBCBoss = (joueur, source) => {
  if (!joueur.isPlayer()) return null
  let boss = typeof argoBossAuteur === 'function' ? argoBossAuteur(source) : null
  if (!boss) boss = argoBCSansAuteur(joueur, source)
  if (!boss || boss.isPlayer() || typeof argoEstBoss !== 'function' || !argoEstBoss(boss)) return null
  if (ARGO_BC_SPECIAUX.test(String(boss.type))) return null
  return boss
}

// Créature d'élite (hostile, sans maître, hors boss, 100 de vie de base ou #argo:elites) ; jugée une fois par type.
// Toute créature d'une vague de portail aussi (étiquette argo_portail_vague, posée par portails.js ; 2026-12-12, banc : koboleton à
// 63 % de la vie du joueur type de l'acte IV, squelette lonestar à 35 %) : jugée à part, pas par son type. Créature d'une nuit de
// horde de même (étiquette argo_nuit_vague, nuit_horde.js : niveau de L2Hostility des royaumes de l'acte, 2026-12-14).
const argoBCEstElite = e => {
  if (e.tags && (e.tags.contains('argo_portail_vague') || e.tags.contains('argo_nuit_vague'))) return true
  let id = String(e.type)
  if (id in argoBCElites) return argoBCElites[id]
  let oui = false
  try {
    // Type par le registre (getType d'une entité est invisible à Rhino, docs/pieges/outils.md)
    let type = ArgoBCTypes.get(Java.loadClass('net.minecraft.resources.ResourceLocation').parse(id))
    if (type && type['is(net.minecraft.tags.TagKey)'](ArgoBCEliteTag)) oui = true
    else if (e instanceof ArgoBCEnnemi) {
      let vie = e.getAttribute(ArgoBCAttributs.MAX_HEALTH)
      oui = !!vie && Number(vie.getBaseValue()) >= ARGO_BC_ELITE_VIE
    }
  } catch (err) {
    oui = false
  }
  argoBCElites[id] = oui
  return oui
}

// Élite auteur d'un coup reçu par un joueur, sinon null
const argoBCElite = (joueur, source) => {
  if (!joueur.isPlayer()) return null
  let e = typeof argoBossAuteur === 'function' ? argoBossAuteur(source) : null
  if (!e || e.isPlayer() || !e.isLiving()) return null
  if (typeof argoEstBoss === 'function' && argoEstBoss(e)) return null
  try { if (e.getOwnerUUID && e.getOwnerUUID()) return null } catch (err) { /* sans maître */ }
  return argoBCEstElite(e) ? e : null
}

// Rapport de la vie max du joueur à celle du joueur type de l'acte ouvert (jamais sous 1)
const argoBCRapport = joueur => {
  let acte = typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1
  let type = ARGO_BC_VIE[Math.max(1, Math.min(6, acte))]
  let vie = Number(joueur.getMaxHealth())
  if (!(vie > 0) || vie !== vie) return 1
  return Math.max(1, vie / type)
}

// Boss spécial (Warden, dragon sauvage d'Ice and Fire) auteur d'un coup reçu par un joueur, sinon null
const argoBCSpecial = (joueur, source) => {
  if (!joueur.isPlayer()) return null
  let e = typeof argoBossAuteur === 'function' ? argoBossAuteur(source) : null
  if (!e || e.isPlayer() || !ARGO_BC_SPECIAUX.test(String(e.type))) return null
  try { if (e.getOwnerUUID && e.getOwnerUUID()) return null } catch (err) { /* sans maître */ }
  return e
}

const argoBCPleinCoup = (joueur, elite, apres) => {
  let acte = typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1
  let coup = (elite ? ARGO_BC_COUP_ELITE : ARGO_BC_COUP)[Math.max(1, Math.min(6, acte))]
  try {
    if (joueur && ARGO_BC_SANS_AIR.test(String(joueur.level.dimension))) {
      coup = Math.min(coup, elite ? ARGO_BC_COUP_ELITE_SANS_AIR : ARGO_BC_COUP_SANS_AIR)
    } else if (joueur && !elite && ARGO_BC_VETHEA.test(String(joueur.level.dimension))) {
      coup = apres ? ARGO_BC_COUP_VETHEA_APRES : ARGO_BC_COUP_VETHEA
    }
  } catch (err) { /* dimension illisible : plein coup de l'acte */ }
  return coup
}

// Prend au plus `montant` dans la réserve `cle` (pleine à `plein`, rechargée en ARGO_BC_RECHARGE ticks) ; rend la part permise.
// Avec `cible` (premier filet, avant l'invulnérabilité de coup ; 2026-12-12) : réserve entamée seulement par la part qui porte
// (coups_invulnerabilite.js), un coup bloqué par l'invulnérabilité du joueur ne la vide plus.
const argoBCPrendre = (soldes, cle, t, plein, montant, cible) => {
  let f = soldes[cle]
  if (!f || t < f.t) {
    if (!f) argoBCNombre++
    f = { t: t, solde: plein }
    soldes[cle] = f
  } else {
    f.solde = Math.min(plein, f.solde + plein * (t - f.t) / ARGO_BC_RECHARGE)
    f.t = t
  }
  let permis = Math.max(0, Math.min(montant, f.solde))
  if (cible && typeof argoIVAttendre === 'function') argoIVAttendre(cible, permis, part => { f.solde -= part })
  else f.solde -= permis
  if (argoBCNombre > 400) {
    let n = 0
    ;[argoBCSoldes, argoBCSoldes2].forEach(s => {
      Object.keys(s).forEach(k => {
        if (t - s[k].t < 2 * ARGO_BC_RECHARGE) n++
        else delete s[k]
      })
    })
    argoBCNombre = n
  }
  return permis
}

// Coup brut d'un boss, d'une élite ou d'un boss spécial, relevé avant les autres mods
NativeEvents.onEvent(ArgoBCPriorite.HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let joueur = event.getEntity()
    if (!joueur.isPlayer()) return
    let montant = Number(event.getAmount())
    if (!(montant > 0)) return
    let source = event.getSource()
    let auteur = argoBCBoss(joueur, source) || argoBCElite(joueur, source) || argoBCSpecial(joueur, source)
    if (!auteur) return
    argoBCBruts[String(joueur.uuid)] = { t: argoBCHorloge(joueur.level), m: montant, a: String(auteur.uuid) }
  } catch (err) {
    console.error('boss_coups (brut) : ' + err)
  }
})

// Premier filet : plancher des protections, puis coup brut plafonné, avant l'armure
NativeEvents.onEvent(ArgoBCPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let joueur = event.getEntity()
    if (!joueur.isPlayer()) return
    let source = event.getSource()
    let boss = argoBCBoss(joueur, source)
    let autre = boss ? null : (argoBCElite(joueur, source) || argoBCSpecial(joueur, source))
    if (!boss && !autre) return
    let montant = Number(event.getAmount())
    let change = false
    let brut = argoBCBruts[String(joueur.uuid)]
    if (brut && brut.t === argoBCHorloge(joueur.level) && brut.a === String((boss || autre).uuid)
        && montant < brut.m * ARGO_BC_PLANCHER) {
      montant = brut.m * ARGO_BC_PLANCHER
      change = true
      let type = String((boss || autre).type)
      argoBCPlanchers[type] = (argoBCPlanchers[type] || 0) + 1
    }
    if (boss && montant > 0) {
      let cle = String(boss.uuid) + '|' + String(joueur.uuid)
      let permis = argoBCPrendre(argoBCSoldes, cle, argoBCHorloge(joueur.level), argoBCPleinCoup(joueur), montant, joueur)
      if (permis < montant) {
        montant = permis
        change = true
      }
    }
    if (change) event.setAmount(montant)
  } catch (err) {
    console.error('boss_coups : ' + err)
  }
})

ServerEvents.tick(event => {
  if (event.server.tickCount % 6000 !== 13) return
  let types = Object.keys(argoBCPlanchers)
  if (types.length === 0) return
  console.info('plancher des protections : ' + types.map(t => t + ' : ' + argoBCPlanchers[t] + ' coups relevés').join(' ; '))
  argoBCPlanchers = {}
})

// Coup après l'armure et les effets du jeu, avant les autres mods (plancher après l'armure)
let argoBCApres = {}   // uuid du joueur -> { t, m, a }
NativeEvents.onEvent(ArgoBCPriorite.HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre'), event => {
  try {
    let joueur = event.getEntity()
    if (!joueur.isPlayer()) return
    let source = event.getContainer().getSource()
    let auteur = argoBCBoss(joueur, source) || argoBCElite(joueur, source) || argoBCSpecial(joueur, source)
    if (!auteur) return
    argoBCApres[String(joueur.uuid)] = { t: argoBCHorloge(joueur.level), m: Number(event.getNewDamage()), a: String(auteur.uuid) }
  } catch (err) {
    console.error('boss_coups (après armure, relevé) : ' + err)
  }
})

// Plancher après l'armure : relève un coup qu'un mod a réduit de plus de moitié, sauf un sauvetage
const argoBCPlancherApres = (event, joueur, auteur) => {
  let cle = String(joueur.uuid)
  let rel = argoBCApres[cle]
  delete argoBCApres[cle]
  if (!rel || rel.t !== argoBCHorloge(joueur.level) || rel.a !== String(auteur.uuid)) return
  let montant = Number(event.getNewDamage())
  let plancher = rel.m * ARGO_BC_PLANCHER_APRES
  if (!(montant < plancher)) return
  let absorption = Number(joueur.getAbsorptionAmount())
  let vie = Number(joueur.getHealth()) + absorption
  let restant = vie - montant
  if (rel.m >= vie && (montant <= 0 || (restant >= 0.4 + absorption && restant <= 1.01 + absorption))) return
  if (typeof argoSVProtPrete === 'object' && argoSVProtPrete[cle]) return
  event.setNewDamage(plancher)
  let type = String(auteur.type) + ' (après armure)'
  argoBCPlanchers[type] = (argoBCPlanchers[type] || 0) + 1
}

// Second filet : vie retirée, après l'armure et les multiplicateurs de L2DamageTracker
NativeEvents.onEvent(ArgoBCPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre'), event => {
  try {
    let joueur = event.getEntity()
    if (!joueur.isPlayer()) return
    let source = event.getContainer().getSource()
    let auteur = argoBCBoss(joueur, source) || argoBCElite(joueur, source) || argoBCSpecial(joueur, source)
    if (auteur) argoBCPlancherApres(event, joueur, auteur)
    let montant = event.getNewDamage()
    if (!(montant > 0)) return
    // Protections de L2 Artifacts appliquées après ce filet par L2DamageTracker (filets_l2dt.js, 2026-12-19 : couronne Never Falling,
    // Perfection, Saint, Ancient, Slimy... ; jusqu'à sept coups encaissés au banc) : sans effet contre un boss, une élite ou un boss
    // spécial, comme la vie en plus (argoBCRapport) ; l'armure et la robustesse des artefacts comptent, elles, dans le calcul
    let apres = 1
    if (auteur && typeof argoFLFacteur === 'function') apres = argoFLFacteur(event.getContainer(), 'defenseModifiers')
    let retenu = auteur && typeof argoFLRetenu === 'function' ? argoFLRetenu(joueur) : 0
    // Une réduction est annulée ; une hausse (malus d'une panoplie) compte, sous le plafond
    if (apres !== 1 || retenu > 0) {
      montant = (Number(montant) + retenu) * Math.max(1, apres) / apres
      event.setNewDamage(montant)
    }
    let boss = argoBCBoss(joueur, source)
    let part = 1
    if (!boss) {
      boss = argoBCElite(joueur, source)
      part = ARGO_BC_ELITE
    }
    if (!boss) {
      // Boss spécial : rapporté à la vie max, sans plafond
      if (argoBCSpecial(joueur, source)) {
        let rs = argoBCRapport(joueur)
        if (rs > 1) event.setNewDamage(montant * rs)
      }
      return
    }
    let r = argoBCRapport(joueur)
    let coup = argoBCPleinCoup(joueur, part !== 1, true)
    let armure = Math.max(0, Number(joueur.getAttributeValue(ArgoBCAttributs.ARMOR)))
    let robustesse = Math.max(0, Number(joueur.getAttributeValue(ArgoBCAttributs.ARMOR_TOUGHNESS)))
    try {
      armure = Math.max(armure, argoBCSansMalus(joueur, ArgoBCAttributs.ARMOR))
      robustesse = Math.max(robustesse, argoBCSansMalus(joueur, ArgoBCAttributs.ARMOR_TOUGHNESS))
    } catch (err) { /* attribut illisible : armure du moment */ }
    let a = Math.max(10, coup / 2)
    let plein = r * part * coup * a / (a + armure + robustesse / 2)
    // Boss : le plafond suit la Resistance du joueur touché (20 % par niveau, II au plus en combat), sinon un coup qui ignore
    // l'armure (souffle du dragon, magie) retirait la même part avec ou sans potion (banc du 2026-12-09 : 44 % sous Resistance II)
    if (part === 1) {
      try {
        let res = joueur.getEffect(ArgoBCResistance)
        if (res) plein = plein * Math.max(0, 1 - 0.2 * (Number(res.getAmplifier()) + 1))
      } catch (err) { /* sans effet lisible : plafond sans potion */ }
    }
    let cle = String(boss.uuid) + '|' + String(joueur.uuid)
    // Réserve et plafond jugés sur la vie vraiment retirée (montant x apres), le coup d'ici en est l'image avant les multiplicateurs
    let permis = argoBCPrendre(argoBCSoldes2, cle, argoBCHorloge(joueur.level), plein, montant * apres * r) / apres
    if (permis !== montant) event.setNewDamage(permis)
  } catch (err) {
    console.error('boss_coups (après armure) : ' + err)
  }
})

// Usure de l'armure de rêve par un coup de boss à Vethea : ARGO_BC_USURE_VETHEA par pièce au plus (ArmorHurtEvent de NeoForge,
// valeur par pièce : un quart du coup avant armure, 1 au moins)
NativeEvents.onEvent(ArgoBCPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.ArmorHurtEvent'), event => {
  try {
    let joueur = event.getEntity()
    if (!joueur.isPlayer() || !ARGO_BC_VETHEA.test(String(joueur.level.dimension))) return
    if (!argoBCBoss(joueur, event.getDamageSource())) return
    ;['HEAD', 'CHEST', 'LEGS', 'FEET'].forEach(nom => {
      let slot = ArgoBCSlot[nom]
      if (!event.getArmorMap().containsKey(slot)) return
      let usure = event.getNewDamage(slot)
      if ( !(Number(usure) > ARGO_BC_USURE_VETHEA)) return
      if (!ARGO_BC_ARMURE_REVE.test(String(event.getArmorItemStack(slot).getItem().id))) return
      event.setNewDamage(slot, ARGO_BC_USURE_VETHEA)
    })
  } catch (err) {
    console.error('boss_coups (usure de rêve) : ' + err)
  }
})
