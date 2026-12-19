// Fragments du sceau d'exploration (docs/etudes/plan-sceaux.md, section F) : trouvés dans les coffres des structures
// d'un biome nommé de l'acte (server_scripts/sceau_exploration.js), assemblés en argo:sceau_acteN_exploration.
// Biomes et fragments par acte : server_scripts/sceau_exploration.js (ARGO_EXPLORATION). Noms : assets/argo/lang/ ;
// infobulles : client_scripts/fragments_infobulles.js ; textures : scripts/images.py.
const ARGO_FRAGMENTS = ['acte1_racine', 'acte1_roche', 'acte2_braise', 'acte2_cendre', 'acte2_soufre', 'acte3_givre',
  'acte3_neige', 'acte3_aurore', 'acte4_lune', 'acte4_etoile', 'acte4_comete', 'acte5_nord', 'acte5_sud', 'acte5_est',
  'acte5_ouest', 'acte6_aube', 'acte6_zenith', 'acte6_crepuscule', 'acte6_nadir']
StartupEvents.registry('item', event => {
  ARGO_FRAGMENTS.forEach(f => {
    event.create('argo:fragment_' + f)
      .displayName('Seal Fragment')
      .rarity('uncommon')
      .maxStackSize(16)
  })
})
