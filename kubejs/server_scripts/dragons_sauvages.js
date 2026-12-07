// Dragons sauvages d'Ice and Fire : le « Warden de l'acte III » (2026-12-07, choix de l'hôte : un immense défi, sans rendre
// les dragons apprivoisés faibles à côté, ni casser l'équilibrage ; docs/mods.md, lot AD).
// Constat (code d'Ice and Fire 2.2.2 et configuration de L2Hostility) : un nid pose un dragon de 52 à 59 jours (stade 3 sur 5,
// moins de la moitié de la vie et des dégâts d'un adulte), un antre un dragon de 75 à 124 jours ; L2Hostility ne prend que les
// monstres, et un dragon est pour lui un animal apprivoisable : aucun niveau. Le Warden, lui, a le niveau de la Deep Dark (50 :
// vie x3,5, dégâts x2).
// Un dragon sauvage (sans maître, vivant) qui entre dans un monde, une fois pour toutes (drapeau dans ses données) :
//  - devient adulte s'il ne l'est pas : 75 à 124 jours, l'âge des dragons d'antre ;
//  - reçoit le modificateur de vie argo:dragon_sauvage, et chacun de ses coups compte ARGO_DS_DEGATS fois : morsure, queue,
//    ailes, souffle et boules (le souffle dépend du stade et de la configuration, pas de l'attribut d'attaque : d'où
//    l'événement de dégâts plutôt qu'un modificateur d'attaque).
// Apprivoisé (Dragon Care apprivoise un dragon sauvage), il perd ce bonus : contrôle chaque seconde des dragons suivis, et à
// l'entrée dans un monde. Un dragon né d'un œuf a un maître dès l'éclosion : jamais de bonus.
// Valeurs À CALIBRER au banc avant toute pose (scripts/essais_banc/zz_essai_dragons_sauvages.js), chiffres soumis à l'hôte.
// Cible (calcul du 2026-12-07) : le Warden de niveau 50 face à l'acte I (1 750 de vie, sans armure ; 60 par coup, 31,6 après la
// meilleure armure de l'acte I, 23/8), transposé à l'acte III. Formule d'armure du pack (Apothic Attributes) : part reçue =
// a / (a + armure + robustesse / 2), a = 10 sous 20 de dégâts, sinon 10 + (dégâts - 20) / 2.
//  - Temps pour l'abattre : 109 s au plafond d'armes de l'acte I (16 par seconde) ; un dragon adulte de 100 jours a 16,2 d'armure,
//    il ne reçoit que 38 % de coups de moins de 20 : au plafond de l'acte III (37), 1 540 de vie visés.
//  - Morsure : 64 bruts (30,8 après la meilleure armure de l'acte III, 27/12), comme le Warden face à l'acte I.
// Base relevée pour tous les dragons dans config/iceandfire/iaf-common.json (vie 750, attaque 25 au lieu de 500 et 17 : un
// dragon apprivoisé adulte reste un compagnon solide) ; à 100 jours : vie 606, morsure 21, d'où les valeurs ci-dessous. Souffle
// (dégâts dragon_fire, dragon_ice, dragon_lightning : stade x réglage d'élément) à part, mesuré au banc.
const ArgoDSDragon = Java.loadClass('com.iafenvoy.iceandfire.entity.DragonBaseEntity')
const ArgoDSId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoDSAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoDSModif = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const ArgoDSOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const ARGO_DS_MODIF = ArgoDSId.fromNamespaceAndPath('argo', 'dragon_sauvage')
const ARGO_DS_DRAPEAU = 'argo_dragon_sauvage'
const ARGO_DS_AGE_MIN = 75       // jours (âge des dragons d'antre : 75 à 124)
const ARGO_DS_AGE_ECART = 50
const ARGO_DS_VIE = 1.54         // vie maximale : base x (1 + ARGO_DS_VIE), 606 -> 1 540 à 100 jours ; à confirmer au banc
const ARGO_DS_DEGATS = 3.0       // coups au corps à corps (morsure, queue, ailes) x 3 : 21 -> 63 à 100 jours ; à confirmer
const ARGO_DS_SOUFFLE = 2.0      // souffle et boules x 2 ; provisoire, à régler sur la mesure du banc
const ARGO_DS_SOUFFLES = { dragon_fire: true, dragon_ice: true, dragon_lightning: true }
const argoDSEntres = []          // dragons entrés dans un monde, traités au tick suivant
const argoDSSuivis = {}          // uuid -> dragon sauvage renforcé, chargé
const argoDSSoins = {}           // uuid -> tick où remettre sa vie au maximum (après la mise à jour de ses attributs)
let argoDSErreur = false

const argoDSErreurUne = err => {
  if (argoDSErreur) return
  argoDSErreur = true
  console.error('dragons sauvages : ' + err)
}

const argoDSAvecBonus = d => {
  let vie = d.getAttribute(ArgoDSAttributs.MAX_HEALTH)
  return !!vie && vie.hasModifier(ARGO_DS_MODIF)
}

