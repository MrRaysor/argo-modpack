// Armes à distance ramenées au plafond de dégâts par seconde de leur acte (consigne de l'utilisateur du 2026-11-30 :
// même critère qu'au corps à corps ; effets spéciaux gardés tant que les chunks revendiqués sont protégés). Étude,
// mesures et modèle : docs/etudes/armes_distance.md, scripts/armes_distance.py (qui relit les tables ci-dessous).
// 1. Cadence : une flèche spéciale (DivineRPG, Ice and Fire) se bande au rythme d'un arc ordinaire, pleine charge en
//    20 ticks, quel que soit l'arc ; les arcs rapides de DivineRPG (ombre, glaçon, Wildwood, Skythern, halite,
//    crépuscule) et ceux de Mystical Agriculture gardent leur cadence avec les autres flèches. La charge annoncée par
//    l'arc (ArrowLooseEvent) est ramenée au nombre réel de ticks bandés.
// 2. Dégâts : multipliés à l'impact pour les flèches fortes et la flamme du lance-flammes de Mekanism, tirées par un
//    joueur ou sans tireur (distributeur) ; l'explosion d'une flèche (feu d'âme) compte aussi, sa source directe étant
//    la flèche. Les flèches des créatures restent intactes.
// 3. Recharge : Golden Fury, un tir par 12 ticks au lieu de 4 (champ « cooldown » de l'arme de DivineRPG).
// 4. Protection : les explosions ne cassent rien dans les chunks revendiqués (FTB Chunks, réglages de l'équipe :
//    def_allow_explosions false, protect_unknown_explosions true). Les projectiles qui posent du feu ou changent un
//    bloc sans passer par une explosion (flamme du lance-flammes, étincelles d'Eden, petites boules de feu) sont
//    arrêtés à l'impact (ProjectileImpactEvent) dans un chunk revendiqué ou à 4 blocs d'un tel chunk : ni feu ni fonte
//    de blocs (FTB Chunks n'empêche que la propagation du feu, pas la combustion d'un bloc voisin). Les balles de blaze
//    de Reliquary ne passent pas par cet événement : suivies à chaque tick, elles s'éteignent à l'approche d'un tel
//    chunk.
const ARGO_DIST_SPECIALES = ['divinerpg:', 'iceandfire:']
// Entité du projectile : facteur appliqué à ses dégâts (plafonds de docs/etudes/armes_distance.md). Wildwood et os de
// dragon : 0,65 → 0,6 le 2026-11-30 (plafond de l'acte III ramené de 44 à 37 avec la dague en glaçon ; arc de tempête de
// neige + ces flèches : 41 → 38 par seconde).
const ARGO_DIST_FACTEURS = {
  'divinerpg:fury_arrow': 0.6,
  'divinerpg:wildwood_arrow': 0.6,
  'divinerpg:ever_arrow': 0.45,
  'divinerpg:soulfire_arrow': 0.85,
  'iceandfire:dragon_arrow': 0.6,
  'iceandfire:hydra_arrow': 0.6,
  'iceandfire:stymphalian_arrow': 0.8,
  'iceandfire:sea_serpent_arrow': 0.85,
  // Lance-flammes de Mekanism (acte I, facile, 2026-12-12) : 20 x 0,7 = 14 par seconde, sous 88 % du plafond de l'acte I
  'mekanism:flame': 0.7,
  // Flèches fantômes du Cursed Bow de Cataclysm (acte IV, 38 par tir au banc, 2026-12-08) : relevées dans la bande de l'acte IV
  'cataclysm:phantom_arrow': 1.2
}
// Arcs et arbalètes d'Eternal Starlight (2026-12-08, revue d'équilibrage, tours 89-90) : ils gardaient l'échelle d'origine
// (flèche ordinaire de 6 à 17 par tir au banc, zz_essai_distance_acte4.js), sous le meilleur tir de l'acte III (38,6 par
// seconde) ; flèche relevée x3,5, ordre gardé (Moonring Bow vers 47 par seconde, arbalète flétrie vers 50 avec son flétrissement).
// Le lanceur est noté sur la flèche à son entrée dans le monde : changer d'arme avant l'impact ne compte pas.
const ARGO_DIST_ARCS = {
  'eternal_starlight:starfall_longbow': 3.5, 'eternal_starlight:moonring_bow': 3.5, 'eternal_starlight:glistering_bow': 3.5,
  'eternal_starlight:crystal_crossbow': 3.5, 'eternal_starlight:mechanical_crossbow': 3.5, 'eternal_starlight:wilted_crossbow': 3.5
}
// Ce relèvement ne vaut que pour les flèches ordinaires (2026-12-11) : les flèches de DivineRPG et d'Ice and Fire sont aussi
// dans minecraft:arrows, et x3,5 s'ajoutait à leur propre force (Fury Arrow : ~100 par seconde à l'acte IV, plafond 58).
const ARGO_DIST_ORDINAIRES = { 'minecraft:arrow': true, 'minecraft:spectral_arrow': true }
// Paires lanceur → entité de la flèche : facteur qui remplace celui de la flèche (actes V et VI, classe de difficulté
// d'obtention, docs/etudes/armes-actes-5-6.md). Bloc écrit par `py -3.13 -I scripts/armes_distance.py generer` : ne pas
// l'éditer à la main.
// --- début des paires générées ---
const ARGO_DIST_PAIRES = {
  'divinerpg:arksiane_bow': {'divinerpg:darven_arrow': 1.051, 'divinerpg:eden_arrow': 1.051, 'divinerpg:ender_arrow': 1.051, 'divinerpg:ever_arrow': 0.473, 'divinerpg:fury_arrow': 0.631, 'divinerpg:hunter_arrow': 1.051, 'divinerpg:icicle_arrow': 1.051, 'divinerpg:inferno_arrow': 1.051, 'divinerpg:karos_arrow': 1.051, 'divinerpg:pardimal_arrow': 1.051, 'divinerpg:shadow_arrow': 1.051, 'divinerpg:snowstorm_arrow': 1.051, 'divinerpg:soulfire_arrow': 0.894, 'divinerpg:teaker_arrow': 1.051, 'divinerpg:wildwood_arrow': 0.631, 'iceandfire:amphithere_arrow': 1.051, 'iceandfire:dragon_arrow': 0.631, 'iceandfire:hydra_arrow': 0.631, 'iceandfire:sea_serpent_arrow': 0.894, 'iceandfire:stymphalian_arrow': 0.841, 'minecraft:arrow': 1.051},
  'divinerpg:darven_bow': {'divinerpg:darven_arrow': 1.539, 'divinerpg:eden_arrow': 1.539, 'divinerpg:ender_arrow': 1.539, 'divinerpg:ever_arrow': 0.693, 'divinerpg:fury_arrow': 0.924, 'divinerpg:hunter_arrow': 1.539, 'divinerpg:icicle_arrow': 1.539, 'divinerpg:inferno_arrow': 1.539, 'divinerpg:karos_arrow': 1.539, 'divinerpg:pardimal_arrow': 1.539, 'divinerpg:shadow_arrow': 1.539, 'divinerpg:snowstorm_arrow': 1.539, 'divinerpg:soulfire_arrow': 1.309, 'divinerpg:teaker_arrow': 1.539, 'divinerpg:wildwood_arrow': 0.924, 'iceandfire:amphithere_arrow': 1.539, 'iceandfire:dragon_arrow': 0.924, 'iceandfire:hydra_arrow': 0.924, 'iceandfire:sea_serpent_arrow': 1.309, 'iceandfire:stymphalian_arrow': 1.232, 'minecraft:arrow': 1.539},
  'divinerpg:eden_bow': {'divinerpg:darven_arrow': 0.966, 'divinerpg:eden_arrow': 0.966, 'divinerpg:ender_arrow': 0.966, 'divinerpg:ever_arrow': 0.435, 'divinerpg:fury_arrow': 0.58, 'divinerpg:hunter_arrow': 0.966, 'divinerpg:icicle_arrow': 0.966, 'divinerpg:inferno_arrow': 0.966, 'divinerpg:karos_arrow': 0.966, 'divinerpg:pardimal_arrow': 0.966, 'divinerpg:shadow_arrow': 0.966, 'divinerpg:snowstorm_arrow': 0.966, 'divinerpg:soulfire_arrow': 0.821, 'divinerpg:teaker_arrow': 0.966, 'divinerpg:wildwood_arrow': 0.58, 'iceandfire:amphithere_arrow': 0.966, 'iceandfire:dragon_arrow': 0.58, 'iceandfire:hydra_arrow': 0.58, 'iceandfire:sea_serpent_arrow': 0.821, 'iceandfire:stymphalian_arrow': 0.773, 'minecraft:arrow': 0.966},
  'divinerpg:ender_bow': {'divinerpg:darven_arrow': 1.72, 'divinerpg:eden_arrow': 1.72, 'divinerpg:ender_arrow': 1.72, 'divinerpg:ever_arrow': 0.672, 'divinerpg:fury_arrow': 1.032, 'divinerpg:hunter_arrow': 1.72, 'divinerpg:icicle_arrow': 1.72, 'divinerpg:inferno_arrow': 1.72, 'divinerpg:karos_arrow': 1.72, 'divinerpg:pardimal_arrow': 1.72, 'divinerpg:shadow_arrow': 1.72, 'divinerpg:snowstorm_arrow': 1.72, 'divinerpg:soulfire_arrow': 1.462, 'divinerpg:teaker_arrow': 1.72, 'divinerpg:wildwood_arrow': 1.032, 'iceandfire:amphithere_arrow': 1.72, 'iceandfire:dragon_arrow': 1.032, 'iceandfire:hydra_arrow': 1.032, 'iceandfire:sea_serpent_arrow': 1.462, 'iceandfire:stymphalian_arrow': 1.376, 'minecraft:arrow': 1.72},
  'divinerpg:halite_bow': {'divinerpg:darven_arrow': 1.066, 'divinerpg:eden_arrow': 1.066, 'divinerpg:ender_arrow': 1.066, 'divinerpg:ever_arrow': 0.449, 'divinerpg:fury_arrow': 0.639, 'divinerpg:hunter_arrow': 1.066, 'divinerpg:icicle_arrow': 1.066, 'divinerpg:inferno_arrow': 1.066, 'divinerpg:karos_arrow': 1.066, 'divinerpg:pardimal_arrow': 1.066, 'divinerpg:shadow_arrow': 1.066, 'divinerpg:snowstorm_arrow': 1.066, 'divinerpg:soulfire_arrow': 0.906, 'divinerpg:teaker_arrow': 1.066, 'divinerpg:wildwood_arrow': 0.639, 'iceandfire:amphithere_arrow': 1.066, 'iceandfire:dragon_arrow': 0.639, 'iceandfire:hydra_arrow': 0.639, 'iceandfire:sea_serpent_arrow': 0.906, 'iceandfire:stymphalian_arrow': 0.853, 'minecraft:arrow': 1.066},
  'divinerpg:heliosis_bow': {'divinerpg:darven_arrow': 1.111, 'divinerpg:eden_arrow': 1.111, 'divinerpg:ender_arrow': 1.111, 'divinerpg:ever_arrow': 0.5, 'divinerpg:fury_arrow': 0.666, 'divinerpg:hunter_arrow': 1.111, 'divinerpg:icicle_arrow': 1.111, 'divinerpg:inferno_arrow': 1.111, 'divinerpg:karos_arrow': 1.111, 'divinerpg:pardimal_arrow': 1.111, 'divinerpg:shadow_arrow': 1.111, 'divinerpg:snowstorm_arrow': 1.111, 'divinerpg:soulfire_arrow': 0.944, 'divinerpg:teaker_arrow': 1.111, 'divinerpg:wildwood_arrow': 0.666, 'iceandfire:amphithere_arrow': 1.111, 'iceandfire:dragon_arrow': 0.666, 'iceandfire:hydra_arrow': 0.666, 'iceandfire:sea_serpent_arrow': 0.944, 'iceandfire:stymphalian_arrow': 0.888, 'minecraft:arrow': 1.111},
  'divinerpg:hunter_bow': {'divinerpg:darven_arrow': 0.934, 'divinerpg:eden_arrow': 0.934, 'divinerpg:ender_arrow': 0.934, 'divinerpg:ever_arrow': 0.42, 'divinerpg:fury_arrow': 0.561, 'divinerpg:hunter_arrow': 0.934, 'divinerpg:icicle_arrow': 0.934, 'divinerpg:inferno_arrow': 0.934, 'divinerpg:karos_arrow': 0.934, 'divinerpg:pardimal_arrow': 0.934, 'divinerpg:shadow_arrow': 0.934, 'divinerpg:snowstorm_arrow': 0.934, 'divinerpg:soulfire_arrow': 0.794, 'divinerpg:teaker_arrow': 0.934, 'divinerpg:wildwood_arrow': 0.561, 'iceandfire:amphithere_arrow': 0.934, 'iceandfire:dragon_arrow': 0.561, 'iceandfire:hydra_arrow': 0.561, 'iceandfire:sea_serpent_arrow': 0.794, 'iceandfire:stymphalian_arrow': 0.747, 'minecraft:arrow': 0.934},
  'divinerpg:icicle_bow': {'divinerpg:darven_arrow': 0.966, 'divinerpg:eden_arrow': 0.966, 'divinerpg:ender_arrow': 0.966, 'divinerpg:ever_arrow': 0.435, 'divinerpg:fury_arrow': 0.58, 'divinerpg:hunter_arrow': 0.966, 'divinerpg:icicle_arrow': 0.966, 'divinerpg:inferno_arrow': 0.966, 'divinerpg:karos_arrow': 0.966, 'divinerpg:pardimal_arrow': 0.966, 'divinerpg:shadow_arrow': 0.966, 'divinerpg:snowstorm_arrow': 0.966, 'divinerpg:soulfire_arrow': 0.821, 'divinerpg:teaker_arrow': 0.966, 'divinerpg:wildwood_arrow': 0.58, 'iceandfire:amphithere_arrow': 0.966, 'iceandfire:dragon_arrow': 0.58, 'iceandfire:hydra_arrow': 0.58, 'iceandfire:sea_serpent_arrow': 0.821, 'iceandfire:stymphalian_arrow': 0.773, 'minecraft:arrow': 0.966},
  'divinerpg:karos_bow': {'divinerpg:darven_arrow': 1.177, 'divinerpg:eden_arrow': 1.177, 'divinerpg:ender_arrow': 1.177, 'divinerpg:ever_arrow': 0.529, 'divinerpg:fury_arrow': 0.706, 'divinerpg:hunter_arrow': 1.177, 'divinerpg:icicle_arrow': 1.177, 'divinerpg:inferno_arrow': 1.177, 'divinerpg:karos_arrow': 1.177, 'divinerpg:pardimal_arrow': 1.177, 'divinerpg:shadow_arrow': 1.177, 'divinerpg:snowstorm_arrow': 1.177, 'divinerpg:soulfire_arrow': 1.0, 'divinerpg:teaker_arrow': 1.177, 'divinerpg:wildwood_arrow': 0.706, 'iceandfire:amphithere_arrow': 1.177, 'iceandfire:dragon_arrow': 0.706, 'iceandfire:hydra_arrow': 0.706, 'iceandfire:sea_serpent_arrow': 1.0, 'iceandfire:stymphalian_arrow': 0.941, 'minecraft:arrow': 1.177},
  'divinerpg:shadow_bow': {'divinerpg:darven_arrow': 0.86, 'divinerpg:eden_arrow': 0.86, 'divinerpg:ender_arrow': 0.86, 'divinerpg:ever_arrow': 0.387, 'divinerpg:fury_arrow': 0.516, 'divinerpg:hunter_arrow': 0.86, 'divinerpg:icicle_arrow': 0.86, 'divinerpg:inferno_arrow': 0.86, 'divinerpg:karos_arrow': 0.86, 'divinerpg:pardimal_arrow': 0.86, 'divinerpg:shadow_arrow': 0.86, 'divinerpg:snowstorm_arrow': 0.86, 'divinerpg:soulfire_arrow': 0.731, 'divinerpg:teaker_arrow': 0.86, 'divinerpg:wildwood_arrow': 0.516, 'iceandfire:amphithere_arrow': 0.86, 'iceandfire:dragon_arrow': 0.516, 'iceandfire:hydra_arrow': 0.516, 'iceandfire:sea_serpent_arrow': 0.731, 'iceandfire:stymphalian_arrow': 0.688, 'minecraft:arrow': 0.859},
  'divinerpg:snowstorm_bow': {'divinerpg:darven_arrow': 0.845, 'divinerpg:eden_arrow': 0.844, 'divinerpg:ender_arrow': 0.845, 'divinerpg:ever_arrow': 0.38, 'divinerpg:fury_arrow': 0.507, 'divinerpg:hunter_arrow': 0.845, 'divinerpg:icicle_arrow': 0.845, 'divinerpg:inferno_arrow': 0.845, 'divinerpg:karos_arrow': 0.845, 'divinerpg:pardimal_arrow': 0.845, 'divinerpg:shadow_arrow': 0.845, 'divinerpg:snowstorm_arrow': 0.845, 'divinerpg:soulfire_arrow': 0.718, 'divinerpg:teaker_arrow': 0.845, 'divinerpg:wildwood_arrow': 0.507, 'iceandfire:amphithere_arrow': 0.845, 'iceandfire:dragon_arrow': 0.507, 'iceandfire:hydra_arrow': 0.507, 'iceandfire:sea_serpent_arrow': 0.718, 'iceandfire:stymphalian_arrow': 0.676, 'minecraft:arrow': 0.845},
  'divinerpg:soulfire_bow': {'divinerpg:darven_arrow': 1.064, 'divinerpg:eden_arrow': 0.963, 'divinerpg:ender_arrow': 1.064, 'divinerpg:ever_arrow': 0.479, 'divinerpg:fury_arrow': 0.638, 'divinerpg:hunter_arrow': 1.064, 'divinerpg:icicle_arrow': 1.064, 'divinerpg:inferno_arrow': 1.064, 'divinerpg:karos_arrow': 1.064, 'divinerpg:pardimal_arrow': 1.064, 'divinerpg:shadow_arrow': 1.064, 'divinerpg:snowstorm_arrow': 1.064, 'divinerpg:soulfire_arrow': 0.904, 'divinerpg:teaker_arrow': 1.064, 'divinerpg:wildwood_arrow': 0.59, 'iceandfire:amphithere_arrow': 1.064, 'iceandfire:dragon_arrow': 0.59, 'iceandfire:hydra_arrow': 0.638, 'iceandfire:sea_serpent_arrow': 0.904, 'iceandfire:stymphalian_arrow': 0.851, 'minecraft:arrow': 1.064},
  'divinerpg:teaker_bow': {'divinerpg:darven_arrow': 1.857, 'divinerpg:eden_arrow': 1.857, 'divinerpg:ender_arrow': 1.857, 'divinerpg:ever_arrow': 0.836, 'divinerpg:fury_arrow': 1.114, 'divinerpg:hunter_arrow': 1.857, 'divinerpg:icicle_arrow': 1.857, 'divinerpg:inferno_arrow': 1.857, 'divinerpg:karos_arrow': 1.857, 'divinerpg:pardimal_arrow': 1.857, 'divinerpg:shadow_arrow': 1.857, 'divinerpg:snowstorm_arrow': 1.857, 'divinerpg:soulfire_arrow': 1.579, 'divinerpg:teaker_arrow': 1.857, 'divinerpg:wildwood_arrow': 1.114, 'iceandfire:amphithere_arrow': 1.857, 'iceandfire:dragon_arrow': 1.114, 'iceandfire:hydra_arrow': 1.114, 'iceandfire:sea_serpent_arrow': 1.579, 'iceandfire:stymphalian_arrow': 1.486, 'minecraft:arrow': 1.857},
  'divinerpg:twilight_bow': {'divinerpg:darven_arrow': 1.062, 'divinerpg:eden_arrow': 1.062, 'divinerpg:ender_arrow': 1.062, 'divinerpg:ever_arrow': 0.424, 'divinerpg:fury_arrow': 0.637, 'divinerpg:hunter_arrow': 1.062, 'divinerpg:icicle_arrow': 1.062, 'divinerpg:inferno_arrow': 1.062, 'divinerpg:karos_arrow': 1.062, 'divinerpg:pardimal_arrow': 1.062, 'divinerpg:shadow_arrow': 1.062, 'divinerpg:snowstorm_arrow': 1.062, 'divinerpg:soulfire_arrow': 0.903, 'divinerpg:teaker_arrow': 1.062, 'divinerpg:wildwood_arrow': 0.637, 'iceandfire:amphithere_arrow': 1.062, 'iceandfire:dragon_arrow': 0.637, 'iceandfire:hydra_arrow': 0.637, 'iceandfire:sea_serpent_arrow': 0.903, 'iceandfire:stymphalian_arrow': 0.85, 'minecraft:arrow': 1.062},
  'divinerpg:wildwood_bow': {'divinerpg:darven_arrow': 0.936, 'divinerpg:eden_arrow': 0.936, 'divinerpg:ender_arrow': 0.936, 'divinerpg:ever_arrow': 0.421, 'divinerpg:fury_arrow': 0.562, 'divinerpg:hunter_arrow': 0.936, 'divinerpg:icicle_arrow': 0.936, 'divinerpg:inferno_arrow': 0.936, 'divinerpg:karos_arrow': 0.936, 'divinerpg:pardimal_arrow': 0.936, 'divinerpg:shadow_arrow': 0.936, 'divinerpg:snowstorm_arrow': 0.936, 'divinerpg:soulfire_arrow': 0.796, 'divinerpg:teaker_arrow': 0.936, 'divinerpg:wildwood_arrow': 0.562, 'iceandfire:amphithere_arrow': 0.936, 'iceandfire:dragon_arrow': 0.562, 'iceandfire:hydra_arrow': 0.562, 'iceandfire:sea_serpent_arrow': 0.796, 'iceandfire:stymphalian_arrow': 0.749, 'minecraft:arrow': 0.936},
  'eternal_starlight:glistering_bow': {'divinerpg:darven_arrow': 1.897, 'divinerpg:eden_arrow': 1.897, 'divinerpg:ender_arrow': 1.897, 'divinerpg:ever_arrow': 0.803, 'divinerpg:fury_arrow': 1.138, 'divinerpg:hunter_arrow': 1.897, 'divinerpg:icicle_arrow': 1.897, 'divinerpg:inferno_arrow': 1.897, 'divinerpg:karos_arrow': 1.897, 'divinerpg:pardimal_arrow': 1.897, 'divinerpg:shadow_arrow': 1.897, 'divinerpg:snowstorm_arrow': 1.897, 'divinerpg:soulfire_arrow': 1.612, 'divinerpg:teaker_arrow': 1.897, 'divinerpg:wildwood_arrow': 1.138, 'iceandfire:amphithere_arrow': 1.897, 'iceandfire:dragon_arrow': 1.138, 'iceandfire:hydra_arrow': 1.138, 'iceandfire:sea_serpent_arrow': 1.612, 'iceandfire:stymphalian_arrow': 1.517, 'minecraft:arrow': 6.638},
  'eternal_starlight:moonring_bow': {'divinerpg:darven_arrow': 1.72, 'divinerpg:eden_arrow': 1.72, 'divinerpg:ender_arrow': 1.72, 'divinerpg:ever_arrow': 0.774, 'divinerpg:fury_arrow': 1.032, 'divinerpg:hunter_arrow': 1.72, 'divinerpg:icicle_arrow': 1.72, 'divinerpg:inferno_arrow': 1.72, 'divinerpg:karos_arrow': 1.72, 'divinerpg:pardimal_arrow': 1.72, 'divinerpg:shadow_arrow': 1.72, 'divinerpg:snowstorm_arrow': 1.72, 'divinerpg:soulfire_arrow': 1.462, 'divinerpg:teaker_arrow': 1.72, 'divinerpg:wildwood_arrow': 1.032, 'iceandfire:amphithere_arrow': 1.72, 'iceandfire:dragon_arrow': 1.032, 'iceandfire:hydra_arrow': 1.032, 'iceandfire:sea_serpent_arrow': 1.462, 'iceandfire:stymphalian_arrow': 1.376, 'minecraft:arrow': 6.02},
  'eternal_starlight:wilted_crossbow': {'divinerpg:darven_arrow': 1.496, 'divinerpg:eden_arrow': 1.496, 'divinerpg:ender_arrow': 1.496, 'divinerpg:ever_arrow': 0.659, 'divinerpg:fury_arrow': 0.897, 'divinerpg:hunter_arrow': 1.496, 'divinerpg:icicle_arrow': 1.496, 'divinerpg:inferno_arrow': 1.496, 'divinerpg:karos_arrow': 1.496, 'divinerpg:pardimal_arrow': 1.496, 'divinerpg:shadow_arrow': 1.496, 'divinerpg:snowstorm_arrow': 1.496, 'divinerpg:soulfire_arrow': 1.271, 'divinerpg:teaker_arrow': 1.496, 'divinerpg:wildwood_arrow': 0.897, 'iceandfire:amphithere_arrow': 1.496, 'iceandfire:dragon_arrow': 0.897, 'iceandfire:hydra_arrow': 0.897, 'iceandfire:sea_serpent_arrow': 1.271, 'iceandfire:stymphalian_arrow': 1.197, 'minecraft:arrow': 5.235},
  'iceandfire:dragonbone_bow': {'divinerpg:darven_arrow': 0.966, 'divinerpg:eden_arrow': 0.966, 'divinerpg:ender_arrow': 0.966, 'divinerpg:ever_arrow': 0.435, 'divinerpg:fury_arrow': 0.58, 'divinerpg:hunter_arrow': 0.966, 'divinerpg:icicle_arrow': 0.966, 'divinerpg:inferno_arrow': 0.966, 'divinerpg:karos_arrow': 0.966, 'divinerpg:pardimal_arrow': 0.966, 'divinerpg:shadow_arrow': 0.966, 'divinerpg:snowstorm_arrow': 0.966, 'divinerpg:soulfire_arrow': 0.821, 'divinerpg:teaker_arrow': 0.966, 'divinerpg:wildwood_arrow': 0.58, 'iceandfire:amphithere_arrow': 0.966, 'iceandfire:dragon_arrow': 0.58, 'iceandfire:hydra_arrow': 0.58, 'iceandfire:sea_serpent_arrow': 0.821, 'iceandfire:stymphalian_arrow': 0.773, 'minecraft:arrow': 0.966},
  'mysticalagriculture:imperium_bow': {'divinerpg:darven_arrow': 0.966, 'divinerpg:eden_arrow': 0.966, 'divinerpg:ender_arrow': 0.966, 'divinerpg:ever_arrow': 0.435, 'divinerpg:fury_arrow': 0.58, 'divinerpg:hunter_arrow': 0.966, 'divinerpg:icicle_arrow': 0.966, 'divinerpg:inferno_arrow': 0.966, 'divinerpg:karos_arrow': 0.966, 'divinerpg:pardimal_arrow': 0.966, 'divinerpg:shadow_arrow': 0.966, 'divinerpg:snowstorm_arrow': 0.966, 'divinerpg:soulfire_arrow': 0.821, 'divinerpg:teaker_arrow': 0.966, 'divinerpg:wildwood_arrow': 0.58, 'iceandfire:amphithere_arrow': 0.966, 'iceandfire:dragon_arrow': 0.58, 'iceandfire:hydra_arrow': 0.58, 'iceandfire:sea_serpent_arrow': 0.821, 'iceandfire:stymphalian_arrow': 0.773, 'minecraft:arrow': 0.966},
  'mysticalagriculture:imperium_crossbow': {'divinerpg:darven_arrow': 0.917, 'divinerpg:eden_arrow': 0.917, 'divinerpg:ender_arrow': 0.917, 'divinerpg:ever_arrow': 0.413, 'divinerpg:fury_arrow': 0.55, 'divinerpg:hunter_arrow': 0.917, 'divinerpg:icicle_arrow': 0.917, 'divinerpg:inferno_arrow': 0.917, 'divinerpg:karos_arrow': 0.917, 'divinerpg:pardimal_arrow': 0.917, 'divinerpg:shadow_arrow': 0.917, 'divinerpg:snowstorm_arrow': 0.917, 'divinerpg:soulfire_arrow': 0.78, 'divinerpg:teaker_arrow': 0.917, 'divinerpg:wildwood_arrow': 0.55, 'iceandfire:amphithere_arrow': 0.917, 'iceandfire:dragon_arrow': 0.55, 'iceandfire:hydra_arrow': 0.55, 'iceandfire:sea_serpent_arrow': 0.78, 'iceandfire:stymphalian_arrow': 0.734, 'minecraft:arrow': 0.917},
  'mysticalagriculture:inferium_bow': {'divinerpg:darven_arrow': 0.934, 'divinerpg:eden_arrow': 0.934, 'divinerpg:ender_arrow': 0.934, 'divinerpg:ever_arrow': 0.42, 'divinerpg:fury_arrow': 0.561, 'divinerpg:hunter_arrow': 0.934, 'divinerpg:icicle_arrow': 0.934, 'divinerpg:inferno_arrow': 0.934, 'divinerpg:karos_arrow': 0.934, 'divinerpg:pardimal_arrow': 0.934, 'divinerpg:shadow_arrow': 0.934, 'divinerpg:snowstorm_arrow': 0.934, 'divinerpg:soulfire_arrow': 0.794, 'divinerpg:teaker_arrow': 0.934, 'divinerpg:wildwood_arrow': 0.561, 'iceandfire:amphithere_arrow': 0.934, 'iceandfire:dragon_arrow': 0.561, 'iceandfire:hydra_arrow': 0.561, 'iceandfire:sea_serpent_arrow': 0.794, 'iceandfire:stymphalian_arrow': 0.747, 'minecraft:arrow': 0.934},
  'mysticalagriculture:inferium_crossbow': {'divinerpg:darven_arrow': 0.984, 'divinerpg:eden_arrow': 0.984, 'divinerpg:ender_arrow': 0.984, 'divinerpg:ever_arrow': 0.443, 'divinerpg:fury_arrow': 0.59, 'divinerpg:hunter_arrow': 0.984, 'divinerpg:icicle_arrow': 0.984, 'divinerpg:inferno_arrow': 0.984, 'divinerpg:karos_arrow': 0.984, 'divinerpg:pardimal_arrow': 0.984, 'divinerpg:shadow_arrow': 0.984, 'divinerpg:snowstorm_arrow': 0.984, 'divinerpg:soulfire_arrow': 0.836, 'divinerpg:teaker_arrow': 0.984, 'divinerpg:wildwood_arrow': 0.59, 'iceandfire:amphithere_arrow': 0.984, 'iceandfire:dragon_arrow': 0.59, 'iceandfire:hydra_arrow': 0.59, 'iceandfire:sea_serpent_arrow': 0.836, 'iceandfire:stymphalian_arrow': 0.787, 'minecraft:arrow': 0.984},
  'mysticalagriculture:prudentium_bow': {'divinerpg:darven_arrow': 0.873, 'divinerpg:eden_arrow': 0.873, 'divinerpg:ender_arrow': 0.873, 'divinerpg:ever_arrow': 0.393, 'divinerpg:fury_arrow': 0.524, 'divinerpg:hunter_arrow': 0.873, 'divinerpg:icicle_arrow': 0.873, 'divinerpg:inferno_arrow': 0.873, 'divinerpg:karos_arrow': 0.873, 'divinerpg:pardimal_arrow': 0.873, 'divinerpg:shadow_arrow': 0.873, 'divinerpg:snowstorm_arrow': 0.873, 'divinerpg:soulfire_arrow': 0.742, 'divinerpg:teaker_arrow': 0.873, 'divinerpg:wildwood_arrow': 0.524, 'iceandfire:amphithere_arrow': 0.873, 'iceandfire:dragon_arrow': 0.524, 'iceandfire:hydra_arrow': 0.524, 'iceandfire:sea_serpent_arrow': 0.742, 'iceandfire:stymphalian_arrow': 0.698, 'minecraft:arrow': 0.873},
  'mysticalagriculture:prudentium_crossbow': {'divinerpg:darven_arrow': 0.893, 'divinerpg:eden_arrow': 0.893, 'divinerpg:ender_arrow': 0.893, 'divinerpg:ever_arrow': 0.402, 'divinerpg:fury_arrow': 0.536, 'divinerpg:hunter_arrow': 0.893, 'divinerpg:icicle_arrow': 0.893, 'divinerpg:inferno_arrow': 0.893, 'divinerpg:karos_arrow': 0.893, 'divinerpg:pardimal_arrow': 0.893, 'divinerpg:shadow_arrow': 0.893, 'divinerpg:snowstorm_arrow': 0.893, 'divinerpg:soulfire_arrow': 0.759, 'divinerpg:teaker_arrow': 0.893, 'divinerpg:wildwood_arrow': 0.536, 'iceandfire:amphithere_arrow': 0.893, 'iceandfire:dragon_arrow': 0.536, 'iceandfire:hydra_arrow': 0.536, 'iceandfire:sea_serpent_arrow': 0.759, 'iceandfire:stymphalian_arrow': 0.715, 'minecraft:arrow': 0.893}
}
// --- fin des paires générées ---
// Arme de DivineRPG : ticks de recharge entre deux tirs
const ARGO_DIST_RECHARGES = {
  'divinerpg:golden_fury': 12
}
// Projectile : impacts arrêtés dans un chunk revendiqué (« bloc » : seulement contre un bloc)
const ARGO_DIST_FEU = { 'mekanism:flame': 'bloc', 'minecraft:small_fireball': 'bloc', 'divinerpg:eden_sparkles': 'tout' }
// Projectiles sans ProjectileImpactEvent, retirés dès qu'ils approchent d'un chunk revendiqué
const ARGO_DIST_SUIVIS = { 'reliquary:blaze_shot': true }

