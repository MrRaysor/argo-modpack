// Fragments du sceau d'exploration (docs/etudes/plan-sceaux.md, section F) : trouvés dans les coffres des structures
// d'un biome nommé de l'acte (server_scripts/sceau_exploration.js), assemblés en argo:sceau_acteN_exploration.
// Acte IV : Starlight Forest d'Eternal Starlight (lune, étoile, comète) ; acte V : Endless Dunes de l'End de
// Stellarity (nord, sud, est, ouest). Noms : assets/argo/lang/ ; infobulles : client_scripts/fragments_infobulles.js ;
// textures : scripts/images.py.
StartupEvents.registry('item', event => {
  ;['acte4_lune', 'acte4_etoile', 'acte4_comete', 'acte5_nord', 'acte5_sud', 'acte5_est', 'acte5_ouest'].forEach(f => {
    event.create('argo:fragment_' + f)
      .displayName('Seal Fragment')
      .rarity('uncommon')
      .maxStackSize(16)
  })
})
