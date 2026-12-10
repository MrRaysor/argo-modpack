// Bardeaux de Domum Ornamentum : le Schematicannon de Create garde leurs matériaux (étiquette create:safe_nbt, demande de l'hôte
// du 2026-12-10). Sans elle, Create 6.0.10 ne recopie pas l'entité de bloc (BlockHelper.prepareBlockEntityData) : bardeaux
// posés en matériaux par défaut. Effet visuel seulement : leur donnée (textureData) ne nomme que des blocs pour les textures, un
// bardeau ne rend jamais ses matériaux, et le canon prend n'importe quel bardeau du même objet (ItemStack.isSameItem).
// Essai : scripts/essais_banc/zz_essai_safe_nbt.js.
const ARGO_SAFE_NBT = [
  'domum_ornamentum:shingle',
  'domum_ornamentum:shingle_flat',
  'domum_ornamentum:shingle_flat_lower',
  'domum_ornamentum:shingle_steep',
  'domum_ornamentum:shingle_steep_lower',
  'domum_ornamentum:shingle_slab'
]

ServerEvents.tags('block', event => {
  event.add('create:safe_nbt', ARGO_SAFE_NBT)
})