const ArgoDistArcDrpg = Java.loadClass('divinerpg.items.ranged.ItemBow')
const ArgoDistArcMa = Java.loadClass('com.blakebr0.cucumber.item.tool.BaseBowItem')
const ArgoDistReg = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
const ArgoDistId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoDistChunks = Java.loadClass('dev.ftb.mods.ftbchunks.api.FTBChunksAPI')
const ArgoDistPosChunk = Java.loadClass('dev.ftb.mods.ftblibrary.math.ChunkDimPos')
const ArgoDistBloc = Java.loadClass('net.minecraft.core.BlockPos')
const ArgoDistFentes = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')
const ArgoDistFlecheJeu = Java.loadClass('net.minecraft.world.entity.projectile.AbstractArrow')

// Une exception dans un gestionnaire d'événement natif ferait tomber le serveur : rattrapée, écrite une fois
const argoDistErreurs = {}
const argoDistErreur = (ou, err) => {
  if (argoDistErreurs[ou]) return
  argoDistErreurs[ou] = true
  console.error('armes_distance : ' + ou + ' : ' + err)
}

const argoDistSpeciale = id => ARGO_DIST_SPECIALES.some(e => id.indexOf(e) === 0)

// Munition que l'arc va tirer : celle du joueur, ou la flèche infinie de l'arc de DivineRPG (même règle que son code)
const argoDistMunition = (joueur, arc, objet) => {
  let munition = joueur.getProjectile(arc)
  let id = munition.isEmpty() ? '' : String(munition.id)
  let infinie = objet instanceof ArgoDistArcDrpg ? objet.infinityArrow : null
  if (infinie) {
    let idInfinie = String(ArgoDistReg.ITEM.getKey(infinie.get()))
    if (id === '' || id === idInfinie) return idInfinie
  }
  return id
}

