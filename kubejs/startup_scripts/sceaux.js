// Objet scellé (verrou de récolte, server_scripts/recolte.js ; principe de l'utilisateur du 2026-11-30 : verrouiller
// par acte, jamais pour toute la partie). Un objet d'un acte pas encore ouvert, posé par une structure (coffre à
// contenu fixe, cadre, porte-armure), est mis sous scellés au lieu d'être remplacé ; il redevient lui-même dans
// l'inventaire d'un joueur qui a l'étape de son acte. Nom : kubejs/assets/argo/lang/.
StartupEvents.registry('item', event => {
  event.create('argo:objet_scelle')
    .displayName('Sealed Item')
    .texture('minecraft:item/paper')
    .rarity('uncommon')
    .glow(true)
    .maxStackSize(1)
})
