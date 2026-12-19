// Clés d'acte (docs/progression.md, « La clé d'un acte » ; docs/quetes.md, « Clés d'acte »). Chaque clé : le butin d'un
// boss de l'acte, des sceaux différents de l'acte (startup_scripts/sceaux_acte.js ; docs/etudes/plan-sceaux.md) et deux
// objets de bordure. Sceaux (ARGO_CLES_SCEAUX) : acte I, 2 sur 4 (pas de nuit de horde à l'acte I) ; acte II, 2 sur 5 ;
// actes III à V, 3 sur 5 (actes IV et V le 2026-12-13, I à III le 2026-12-16 : avant, composant de machine et productions).
// Une recette sans forme par combinaison (argo:cle_acteN_<d1>_<d2>[_<d3>]) : deux sceaux identiques ne forgent rien,
// l'ordre ne compte pas, JEI montre chaque combinaison telle quelle et l'autocraft de Refined Storage s'en sert. Clic
// droit : l'acte suivant s'ouvre pour tout le serveur (équipe partagée) ; les joueurs présents reçoivent son étape
// (`argo_acte2`...), ceux qui se connectent plus tard aussi. L'étape ouvre les dimensions de l'acte (dimensions.js) et la
// récolte de ses matières (recolte.js, même mémoire du serveur : `argo_ouvert_<étape>`).
// Boss à battre (demande de l'hôte du 2026-12-08 : des clés bien plus dures) : une clé ne tourne que si tous les boss de
// l'acte ont été battus, pas un seul au choix (`boss`), ou `requis` d'entre eux s'il est donné : pour l'End, quatre des
// sept colosses de Cataclysm (2026-12-13 : le combat reste obligatoire sans être l'unique objectif). Ce sont les boss des
// quêtes « Les boss de l'acte » (quetes/acteN.toml) : `scripts/quetes.py verifier` échoue si les deux listes divergent.
// Un boss compte pour tout le serveur dès qu'il meurt avec un joueur à moins de 100 blocs (mémoire du serveur :
// `argo_battu_<boss>`) ; les victoires d'avant cette règle sont reprises des statistiques de chaque joueur, à sa connexion
// et au clic de la clé. Un acte déjà ouvert le reste.
let ARGO_CLES = {
  'argo:cle_acte1': { etape: 'argo_acte2', message: 'argo.msg.cle.ouverture.1',
    boss: ['bosses_of_mass_destruction:lich', 'block_factorys_bosses:infernal_dragon', 'block_factorys_bosses:kraken'] },
  'argo:cle_acte2': { etape: 'argo_acte3', message: 'argo.msg.cle.ouverture.2',
    boss: ['bosses_of_mass_destruction:gauntlet', 'block_factorys_bosses:underworld_knight', 'minecraft:wither'] },
  'argo:cle_acte3': { etape: 'argo_acte4', message: 'argo.msg.cle.ouverture.3',
    boss: ['divinerpg:sunstorm', 'divinerpg:termasect'] },
  'argo:cle_acte4': { etape: 'argo_acte5', message: 'argo.msg.cle.ouverture.4',
    boss: ['cataclysm:ignis', 'cataclysm:netherite_monstrosity', 'cataclysm:the_harbinger', 'cataclysm:the_leviathan',
      'cataclysm:ancient_remnant', 'cataclysm:maledictus', 'cataclysm:scylla'], requis: 4 },
  'argo:cle_acte5': { etape: 'argo_acte6', message: 'argo.msg.cle.ouverture.5',
    boss: ['minecraft:ender_dragon', 'bosses_of_mass_destruction:obsidilith'] }
}
const ARGO_CLES_PORTEE = 100
// Sceaux de chaque clé : combien, parmi quels domaines (copie : startup_scripts/sceaux_acte.js), et l'objet de bordure
// (deux par clé, ceux d'avant les sceaux). Lu par scripts/quetes.py : une entrée par ligne, listes écrites en entier.
const ARGO_CLES_SCEAUX = {
  1: { requis: 2, bordure: 'minecraft:obsidian', domaines: ['energie', 'exploration', 'contrats', 'recolte'] },
  2: { requis: 2, bordure: 'minecraft:blaze_rod', domaines: ['energie', 'exploration', 'nuit', 'contrats', 'recolte'] },
  3: { requis: 3, bordure: 'divinerpg:eden_gem', domaines: ['energie', 'exploration', 'nuit', 'contrats', 'recolte'] },
  4: { requis: 3, bordure: 'minecraft:ender_eye', domaines: ['energie', 'exploration', 'nuit', 'contrats', 'recolte'] },
  5: { requis: 3, bordure: 'minecraft:end_stone', domaines: ['energie', 'exploration', 'nuit', 'contrats', 'recolte'] }
}
let argoClesBoss = null   // boss de toutes les clés (ensemble, rempli à la première utilisation)

