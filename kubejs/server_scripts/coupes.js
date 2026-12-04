// Coupes (accord de l'utilisateur du 2026-11-27, revues le 2026-11-30 selon son principe : verrouiller par acte, jamais
// pour toute la partie). Ne restent coupés que les objets qui dupliquent des ressources, détruisent le monde, rendent
// invincible ou ralentissent le serveur, à tout acte (étude : docs/etudes/verrous.md). Les autres anciennes coupes
// s'ouvrent à l'acte VI (verrous.js, « Anciennes coupes »). Masqués dans JEI par client_scripts/coupes_masquer.js.
// Réglages liés : config/reliquary-common.toml (tome d'alkahestrie).
const COUPES_OBJETS = [
  // Cyclic : désassembleur (défait n'importe quelle recette : duplications avec 160 mods)
  'cyclic:uncrafter',
  // Industrial Foregoing : bombe Infinity (explosion géante, multijoueur) ; Oritech : ses deux bombes atomiques
  'industrialforegoing:infinity_nuke', 'oritech:low_yield_nuke', 'oritech:nuke'
]
const COUPES_RECETTES = [
  // L2 Complements : livre Invincible (« créatif seulement » pourtant fabricable : immunité totale) et mangeurs de
  // tronçons (16 × 16 blocs par couche : ralentissement du serveur)
  'l2complements:enchantments/invincible',
  'l2complements:enchantments/cubic_chunk_eater', 'l2complements:enchantments/planar_chunk_eater'
]
ServerEvents.recipes(event => {
  COUPES_OBJETS.forEach(o => event.remove({ output: o }))
  COUPES_RECETTES.forEach(id => event.remove({ id: id }))
})

// Œufs d'apparition (fragments de Reliquary) : pas pour les boss ni pour les monstres qu'Apothic Spawners refuse dans
// ses générateurs (Warden, Gardien ancien) ; Reliquary n'excluait que le dragon et le Wither.
ServerEvents.tags('entity_type', event => {
  event.add('reliquary:not_charmable', ['#c:bosses', 'minecraft:warden', 'minecraft:elder_guardian'])
  // Bocal de confinement d'Ars Nouveau : un boss mis en bocal se « trait » par une Drygmée, qui tire sa table de butin
  // sans combat (dents de Kraken, ingrédient de la clé de l'acte I ; audit du 2026-12-01). Le tag commun de NeoForge
  // (que la liste noire du bocal cite) était vide ; la Drygmée a sa propre liste.
  event.add('c:capturing_not_supported', ['#c:bosses', 'minecraft:warden', 'minecraft:elder_guardian'])
  event.add('ars_nouveau:drygmy_blacklist', ['#c:bosses', 'minecraft:warden', 'minecraft:elder_guardian'])
})
