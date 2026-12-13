// Infobulles des fragments du sceau d'exploration (startup_scripts/fragments_exploration.js) : où ils se trouvent.
ItemEvents.modifyTooltips(event => {
  ;['acte4_lune', 'acte4_etoile', 'acte4_comete', 'acte5_nord', 'acte5_sud', 'acte5_est', 'acte5_ouest'].forEach(f => {
    event.add('argo:fragment_' + f, [Text.translate('argo.fragment.' + f.substring(0, 5)).darkGray()])
  })
})
