// Coups des boss obligatoires (tour 90, règle de l'hôte du 2026-12-08 : « mal équipés, ils devraient perdre ; bien
// équipés, ils devraient survivre au moins 3/4 coups » ; boss spéciaux facultatifs comme le Warden ou les dragons, bien
// plus puissants, hors de cette règle ; docs/etudes/equilibrage.md). Joueur type de l'acte : meilleure armure, compétences
// de défense et de magie jusqu'au palier de l'acte, implants d'Oritech de l'acte (acte IV : 49 de vie, armure 49,5/16).
// Un coup brut de boss (avant armure, après les réglages du pack) ne dépasse pas ARGO_BC_COUP[acte ouvert] : le coup qui
// lui retire 28 % de sa vie (il survit à trois coups, pas au quatrième), par la formule d'armure du pack vérifiée au banc
// (part reçue = a / (a + armure + robustesse / 2), a = brut / 2 au-delà de 20 ; zz_essai_calibrage_boss.js). Rafales,
// rayons et poisons continus : réserve par boss et par joueur, un plein coup rechargé toutes les 1,5 s. Les multiplicateurs
// des boss (config de Cataclysm, boss_starlight.js) sont réglés pour que leurs grands coups atteignent ce plafond : un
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
const ARGO_BC_COUP = [0, 25, 29, 38, 47, 54, 60]
const ARGO_BC_RECHARGE = 30   // ticks pour un plein coup
const ARGO_BC_SPECIAUX = /^(minecraft:warden|iceandfire:(fire|ice|lightning)_dragon)$/
const ARGO_BC_ELITE = 0.59
const ARGO_BC_ELITE_VIE = 100
const ArgoBCAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoBCPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoBCEnnemi = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const ArgoBCTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoBCEliteTag = Java.loadClass('net.minecraft.tags.TagKey').create(
  Java.loadClass('net.minecraft.core.registries.Registries').ENTITY_TYPE,
  Java.loadClass('net.minecraft.resources.ResourceLocation').parse('argo:elites'))
let argoBCSoldes = {}    // avant l'armure : coups bruts
let argoBCSoldes2 = {}   // après l'armure : vie retirée
let argoBCNombre = 0
let argoBCElites = {}    // type -> créature d'élite ?

const argoBCHorloge = niveau => {
  try {
    return Number(niveau.getLevelData().getGameTime())
  } catch (err) {
    return Number(niveau.gameTime)
  }
}

// Boss obligatoire auteur d'un coup reçu par un joueur, sinon null
const argoBCBoss = (joueur, source) => {
  if (!joueur.isPlayer()) return null
  let boss = typeof argoBossAuteur === 'function' ? argoBossAuteur(source) : null
  if (!boss || boss.isPlayer() || typeof argoEstBoss !== 'function' || !argoEstBoss(boss)) return null
  if (ARGO_BC_SPECIAUX.test(String(boss.type))) return null
  return boss
}

// Créature d'élite (hostile, sans maître, hors boss, 100 de vie de base ou #argo:elites) ; jugée une fois par type
const argoBCEstElite = e => {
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

const argoBCPleinCoup = () => {
  let acte = typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1
  return ARGO_BC_COUP[Math.max(1, Math.min(6, acte))]
}

// Prend au plus `montant` dans la réserve `cle` (pleine à `plein`, rechargée en ARGO_BC_RECHARGE ticks) ; rend la part permise
const argoBCPrendre = (soldes, cle, t, plein, montant) => {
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
  f.solde -= permis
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

// Premier filet : coup brut, avant l'armure
NativeEvents.onEvent(ArgoBCPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let montant = event.getAmount()
    if (!(montant > 0)) return
    let joueur = event.getEntity()
    let boss = argoBCBoss(joueur, event.getSource())
    if (!boss) return
    let cle = String(boss.uuid) + '|' + String(joueur.uuid)
    let permis = argoBCPrendre(argoBCSoldes, cle, argoBCHorloge(joueur.level), argoBCPleinCoup(), montant)
    if (permis < montant) event.setAmount(permis)
  } catch (err) {
    console.error('boss_coups : ' + err)
  }
})

// Second filet : vie retirée, après l'armure et les multiplicateurs de L2DamageTracker
NativeEvents.onEvent(ArgoBCPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre'), event => {
  try {
    let montant = event.getNewDamage()
    if (!(montant > 0)) return
    let joueur = event.getEntity()
    let source = event.getContainer().getSource()
    let boss = argoBCBoss(joueur, source)
    let part = 1
    if (!boss) {
      boss = argoBCElite(joueur, source)
      part = ARGO_BC_ELITE
    }
    if (!boss) return
    let coup = argoBCPleinCoup()
    let armure = Math.max(0, Number(joueur.getAttributeValue(ArgoBCAttributs.ARMOR)))
    let robustesse = Math.max(0, Number(joueur.getAttributeValue(ArgoBCAttributs.ARMOR_TOUGHNESS)))
    let a = Math.max(10, coup / 2)
    let plein = part * coup * a / (a + armure + robustesse / 2)
    let cle = String(boss.uuid) + '|' + String(joueur.uuid)
    let permis = argoBCPrendre(argoBCSoldes2, cle, argoBCHorloge(joueur.level), plein, montant)
    if (permis < montant) event.setNewDamage(permis)
  } catch (err) {
    console.error('boss_coups (après armure) : ' + err)
  }
})
