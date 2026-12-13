// Infobulles des clés d'acte (server_scripts/cles.js).
ItemEvents.modifyTooltips(event => {
  event.add('argo:cle_acte1', [Text.gray("Clic droit : ouvre le Nether à tout le serveur."),
    Text.darkGray("Butin d'un boss de l'acte I, composant de machine, deux productions, obsidienne.")])
  event.add('argo:cle_acte2', [Text.gray("Clic droit : ouvre Iceika, Eden et Wildwood à tout le serveur."),
    Text.darkGray("Butin d'un boss de l'acte II, composant de machine, deux productions, bâtons de blaze.")])
  event.add('argo:cle_acte3', [Text.gray("Clic droit : ouvre Apalachia, Skythern, Mortum et Arcana à tout le serveur."),
    Text.darkGray("Cœur d'un boss de l'acte III, composant de machine, deux productions, gemmes d'Eden.")])
  event.add('argo:cle_acte4', [Text.gray("Clic droit : ouvre l'End à tout le serveur, une fois quatre colosses sur sept battus."),
    Text.translate('argo.cle.sceaux4').darkGray()])
  event.add('argo:cle_acte5', [Text.gray("Clic droit : ouvre Vethea à tout le serveur."),
    Text.translate('argo.cle.sceaux5').darkGray()])
  // Sceaux d'acte (startup_scripts/sceaux_acte.js) : à quoi il sert, puis où le chercher, en français et en anglais
  ;[['IV', 4], ['V', 5]].forEach(a => {
    ;['energie', 'exploration', 'nuit', 'contrats', 'recolte'].forEach(d => {
      event.add('argo:sceau_acte' + a[1] + '_' + d, [Text.translate('argo.sceau.cle', a[0]).gray(),
        Text.translate('argo.sceau.' + d).darkGray()])
    })
  })
})
