// Plaque d'éternium : la matière de golem d'éternium de Modular Golems (golem invulnérable, 1 000 PV) prenait le lingot,
// faisable dès l'acte I ; l'équipement d'éternium attend l'acte IV (gemme de Skythern dans le patron d'éternité).
// La plaque (8 lingots autour d'une gemme de Skythern, 8 plaques : server_scripts/verrous.js) remplace le lingot dans
// pack/kubejs/data/l2complements/modulargolems_config/materials/eternium.json. Texture : scripts/images.py ; noms : assets/argo/lang.
StartupEvents.registry('item', event => {
  event.create('argo:plaque_eternium')
    .displayName('Eternium Plate')
    .rarity('rare')
})
