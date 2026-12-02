// Retire le QIO de Mekanism : stockage concurrent de Refined Storage 2, choisi par le groupe
// (décision du 2026-11-26, docs/etudes/tech.md). Les objets restent dans le jeu mais ne se fabriquent plus.
ServerEvents.recipes(event => {
  event.remove({ output: /^mekanism:qio_/ })
  event.remove({ output: 'mekanism:portable_qio_dashboard' })
})