const argoClesEstBoss = id => {
  if (!argoClesBoss) {
    argoClesBoss = {}
    Object.keys(ARGO_CLES).forEach(c => ARGO_CLES[c].boss.forEach(b => { argoClesBoss[b] = true }))
  }
  return argoClesBoss[id] === true
}

// Victoires d'un joueur lues dans ses statistiques (créatures tuées) : notées pour tout le serveur
const argoClesReprendre = (serveur, joueur) => {
  try {
    let types = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
    let Id = Java.loadClass('net.minecraft.resources.ResourceLocation')
    Object.keys(ARGO_CLES).forEach(c => ARGO_CLES[c].boss.forEach(b => {
      if (serveur.persistentData.getBoolean('argo_battu_' + b)) return
      let type = types.get(Id.parse(b))
      if (!type || String(types.getKey(type)) !== b) return
      // getStats rend l'enveloppe de KubeJS (PlayerStatsJS) : getKilled(type), pas getValue (banc du 2026-12-08)
      if (Number(joueur.getStats().getKilled(type)) > 0) {
        serveur.persistentData.putBoolean('argo_battu_' + b, true)
        console.info('clés : ' + b + ' déjà battu par ' + joueur.username + ' (statistiques)')
      }
    }))
  } catch (err) {
    console.error('clés (statistiques) : ' + err)
  }
}

// Boss de la clé pas encore battus (noms d'affichage)
const argoClesManquants = (serveur, cle) => {
  let manque = []
  cle.boss.forEach(b => {
    if (serveur.persistentData.getBoolean('argo_battu_' + b)) return
    let nom = b
    try { nom = Text.translate('entity.' + b.replace(':', '.')).getString() } catch (err) { nom = b }
    manque.push(nom)
  })
  return manque
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  try {
    let boss = event.getEntity()
    if (boss.isPlayer()) return
    let id = String(boss.type)
    if (!argoClesEstBoss(id)) return
    let serveur = boss.server
    if (!serveur || serveur.persistentData.getBoolean('argo_battu_' + id)) return
    let dim = String(boss.level.dimension)
    let proche = false
    serveur.players.forEach(p => {
      if (String(p.level.dimension) === dim && !p.isSpectator()
          && p.distanceToSqr(boss.x, boss.y, boss.z) <= ARGO_CLES_PORTEE * ARGO_CLES_PORTEE) proche = true
    })
    if (!proche) return
    serveur.persistentData.putBoolean('argo_battu_' + id, true)
    console.info('clés : ' + id + ' battu')
  } catch (err) {
    console.error('clés (boss) : ' + err)
  }
})