// Ticks réellement bandés : DivineRPG annonce ticks × 72 000 / durée de l'arc, Mystical Agriculture ticks × tension
const argoDistTicks = (arc, objet, charge) => {
  if (objet instanceof ArgoDistArcDrpg) {
    let duree = objet.useDuration
    return duree < 72000 ? Math.ceil(charge * duree / 72000 - 1e-6) : -1
  }
  if (objet instanceof ArgoDistArcMa) {
    let tension = objet.getDrawSpeedMulti(arc)
    return tension > 1 ? Math.ceil(charge / tension - 1e-6) : -1
  }
  return -1
}

// Plastron du squelette mutant (Mutant Monsters) : bande l'arc trois fois plus vite, 2 ticks de plus par tick jusqu'à la
// pleine charge (20). Gardé pour l'arc ordinaire et ses flèches dès l'acte II (18 par seconde, plafond 29) ; avec les
// arcs et flèches des mods, déjà au plafond de leur acte, c'est le temps réel qui compte.
const argoDistReel = (joueur, arc, speciale, ecoule) => {
  if (String(joueur.getItemBySlot(ArgoDistFentes.CHEST).id) !== 'mutantmonsters:mutant_skeleton_chestplate') return ecoule
  if (String(arc.id) === 'minecraft:bow' && !speciale && joueur.stages.has('argo_acte2')) return ecoule
  return ecoule <= 21 ? Math.ceil(ecoule / 3) : ecoule - 14
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.ArrowLooseEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let arc = event.getBow()
    let objet = arc.getItem()
    let charge = event.getCharge()
    let ticks = argoDistTicks(arc, objet, charge)
    let ecoule = ticks < 0 ? charge : ticks
    let speciale = argoDistSpeciale(argoDistMunition(event.getEntity(), arc, objet))
    let reel = argoDistReel(event.getEntity(), arc, speciale, ecoule)
    let voulue = speciale ? reel : Math.floor(charge * reel / Math.max(1, ecoule))
    if (voulue < charge) event.setCharge(voulue)
  } catch (err) {
    argoDistErreur('charge', err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let source = event.getSource()
    let direct = source.immediate
    if (!direct) return
    let type = String(direct.type)
    let facteur = ARGO_DIST_FACTEURS[type] || 1
    if (direct instanceof ArgoDistFlecheJeu) {
      let lanceur = String(direct.persistentData.getString('argo_arc'))
      let paires = ARGO_DIST_PAIRES[lanceur]
      if (paires && paires[type] !== undefined) facteur = paires[type]
      else if (ARGO_DIST_ARCS[lanceur] && ARGO_DIST_ORDINAIRES[type]) facteur *= ARGO_DIST_ARCS[lanceur]
    }
    if (facteur === 1) return
    let auteur = source.actual
    if (auteur && !auteur.isPlayer()) return
    event.setAmount(event.getAmount() * facteur)
  } catch (err) {
    argoDistErreur('dégâts', err)
  }
})

