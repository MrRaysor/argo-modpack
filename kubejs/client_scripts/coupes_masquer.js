// Coupes (server_scripts/coupes.js) : objets et livres masqués dans JEI.
// Objet scellé (recolte.js) : objet technique, sans recette
const COUPES_MASQUES = ['cyclic:uncrafter', 'industrialforegoing:infinity_nuke', 'oritech:low_yield_nuke', 'oritech:nuke',
  'reliquary:alkahestry_tome', 'argo:objet_scelle', 'inventorypets:pet_loot', 'inventorypets:pet_christmas_tree',
  'inventorypets:pet_menorah', 'inventorypets:pet_mishumaa_saba', 'inventorypets:pet_politically_correct']
const COUPES_LIVRES = ['l2complements:invincible', 'l2complements:cubic_chunk_eater', 'l2complements:planar_chunk_eater']
RecipeViewerEvents.removeEntries('item', event => {
  COUPES_MASQUES.forEach(o => event.remove(o))
  event.remove(stack => {
    const composants = String(stack.components)
    return COUPES_LIVRES.some(e => composants.includes(e))
  })
})
