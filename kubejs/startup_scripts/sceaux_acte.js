// Sceaux d'acte (docs/etudes/plan-sceaux.md ; actes IV et V le 2026-12-13, actes I à III le 2026-12-16) : la clé d'un acte
// demande des sceaux différents de son acte (énergie, exploration, nuit, contrats, récolte), chacun un projet d'un domaine :
// acte I, 2 sur 4 (pas de nuit de horde à l'acte I) ; acte II, 2 sur 5 ; actes III à V, 3 sur 5.
// Un sceau est un objet : l'équipe se le passe, la clé le consomme. Domaines par acte : copie de ARGO_CLES_SCEAUX
// (server_scripts/cles.js), contrôlée par scripts/quetes.py verifier. Recettes des clés : server_scripts/cles.js ; noms et
// infobulles : assets/argo/lang/ et client_scripts/cles_infobulles.js ; textures : scripts/images.py. Ne pas confondre avec
// argo:objet_scelle (sceaux.js, objets verrouillés par acte).
const ARGO_SCEAUX_PAR_ACTE = {
  1: ['energie', 'exploration', 'contrats', 'recolte'],
  2: ['energie', 'exploration', 'nuit', 'contrats', 'recolte'],
  3: ['energie', 'exploration', 'nuit', 'contrats', 'recolte'],
  4: ['energie', 'exploration', 'nuit', 'contrats', 'recolte'],
  5: ['energie', 'exploration', 'nuit', 'contrats', 'recolte']
}
StartupEvents.registry('item', event => {
  Object.keys(ARGO_SCEAUX_PAR_ACTE).forEach(acte => {
    ARGO_SCEAUX_PAR_ACTE[acte].forEach(domaine => {
      event.create('argo:sceau_acte' + acte + '_' + domaine)
        .displayName('Act Seal')
        .rarity('rare')
        .maxStackSize(1)
    })
  })
})
