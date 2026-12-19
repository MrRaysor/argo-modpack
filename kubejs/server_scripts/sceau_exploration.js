// Sceau d'exploration des actes I à V (docs/etudes/plan-sceaux.md, section F ; objets : startup_scripts/sceaux_acte.js
// et fragments_exploration.js ; chiffrage : docs/serveur-eteint.md, actes I à III le 2026-12-16).
// Un biome nommé par acte : Dark Forest (monde normal, acte I : maisons et tours d'IDAS, donjons...), Crimson Forest
// (Nether, acte II : épaves, manoirs de piglins, ruines, donjons...), Shiverspine Forest (Iceika, acte III : ateliers,
// huttes et villages de DivineRPG, grottes de dragons...), Starlight Forest (Eternal Starlight, acte IV ; ses structures à coffres : Golem Forge et
// Cursed Garden) et Endless Dunes (End de Stellarity, acte V ; épaves des dunes, ruines du désert, campements, pics
// d'obsidienne, mines, maisons de Medieval End...). Chaque structure dont le centre du chunk de départ est dans ce
// biome garde au plus un fragment, toujours le même : tirage fixé par la graine du monde et la position de la
// structure (WorldgenRandom), pas par le coffre ni le joueur. Tous ses conteneurs le donnent ; avec Lootr (un butin par
// joueur), trois joueurs qui fouillent la même structure reçoivent donc le même fragment : seules des structures
// différentes complètent la série. Acte IV : 3 fragments, chaque structure en garde un (5,5 structures en moyenne) ;
// acte V : 4 fragments, 3 structures sur 10 en gardent un (27,8 structures en moyenne).
// Acte I : 2 fragments, chaque structure en garde un (3 structures en moyenne) ; actes II et III : 3 fragments, une structure
// sur deux en garde un (11 structures en moyenne). Acte VI (2026-12-17, sceau porté à l'Œuvre) : Venus Wastelands (villages
// et tours pygro, « bullets », donjons de l'arbre : ~1 structure à coffres pour 200 chunks du biome), 4 fragments, 3 structures
// sur 10 en gardent un : 27,8 structures en moyenne, comme à l'acte V.
// Sources fermées : seulement les conteneurs posés (coffre, tonneau, Lootr... : bloc à inventaire à l'origine du tirage ;
// pas une boîte ouverte en main, pas un wagonnet), dans la dimension et le biome de l'acte, tant que l'acte est le dernier
// ouvert (2026-12-16 : après sa clé, ses fragments ne serviraient plus à rien).
const ArgoExplPos = Java.loadClass('net.minecraft.core.BlockPos')
const ArgoExplParams = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
const ArgoExplAlea = Java.loadClass('net.minecraft.world.level.levelgen.WorldgenRandom')
const ArgoExplAleaBase = Java.loadClass('net.minecraft.world.level.levelgen.LegacyRandomSource')
const ArgoExplConteneur = Java.loadClass('net.minecraft.world.Container')

// dimension → acte, biome nommé, hauteur où lire le biome (celle du relevé de densité), fragments, part des
// structures qui en gardent un, sel du tirage
const ARGO_EXPLORATION = {
  'minecraft:overworld': { acte: 1, biome: 'minecraft:dark_forest', y: 64,
    fragments: ['argo:fragment_acte1_racine', 'argo:fragment_acte1_roche'], part: 1, sel: 72407 },
  'minecraft:the_nether': { acte: 2, biome: 'minecraft:crimson_forest', y: 64,
    fragments: ['argo:fragment_acte2_braise', 'argo:fragment_acte2_cendre', 'argo:fragment_acte2_soufre'], part: 0.5, sel: 72408 },
  'divinerpg:iceika': { acte: 3, biome: 'divinerpg:iceika/shiverspine_forest', y: 64,
    fragments: ['argo:fragment_acte3_givre', 'argo:fragment_acte3_neige', 'argo:fragment_acte3_aurore'], part: 0.5, sel: 72409 },
  'eternal_starlight:starlight': { acte: 4, biome: 'eternal_starlight:starlight_forest', y: 80,
    fragments: ['argo:fragment_acte4_lune', 'argo:fragment_acte4_etoile', 'argo:fragment_acte4_comete'], part: 1, sel: 72410 },
  'minecraft:the_end': { acte: 5, biome: 'stellarity:endless_dunes', y: 64,
    fragments: ['argo:fragment_acte5_nord', 'argo:fragment_acte5_sud', 'argo:fragment_acte5_est', 'argo:fragment_acte5_ouest'],
    part: 0.3, sel: 72411 },
  // Acte VI, sans clé (chantier C, 2026-12-17) : Venus Wastelands, sceau porté à l'Œuvre (oeuvre.js) ; relevé et taux :
  // docs/etudes/plan-sceaux.md, « Acte VI : sceau d'exploration »
  'ad_astra:venus': { acte: 6, biome: 'ad_astra:venus_wastelands', y: 64,
    fragments: ['argo:fragment_acte6_aube', 'argo:fragment_acte6_zenith', 'argo:fragment_acte6_crepuscule',
      'argo:fragment_acte6_nadir'], part: 0.3, sel: 72412 }
}

