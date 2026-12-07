// Villages : ceux de ChoiceTheorem (CTOV) en surface, ceux de Tidal Towns en mer ; ceux de Repurposed Structures
// seulement là où personne d'autre n'en fait (îles aux champignons, Nether). Les listes de biomes des autres villages
// de Repurposed Structures sont vidées : ils n'apparaissent nulle part (doublons de densité et de style évités).
//
// Ice and Fire (lot AD, docs/mods.md) : les dragons sont du contenu de l'acte III (docs/progression.md). Leurs nids,
// antres, squelettes et lys quittent le monde normal, le Nether et l'End (tags « c:is_hot », « c:is_cold » qu'il y
// ajoutait) pour les royaumes de l'acte III : glace à Iceika, feu à Eden, foudre à Wildwood. L'Effroi (liches et
// citadelle de l'effroi d'IDAS, qui en tire monstres et butin et remplace le mausolée d'Ice and Fire) va à Iceika avec
// les dragons de glace. Les autres structures d'Ice and Fire (cyclopes, hydres, sirènes, lutins, cimetières ; gorgone
// dans le labyrinthe d'IDAS, au désert, qui remplace son temple) restent à l'acte I.
const ARGO_ICEIKA_TERRE = ['divinerpg:iceika/tundra', 'divinerpg:iceika/shiverspine_forest',
  'divinerpg:iceika/cozybark_forest', 'divinerpg:iceika/fractal_forest', 'divinerpg:iceika/snow_bog',
  'divinerpg:iceika/morgue_marsh', 'divinerpg:iceika/geyser_plateau', 'divinerpg:iceika/ice_spikes']
const ARGO_ICEIKA_RELIEF = ['divinerpg:iceika/frozen_peaks', 'divinerpg:iceika/snowy_peaks',
  'divinerpg:iceika/borealis_steeps', 'divinerpg:iceika/chill_passage']

ServerEvents.tags('worldgen/biome', event => {
  ;['badlands', 'bamboo', 'birch', 'cherry', 'dark_forest', 'giant_taiga', 'jungle', 'mountains', 'oak', 'ocean', 'swamp']
    .forEach(v => event.removeAll('repurposed_structures:has_structure/villages/' + v))

  // Dragons : le tag de base de chaque élément sert aux nids, aux squelettes et aux lys ; celui des antres (souterrains)
  // prend tout le royaume
  event.removeAll('iceandfire:structure_gen/fire')
  event.add('iceandfire:structure_gen/fire', '#divinerpg:is_eden')
  event.removeAll('iceandfire:structure_gen/lightning')
  event.add('iceandfire:structure_gen/lightning', '#divinerpg:is_wildwood')
  event.removeAll('iceandfire:structure_gen/ice')
  event.add('iceandfire:structure_gen/ice', ARGO_ICEIKA_TERRE.concat(ARGO_ICEIKA_RELIEF))
  event.removeAll('iceandfire:structure_gen/ice_cave')
  event.add('iceandfire:structure_gen/ice_cave', '#divinerpg:is_iceika')
  // Antres de feu et de foudre : aucun (2026-12-07, choix de l'hôte). Ice and Fire pose un antre à hauteur fixe (bas du monde
  // + 40 à 69, réglage commun aux trois éléments) : l'Eden et le Wildwood n'ont de terre qu'entre 112 et 160 environ, leurs
  // antres flottaient dans le vide (docs/pieges/compatibilite.md). Les nids restent, avec des dragons adultes
  // (dragons_sauvages.js) ; Iceika, qui a un vrai sous-sol, garde ses antres de glace.
  event.removeAll('iceandfire:structure_gen/fire_cave')
  event.removeAll('iceandfire:structure_gen/lightning_cave')
  // Effroi : liches (tag du mausolée, que la citadelle d'IDAS remplace) et citadelle (terrain plat exigé : plaines, forêts)
  event.removeAll('iceandfire:structure_gen/mausoleum')
  event.add('iceandfire:structure_gen/mausoleum', ARGO_ICEIKA_TERRE)
  event.removeAll('idas:has_structure/dread_citadel_biomes')
  event.add('idas:has_structure/dread_citadel_biomes', ARGO_ICEIKA_TERRE)
})
