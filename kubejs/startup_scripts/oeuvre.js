// L'Œuvre, objectif final (docs/progression.md, quetes/oeuvre.toml). Chaque merveille accomplie donne un éclat (récompense
// de quête, par équipe) ; six éclats s'assemblent dans le livre de quêtes, après les étoiles conquises, en l'Œuvre.
// Ni l'un ni l'autre ne se fabrique : rien à exploiter. Usage de l'Œuvre (rituel de fin) : server_scripts/oeuvre.js.
// Textures du jeu de base (aucun fichier copié) ; noms : kubejs/assets/argo/lang/.
StartupEvents.registry('item', event => {
  event.create('argo:eclat_oeuvre')
    .displayName('Shard of the Work')
    .texture('minecraft:item/echo_shard')
    .rarity('rare')
    .glow(true)
    .maxStackSize(16)
  event.create('argo:oeuvre')
    .displayName('The Work')
    .texture('minecraft:item/nether_star')
    .rarity('epic')
    .glow(true)
    .maxStackSize(1)
    .fireResistant(true)
})
