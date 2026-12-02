// Pylône d'infusion (Pylons) : effets forts ouverts par acte (principe de l'utilisateur, 2026-11-30 : un verrou s'ouvre
// avec son acte, jamais pour toute la partie ; docs/etudes/verrous.md, « Pylons »).
// Mécanisme du mod (lu dans son code, Pylons 5.4.2) : toutes les 3 s, InfusionPylonTile.getEffects() ne garde que les
// cartes dont l'effet passe PotionFilterCard.isAllowed (liste infusionAllowedEffects, relue à chaque appel, moins
// infusionDeniedEffects), puis le pylône les applique à son propriétaire, où qu'il soit. Ce script règle cette liste,
// en mémoire du serveur, sur le plus haut acte ouvert (ARGO_ACTE_OUVERT, actes.js) : effets de confort du fichier
// (config/pylons-server.toml), plus les effets forts des actes ouverts ; à l'acte VI, liste vide, c'est-à-dire tout
// effet sauf les refusés du fichier (absorption, forme spectrale). Rien n'est écrit dans le fichier : sans ce script,
// ou si le fichier est relu, seule la liste de confort vaut (échec sûr), et le script la rétablit en deux secondes.
// Une carte se remplit de n'importe quel effet (le mod ne le refuse pas) : celle d'un effet fort reste sans effet dans
// le pylône jusqu'à l'ouverture de son acte (infobulle reformulée : kubejs/assets/pylons/lang/).
let ARGO_PY_REGLAGES = Java.loadClass('net.permutated.pylons.ConfigManager').SERVER
let ARGO_PY_LISTE = Java.loadClass('java.util.ArrayList')
let ARGO_PY_REG = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
let ARGO_PY_ID = Java.loadClass('net.minecraft.resources.ResourceLocation')
let argoPyTicks = 0
let argoPyDernier = ''
let argoPyErreurs = 0

// Effet fort → acte d'ouverture ; les effets absents de ce tableau et de la liste de confort s'ouvrent à l'acte VI.
// Raisons et chiffres : docs/etudes/verrous.md, « Pylons ». Le pylône plafonne tout effet au niveau II
// (infusionMaximumPotency = 1).
const ARGO_PYLONE_EFFETS_ACTE = {
  // Acte III : soins permanents, remise des villageois, confort fort
  'minecraft:regeneration': 3,
  'apothic_attributes:vitality': 3,
  'ars_nouveau:recovery': 3,
  'ars_nouveau:mana_regen': 3,
  'minecraft:hero_of_the_village': 3,
  'the_bumblezone:protection_of_the_hive': 3,
  'farmersdelight:comfort': 3,
  // Acte IV : dégâts, vie, discrétion
  'minecraft:strength': 4,
  'ars_nouveau:spell_damage': 4,
  'minecraft:health_boost': 4,
  'minecraft:invisibility': 4,
  'the_bumblezone:hidden': 4,
  'farmersdelight:nourishment': 4,
  // Acte V : résistance aux dégâts, portée, vol libre (choix de l'utilisateur du 2026-11-29)
  'minecraft:resistance': 5,
  'ars_nouveau:shielding': 5,
  'cyclic:attack_range': 5,
  'apothic_attributes:flying': 5,
  'ars_nouveau:flight': 5,
  'ars_nouveau:glide': 5,
  'reliquary:flight': 5,
  'cyclic:flight': 5,
  'cyclic:antigravity': 5,
  'divinerpg:angelic_flight': 5,
  'the_bumblezone:beenergized': 5
}

// Secours si la liste du fichier est vide (une liste vide permet tout) : liste de confort du 2026-11-29
const ARGO_PYLONE_CONFORT = ['minecraft:night_vision', 'minecraft:water_breathing', 'minecraft:fire_resistance',
  'minecraft:speed', 'minecraft:haste', 'minecraft:jump_boost', 'minecraft:slow_falling', 'minecraft:luck',
  'minecraft:dolphins_grace', 'apothic_attributes:knowledge']

// Liste permise à l'acte a : confort (liste actuelle sans les effets du tableau) puis effets des actes ouverts ;
// acte VI : liste vide (tout sauf les refusés)
function argoPyListe(a) {
  let liste = new ARGO_PY_LISTE()
  if (a >= 6) return liste
  let vus = {}
  let base = []
  ARGO_PY_REGLAGES.infusionAllowedEffects.get().forEach(id => {
    let s = String(id)
    if (!ARGO_PYLONE_EFFETS_ACTE[s]) base.push(s)
  })
  if (base.length === 0) base = ARGO_PYLONE_CONFORT
  let ajouter = id => {
    if (vus[id]) return
    vus[id] = true
    liste.add(id)
  }
  base.forEach(ajouter)
  Object.keys(ARGO_PYLONE_EFFETS_ACTE).forEach(id => {
    if (ARGO_PYLONE_EFFETS_ACTE[id] <= a) ajouter(id)
  })
  return liste
}

// Règle la liste du mod sur l'acte ouvert si elle en diffère (démarrage, ouverture d'un acte, fichier relu)
function argoPyRegler() {
  let attendue = argoPyListe(ARGO_ACTE_OUVERT)
  let texte = String(attendue)
  if (texte === String(ARGO_PY_REGLAGES.infusionAllowedEffects.get())) return
  ARGO_PY_REGLAGES.infusionAllowedEffects.set(attendue)
  if (texte !== argoPyDernier) console.info('pylônes : acte ' + ARGO_ACTE_OUVERT + ', effets permis ' + texte)
  argoPyDernier = texte
}

// Effets du tableau inconnus du jeu (faute de frappe, mod retiré) : sans effet, signalés au démarrage
function argoPyVerifierTable() {
  let inconnus = Object.keys(ARGO_PYLONE_EFFETS_ACTE).filter(id => !ARGO_PY_REG.MOB_EFFECT.get(ARGO_PY_ID.parse(id)))
  if (inconnus.length > 0) console.warn('pylônes : effets inconnus du jeu, sans effet : ' + inconnus.join(', '))
}

function argoPyErreur(err) {
  if (++argoPyErreurs <= 5) console.error('pylônes : ' + err)
}

ServerEvents.loaded(event => {
  try {
    argoPyVerifierTable()
    argoPyRegler()
  } catch (err) {
    argoPyErreur(err)
  }
})

ServerEvents.tick(event => {
  if (++argoPyTicks < 40) return
  argoPyTicks = 0
  try {
    argoPyRegler()
  } catch (err) {
    argoPyErreur(err)
  }
})
