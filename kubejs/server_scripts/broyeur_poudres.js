// Généré par `py -3.13 -I scripts/broyeur_poudres.py` : ne pas modifier à la main (logique et raisons dans le script).
// Poudres de Create recopiées au Crusher de Mekanism (demande de l'hôte, 2026-12-06), même entrée, même poudre, même nombre.
// Écartées (poudre au hasard chez Create) : create:crushing/prismarine_crystals, divinerpg:compat/create/crushing/obsidians/dark, divinerpg:compat/create/milling/grass/apalachia_tallgrass, divinerpg:compat/create/milling/grass/eden_brush, divinerpg:compat/create/milling/grass/moonlight_fern, divinerpg:compat/create/milling/grass/mortum_brush, divinerpg:compat/create/milling/grass/skythern_brush, divinerpg:compat/create/milling/grass/wildwood_tallgrass, divinerpg:compat/create/milling/hearts/apalachia, divinerpg:compat/create/milling/hearts/eden, divinerpg:compat/create/milling/hearts/mortum, divinerpg:compat/create/milling/hearts/skythern, divinerpg:compat/create/milling/hearts/wildwood, divinerpg:compat/create/milling/souls/apalachia, divinerpg:compat/create/milling/souls/eden, divinerpg:compat/create/milling/souls/mortum, divinerpg:compat/create/milling/souls/skythern, divinerpg:compat/create/milling/souls/wildwood.
// Objets retirés d'une entrée (déjà broyés par le Crusher) : oritech:crushing/compat/create/coal (minecraft:charcoal, minecraft:coal).
const ARGO_BROYEUR_POUDRES = [
  [{"item": "minecraft:glowstone", "count": 1}, "minecraft:glowstone_dust", 3, "argo:crushing/crushing/glowstone"],  // create:crushing/glowstone
  [{"item": "divinerpg:blue_stone", "count": 1}, "minecraft:glowstone_dust", 3, "argo:crushing/crushing/blue_stone"],  // divinerpg:compat/create/crushing/blue_stone
  [{"item": "divinerpg:bloodgem", "count": 1}, "divinerpg:bloodgem_dust", 1, "argo:crushing/milling/bloodgem"],  // divinerpg:compat/create/milling/bloodgem
  [{"item": "divinerpg:crushed_raw_arlemite", "count": 1}, "divinerpg:arlemite_dust", 1, "argo:crushing/milling/crushed_raw_ores/arlemite"],  // divinerpg:compat/create/milling/crushed_raw_ores/arlemite
  [{"item": "divinerpg:crushed_raw_oxdrite", "count": 1}, "divinerpg:oxdrite_dust", 1, "argo:crushing/milling/crushed_raw_ores/oxdrite"],  // divinerpg:compat/create/milling/crushed_raw_ores/oxdrite
  [{"item": "divinerpg:crushed_raw_realmite", "count": 1}, "divinerpg:realmite_dust", 1, "argo:crushing/milling/crushed_raw_ores/realmite"],  // divinerpg:compat/create/milling/crushed_raw_ores/realmite
  [{"item": "divinerpg:crushed_raw_rupee", "count": 1}, "divinerpg:rupee_dust", 1, "argo:crushing/milling/crushed_raw_ores/rupee"],  // divinerpg:compat/create/milling/crushed_raw_ores/rupee
  [{"item": "divinerpg:crushed_raw_torridite", "count": 1}, "divinerpg:torridite_dust", 1, "argo:crushing/milling/crushed_raw_ores/torridite"],  // divinerpg:compat/create/milling/crushed_raw_ores/torridite
  [{"item": "divinerpg:apalachia_fragments", "count": 1}, "divinerpg:apalachia_dust", 1, "argo:crushing/milling/fragments/apalachia"],  // divinerpg:compat/create/milling/fragments/apalachia
  [{"item": "divinerpg:eden_fragments", "count": 1}, "divinerpg:eden_dust", 1, "argo:crushing/milling/fragments/eden"],  // divinerpg:compat/create/milling/fragments/eden
  [{"item": "divinerpg:mortum_fragments", "count": 1}, "divinerpg:mortum_dust", 1, "argo:crushing/milling/fragments/mortum"],  // divinerpg:compat/create/milling/fragments/mortum
  [{"item": "divinerpg:skythern_fragments", "count": 1}, "divinerpg:skythern_dust", 1, "argo:crushing/milling/fragments/skythern"],  // divinerpg:compat/create/milling/fragments/skythern
  [{"item": "divinerpg:wildwood_fragments", "count": 1}, "divinerpg:wildwood_dust", 1, "argo:crushing/milling/fragments/wildwood"],  // divinerpg:compat/create/milling/fragments/wildwood
  [{"item": "divinerpg:arlemite_ingot", "count": 1}, "divinerpg:arlemite_dust", 1, "argo:crushing/milling/ingots/arlemite"],  // divinerpg:compat/create/milling/ingots/arlemite
  [{"item": "divinerpg:oxdrite_ingot", "count": 1}, "divinerpg:oxdrite_dust", 1, "argo:crushing/milling/ingots/oxdrite"],  // divinerpg:compat/create/milling/ingots/oxdrite
  [{"item": "divinerpg:realmite_ingot", "count": 1}, "divinerpg:realmite_dust", 1, "argo:crushing/milling/ingots/realmite"],  // divinerpg:compat/create/milling/ingots/realmite
  [{"item": "divinerpg:rupee_ingot", "count": 1}, "divinerpg:rupee_dust", 1, "argo:crushing/milling/ingots/rupee"],  // divinerpg:compat/create/milling/ingots/rupee
  [{"item": "divinerpg:shadow_bar", "count": 1}, "divinerpg:shadow_dust", 1, "argo:crushing/milling/ingots/shadow"],  // divinerpg:compat/create/milling/ingots/shadow
  [{"item": "divinerpg:torridite_ingot", "count": 1}, "divinerpg:torridite_dust", 1, "argo:crushing/milling/ingots/torridite"],  // divinerpg:compat/create/milling/ingots/torridite
  [{"tag": "divinerpg:raw_materials/arlemite", "count": 1}, "divinerpg:arlemite_dust", 1, "argo:crushing/milling/raw_ores/arlemite"],  // divinerpg:compat/create/milling/raw_ores/arlemite
  [{"tag": "divinerpg:raw_materials/oxdrite", "count": 1}, "divinerpg:oxdrite_dust", 1, "argo:crushing/milling/raw_ores/oxdrite"],  // divinerpg:compat/create/milling/raw_ores/oxdrite
  [{"tag": "divinerpg:raw_materials/realmite", "count": 1}, "divinerpg:realmite_dust", 1, "argo:crushing/milling/raw_ores/realmite"],  // divinerpg:compat/create/milling/raw_ores/realmite
  [{"tag": "divinerpg:raw_materials/rupee", "count": 1}, "divinerpg:rupee_dust", 1, "argo:crushing/milling/raw_ores/rupee"],  // divinerpg:compat/create/milling/raw_ores/rupee
  [{"tag": "divinerpg:raw_materials/torridite", "count": 1}, "divinerpg:torridite_dust", 1, "argo:crushing/milling/raw_ores/torridite"],  // divinerpg:compat/create/milling/raw_ores/torridite
  [{"item": "divinerpg:anthracite", "count": 1}, "oritech:coal_dust", 1, "argo:crushing/crushing/coal/anthracite"],  // oritech:crushing/compat/create/coal
  [{"tag": "c:ingots/nickel", "count": 1}, "oritech:nickel_dust", 1, "argo:crushing/crushing/nickelingot"],  // oritech:crushing/compat/create/nickelingot
  [{"tag": "c:ingots/platinum", "count": 1}, "oritech:platinum_dust", 1, "argo:crushing/crushing/platinumingot"],  // oritech:crushing/compat/create/platinumingot
]

ServerEvents.recipes(event => {
  ARGO_BROYEUR_POUDRES.forEach(r => {
    event.custom({ type: 'mekanism:crushing', input: r[0], output: { id: r[1], count: r[2] } }).id(r[3])
  })
})
