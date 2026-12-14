// Sceaux d'énergie des actes IV et V (docs/etudes/plan-sceaux.md, section B ; objets : startup_scripts/sceaux_acte.js).
// Chargés dans l'Energizing Orb de Powah. L'orbe ne reçoit l'énergie que par ses Energizing Rods (aucune entrée directe) ;
// chaque rod lui passe au plus son débit par tick (config de Powah : spirited 40 000 FE/t, nitro 200 000 FE/t), et les rods
// à 4 blocs ou moins de l'orbe (cube de 9 de côté) s'y relient, partagées avec les orbes actifs voisins (powah_liaison.js) :
// l'orbe ne limite jamais, la production oui.
// Énergie : une soixantaine d'heures de serveur allumé d'un grand parc de l'acte, comme le sceau de récolte (calcul :
// docs/serveur-eteint.md) : acte IV, 1,8e12 FE = 4 réacteurs spirited (100 000 FE/t chacun, 400 000 FE/t, 10 rods) pendant
// 225 000 s (62,5 h) ; acte V, 9e12 FE = 4 réacteurs nitro (500 000 FE/t chacun, 2 MFE/t, 10 rods) pendant 62,5 h.
// Matières propres à l'acte (docs/etudes/verrous.md) : bloc de cristal spirited et gemmes de l'acte IV ; bloc de cristal
// nitro, souffle du dragon et carapace de shulker à l'acte V.
ServerEvents.recipes(event => {
  event.custom({
    type: 'powah:energizing',
    ingredients: [{ item: 'powah:spirited_crystal_block' }, { tag: 'argo:gemme_acte4' }, { tag: 'argo:gemme_acte4' }],
    energy: 1800000000000,
    result: { id: 'argo:sceau_acte4_energie', count: 1 }
  }).id('argo:energizing/sceau_acte4_energie')
  event.custom({
    type: 'powah:energizing',
    ingredients: [{ item: 'powah:nitro_crystal_block' }, { item: 'minecraft:dragon_breath' }, { item: 'minecraft:shulker_shell' }],
    energy: 9000000000000,
    result: { id: 'argo:sceau_acte5_energie', count: 1 }
  }).id('argo:energizing/sceau_acte5_energie')
})
