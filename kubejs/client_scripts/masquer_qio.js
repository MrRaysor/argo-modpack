// Masque dans JEI les objets du QIO de Mekanism, dont les recettes sont retirées
// (server_scripts/mekanism_sans_qio.js ; décision du 2026-11-26, docs/etudes/tech.md).
RecipeViewerEvents.removeEntries('item', event => {
  event.remove(/^mekanism:qio_/)
  event.remove('mekanism:portable_qio_dashboard')
})
