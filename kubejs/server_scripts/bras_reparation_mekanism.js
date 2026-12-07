// Mechanic Repair Arm de Modular Golems (modulargolems:mechanical_arm) : seconde recette, par Mekanism (demande de l'hôte,
// 2026-12-06 : « pas quelque chose de simple, des prix similaires, les machines basiques de Mekanism »). La recette d'origine
// (établi mécanique de Create : Mechanical Arm, 3 Precision Mechanism, 2 Brass Sheets, 2 Gearbox, 2 Metal Golem Templates)
// reste. Ici : 3 Advanced Control Circuits et 2 Steel Casings (Metallurgic Infuser : alliage infusé, circuits, acier),
// un Electrolytic Core (Enrichment Chamber ou Crusher : poudres d'osmium, de fer et d'or), 2 Metal Golem Templates, et un
// Blaze Rod : tout le reste est de l'acte I, le bâton du Nether garde le bras à l'acte II, comme par Create (premier acte
// du contrôle de progression).
ServerEvents.recipes(event => {
  event.shaped('modulargolems:mechanical_arm', [
    'CEC',
    'SCS',
    'TBT'
  ], {
    C: 'mekanism:advanced_control_circuit',
    E: 'mekanism:electrolytic_core',
    S: 'mekanism:steel_casing',
    T: 'modulargolems:metal_golem_template',
    B: 'minecraft:blaze_rod'
  }).id('argo:mechanical_arm_mekanism')
})
