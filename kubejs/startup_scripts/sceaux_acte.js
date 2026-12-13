// Sceaux d'acte (docs/etudes/plan-sceaux.md, 2026-12-13) : la clé des actes IV et V demande trois sceaux différents de
// son acte sur cinq (énergie, exploration, nuit, contrats, récolte), chacun un projet de quelques heures d'un domaine.
// Un sceau est un objet : l'équipe se le passe, la clé le consomme. Recettes des clés et du sceau de récolte :
// server_scripts/cles.js ; noms et infobulles : assets/argo/lang/ et client_scripts/cles_infobulles.js ; textures :
// scripts/images.py. Ne pas confondre avec argo:objet_scelle (sceaux.js, objets verrouillés par acte).
StartupEvents.registry('item', event => {
  ;[4, 5].forEach(acte => {
    ;['energie', 'exploration', 'nuit', 'contrats', 'recolte'].forEach(domaine => {
      event.create('argo:sceau_acte' + acte + '_' + domaine)
        .displayName('Act Seal')
        .rarity('rare')
        .maxStackSize(1)
    })
  })
})