// Fragment gardé par la structure qui contient pos (null sinon) ; aussi lu par l'essai du banc
function argoExplFragment(niveau, pos) {
  let regle = ARGO_EXPLORATION[String(niveau.dimension)]
  if (!regle || ARGO_ACTE_OUVERT !== regle.acte) return null
  let start = niveau.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,java.util.function.Predicate)'](
    pos, h => true)
  if (!start || !start.isValid()) return null
  let cp = start.getChunkPos()
  let source = niveau.getChunkSource()
  let biome = source.getGenerator().getBiomeSource().getNoiseBiome(cp.getMiddleBlockX() >> 2, regle.y >> 2,
    cp.getMiddleBlockZ() >> 2, source.randomState().sampler())
  if (String(biome.unwrapKey().get().location()) !== regle.biome) return null
  return argoExplTirage(regle, niveau.getSeed(), cp.x, cp.z)
}

// Fragment d'une structure de chunk de départ (cx, cz), ou null : fixé par la graine du monde
function argoExplTirage(regle, graine, cx, cz) {
  let alea = new ArgoExplAlea(new ArgoExplAleaBase(0))
  alea.setLargeFeatureWithSalt(graine, cx, cz, regle.sel)
  if (alea.nextFloat() >= regle.part) return null
  return regle.fragments[alea.nextInt(regle.fragments.length)]
}

// Tables de coffre déclarées « chest », mais aussi « generic » ou inconnues : des structures de mods en ont (2026-12-16 : 108
// coffres d'une structure de la Dark Forest sans fragment avec le seul type « chest ») ; le butin d'un bloc cassé (contexte
// avec état de bloc) n'en donne jamais.
const ARGO_EXPL_TYPES = [LootType.CHEST, LootType.GENERIC, LootType.UNKNOWN]
LootJS.modifiers(event => {
  Object.keys(ARGO_EXPLORATION).forEach(dim => ARGO_EXPL_TYPES.forEach(type => {
    event.addTableModifier(type).matchDimension(dim).customAction((contexte, butin) => {
      try {
        let origine = contexte.getParamOrNull(ArgoExplParams.ORIGIN)
        if (!origine || contexte.getParamOrNull(ArgoExplParams.BLOCK_STATE)) return
        let niveau = contexte.getLevel()
        let pos = ArgoExplPos.containing(origine)
        if (!(niveau.getBlockEntity(pos) instanceof ArgoExplConteneur)) return
        let id = argoExplFragment(niveau, pos)
        if (!id) return
        // Une table peut répondre à plusieurs des types ci-dessus : un seul fragment par tirage
        for (let i = 0; i < butin.size(); i++) if (String(butin.get(i).id) === id) return
        butin.addItem(Item.of(id))
      } catch (x) {
        console.error('sceau_exploration : ' + x)
      }
    })
  }))
})

ServerEvents.recipes(event => {
  event.shapeless('argo:sceau_acte1_exploration', ['argo:fragment_acte1_racine', 'argo:fragment_acte1_roche'])
    .id('argo:sceau_acte1_exploration')
  event.shapeless('argo:sceau_acte2_exploration', ['argo:fragment_acte2_braise', 'argo:fragment_acte2_cendre',
    'argo:fragment_acte2_soufre']).id('argo:sceau_acte2_exploration')
  event.shapeless('argo:sceau_acte3_exploration', ['argo:fragment_acte3_givre', 'argo:fragment_acte3_neige',
    'argo:fragment_acte3_aurore']).id('argo:sceau_acte3_exploration')
  event.shapeless('argo:sceau_acte4_exploration', ['argo:fragment_acte4_lune', 'argo:fragment_acte4_etoile',
    'argo:fragment_acte4_comete']).id('argo:sceau_acte4_exploration')
  event.shapeless('argo:sceau_acte5_exploration', ['argo:fragment_acte5_nord', 'argo:fragment_acte5_sud',
    'argo:fragment_acte5_est', 'argo:fragment_acte5_ouest']).id('argo:sceau_acte5_exploration')
  event.shapeless('argo:sceau_acte6_exploration', ['argo:fragment_acte6_aube', 'argo:fragment_acte6_zenith',
    'argo:fragment_acte6_crepuscule', 'argo:fragment_acte6_nadir']).id('argo:sceau_acte6_exploration')
})
