// Infobulles des clés d'acte (server_scripts/cles.js).
ItemEvents.modifyTooltips(event => {
  event.add('argo:cle_acte1', [Text.translatable('argo.msg.cle.infobulle.1').gray(),
    Text.translate('argo.cle.sceaux1').darkGray()])
  event.add('argo:cle_acte2', [Text.translatable('argo.msg.cle.infobulle.2').gray(),
    Text.translate('argo.cle.sceaux2').darkGray()])
  event.add('argo:cle_acte3', [Text.translatable('argo.msg.cle.infobulle.3').gray(),
    Text.translate('argo.cle.sceaux3').darkGray()])
  event.add('argo:cle_acte4', [Text.translatable('argo.msg.cle.infobulle.4').gray(),
    Text.translate('argo.cle.sceaux4').darkGray()])
  event.add('argo:cle_acte5', [Text.translatable('argo.msg.cle.infobulle.5').gray(),
    Text.translate('argo.cle.sceaux5').darkGray()])
  // Sceaux d'acte (startup_scripts/sceaux_acte.js) : à quoi il sert, puis où le chercher, en français et en anglais.
  // Domaines par acte : ceux de ARGO_CLES_SCEAUX (server_scripts/cles.js) ; deux sceaux par clé aux actes I et II.
  const domaines = ['energie', 'exploration', 'nuit', 'contrats', 'recolte']
  ;[['I', 1, 2], ['II', 2, 2], ['III', 3, 3], ['IV', 4, 3], ['V', 5, 3]].forEach(a => {
    domaines.forEach(d => {
      if (a[1] === 1 && d === 'nuit') return
      event.add('argo:sceau_acte' + a[1] + '_' + d, [Text.translate(a[2] === 2 ? 'argo.sceau.cle2' : 'argo.sceau.cle', a[0]).gray(),
        Text.translate('argo.sceau.' + d).darkGray()])
    })
  })
})
