// Arbres de compétences (docs/etudes/competences.md) : parchemin d'oubli, réinitialisation payante de tous les arbres
// (points rendus) ; recette et usage : server_scripts/competences.js. Texture : scripts/images.py ; nom : assets/argo/lang/.
StartupEvents.registry('item', event => {
  event.create('argo:parchemin_oubli')
    .displayName('Scroll of Oblivion')
    .rarity('rare')
    .glow(true)
    .maxStackSize(16)
})
