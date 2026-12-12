// Généré par scripts/boss.py generer depuis progression/boss.json (mesures et raisons : ce fichier-là) : ne pas modifier.
// Boss réglés par boss_reglages.js : vie de base, coups (multiplicateur), soins (multiplicateur), et options :
// armure (ajoutée), recul (résistance), barre (barre de boss de Stellarity à tenir à jour), config (réglage de Stellarity),
// duel (un seul joueur le combat : vie non multipliée par joueur), groupe (combattu à plusieurs à la fois),
// frappe (frappe de secours au contact, une fois toutes les 2 s, pour un boss construit qui ne frappait pas).
const ARGO_BOSS_REGLAGES = {
  "ad_astra_more_structures:gardien_glacio": { vie: 21760, degats: 4.16, soins: 0.1, armure: 16, recul: 0.8, acte: 6 },
  "ad_astra_more_structures:gardien_lune": { vie: 25000, degats: 38.37, soins: 0.1, armure: 10, recul: 0.8, acte: 6, frappe: true },
  "ad_astra_more_structures:gardien_mars": { vie: 23860, degats: 10.21, soins: 0.1, armure: 12, recul: 0.8, acte: 6 },
  "ad_astra_more_structures:gardien_mercure": { vie: 22830, degats: 10.62, soins: 0.1, armure: 14, recul: 0.8, acte: 6 },
  "ad_astra_more_structures:gardien_venus": { vie: 11930, degats: 14.17, soins: 0.1, armure: 12, recul: 0.8, acte: 6, groupe: 2 },
  "bosses_of_mass_destruction:obsidilith": { vie: 17830, degats: 4.82, soins: 0.1, acte: 5 },
  "divinerpg:ayeraco": { vie: 4480, degats: 1, soins: 0.1, acte: 5, groupe: 6 },
  "divinerpg:densos": { vie: 16590, degats: 2.2, soins: 0.1, acte: 4 },
  "divinerpg:dramix": { vie: 22640, degats: 1.76, soins: 0.1, acte: 4 },
  "divinerpg:eternal_archer": { vie: 22650, degats: 1.38, soins: 0.1, acte: 4 },
  "divinerpg:experienced_cori": { vie: 22640, degats: 1, soins: 0.1, acte: 4 },
  "divinerpg:hive_queen": { vie: 28760, degats: 1.69, soins: 0.1, acte: 6 },
  "divinerpg:karos": { vie: 33750, degats: 6.78, soins: 0.1, acte: 6 },
  "divinerpg:karot": { vie: 16520, degats: 2.0, soins: 0.1, acte: 4 },
  "divinerpg:lady_luna": { vie: 33550, degats: 6.93, soins: 0.1, acte: 6 },
  "divinerpg:parasecta": { vie: 22640, degats: 1.88, soins: 0.1, acte: 4 },
  "divinerpg:quadro": { vie: 30910, degats: 6.52, soins: 0.1, acte: 6 },
  "divinerpg:raglok": { vie: 34510, degats: 7.09, soins: 0.1, acte: 6 },
  "divinerpg:reyvor": { vie: 22640, degats: 1.59, soins: 0.1, acte: 4 },
  "divinerpg:soul_fiend": { vie: 16090, degats: 2.5, soins: 0.1, acte: 4 },
  "divinerpg:twilight_demon": { vie: 16620, degats: 1.9, soins: 0.1, acte: 4 },
  "divinerpg:vamacheron": { vie: 22640, degats: 1.82, soins: 0.1, acte: 4 },
  "divinerpg:wreck": { vie: 32800, degats: 3.62, soins: 0.1, acte: 6 },
  "eternal_starlight:lunar_monstrosity": { vie: 16130, degats: 12.4, soins: 0.1, acte: 4 },
  "eternal_starlight:permafrost": { vie: 15600, degats: 8.27, soins: 0.1, acte: 4 },
  "eternal_starlight:starlight_golem": { vie: 2580, degats: 15.5, soins: 0.1, acte: 4 },
  "eternal_starlight:the_gatekeeper": { vie: 13610, degats: 1.21, soins: 0.1, acte: 4, duel: true },
  "legendary_monsters:annihilation_pursuer": { vie: 4650, degats: 3.06, soins: 0.1, acte: 5 },
  "legendary_monsters:endersent": { vie: 18830, degats: 5.35, soins: 0.1, acte: 5 },
  "legendary_monsters:shulker_mimic": { vie: 4310, degats: 3.9, soins: 0.1, acte: 5 },
  "legendary_monsters:the_obliterator": { vie: 1400, degats: 1.18, soins: 0.1, acte: 5 },
  "minecraft:ender_dragon": { vie: 8300, degats: 10.17, soins: 0.1, barre: "stellarity:ender_dragon", config: "dragon_health", acte: 5 },
  "stellarity:imperatrice": { vie: 17790, degats: 3.21, soins: 0.1, barre: "stellarity:eol", config: "eol_health", acte: 5 },
  "the_bumblezone:cosmic_crystal_entity": { vie: 1000, degats: 1, soins: 0.1, acte: 5 },
  "the_sift:monarch": { vie: 27320, degats: 5.35, soins: 0.1, acte: 5 }
}
// Boss construits d'une créature ordinaire : type, et étiquette de leur mod ou table de butin de leur structure
const ARGO_BOSS_CONSTRUITS = [
  { cle: "ad_astra_more_structures:gardien_glacio", type: "minecraft:iron_golem", table: "ad_astra_more_structures:entities/glacio_boss", nom: "Super Golem" },
  { cle: "ad_astra_more_structures:gardien_lune", type: "ad_astra:corrupted_lunarian", table: "ad_astra_more_structures:entities/moon_boss", nom: "Super Lunarian" },
  { cle: "ad_astra_more_structures:gardien_mars", type: "ad_astra:martian_raptor", table: "ad_astra_more_structures:entities/mars_boss", nom: "Super Raptor" },
  { cle: "ad_astra_more_structures:gardien_mercure", type: "ad_astra:zombified_mogler", table: "ad_astra_more_structures:entities/mercury_boss", nom: "Super Mogler" },
  { cle: "ad_astra_more_structures:gardien_venus", type: "minecraft:evoker", table: "ad_astra_more_structures:entities/venus_boss", nom: "Super Evoker" },
  { cle: "stellarity:imperatrice", type: "minecraft:vindicator", etiquette: "stellarity.eol" }
]
