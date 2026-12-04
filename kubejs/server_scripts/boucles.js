// Boucles de duplication (scripts/boucles.py, 2026-12-04 : aucune faille exploitable, même rare) : des recettes de mods différents
// qui, mises bout à bout, rendaient plus qu'elles ne prennent. Chacune est ramenée à l'équilibre, ou retirée quand elle n'a pas
// d'autre usage. Trouvées d'un coup par le contrôle : or (pierre noire dorée), redstone, lapis, quartz, améthyste, verrues du Nether,
// ficelle et bois sans fin.
ServerEvents.recipes(event => {
  // Verrues du Nether : le bloc se fait avec quatre verrues (Quark) ; Cyclic en rendait neuf.
  event.remove({ id: 'cyclic:shapeless/nether_wart_reverse' })
  // L2 Complements : un bloc de lapis, de redstone ou de quartz redevenait un minerai, qui en rend davantage (concassage, Fortune)
  ;['lapis_ore', 'deepslate_lapis_ore', 'redstone_ore', 'deepslate_redstone_ore', 'nether_quartz_ore']
    .forEach(m => event.remove({ id: 'l2complements:diffusion/diffusion/' + m }))
  // Create : la scie taille une porte, une trappe, un portillon ou une plaque dans une seule planche ; la scie de Mekanism en rend
  // deux ou trois. L'établi reste (une trappe y coûte trois planches).
  event.remove({ type: 'create:cutting', id: /_planks_to_.*(trapdoor|fence_gate|_door|pressure_plate)$/ })
  // Cyclic, solidificateur : quantités de fluide ramenées à ce que le fondoir tire du même objet (100 mB par poudre de redstone, 250
  // par éclat d'améthyste, 1 000 par bloc) ; pierre noire dorée : un lingot d'or, comme les pépites que Create en tire désormais.
  let solidifier = (id, ingredients, melange, energie, resultat) => {
    event.remove({ id: 'cyclic:solidifier/' + id })
    event.custom({ type: 'cyclic:solidifier', ingredients: ingredients, mix: melange, energy: energie, result: resultat })
      .id('cyclic:solidifier/' + id)
  }
  solidifier('solidifier_redstone_torch', [{ item: 'minecraft:stick' }], { tag: 'c:redstone', amount: 100 },
    { rfpertick: 500 }, { id: 'minecraft:redstone_torch', count: 1 })
  solidifier('solidifier_amethyst_block', [{ item: 'minecraft:cobblestone' }], { tag: 'c:amethyst', amount: 1000 },
    { rfpertick: 100, ticks: 80 }, { id: 'minecraft:amethyst_block', count: 1 })
  solidifier('solidifier_amethyst_tinted_glass', [{ item: 'minecraft:glass_pane' }], { tag: 'c:amethyst', amount: 500 },
    { rfpertick: 100 }, { id: 'minecraft:tinted_glass', count: 1 })
  solidifier('lead', [{ item: 'minecraft:string' }, { item: 'minecraft:string' }], { tag: 'c:slime', amount: 250 },
    { rfpertick: 100, ticks: 240 }, { id: 'minecraft:lead', count: 1 })
  solidifier('gilded_blackstone', [{ item: 'minecraft:gold_ingot' }, { item: 'minecraft:blackstone' }],
    { fluid: 'minecraft:lava', amount: 100 }, { rfpertick: 100, ticks: 640 }, { id: 'minecraft:gilded_blackstone', count: 1 })
  // Create : 18 pépites par pierre noire dorée concassée, alors que l'infuseur de Mekanism la fait avec un lingot et quart d'or
  event.remove({ id: 'create:crushing/gilded_blackstone' })
  event.custom({
    type: 'create:crushing', processing_time: 400, ingredients: [{ item: 'minecraft:gilded_blackstone' }],
    results: [{ id: 'minecraft:gold_nugget', count: 9 }, { id: 'create:experience_nugget', chance: 0.75 },
      { id: 'minecraft:blackstone', chance: 0.125 }]
  }).id('create:crushing/gilded_blackstone')
})
