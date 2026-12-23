// L'Œuvre (server_scripts/oeuvre.js) : les pièces animées ne sont pas des objets à montrer ; infobulles de l'Œuvre, des
// sceaux de l'acte VI (rendus à leur quête, trois ouvrent l'Œuvre ; mêmes domaines que ARGO_SCEAUX_ACTE6,
// startup_scripts/oeuvre.js). Textes : assets/argo_textes/lang (argo.msg.oeuvre.*).
RecipeViewerEvents.removeEntries('item', event => {
  event.remove('argo:oeuvre_piece')
})

ItemEvents.modifyTooltips(event => {
  event.add('argo:oeuvre', [Text.translate('argo.msg.oeuvre.infobulle.poser').gray(),
    Text.translate('argo.msg.oeuvre.infobulle.fete').darkGray()])
  ;['energie', 'exploration', 'nuit', 'contrats', 'recolte'].forEach(d => {
    event.add('argo:sceau_acte6_' + d, [Text.translate('argo.msg.oeuvre.infobulle.sceau').gray(),
      Text.translate('argo.sceau.' + d).darkGray()])
  })
})
