// Blocs « pixel » (startup_scripts/pixels_salle.js) : masqués dans JEI (demande de l'hôte du 2026-12-10). En créatif, ils
// restent dans l'onglet de recherche et l'onglet KubeJS.
RecipeViewerEvents.removeEntries('item', event => {
  event.remove(stack => stack.id.startsWith('argo:pixel_'))
})