// Bonus retiré (dragon apprivoisé) : vie ramenée sous le nouveau maximum
const argoDSRetirer = d => {
  let vie = d.getAttribute(ArgoDSAttributs.MAX_HEALTH)
  if (vie) vie['removeModifier(net.minecraft.resources.ResourceLocation)'](ARGO_DS_MODIF)
  if (d.health > d.maxHealth) d.health = d.maxHealth
  d.persistentData.putBoolean(ARGO_DS_DRAPEAU, false)
  console.info('dragons sauvages : ' + d.type + ' apprivoisé, bonus retiré')
}

// Dragon sauvage : adulte, bonus de vie ; sa vie est remise au maximum deux ticks plus tard, une fois ses attributs à jour
const argoDSRenforcer = (d, t) => {
  let cle = String(d.uuid)
  argoDSSuivis[cle] = d
  if (d.persistentData.getBoolean(ARGO_DS_DRAPEAU) && argoDSAvecBonus(d)) return
  let age = d.getAgeInDays()
  if (age < ARGO_DS_AGE_MIN) d.growDragon(ARGO_DS_AGE_MIN + Math.floor(Math.random() * ARGO_DS_AGE_ECART) - age)
  let vie = d.getAttribute(ArgoDSAttributs.MAX_HEALTH)
  if (vie) {
    vie['removeModifier(net.minecraft.resources.ResourceLocation)'](ARGO_DS_MODIF)
    vie.addPermanentModifier(new ArgoDSModif(ARGO_DS_MODIF, ARGO_DS_VIE, ArgoDSOperation.ADD_MULTIPLIED_BASE))
  }
  d.persistentData.putBoolean(ARGO_DS_DRAPEAU, true)
  argoDSSoins[cle] = t + 2
  console.info('dragons sauvages : ' + d.type + ' renforcé (' + age + ' -> ' + d.getAgeInDays() + ' jours)')
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let e = event.getEntity()
    if (e instanceof ArgoDSDragon) argoDSEntres.push(e)
  } catch (err) {
    argoDSErreurUne(err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.tick.ServerTickEvent$Pre'), event => {
  let t = event.getServer().tickCount
  while (argoDSEntres.length > 0) {
    let d = argoDSEntres.shift()
    try {
      if (d.isRemoved() || d.isModelDead()) continue
      if (d.isTame()) {
        if (argoDSAvecBonus(d)) argoDSRetirer(d)
        continue
      }
      argoDSRenforcer(d, t)
    } catch (err) {
      argoDSErreurUne(err)
    }
  }
  Object.keys(argoDSSoins).forEach(cle => {
    if (argoDSSoins[cle] > t) return
    let d = argoDSSuivis[cle]
    delete argoDSSoins[cle]
    try {
      if (d && !d.isRemoved() && !d.isModelDead()) d.health = d.maxHealth
    } catch (err) {
      argoDSErreurUne(err)
    }
  })
  if (t % 20 !== 0) return
  Object.keys(argoDSSuivis).forEach(cle => {
    let d = argoDSSuivis[cle]
    try {
      if (d.isRemoved()) {
        delete argoDSSuivis[cle]
        return
      }
      if (d.isTame()) {
        argoDSRetirer(d)
        delete argoDSSuivis[cle]
      }
    } catch (err) {
      argoDSErreurUne(err)
    }
  })
})

// Genre d'un coup (« dragon_fire », « mob »...) : getMsgId est introuvable pour Rhino sur une DamageSource (2026-12-08 : bonus
// des dragons jamais appliqué) ; clé du type de dégâts, sinon son msgId, sinon le texte « DamageSource (genre) ».
const argoDSGenre = source => {
  try { return String(source.getType()) } catch (err) { /* suite */ }   // nom de KubeJS (docs/pieges/outils.md)
  try { return String(source.typeHolder().unwrapKey().get().location().getPath()) } catch (err) { /* suite */ }
  try { return String(source.type().msgId()) } catch (err) { /* suite */ }
  let m = /\(([^)]+)\)/.exec(String(source))
  return m ? m[1] : ''
}

// Coups des dragons sauvages renforcés : morsure, queue, ailes, souffle, boules (la source désigne le dragon)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let source = event.getSource()
    let auteur = argoBossAuteur(source)   // boss_joueurs.js (getEntity introuvable pour Rhino sur une explosion, 2026-12-07)
    if (!auteur || !(auteur instanceof ArgoDSDragon) || auteur.isTame()) return
    if (!auteur.persistentData.getBoolean(ARGO_DS_DRAPEAU)) return
    let facteur = ARGO_DS_SOUFFLES[argoDSGenre(source)] ? ARGO_DS_SOUFFLE : ARGO_DS_DEGATS
    event.setAmount(event.getAmount() * facteur)
  } catch (err) {
    argoDSErreurUne(err)
  }
})
