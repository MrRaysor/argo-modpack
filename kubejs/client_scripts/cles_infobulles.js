// Infobulles des clés d'acte (server_scripts/cles.js).
ItemEvents.modifyTooltips(event => {
  event.add('argo:cle_acte1', [Text.gray("Clic droit : ouvre le Nether à tout le serveur."),
    Text.darkGray("Butin d'un boss de l'acte I, composant de machine, deux productions, obsidienne.")])
  event.add('argo:cle_acte2', [Text.gray("Clic droit : ouvre Iceika, Eden et Wildwood à tout le serveur."),
    Text.darkGray("Butin d'un boss de l'acte II, composant de machine, deux productions, bâtons de blaze.")])
  event.add('argo:cle_acte3', [Text.gray("Clic droit : ouvre Apalachia, Skythern, Mortum et Arcana à tout le serveur."),
    Text.darkGray("Cœur d'un boss de l'acte III, composant de machine, deux productions, gemmes d'Eden.")])
  event.add('argo:cle_acte4', [Text.gray("Clic droit : ouvre l'End à tout le serveur."),
    Text.darkGray("Cœur d'un boss de l'acte IV, composant de machine, deux productions, yeux de l'Ender.")])
  event.add('argo:cle_acte5', [Text.gray("Clic droit : ouvre Vethea à tout le serveur."),
    Text.darkGray("Butin d'un boss de l'acte V, composant de machine, deux productions, pierre de l'End.")])
})
