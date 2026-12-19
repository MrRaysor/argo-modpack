// Infobulles des autres objets du pack (chantier B, 2026-12-17) : à quoi ils servent, en une ou deux lignes. Clés, sceaux et
// fragments : cles_infobulles.js, fragments_infobulles.js ; Œuvre, sceaux de l'acte VI, Étoile d'Argo : oeuvre.js. Textes :
// assets/argo_textes/lang (argo.msg.infobulle.*). Contrôle : scripts/qualite.py (tout objet argo a son infobulle).
ItemEvents.modifyTooltips(event => {
  ;[2, 3, 4, 5, 6].forEach(acte => {
    event.add('argo:cor_horde_acte' + acte, [Text.translate('argo.msg.infobulle.cor').gray(),
      Text.translate('argo.msg.infobulle.cor.prix').darkGray()])
  })
  event.add('argo:parchemin_oubli', [Text.translate('argo.msg.infobulle.parchemin').gray()])
  event.add('argo:plaque_eternium', [Text.translate('argo.msg.infobulle.plaque').gray()])
  event.add('argo:eclat_oeuvre', [Text.translate('argo.msg.infobulle.eclat').gray()])
  event.add('argo:objet_scelle', [Text.translate('argo.msg.infobulle.scelle').gray()])
})
