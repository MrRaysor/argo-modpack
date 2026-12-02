// Tombstone allégé : voir server_scripts/tombstone_allege.js.

// L'écran des aptitudes (connaissance de la mort) ne s'ouvre plus : les aptitudes sont coupées dans ce pack.
const EcranAptitudes = Java.loadClass('ovh.corail.tombstone.gui.ScreenKnowledge')
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Opening'), event => {
  if (event.newScreen instanceof EcranAptitudes) event.setCanceled(true)
})

// JEI : seuls restent la clé de la tombe, le réceptacle et sa chaîne, et la décoration des tombes (même liste que
// TOMBSTONE_GARDES dans server_scripts/tombstone_allege.js).
RecipeViewerEvents.removeEntries('item', event => {
  event.remove(/^tombstone:(?!(receptacle_of_familiar|receptacle_of_soul|impregnated_diamond|bone_needle|bone_needle_filled|ankh_of_prayer|grave_dust|essence_of_undeath|grave_key|grave_plate|engraved_grave_plate|decorative_\w+|(dark|white|blue|green|carmin)_marble(_slab|_stairs|_wall)?)$)/)
  // Livres enchantés et potions qui portent un enchantement ou un effet de Tombstone.
  event.remove(stack => !stack.id.startsWith('tombstone:') && String(stack.components).includes('tombstone:'))
})
