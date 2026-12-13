// Cors de la horde (docs/etudes/hordes.md, « Nuit de horde ») : un par acte, de l'acte II à l'acte VI, fabriqués avec les
// matières de leur acte ; sonné dans le monde normal, il lance une nuit de horde pour toute l'équipe. Recettes et usage :
// server_scripts/nuit_horde.js. Textures : scripts/images.py ; noms : assets/argo/lang/.
StartupEvents.registry('item', event => {
  ;[2, 3, 4, 5, 6].forEach(acte => {
    event.create('argo:cor_horde_acte' + acte)
      .displayName('Horde Horn')
      .rarity('epic')
      .maxStackSize(1)
  })
})