// Lanceur noté sur la flèche d'un joueur à son entrée dans le monde (arcs d'ARGO_DIST_ARCS et d'ARGO_DIST_PAIRES, main
// droite puis gauche)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let f = event.getEntity()
    if (!(f instanceof ArgoDistFlecheJeu) || f.persistentData.contains('argo_arc')) return
    let tireur = f.getOwner()
    if (!tireur || !tireur.isPlayer()) return
    let main = String(tireur.mainHandItem.id)
    let autre = String(tireur.offHandItem.id)
    let note = id => ARGO_DIST_ARCS[id] || ARGO_DIST_PAIRES[id]
    let lanceur = note(main) ? main : (note(autre) ? autre : '')
    if (lanceur) f.persistentData.putString('argo_arc', lanceur)
  } catch (err) {
    argoDistErreur('lanceur', err)
  }
})

// Chunk revendiqué au point d'impact ou à 4 blocs (le feu se pose sur le bloc voisin)
const argoDistRevendique = (niveau, x, y, z) => {
  let api = ArgoDistChunks.api()
  if (!api.isManagerLoaded()) return false
  let gestion = api.getManager()
  let revendique = false
  ;[[0, 0], [4, 4], [4, -4], [-4, 4], [-4, -4]].forEach(d => {
    if (!revendique && gestion.getChunk(new ArgoDistPosChunk(niveau, ArgoDistBloc.containing(x + d[0], y, z + d[1])))) {
      revendique = true
    }
  })
  return revendique
}

