// Sceau d'exploration des actes IV et V (docs/etudes/plan-sceaux.md, section F ; objets : startup_scripts/sceaux_acte.js
// et fragments_exploration.js ; chiffrage : docs/serveur-eteint.md).
// Un biome nommé par acte : Starlight Forest (Eternal Starlight, acte IV ; ses structures à coffres : Golem Forge et
// Cursed Garden) et Endless Dunes (End de Stellarity, acte V ; épaves des dunes, ruines du désert, campements, pics
// d'obsidienne, mines, maisons de Medieval End...). Chaque structure dont le centre du chunk de départ est dans ce
// biome garde au plus un fragment, toujours le même : tirage fixé par la graine du monde et la position de la
// structure (WorldgenRandom), pas par le coffre ni le joueur. Tous ses conteneurs le donnent ; avec Lootr (un butin par
// joueur), trois joueurs qui fouillent la même structure reçoivent donc le même fragment : seules des structures
// différentes complètent la série. Acte IV : 3 fragments, chaque structure en garde un (5,5 structures en moyenne) ;
// acte V : 4 fragments, 3 structures sur 10 en gardent un (27,8 structures en moyenne).
// Sources fermées : seulement les conteneurs posés (coffre, tonneau, Lootr... : bloc à inventaire à l'origine du tirage ;
// pas une boîte ouverte en main, pas un wagonnet), dans la dimension et le biome de l'acte, l'acte ouvert.
const ArgoExplPos = Java.loadClass('net.minecraft.core.BlockPos')
const ArgoExplParams = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
const ArgoExplAlea = Java.loadClass('net.minecraft.world.level.levelgen.WorldgenRandom')
const ArgoExplAleaBase = Java.loadClass('net.minecraft.world.level.levelgen.LegacyRandomSource')
const ArgoExplConteneur = Java.loadClass('net.minecraft.world.Container')

// dimension → acte, biome nommé, hauteur où lire le biome (celle du relevé de densité), fragments, part des
// structures qui en gardent un, sel du tirage
const ARGO_EXPLORATION = {
  'eternal_starlight:starlight': { acte: 4, biome: 'eternal_starlight:starlight_forest', y: 80,
    fragments: ['argo:fragment_acte4_lune', 'argo:fragment_acte4_etoile', 'argo:fragment_acte4_comete'], part: 1, sel: 72410 },
  'minecraft:the_end': { acte: 5, biome: 'stellarity:endless_dunes', y: 64,
    fragments: ['argo:fragment_acte5_nord', 'argo:fragment_acte5_sud', 'argo:fragment_acte5_est', 'argo:fragment_acte5_ouest'],
    part: 0.3, sel: 72411 }
}

// Fragment gardé par la structure qui contient pos (null sinon) ; aussi lu par l'essai du banc
function argoExplFragment(niveau, pos) {
  let regle = ARGO_EXPLORATION[String(niveau.dimension)]
  if (!regle || ARGO_ACTE_OUVERT < regle.acte) return null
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

LootJS.modifiers(event => {
  Object.keys(ARGO_EXPLORATION).forEach(dim => {
    event.addTableModifier(LootType.CHEST).matchDimension(dim).customAction((contexte, butin) => {
      try {
        let origine = contexte.getParamOrNull(ArgoExplParams.ORIGIN)
        if (!origine) return
        let niveau = contexte.getLevel()
        let pos = ArgoExplPos.containing(origine)
        if (!(niveau.getBlockEntity(pos) instanceof ArgoExplConteneur)) return
        let id = argoExplFragment(niveau, pos)
        if (id) butin.addItem(Item.of(id))
      } catch (x) {
        console.error('sceau_exploration : ' + x)
      }
    })
  })
})

ServerEvents.recipes(event => {
  event.shapeless('argo:sceau_acte4_exploration', ['argo:fragment_acte4_lune', 'argo:fragment_acte4_etoile',
    'argo:fragment_acte4_comete']).id('argo:sceau_acte4_exploration')
  event.shapeless('argo:sceau_acte5_exploration', ['argo:fragment_acte5_nord', 'argo:fragment_acte5_sud',
    'argo:fragment_acte5_est', 'argo:fragment_acte5_ouest']).id('argo:sceau_acte5_exploration')
})
