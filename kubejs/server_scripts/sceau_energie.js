// Sceaux d'énergie des actes I à V (docs/etudes/plan-sceaux.md, section B ; objets : startup_scripts/sceaux_acte.js).
// Chargés dans l'Energizing Orb de Powah. L'orbe ne reçoit l'énergie que par ses Energizing Rods (aucune entrée directe) ;
// chaque rod lui passe au plus son débit par tick (config de Powah : hardened 1 000, blazing 4 000, niotic 10 000,
// spirited 40 000, nitro 200 000 FE/t), et les rods à 4 blocs ou moins de l'orbe s'y relient, partagées avec les orbes
// actifs voisins (powah_liaison.js) : l'orbe ne limite jamais, la production oui.
// Énergie (calcul : docs/serveur-eteint.md, « Sceaux des actes I à III ») : la durée d'un parc de réacteurs de Powah du
// meilleur palier de l'acte (génération : hardened 2 500, blazing 10 000, niotic 25 000, spirited 100 000, nitro
// 500 000 FE/t). Actes I à III, un seul réacteur pendant le temps de fond voulu par acte : I, 7,2e8 FE = 4 h d'un
// réacteur hardened ; II, 7,2e9 FE = 10 h d'un blazing ; III, 4,5e10 FE = 25 h d'un niotic. Actes IV et V (valeurs de
// l'hôte, 2026-12-16 : ÷ 9 sur celles du 2026-12-13) : IV, 2e11 FE = 27,8 h d'un réacteur spirited, 6,9 h de quatre ;
// V, 1e12 FE = 27,8 h d'un réacteur nitro, 6,9 h de quatre. Chaque acte demande ainsi 4,4 fois au moins l'énergie du
// précédent, et les parcs grandissent avec les actes.
// Matières propres à l'acte (docs/etudes/verrous.md) : bloc d'acier énergisé et diamants (I), bloc de cristal blazing et
// larmes de ghast (II), bloc de cristal niotic et gemmes d'Eden (III), bloc de cristal spirited et gemmes de l'acte IV,
// bloc de cristal nitro, souffle du dragon et carapace de shulker (V).
// Orbe déjà chargé quand l'énergie d'une recette baisse (code de Powah 6.2.10, EnergizingOrbTile et Energy) : au premier
// tick après le chargement du chunk, l'orbe relit sa recette et pose sa capacité à la nouvelle énergie ; l'énergie déjà
// reçue est gardée jusqu'à cette capacité (au-delà, le surplus ne servait plus à rien : le sceau est dû). L'orbe plein
// ne fabrique qu'au prochain apport d'une rod : s'il n'en vient aucun (rods vides), argoSceauOrbesPleins termine la
// recette (ci-dessous). Ingrédients des sceaux IV et V inchangés : un orbe garni d'une ancienne recette la retrouve.
const ArgoSEOrbe = Java.loadClass('owmii.powah.block.energizing.EnergizingOrbTile')
const ARGO_SE_PERIODE = 200   // ticks entre deux passages sur les orbes pleins

ServerEvents.recipes(event => {
  const sceau = (acte, ingredients, energie) => event.custom({
    type: 'powah:energizing',
    ingredients: ingredients,
    energy: energie,
    result: { id: 'argo:sceau_acte' + acte + '_energie', count: 1 }
  }).id('argo:energizing/sceau_acte' + acte + '_energie')
  sceau(1, [{ item: 'powah:energized_steel_block' }, { item: 'minecraft:diamond' }, { item: 'minecraft:diamond' }],
    720000000)
  sceau(2, [{ item: 'powah:blazing_crystal_block' }, { item: 'minecraft:ghast_tear' }, { item: 'minecraft:ghast_tear' }],
    7200000000)
  sceau(3, [{ item: 'powah:niotic_crystal_block' }, { item: 'divinerpg:eden_gem' }, { item: 'divinerpg:eden_gem' }],
    45000000000)
  sceau(4, [{ item: 'powah:spirited_crystal_block' }, { tag: 'argo:gemme_acte4' }, { tag: 'argo:gemme_acte4' }],
    200000000000)
  sceau(5, [{ item: 'powah:nitro_crystal_block' }, { item: 'minecraft:dragon_breath' }, { item: 'minecraft:shulker_shell' }],
    1000000000000)
  // Acte VI, sans clé (chantier C, 2026-12-16 ; sceau porté à l'Œuvre : server_scripts/oeuvre.js) : 5e12 FE, cinq fois l'acte V
  // (nitro reste le meilleur palier de Powah : le parc grandit) = 34,7 h de quatre réacteurs nitro, 8,7 h de seize ; matières
  // des planètes (calorite de Vénus, ostrum de Mars)
  sceau(6, [{ item: 'powah:nitro_crystal_block' }, { item: 'ad_astra:calorite_ingot' }, { item: 'ad_astra:ostrum_ingot' }],
    5000000000000)
})

// Orbe plein (énergie reçue ≥ celle de sa recette) sans apport de ses rods : Powah ne fabrique qu'au remplissage, donc
// un apport nul termine la recette, comme le ferait la prochaine rod chargée. Orbes connus : relevés de powah_liaison.js.
const argoSceauOrbesPleins = serveur => {
  if (typeof argoPLOrbes !== 'object') return 0
  let faits = 0
  Object.keys(argoPLOrbes).forEach(cle => {
    let o = argoPLOrbes[cle]
    if (!o.niveau.isLoaded(o.pos)) return
    let be = o.niveau.getBlockEntity(o.pos)
    if (!(be instanceof ArgoSEOrbe) || !be.containRecipe() || be.currRecipe() === null) return
    if (!be.getBuffer().isFull()) return
    be.fillEnergy(0)
    faits++
    console.info('sceau_energie : orbe plein terminé en ' + cle)
  })
  return faits
}

let argoSETicks = 0
ServerEvents.tick(event => {
  if (++argoSETicks < ARGO_SE_PERIODE) return
  argoSETicks = 0
  try {
    argoSceauOrbesPleins(event.server)
  } catch (err) {
    console.error('sceau_energie : ' + err)
  }
})