// En cas d'erreur sur un projectile de la liste, l'impact est arrêté (prudence : les bases d'abord)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.ProjectileImpactEvent'), event => {
  let projectile = null
  let genre = null
  let arreter = false
  try {
    projectile = event.getProjectile()
    genre = ARGO_DIST_FEU[String(projectile.type)]
    if (!genre) return
    let impact = event.getRayTraceResult()
    if (genre === 'bloc' && String(impact.getType()) !== 'BLOCK') return
    let lieu = impact.getLocation()
    arreter = argoDistRevendique(projectile.level, lieu.x(), lieu.y(), lieu.z())
  } catch (err) {
    arreter = !!genre
    argoDistErreur('impact', err)
  }
  if (!arreter) return
  event.setCanceled(true)
  try {
    projectile.discard()
  } catch (err) {
    argoDistErreur('impact', err)
  }
})

// Balles suivies dès leur entrée dans un monde (toutes les entités passent ici : le type est lu d'abord)
const argoDistSuivis = {}
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let e = event.getEntity()
    if (ARGO_DIST_SUIVIS[String(e.type)]) argoDistSuivis[String(e.uuid)] = e
  } catch (err) {
    argoDistErreur('suivi', err)
  }
})

// Position actuelle et deux ticks plus loin : une balle ne peut pas sauter la marge de 4 blocs
ServerEvents.tick(event => {
  Object.keys(argoDistSuivis).forEach(k => {
    let e = argoDistSuivis[k]
    try {
      if (e.isRemoved()) {
        delete argoDistSuivis[k]
        return
      }
      let vx = 2 * e.getMotionX()
      let niveau = e.level
      if (argoDistRevendique(niveau, e.getX(), e.getY(), e.getZ()) ||
          argoDistRevendique(niveau, e.getX() + vx, e.getY() + 2 * e.getMotionY(), e.getZ() + 2 * e.getMotionZ())) {
        delete argoDistSuivis[k]
        e.discard()
      }
    } catch (err) {
      delete argoDistSuivis[k]
      argoDistErreur('balles', err)
    }
  })
})

Object.keys(ARGO_DIST_RECHARGES).forEach(id => {
  let objet = null
  try {
    objet = ArgoDistReg.ITEM.get(ArgoDistId.parse(id))
    if (typeof objet.cooldown !== 'number') throw new Error('pas de champ cooldown')
    objet.cooldown = ARGO_DIST_RECHARGES[id]
  } catch (err) {
    console.error('armes_distance : recharge de ' + id + ' : ' + err)
  }
})
