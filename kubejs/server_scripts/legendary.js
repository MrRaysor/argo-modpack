// Legendary Monsters (choisi par l'hôte, 2026-12-04) : ses boss vivent dans des structures et lâchent la pièce dont on fait leur
// arme. Les armes de la surface restent sous le plafond de l'acte I ; celles du golem des nuages (foudre et nuages explosifs en
// plus de leurs coups) et les compagnons en armure (120 à 140 PV, 18 dégâts) demandent le Nether ; les golems faits de nuage et d'âme
// de paladin, les royaumes III et IV ; le reste suit son lieu (Nether, End). Boss : étiquette c:bosses (vie et butin par joueur) et
// l2hostility_config ; artificiers du désert raréfiés (neoforge/biome_modifier) ; épée du paladin : matière de l'acte II ;
// invulnérabilité du plastron d'annihilation (4 s toutes les 20 s) : acte VI (actes.js). Étude : docs/etudes/verrous.md.
ServerEvents.recipes(event => {
  event.replaceInput({ id: 'legendary_monsters:axe_of_lightning' }, 'minecraft:stick', 'minecraft:blaze_rod')
  event.replaceInput({ id: 'legendary_monsters:wand_of_clouds' }, 'minecraft:iron_ingot', 'minecraft:blaze_rod')
  ;[['soul_summoner', 'knight_summoner', 'knights_sword'], ['guard_summoner', 'guard_summoner', 'golden_halbert']].forEach(a => {
    event.remove({ id: 'legendary_monsters:' + a[0] })
    event.shaped('legendary_monsters:' + a[1], ['FAF', 'FSF', 'FBF'], {
      F: 'minecraft:iron_ingot', A: 'legendary_monsters:' + a[2], S: 'legendary_monsters:corrupted_soul', B: 'minecraft:blaze_rod'
    }).id('legendary_monsters:' + a[0])
  })
  event.replaceInput({ id: 'modulargolems:cloud_cube' }, 'modulargolems:metal_golem_template', 'divinerpg:eden_gem')
  event.replaceInput({ id: 'modulargolems:posessed_soul_cube' }, 'modulargolems:metal_golem_template', 'divinerpg:skythern_gem')
})
