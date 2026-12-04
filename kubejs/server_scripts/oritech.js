// Oritech (choisi par l'hôte, 2026-12-04) : ses machines suivent les actes, par une matière de l'acte dans la pièce d'où part
// chaque étape. Acte II : moteur (poudre de blaze), donc presque toutes ses machines ; III : forge atomique, réacteur, réacteur
// dorsal, implants, catalyseur et générateur de créatures (gemme d'Eden) ; IV : compensateur de Heisenberg (foreuse profonde,
// module ultime), implants arcaniques, laser portatif (gemme de Skythern) ; V : accélérateur de particules et implant de vol
// (End) ; VI : enchanteur (il donne n'importe quel enchantement sans livre). Implants : data/oritech/recipe/augment/. Coupés :
// les deux bombes (coupes.js). Réglages : config/oritech-common.toml et oritech-startup.toml. Étude : docs/etudes/verrous.md.
ServerEvents.recipes(event => {
  let refaire = (id, recette) => {
    event.remove({ id: id })
    event.custom(recette).id(id)
  }
  // Raccourcis vers Mekanism (alliages et circuits des actes III et IV)
  ;['foundry/alloy/compat/mekanism/reinforced_alloy', 'foundry/alloy/compat/mekanism/atomic_alloy',
    'atomicforge/compat/mekanism/elite_control_circuit', 'atomicforge/compat/mekanism/ultimate_control_circuit']
    .forEach(id => event.remove({ id: 'oritech:' + id }))
  // Netherite : une ferraille et un lingot d'or au lieu de quatre de chaque (boucle sans fin avec Mekanism, scripts/boucles.py)
  event.remove({ id: 'oritech:foundry/alloy/netherite' })

  // Acte II
  event.replaceInput({ id: 'oritech:motor/motorcraft' }, '#c:ingots/nickel', 'minecraft:blaze_powder')
  refaire('oritech:assembler/motor', {
    type: 'oritech:assembler', time: 48,
    ingredients: [{ item: 'minecraft:blaze_powder' }, { tag: 'c:ingots/steel' }, { item: 'oritech:magnetic_coil' },
      { item: 'oritech:magnetic_coil' }],
    results: [{ id: 'oritech:motor', count: 2 }]
  })

  // Acte III. Réacteur : 25 000 FE/t au plus, comme le réacteur niotic de Powah.
  event.replaceInput({ id: 'oritech:crafting/atomicforge' }, 'oritech:enderic_compound', 'divinerpg:eden_gem')
  event.remove({ id: 'oritech:crafting/controller' })
  event.shaped('oritech:reactor_controller', [' G ', 'PWP'], {
    G: 'divinerpg:eden_gem', P: 'oritech:processing_unit', W: 'oritech:reactor_wall'
  }).id('oritech:crafting/controller')
  ;['oritech:crafting/basicjetpack', 'oritech:crafting/basicjetpackalt']
    .forEach(id => event.replaceInput({ id: id }, '#c:leathers', 'divinerpg:eden_gem'))
  event.replaceInput({ id: 'oritech:crafting/augment/applicator' }, 'minecraft:chest', 'divinerpg:eden_gem')
  ;['oritech:crafting/catalyst', 'oritech:crafting/catalyst_alt']
    .forEach(id => event.replaceInput({ id: id }, '#c:obsidians/normal', 'divinerpg:eden_gem'))

  // Acte IV
  ;[['compensator', 'super_ai_chip'], ['compensatoralt', 'unholy_intelligence']].forEach(c =>
    refaire('oritech:atomicforge/' + c[0], {
      type: 'oritech:atomic_forge', time: 200,
      ingredients: [{ item: 'oritech:' + c[1] }, { item: 'oritech:adamant_ingot' }, { item: 'divinerpg:skythern_gem' }],
      results: [{ id: 'oritech:heisenberg_compensator', count: 1 }]
    }))
  event.replaceInput({ id: 'oritech:crafting/augment/arcane' }, 'minecraft:ender_eye', 'divinerpg:skythern_gem')
  event.remove({ id: 'oritech:crafting/portablelaser' })
  event.shaped('oritech:portable_laser', ['AG ', 'AL ', 'MBB'], {
    A: 'oritech:adamant_ingot', G: 'divinerpg:skythern_gem', L: 'oritech:laser_arm_block', M: 'oritech:accelerator_motor',
    B: 'oritech:advanced_battery'
  }).id('oritech:crafting/portablelaser')

  // Actes V et VI
  event.replaceInput({ id: 'oritech:crafting/particlecontroller' }, 'minecraft:dropper', 'minecraft:shulker_shell')
  event.replaceInput({ id: 'oritech:crafting/enchanter' }, 'oritech:duratium_ingot', 'ad_astra:calorite_ingot')

  // Minerais : ses étapes se multipliaient jusqu'à douze lingots par bloc de minerai dès l'acte II, et prenaient les morceaux
  // broyés de Mekanism et de Create. Ramenées à l'échelle du pack (lingots par minerai brut) : 2,9 au plus à l'acte II, comme la
  // chambre d'injection de Mekanism (2,7) ; 4,3 à l'acte III par la forge atomique et sa fluxite.
  let acide = { fluidInput: { fluid: 'oritech:still_sulfuric_acid' },
    fluidOutputs: [{ fluid: 'oritech:still_mineral_slurry', amount: 250 }] }
  let eau = { fluidInput: { fluid: 'minecraft:water' } }
  let centrifuger = (id, fluide, temps, entree, resultats) => refaire('oritech:centrifuge/fluid/' + id, Object.assign({
    type: 'oritech:centrifuge_fluid', time: temps, ingredients: [entree], results: resultats }, fluide))
  ;['iron', 'copper', 'gold', 'nickel', 'platinum'].forEach(m => {
    let gemme = 'oritech:' + m + '_gem'
    let lingot = (m === 'nickel' || m === 'platinum' ? 'oritech:' : 'minecraft:') + m + '_ingot'
    let temps = m === 'platinum' ? 225 : 150
    centrifuger('clump/' + m, eau, temps, { item: 'oritech:' + m + '_clump' },
      [{ id: gemme, count: 1 }, { id: 'oritech:small_' + m + '_dust', count: 2 }])
    centrifuger('clumpacid/' + m, acide, temps, { item: 'oritech:' + m + '_clump' },
      [{ id: gemme, count: 1 }, { id: 'oritech:small_' + m + '_dust', count: 4 }])
    refaire('oritech:foundry/alloy/gem/' + m, {
      type: 'oritech:foundry', time: 80, ingredients: [{ item: gemme }, { item: gemme }], results: [{ id: lingot, count: 2 }]
    })
    refaire('oritech:mixing/compat/create/' + m + 'gem', {
      type: 'create:mixing', heat_requirement: 'heated', ingredients: [{ item: gemme }, { item: gemme }],
      results: [{ id: lingot, count: 2 }]
    })
    refaire('oritech:atomicforge/dust/' + m, {
      type: 'oritech:atomic_forge', time: 20, ingredients: [{ item: gemme }, { item: gemme }, { item: 'oritech:fluxite' }],
      results: [{ id: 'oritech:' + m + '_dust', count: 3 }]
    })
  })
  ;['tin', 'lead', 'osmium'].forEach(m => {
    let temps = m === 'osmium' ? 225 : 150
    centrifuger('compat/mekanism/clump/' + m, eau, temps, { tag: 'c:clumps/' + m },
      [{ id: 'mekanism:dust_' + m, count: 1 }, { id: 'mekanism:nugget_' + m, count: 2 }])
    centrifuger('compat/mekanism/clumpacid/' + m, acide, temps, { tag: 'c:clumps/' + m },
      [{ id: 'mekanism:dust_' + m, count: 1 }, { id: 'mekanism:nugget_' + m, count: 4 }])
  })
  centrifuger('compat/create/clump/zinc', eau, 150, { tag: 'c:clumps/zinc' }, [{ id: 'create:zinc_nugget', count: 11 }])
  centrifuger('compat/create/clumpacid/zinc', acide, 150, { tag: 'c:clumps/zinc' }, [{ id: 'create:zinc_nugget', count: 13 }])
})

// Générateur de créatures : il garde la créature qui marche dessus et la refait sans fin contre des âmes. Mêmes refus que les
// autres générateurs du pack (coupes.js) : boss, Warden, Gardien ancien.
ServerEvents.tags('entity_type', event => {
  event.add('oritech:spawner_blacklist', ['#c:bosses', 'minecraft:warden', 'minecraft:elder_guardian'])
})