ServerEvents.tags('item', event => {
  // Acte I : boss au choix (tour 22) : Liche de la nuit, Dragon infernal, Kraken
  event.add('argo:butin_boss_acte1', ['bosses_of_mass_destruction:ancient_anima', 'block_factorys_bosses:dragon_bone',
    'block_factorys_bosses:kraken_tooth'])
  // (composant et productions de l'acte I : retirés avec les sceaux le 2026-12-16, aucun cor de horde à l'acte I)
  // Acte II : boss au choix (tour 22) : Gantelet du Nether, Chevalier des enfers, Wither
  event.add('argo:butin_boss_acte2', ['bosses_of_mass_destruction:blazing_eye', 'block_factorys_bosses:knight_sword',
    'minecraft:nether_star'])
  event.add('argo:composant_acte2', ['mekanism:chemical_injection_chamber', 'create:brass_casing',
    'powah:capacitor_blazing', 'industrialforegoing:machine_frame_advanced'])
  // Productions : essence de tertium (cultures), larme de ghast et crème de magma (fermes à créatures), œil de
  // salamandre (Reliquary)
  event.add('argo:production_acte2', ['mysticalagriculture:tertium_essence', 'minecraft:ghast_tear',
    'minecraft:magma_cream', 'reliquary:salamander_eye'])
  // Acte III : boss des royaumes de DivineRPG (Sunstorm à Eden, Termasect à Wildwood ; Iceika n'a pas de boss)
  event.add('argo:butin_boss_acte3', ['divinerpg:eden_heart', 'divinerpg:wildwood_heart'])
  event.add('argo:composant_acte3', ['mekanism:elite_control_circuit', 'mekanism:alloy_reinforced',
    'powah:capacitor_niotic', 'industrialforegoing:range_addon_tier_11'])
  // Productions : essence d'imperium, cultures d'Iceika (baie d'hiver, champignon blanc des glacons) et de Wildwood
  // (moonbulb : ses graines viennent des herbes de Wildwood, d'où son passage de l'acte IV à l'acte III le 2026-11-29)
  event.add('argo:production_acte3', ['mysticalagriculture:imperium_essence', 'divinerpg:winterberry',
    'divinerpg:white_mushroom', 'divinerpg:moonbulb'])
  // Matières de l'acte IV dans les verrous du pack (verrous.js, oritech.js, legendary.js, animaux.js, mystical.js) : celles
  // des royaumes de DivineRPG, devenus facultatifs (tour 85), ou leur équivalent de Starlight (même acte, par sa dimension) :
  // gemmes de Skythern et de Mortum ou starlit diamond ; fragments de Skythern et d'Apalachia ou soul dew (Tangled).
  event.add('argo:gemme_acte4', ['divinerpg:skythern_gem', 'divinerpg:mortum_gem', 'eternal_starlight:starlit_diamond'])
  event.add('argo:fragments_acte4', ['divinerpg:skythern_fragments', 'divinerpg:apalachia_fragments', 'eternal_starlight:soul_dew'])
  // Acte IV (refait, tour 85 ; docs/etudes/acte4.md) : butins propres aux boss, sans autre recette. Cataclysm : Ignis,
  // Netherite Monstrosity, Harbinger, Leviathan, Ancient Remnant, Maledictus, Scylla ; Eternal Starlight : Lunar Monstrosity
  // (Crescent Pendant), Starlight Golem (garniture Forge : garantie ; son Oxidized Alloy Furnace, unique aussi, sert à forger
  // le golem steel et l'unrealium, à ne pas faire consommer). Restent acceptés les
  // cœurs des royaumes de DivineRPG de l'acte IV, devenus facultatifs : Eternal Archer, Experienced Cori, boss de Mortum.
  event.add('argo:butin_boss_acte4', ['cataclysm:ignitium_ingot', 'cataclysm:monstrous_horn', 'cataclysm:witherite_block',
    'cataclysm:tidal_claws', 'cataclysm:sandstorm_in_a_bottle', 'cataclysm:cursium_ingot', 'cataclysm:essence_of_the_storm',
    'eternal_starlight:crescent_pendant', 'eternal_starlight:forge_armor_trim_smithing_template',
    'divinerpg:apalachia_heart', 'divinerpg:skythern_heart', 'divinerpg:mortum_heart'])
  event.add('argo:composant_acte4', ['mekanism:ultimate_control_circuit', 'mekanism:alloy_atomic',
    'powah:capacitor_spirited'])
  // Productions : essence de supremium, cultures d'Apalachia (glowbone rose) et de Skythern (fleur du ciel), lunar berries,
  // des vignes de Starlight (le millet nocturne et la crinoa, dont les graines viennent de la surface, ne verrouillent rien)
  event.add('argo:production_acte4', ['mysticalagriculture:supremium_essence', 'divinerpg:pink_glowbone',
    'divinerpg:sky_flower', 'eternal_starlight:lunar_berries'])
  // Acte V : Obsidilithe (BOMD), dragon de l'End
  event.add('argo:butin_boss_acte5', ['bosses_of_mass_destruction:obsidian_heart', 'minecraft:dragon_breath'])
  event.add('argo:composant_acte5', ['mekanism:pellet_antimatter', 'powah:capacitor_nitro'])
  event.add('argo:production_acte5', ['mysticalagradditions:insanium_essence', 'minecraft:chorus_fruit',
    'minecraft:shulker_shell'])
  // Composants et productions : hors des clés depuis les sceaux (actes IV et V le 2026-12-13, I à III le 2026-12-16),
  // gardés pour les cors de la horde (nuit_horde.js). Sceaux de chaque acte : contrôles, quêtes et essais.
  Object.keys(ARGO_CLES_SCEAUX).forEach(acte => event.add('argo:sceaux_acte' + acte,
    ARGO_CLES_SCEAUX[acte].domaines.map(d => 'argo:sceau_acte' + acte + '_' + d)))
})

