// Infobulles des fragments du sceau d'exploration (startup_scripts/fragments_exploration.js) : où ils se trouvent.
ItemEvents.modifyTooltips(event => {
  ;['acte1_racine', 'acte1_roche', 'acte2_braise', 'acte2_cendre', 'acte2_soufre', 'acte3_givre', 'acte3_neige', 'acte3_aurore',
    'acte4_lune', 'acte4_etoile', 'acte4_comete', 'acte5_nord', 'acte5_sud', 'acte5_est', 'acte5_ouest',
    'acte6_aube', 'acte6_zenith', 'acte6_crepuscule', 'acte6_nadir'].forEach(f => {
    event.add('argo:fragment_' + f, [Text.translate('argo.fragment.' + f.substring(0, 5)).darkGray()])
  })
})
