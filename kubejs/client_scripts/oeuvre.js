// L'Œuvre (server_scripts/oeuvre.js) : les pièces animées ne sont pas des objets à montrer ; infobulle de l'Œuvre.
RecipeViewerEvents.removeEntries('item', event => {
  event.remove('argo:oeuvre_piece')
})

ItemEvents.modifyTooltips(event => {
  event.add('argo:oeuvre', [Text.gray("Posez-la au sol, sous trois blocs de haut libres : elle s'érige."),
    Text.darkGray('Clic droit sur son socle : la fête de fin du voyage.')])
})