ServerEvents.recipes(event => {
  // Butin d'un boss, sceaux différents (toutes les combinaisons de `requis` domaines parmi ceux de l'acte), deux objets de
  // bordure ; sans forme, l'ordre des sceaux ne compte pas. Identifiants argo:cle_acteN_<d1>_<d2>[_<d3>].
  const combinaisons = (liste, n) => {
    if (n === 0) return [[]]
    let sortie = []
    for (let i = 0; i <= liste.length - n; i++) {
      combinaisons(liste.slice(i + 1), n - 1).forEach(reste => sortie.push([liste[i]].concat(reste)))
    }
    return sortie
  }
  Object.keys(ARGO_CLES_SCEAUX).forEach(acte => {
    let regle = ARGO_CLES_SCEAUX[acte]
    combinaisons(regle.domaines, regle.requis).forEach(trio => {
      let entrees = ['#argo:butin_boss_acte' + acte]
      trio.forEach(d => entrees.push('argo:sceau_acte' + acte + '_' + d))
      entrees.push(regle.bordure, regle.bordure)
      event.shapeless('argo:cle_acte' + acte, entrees).id('argo:cle_acte' + acte + '_' + trio.join('_'))
    })
  })
  // Sceau de récolte (chiffrage : docs/serveur-eteint.md) : aucune recette, des quêtes à remise d'une production de l'acte
  // en grande quantité, écran de tâche alimenté par tuyau.
})

function argoOuvrirActe(serveur, etape) {
  serveur.persistentData.putBoolean('argo_ouvert_' + etape, true)
  serveur.players.forEach(j => {
    j.stages.add(etape)
    // Paliers des arbres de compétences de cet acte (competences.js ; à la connexion, competences.js s'en charge)
    if (typeof argoCompPaliers === 'function') argoCompPaliers(serveur, j)
  })
}

// Vrai si la clé a servi (elle est alors consommée par l'appelant)
function argoUtiliserCle(joueur, pile, serveur) {
  let cle = ARGO_CLES[String(pile.id)]
  if (!cle) return false
  if (serveur.persistentData.getBoolean('argo_ouvert_' + cle.etape)) {
    joueur.setStatusMessage(Text.translatable('argo.msg.cle.deja_ouvert').gray())
    if (!joueur.stages.has(cle.etape)) joueur.stages.add(cle.etape)
    return false
  }
  serveur.players.forEach(p => argoClesReprendre(serveur, p))
  let manque = argoClesManquants(serveur, cle)
  let requis = cle.requis || cle.boss.length
  let battus = cle.boss.length - manque.length
  if (battus < requis) {
    if (requis === cle.boss.length) {
      joueur.tell(Text.translatable('argo.msg.cle.boss_restants', String(manque.length), manque.join(', ')).red())
    } else {
      joueur.tell(Text.translatable('argo.msg.cle.boss_requis', String(battus), String(requis), String(cle.boss.length),
        manque.join(', ')).red())
    }
    return false
  }
  argoOuvrirActe(serveur, cle.etape)
  serveur.tell(Text.translatable(cle.message, joueur.username).gold())
  console.info('clés : ' + String(pile.id) + ' utilisée par ' + joueur.username + ', étape ' + cle.etape + ' ouverte')
  return true
}

ItemEvents.rightClicked(event => {
  if (!ARGO_CLES[String(event.item.id)]) return
  if (argoUtiliserCle(event.player, event.item, event.server)) event.item.shrink(1)
})

// Joueur qui arrive après l'ouverture d'un acte : il en reçoit l'étape
PlayerEvents.loggedIn(event => {
  argoClesReprendre(event.server, event.player)
  Object.keys(ARGO_CLES).forEach(id => {
    let etape = ARGO_CLES[id].etape
    if (event.server.persistentData.getBoolean('argo_ouvert_' + etape) && !event.player.stages.has(etape)) {
      event.player.stages.add(etape)
    }
  })
})
