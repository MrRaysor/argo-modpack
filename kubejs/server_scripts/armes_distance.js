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
// Flèche explosive de Spartan Weaponry (2026-12-18, chantier E) : bandée comme les flèches spéciales (explosion de ~31 à chaque tir)
const ARGO_DIST_SPECIALES = ['divinerpg:', 'iceandfire:', 'spartan_weaponry_unofficial:explosive_arrow']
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
  'cataclysm:phantom_arrow': 1.2,
  // Munitions de Spartan Weaponry (2026-12-18, chantier E ; clé entité@munition, ARGO_DIST_PAR_MUNITION) : dégâts x portée de la
  // configuration du mod (cuivre 2,5 x 0,85, fer 3 x 0,75, diamant 3,5 x 1,25, netherite 4 x 1,25, contre 2 x 1 pour la flèche du jeu)
  // ramenés à ceux de la flèche du jeu (jamais au-dessus d'elle, pour ne déplacer aucun arc déjà réglé) : avec elles, le Shadow Bow passait de 14 à 32,7 par seconde à l'acte I (plafond 16) et le
  // Twilight Bow à 76 à l'acte IV (58). Cuivre et fer un peu plus bas (bonus additif des arcs de Mystical
  // Agriculture, arrondi du jeu). La flèche de bois (0,3) reste plus faible. Flèche explosive : un tir par seconde (spéciale),
  // explosion x0,28 (31 -> 8,3 par seconde, la flèche du jeu à l'arc du jeu : 8,6 ; plus fort, elle
  // devenait le meilleur tir des arcs et décalait leurs réglages, armes_distance.py generer). Carreaux (arbalète lourde seule, 4,5 de vitesse) :
  // meilleur tir de l'acte I ramené à 14,1 par seconde (tranche facile, 88 % de 16), netherite à l'acte II sous 25,5.
  'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.9,
  'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.85,
  'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.45,
  'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.4,
  'spartan_weaponry_unofficial:explosive_arrow': 0.28,
  'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.79,
  'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.88,
  'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.65,
  // carreau spectral (entité à part) : comme le carreau ordinaire, valeur à relever au banc
  'spartan_weaponry_unofficial:spectral_bolt': 0.79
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
// Munitions de Spartan Weaponry (chantier E, 2026-12-18) : toutes ses flèches (bois à netherite, et leurs versions à potion) sont une
// seule entité, spartan_weaponry_unofficial:arrow, et tous ses carreaux une autre (bolt), mais leurs dégâts de base et leur vitesse
// dépendent de la munition (netherite : 4 de base et x1,25 de vitesse, deux fois et demie la flèche du jeu). Un facteur par entité
// laissait passer les fortes sous les paires réglées pour la flèche du jeu : la clé des facteurs est entité@munition (version à potion
// ramenée à la sienne), chaque munition réglée à part (scripts/armes_distance.py, FLECHES et ENTITE).
const ARGO_DIST_PAR_MUNITION = { 'spartan_weaponry_unofficial:arrow': true, 'spartan_weaponry_unofficial:bolt': true }
// Paires lanceur → entité de la flèche : facteur qui remplace celui de la flèche (actes V et VI, classe de difficulté
// d'obtention, docs/etudes/armes-actes-5-6.md). Bloc écrit par `py -3.13 -I scripts/armes_distance.py generer` : ne pas
// l'éditer à la main.
// --- début des paires générées ---
const ARGO_DIST_PAIRES = {
  'cataclysm:cursed_bow': {'divinerpg:ever_arrow': 0.8267},
  'divinerpg:amthirmis_bow': {'divinerpg:darven_arrow': 1.734, 'divinerpg:eden_arrow': 1.734, 'divinerpg:ender_arrow': 1.734, 'divinerpg:ever_arrow': 0.78, 'divinerpg:fury_arrow': 1.041, 'divinerpg:hunter_arrow': 1.734, 'divinerpg:icicle_arrow': 1.734, 'divinerpg:inferno_arrow': 1.734, 'divinerpg:karos_arrow': 1.734, 'divinerpg:pardimal_arrow': 1.734, 'divinerpg:shadow_arrow': 1.734, 'divinerpg:snowstorm_arrow': 1.734, 'divinerpg:soulfire_arrow': 1.474, 'divinerpg:teaker_arrow': 1.734, 'divinerpg:wildwood_arrow': 1.041, 'iceandfire:amphithere_arrow': 1.734, 'iceandfire:dragon_arrow': 1.041, 'iceandfire:hydra_arrow': 1.041, 'iceandfire:sea_serpent_arrow': 1.474, 'iceandfire:stymphalian_arrow': 1.387, 'minecraft:arrow': 1.734, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.561, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.78, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.474, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.694, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.734, 'spartan_weaponry_unofficial:explosive_arrow': 0.486},
  'divinerpg:arksiane_bow': {'divinerpg:darven_arrow': 1.051, 'divinerpg:eden_arrow': 1.051, 'divinerpg:ender_arrow': 1.051, 'divinerpg:ever_arrow': 0.473, 'divinerpg:fury_arrow': 0.631, 'divinerpg:hunter_arrow': 1.051, 'divinerpg:icicle_arrow': 1.051, 'divinerpg:inferno_arrow': 1.051, 'divinerpg:karos_arrow': 1.051, 'divinerpg:pardimal_arrow': 1.051, 'divinerpg:shadow_arrow': 1.051, 'divinerpg:snowstorm_arrow': 1.051, 'divinerpg:soulfire_arrow': 0.894, 'divinerpg:teaker_arrow': 1.051, 'divinerpg:wildwood_arrow': 0.631, 'iceandfire:amphithere_arrow': 1.051, 'iceandfire:dragon_arrow': 0.631, 'iceandfire:hydra_arrow': 0.631, 'iceandfire:sea_serpent_arrow': 0.894, 'iceandfire:stymphalian_arrow': 0.841, 'minecraft:arrow': 1.051, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.946, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.473, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.894, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.42, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.051, 'spartan_weaponry_unofficial:explosive_arrow': 0.294},
  'divinerpg:cermile_bow': {'divinerpg:darven_arrow': 1.463, 'divinerpg:eden_arrow': 1.463, 'divinerpg:ender_arrow': 1.463, 'divinerpg:ever_arrow': 0.658, 'divinerpg:fury_arrow': 0.878, 'divinerpg:hunter_arrow': 1.463, 'divinerpg:icicle_arrow': 1.463, 'divinerpg:inferno_arrow': 1.463, 'divinerpg:karos_arrow': 1.463, 'divinerpg:pardimal_arrow': 1.463, 'divinerpg:shadow_arrow': 1.463, 'divinerpg:snowstorm_arrow': 1.463, 'divinerpg:soulfire_arrow': 1.243, 'divinerpg:teaker_arrow': 1.463, 'divinerpg:wildwood_arrow': 0.878, 'iceandfire:amphithere_arrow': 1.463, 'iceandfire:dragon_arrow': 0.878, 'iceandfire:hydra_arrow': 0.878, 'iceandfire:sea_serpent_arrow': 1.243, 'iceandfire:stymphalian_arrow': 1.17, 'minecraft:arrow': 1.463, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.316, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.658, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.243, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.585, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.463, 'spartan_weaponry_unofficial:explosive_arrow': 0.41},
  'divinerpg:darven_bow': {'divinerpg:darven_arrow': 1.581, 'divinerpg:eden_arrow': 1.581, 'divinerpg:ender_arrow': 1.581, 'divinerpg:ever_arrow': 0.712, 'divinerpg:fury_arrow': 0.949, 'divinerpg:hunter_arrow': 1.581, 'divinerpg:icicle_arrow': 1.581, 'divinerpg:inferno_arrow': 1.581, 'divinerpg:karos_arrow': 1.581, 'divinerpg:pardimal_arrow': 1.581, 'divinerpg:shadow_arrow': 1.581, 'divinerpg:snowstorm_arrow': 1.581, 'divinerpg:soulfire_arrow': 1.344, 'divinerpg:teaker_arrow': 1.581, 'divinerpg:wildwood_arrow': 0.949, 'iceandfire:amphithere_arrow': 1.581, 'iceandfire:dragon_arrow': 0.949, 'iceandfire:hydra_arrow': 0.949, 'iceandfire:sea_serpent_arrow': 1.344, 'iceandfire:stymphalian_arrow': 1.265, 'minecraft:arrow': 1.581, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.423, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.712, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.344, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.632, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.581, 'spartan_weaponry_unofficial:explosive_arrow': 0.443},
  'divinerpg:eden_bow': {'divinerpg:darven_arrow': 0.966, 'divinerpg:eden_arrow': 0.966, 'divinerpg:ender_arrow': 0.966, 'divinerpg:ever_arrow': 0.435, 'divinerpg:fury_arrow': 0.58, 'divinerpg:hunter_arrow': 0.966, 'divinerpg:icicle_arrow': 0.966, 'divinerpg:inferno_arrow': 0.966, 'divinerpg:karos_arrow': 0.966, 'divinerpg:pardimal_arrow': 0.966, 'divinerpg:shadow_arrow': 0.966, 'divinerpg:snowstorm_arrow': 0.966, 'divinerpg:soulfire_arrow': 0.821, 'divinerpg:teaker_arrow': 0.966, 'divinerpg:wildwood_arrow': 0.58, 'iceandfire:amphithere_arrow': 0.966, 'iceandfire:dragon_arrow': 0.58, 'iceandfire:hydra_arrow': 0.58, 'iceandfire:sea_serpent_arrow': 0.821, 'iceandfire:stymphalian_arrow': 0.773, 'minecraft:arrow': 0.966, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.869, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.435, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.821, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.386, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.966, 'spartan_weaponry_unofficial:explosive_arrow': 0.271},
  'divinerpg:ender_bow': {'divinerpg:darven_arrow': 1.72, 'divinerpg:eden_arrow': 1.72, 'divinerpg:ender_arrow': 1.72, 'divinerpg:ever_arrow': 0.672, 'divinerpg:fury_arrow': 1.032, 'divinerpg:hunter_arrow': 1.72, 'divinerpg:icicle_arrow': 1.72, 'divinerpg:inferno_arrow': 1.72, 'divinerpg:karos_arrow': 1.72, 'divinerpg:pardimal_arrow': 1.72, 'divinerpg:shadow_arrow': 1.72, 'divinerpg:snowstorm_arrow': 1.72, 'divinerpg:soulfire_arrow': 1.462, 'divinerpg:teaker_arrow': 1.72, 'divinerpg:wildwood_arrow': 1.032, 'iceandfire:amphithere_arrow': 1.72, 'iceandfire:dragon_arrow': 1.032, 'iceandfire:hydra_arrow': 1.032, 'iceandfire:sea_serpent_arrow': 1.462, 'iceandfire:stymphalian_arrow': 1.376, 'minecraft:arrow': 1.72, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.548, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.774, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.462, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.688, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.72, 'spartan_weaponry_unofficial:explosive_arrow': 0.482},
  'divinerpg:everfright': {'divinerpg:darven_arrow': 1.134, 'divinerpg:eden_arrow': 1.134, 'divinerpg:ender_arrow': 1.134, 'divinerpg:ever_arrow': 0.51, 'divinerpg:fury_arrow': 0.68, 'divinerpg:hunter_arrow': 1.134, 'divinerpg:icicle_arrow': 1.134, 'divinerpg:inferno_arrow': 1.134, 'divinerpg:karos_arrow': 1.134, 'divinerpg:pardimal_arrow': 1.134, 'divinerpg:shadow_arrow': 1.134, 'divinerpg:snowstorm_arrow': 1.134, 'divinerpg:soulfire_arrow': 0.964, 'divinerpg:teaker_arrow': 1.134, 'divinerpg:wildwood_arrow': 0.68, 'iceandfire:amphithere_arrow': 1.134, 'iceandfire:dragon_arrow': 0.68, 'iceandfire:hydra_arrow': 0.68, 'iceandfire:sea_serpent_arrow': 0.964, 'iceandfire:stymphalian_arrow': 0.907, 'minecraft:arrow': 1.134, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.02, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.51, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.964, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.453, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.134, 'spartan_weaponry_unofficial:explosive_arrow': 0.317},
  'divinerpg:halite_bow': {'divinerpg:darven_arrow': 1.056, 'divinerpg:eden_arrow': 1.056, 'divinerpg:ender_arrow': 1.056, 'divinerpg:ever_arrow': 0.449, 'divinerpg:fury_arrow': 0.634, 'divinerpg:hunter_arrow': 1.056, 'divinerpg:icicle_arrow': 1.056, 'divinerpg:inferno_arrow': 1.056, 'divinerpg:karos_arrow': 1.056, 'divinerpg:pardimal_arrow': 1.056, 'divinerpg:shadow_arrow': 1.056, 'divinerpg:snowstorm_arrow': 1.056, 'divinerpg:soulfire_arrow': 0.898, 'divinerpg:teaker_arrow': 1.056, 'divinerpg:wildwood_arrow': 0.634, 'iceandfire:amphithere_arrow': 1.056, 'iceandfire:dragon_arrow': 0.634, 'iceandfire:hydra_arrow': 0.634, 'iceandfire:sea_serpent_arrow': 0.898, 'iceandfire:stymphalian_arrow': 0.845, 'minecraft:arrow': 1.056, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.95, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.475, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.898, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.422, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.056, 'spartan_weaponry_unofficial:explosive_arrow': 0.296},
  'divinerpg:heliosis_bow': {'divinerpg:darven_arrow': 1.115, 'divinerpg:eden_arrow': 1.115, 'divinerpg:ender_arrow': 1.115, 'divinerpg:ever_arrow': 0.502, 'divinerpg:fury_arrow': 0.669, 'divinerpg:hunter_arrow': 1.115, 'divinerpg:icicle_arrow': 1.115, 'divinerpg:inferno_arrow': 1.115, 'divinerpg:karos_arrow': 1.115, 'divinerpg:pardimal_arrow': 1.115, 'divinerpg:shadow_arrow': 1.115, 'divinerpg:snowstorm_arrow': 1.115, 'divinerpg:soulfire_arrow': 0.948, 'divinerpg:teaker_arrow': 1.115, 'divinerpg:wildwood_arrow': 0.669, 'iceandfire:amphithere_arrow': 1.115, 'iceandfire:dragon_arrow': 0.669, 'iceandfire:hydra_arrow': 0.669, 'iceandfire:sea_serpent_arrow': 0.948, 'iceandfire:stymphalian_arrow': 0.892, 'minecraft:arrow': 1.115, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.004, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.502, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.948, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.115, 'spartan_weaponry_unofficial:explosive_arrow': 0.312},
  'divinerpg:hunter_bow': {'divinerpg:darven_arrow': 0.934, 'divinerpg:eden_arrow': 0.934, 'divinerpg:ender_arrow': 0.934, 'divinerpg:ever_arrow': 0.42, 'divinerpg:fury_arrow': 0.561, 'divinerpg:hunter_arrow': 0.934, 'divinerpg:icicle_arrow': 0.934, 'divinerpg:inferno_arrow': 0.934, 'divinerpg:karos_arrow': 0.934, 'divinerpg:pardimal_arrow': 0.934, 'divinerpg:shadow_arrow': 0.934, 'divinerpg:snowstorm_arrow': 0.934, 'divinerpg:soulfire_arrow': 0.794, 'divinerpg:teaker_arrow': 0.934, 'divinerpg:wildwood_arrow': 0.561, 'iceandfire:amphithere_arrow': 0.934, 'iceandfire:dragon_arrow': 0.561, 'iceandfire:hydra_arrow': 0.561, 'iceandfire:sea_serpent_arrow': 0.794, 'iceandfire:stymphalian_arrow': 0.747, 'minecraft:arrow': 0.934, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.841, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.42, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.794, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.374, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.934, 'spartan_weaponry_unofficial:explosive_arrow': 0.262},
  'divinerpg:icicle_bow': {'divinerpg:darven_arrow': 0.966, 'divinerpg:eden_arrow': 0.966, 'divinerpg:ender_arrow': 0.966, 'divinerpg:ever_arrow': 0.435, 'divinerpg:fury_arrow': 0.58, 'divinerpg:hunter_arrow': 0.966, 'divinerpg:icicle_arrow': 0.966, 'divinerpg:inferno_arrow': 0.966, 'divinerpg:karos_arrow': 0.966, 'divinerpg:pardimal_arrow': 0.966, 'divinerpg:shadow_arrow': 0.966, 'divinerpg:snowstorm_arrow': 0.966, 'divinerpg:soulfire_arrow': 0.821, 'divinerpg:teaker_arrow': 0.966, 'divinerpg:wildwood_arrow': 0.58, 'iceandfire:amphithere_arrow': 0.966, 'iceandfire:dragon_arrow': 0.58, 'iceandfire:hydra_arrow': 0.58, 'iceandfire:sea_serpent_arrow': 0.821, 'iceandfire:stymphalian_arrow': 0.773, 'minecraft:arrow': 0.966, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.869, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.435, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.821, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.386, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.966, 'spartan_weaponry_unofficial:explosive_arrow': 0.271},
  'divinerpg:karos_bow': {'divinerpg:darven_arrow': 1.188, 'divinerpg:eden_arrow': 1.188, 'divinerpg:ender_arrow': 1.188, 'divinerpg:ever_arrow': 0.535, 'divinerpg:fury_arrow': 0.713, 'divinerpg:hunter_arrow': 1.188, 'divinerpg:icicle_arrow': 1.188, 'divinerpg:inferno_arrow': 1.188, 'divinerpg:karos_arrow': 1.188, 'divinerpg:pardimal_arrow': 1.188, 'divinerpg:shadow_arrow': 1.188, 'divinerpg:snowstorm_arrow': 1.188, 'divinerpg:soulfire_arrow': 1.01, 'divinerpg:teaker_arrow': 1.188, 'divinerpg:wildwood_arrow': 0.713, 'iceandfire:amphithere_arrow': 1.188, 'iceandfire:dragon_arrow': 0.713, 'iceandfire:hydra_arrow': 0.713, 'iceandfire:sea_serpent_arrow': 1.01, 'iceandfire:stymphalian_arrow': 0.95, 'minecraft:arrow': 1.188, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.069, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.535, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.01, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.475, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.188, 'spartan_weaponry_unofficial:explosive_arrow': 0.333},
  'divinerpg:pardimal_bow': {'divinerpg:darven_arrow': 1.351, 'divinerpg:eden_arrow': 1.351, 'divinerpg:ender_arrow': 1.351, 'divinerpg:ever_arrow': 0.608, 'divinerpg:fury_arrow': 0.811, 'divinerpg:hunter_arrow': 1.351, 'divinerpg:icicle_arrow': 1.351, 'divinerpg:inferno_arrow': 1.351, 'divinerpg:karos_arrow': 1.351, 'divinerpg:pardimal_arrow': 1.351, 'divinerpg:shadow_arrow': 1.351, 'divinerpg:snowstorm_arrow': 1.351, 'divinerpg:soulfire_arrow': 1.149, 'divinerpg:teaker_arrow': 1.351, 'divinerpg:wildwood_arrow': 0.811, 'iceandfire:amphithere_arrow': 1.351, 'iceandfire:dragon_arrow': 0.811, 'iceandfire:hydra_arrow': 0.811, 'iceandfire:sea_serpent_arrow': 1.149, 'iceandfire:stymphalian_arrow': 1.081, 'minecraft:arrow': 1.351, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.216, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.608, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.149, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.541, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.351, 'spartan_weaponry_unofficial:explosive_arrow': 0.378},
  'divinerpg:quadrotic_bow': {'divinerpg:darven_arrow': 1.256, 'divinerpg:eden_arrow': 1.256, 'divinerpg:ender_arrow': 1.256, 'divinerpg:ever_arrow': 0.565, 'divinerpg:fury_arrow': 0.754, 'divinerpg:hunter_arrow': 1.256, 'divinerpg:icicle_arrow': 1.256, 'divinerpg:inferno_arrow': 1.256, 'divinerpg:karos_arrow': 1.256, 'divinerpg:pardimal_arrow': 1.256, 'divinerpg:shadow_arrow': 1.256, 'divinerpg:snowstorm_arrow': 1.256, 'divinerpg:soulfire_arrow': 1.068, 'divinerpg:teaker_arrow': 1.256, 'divinerpg:wildwood_arrow': 0.754, 'iceandfire:amphithere_arrow': 1.256, 'iceandfire:dragon_arrow': 0.754, 'iceandfire:hydra_arrow': 0.754, 'iceandfire:sea_serpent_arrow': 1.068, 'iceandfire:stymphalian_arrow': 1.005, 'minecraft:arrow': 1.256, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.131, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.565, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.068, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.503, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.256, 'spartan_weaponry_unofficial:explosive_arrow': 0.352},
  'divinerpg:shadow_bow': {'divinerpg:darven_arrow': 0.86, 'divinerpg:eden_arrow': 0.86, 'divinerpg:ender_arrow': 0.86, 'divinerpg:ever_arrow': 0.387, 'divinerpg:fury_arrow': 0.516, 'divinerpg:hunter_arrow': 0.86, 'divinerpg:icicle_arrow': 0.86, 'divinerpg:inferno_arrow': 0.86, 'divinerpg:karos_arrow': 0.86, 'divinerpg:pardimal_arrow': 0.86, 'divinerpg:shadow_arrow': 0.86, 'divinerpg:snowstorm_arrow': 0.86, 'divinerpg:soulfire_arrow': 0.731, 'divinerpg:teaker_arrow': 0.86, 'divinerpg:wildwood_arrow': 0.516, 'iceandfire:amphithere_arrow': 0.86, 'iceandfire:dragon_arrow': 0.516, 'iceandfire:hydra_arrow': 0.516, 'iceandfire:sea_serpent_arrow': 0.731, 'iceandfire:stymphalian_arrow': 0.688, 'minecraft:arrow': 0.859, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.774, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.387, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.731, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.344, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.86, 'spartan_weaponry_unofficial:explosive_arrow': 0.241},
  'divinerpg:snowstorm_bow': {'divinerpg:darven_arrow': 0.845, 'divinerpg:eden_arrow': 0.844, 'divinerpg:ender_arrow': 0.845, 'divinerpg:ever_arrow': 0.38, 'divinerpg:fury_arrow': 0.507, 'divinerpg:hunter_arrow': 0.845, 'divinerpg:icicle_arrow': 0.845, 'divinerpg:inferno_arrow': 0.845, 'divinerpg:karos_arrow': 0.845, 'divinerpg:pardimal_arrow': 0.845, 'divinerpg:shadow_arrow': 0.845, 'divinerpg:snowstorm_arrow': 0.845, 'divinerpg:soulfire_arrow': 0.718, 'divinerpg:teaker_arrow': 0.845, 'divinerpg:wildwood_arrow': 0.507, 'iceandfire:amphithere_arrow': 0.845, 'iceandfire:dragon_arrow': 0.507, 'iceandfire:hydra_arrow': 0.507, 'iceandfire:sea_serpent_arrow': 0.718, 'iceandfire:stymphalian_arrow': 0.676, 'minecraft:arrow': 0.845, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.76, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.38, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.718, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.338, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.845, 'spartan_weaponry_unofficial:explosive_arrow': 0.236},
  'divinerpg:soulfire_bow': {'divinerpg:darven_arrow': 1.064, 'divinerpg:eden_arrow': 0.963, 'divinerpg:ender_arrow': 1.064, 'divinerpg:ever_arrow': 0.479, 'divinerpg:fury_arrow': 0.638, 'divinerpg:hunter_arrow': 1.064, 'divinerpg:icicle_arrow': 1.064, 'divinerpg:inferno_arrow': 1.064, 'divinerpg:karos_arrow': 1.064, 'divinerpg:pardimal_arrow': 1.064, 'divinerpg:shadow_arrow': 1.064, 'divinerpg:snowstorm_arrow': 1.064, 'divinerpg:soulfire_arrow': 0.904, 'divinerpg:teaker_arrow': 1.064, 'divinerpg:wildwood_arrow': 0.59, 'iceandfire:amphithere_arrow': 1.064, 'iceandfire:dragon_arrow': 0.59, 'iceandfire:hydra_arrow': 0.638, 'iceandfire:sea_serpent_arrow': 0.904, 'iceandfire:stymphalian_arrow': 0.851, 'minecraft:arrow': 1.064, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.957, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.479, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.904, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.425, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.064, 'spartan_weaponry_unofficial:explosive_arrow': 0.298},
  'divinerpg:teaker_bow': {'divinerpg:darven_arrow': 1.927, 'divinerpg:eden_arrow': 1.927, 'divinerpg:ender_arrow': 1.927, 'divinerpg:ever_arrow': 0.867, 'divinerpg:fury_arrow': 1.156, 'divinerpg:hunter_arrow': 1.927, 'divinerpg:icicle_arrow': 1.927, 'divinerpg:inferno_arrow': 1.927, 'divinerpg:karos_arrow': 1.927, 'divinerpg:pardimal_arrow': 1.927, 'divinerpg:shadow_arrow': 1.927, 'divinerpg:snowstorm_arrow': 1.927, 'divinerpg:soulfire_arrow': 1.638, 'divinerpg:teaker_arrow': 1.927, 'divinerpg:wildwood_arrow': 1.156, 'iceandfire:amphithere_arrow': 1.927, 'iceandfire:dragon_arrow': 1.156, 'iceandfire:hydra_arrow': 1.156, 'iceandfire:sea_serpent_arrow': 1.638, 'iceandfire:stymphalian_arrow': 1.542, 'minecraft:arrow': 1.927, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.735, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.867, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.638, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.771, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.927, 'spartan_weaponry_unofficial:explosive_arrow': 0.54},
  'divinerpg:twilight_bow': {'divinerpg:darven_arrow': 1.06, 'divinerpg:eden_arrow': 1.06, 'divinerpg:ender_arrow': 1.06, 'divinerpg:ever_arrow': 0.424, 'divinerpg:fury_arrow': 0.636, 'divinerpg:hunter_arrow': 1.06, 'divinerpg:icicle_arrow': 1.06, 'divinerpg:inferno_arrow': 1.06, 'divinerpg:karos_arrow': 1.06, 'divinerpg:pardimal_arrow': 1.06, 'divinerpg:shadow_arrow': 1.06, 'divinerpg:snowstorm_arrow': 1.06, 'divinerpg:soulfire_arrow': 0.901, 'divinerpg:teaker_arrow': 1.06, 'divinerpg:wildwood_arrow': 0.636, 'iceandfire:amphithere_arrow': 1.06, 'iceandfire:dragon_arrow': 0.636, 'iceandfire:hydra_arrow': 0.636, 'iceandfire:sea_serpent_arrow': 0.901, 'iceandfire:stymphalian_arrow': 0.848, 'minecraft:arrow': 1.06, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.954, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.477, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.901, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.424, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.06, 'spartan_weaponry_unofficial:explosive_arrow': 0.297},
  'divinerpg:wildwood_bow': {'divinerpg:darven_arrow': 0.936, 'divinerpg:eden_arrow': 0.936, 'divinerpg:ender_arrow': 0.936, 'divinerpg:ever_arrow': 0.421, 'divinerpg:fury_arrow': 0.562, 'divinerpg:hunter_arrow': 0.936, 'divinerpg:icicle_arrow': 0.936, 'divinerpg:inferno_arrow': 0.936, 'divinerpg:karos_arrow': 0.936, 'divinerpg:pardimal_arrow': 0.936, 'divinerpg:shadow_arrow': 0.936, 'divinerpg:snowstorm_arrow': 0.936, 'divinerpg:soulfire_arrow': 0.796, 'divinerpg:teaker_arrow': 0.936, 'divinerpg:wildwood_arrow': 0.562, 'iceandfire:amphithere_arrow': 0.936, 'iceandfire:dragon_arrow': 0.562, 'iceandfire:hydra_arrow': 0.562, 'iceandfire:sea_serpent_arrow': 0.796, 'iceandfire:stymphalian_arrow': 0.749, 'minecraft:arrow': 0.936, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.421, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.796, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.375, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.936, 'spartan_weaponry_unofficial:explosive_arrow': 0.262},
  'eternal_starlight:glistering_bow': {'divinerpg:darven_arrow': 1.893, 'divinerpg:eden_arrow': 1.893, 'divinerpg:ender_arrow': 1.893, 'divinerpg:ever_arrow': 0.803, 'divinerpg:fury_arrow': 1.136, 'divinerpg:hunter_arrow': 1.893, 'divinerpg:icicle_arrow': 1.893, 'divinerpg:inferno_arrow': 1.893, 'divinerpg:karos_arrow': 1.893, 'divinerpg:pardimal_arrow': 1.893, 'divinerpg:shadow_arrow': 1.893, 'divinerpg:snowstorm_arrow': 1.893, 'divinerpg:soulfire_arrow': 1.609, 'divinerpg:teaker_arrow': 1.893, 'divinerpg:wildwood_arrow': 1.136, 'iceandfire:amphithere_arrow': 1.893, 'iceandfire:dragon_arrow': 1.136, 'iceandfire:hydra_arrow': 1.136, 'iceandfire:sea_serpent_arrow': 1.609, 'iceandfire:stymphalian_arrow': 1.515, 'minecraft:arrow': 6.627, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.704, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.852, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.609, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.757, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.893, 'spartan_weaponry_unofficial:explosive_arrow': 0.53},
  'eternal_starlight:moonring_bow': {'divinerpg:darven_arrow': 1.73, 'divinerpg:eden_arrow': 1.73, 'divinerpg:ender_arrow': 1.73, 'divinerpg:ever_arrow': 0.778, 'divinerpg:fury_arrow': 1.038, 'divinerpg:hunter_arrow': 1.73, 'divinerpg:icicle_arrow': 1.73, 'divinerpg:inferno_arrow': 1.73, 'divinerpg:karos_arrow': 1.73, 'divinerpg:pardimal_arrow': 1.73, 'divinerpg:shadow_arrow': 1.73, 'divinerpg:snowstorm_arrow': 1.73, 'divinerpg:soulfire_arrow': 1.47, 'divinerpg:teaker_arrow': 1.73, 'divinerpg:wildwood_arrow': 1.038, 'iceandfire:amphithere_arrow': 1.73, 'iceandfire:dragon_arrow': 1.038, 'iceandfire:hydra_arrow': 1.038, 'iceandfire:sea_serpent_arrow': 1.47, 'iceandfire:stymphalian_arrow': 1.384, 'minecraft:arrow': 6.055, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.557, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.778, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.47, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.692, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.73, 'spartan_weaponry_unofficial:explosive_arrow': 0.484},
  'eternal_starlight:wilted_crossbow': {'divinerpg:darven_arrow': 1.496, 'divinerpg:eden_arrow': 1.496, 'divinerpg:ender_arrow': 1.496, 'divinerpg:ever_arrow': 0.659, 'divinerpg:fury_arrow': 0.897, 'divinerpg:hunter_arrow': 1.496, 'divinerpg:icicle_arrow': 1.496, 'divinerpg:inferno_arrow': 1.496, 'divinerpg:karos_arrow': 1.496, 'divinerpg:pardimal_arrow': 1.496, 'divinerpg:shadow_arrow': 1.496, 'divinerpg:snowstorm_arrow': 1.496, 'divinerpg:soulfire_arrow': 1.271, 'divinerpg:teaker_arrow': 1.496, 'divinerpg:wildwood_arrow': 0.897, 'iceandfire:amphithere_arrow': 1.496, 'iceandfire:dragon_arrow': 0.897, 'iceandfire:hydra_arrow': 0.897, 'iceandfire:sea_serpent_arrow': 1.271, 'iceandfire:stymphalian_arrow': 1.197, 'minecraft:arrow': 5.235, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.346, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.673, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.271, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.598, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.496, 'spartan_weaponry_unofficial:explosive_arrow': 0.419},
  'iceandfire:dragonbone_bow': {'divinerpg:darven_arrow': 0.966, 'divinerpg:eden_arrow': 0.966, 'divinerpg:ender_arrow': 0.966, 'divinerpg:ever_arrow': 0.435, 'divinerpg:fury_arrow': 0.58, 'divinerpg:hunter_arrow': 0.966, 'divinerpg:icicle_arrow': 0.966, 'divinerpg:inferno_arrow': 0.966, 'divinerpg:karos_arrow': 0.966, 'divinerpg:pardimal_arrow': 0.966, 'divinerpg:shadow_arrow': 0.966, 'divinerpg:snowstorm_arrow': 0.966, 'divinerpg:soulfire_arrow': 0.821, 'divinerpg:teaker_arrow': 0.966, 'divinerpg:wildwood_arrow': 0.58, 'iceandfire:amphithere_arrow': 0.966, 'iceandfire:dragon_arrow': 0.58, 'iceandfire:hydra_arrow': 0.58, 'iceandfire:sea_serpent_arrow': 0.821, 'iceandfire:stymphalian_arrow': 0.773, 'minecraft:arrow': 0.966, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.869, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.435, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.821, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.386, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.966, 'spartan_weaponry_unofficial:explosive_arrow': 0.271},
  'mysticalagriculture:imperium_bow': {'divinerpg:darven_arrow': 0.966, 'divinerpg:eden_arrow': 0.966, 'divinerpg:ender_arrow': 0.966, 'divinerpg:ever_arrow': 0.435, 'divinerpg:fury_arrow': 0.58, 'divinerpg:hunter_arrow': 0.966, 'divinerpg:icicle_arrow': 0.966, 'divinerpg:inferno_arrow': 0.966, 'divinerpg:karos_arrow': 0.966, 'divinerpg:pardimal_arrow': 0.966, 'divinerpg:shadow_arrow': 0.966, 'divinerpg:snowstorm_arrow': 0.966, 'divinerpg:soulfire_arrow': 0.821, 'divinerpg:teaker_arrow': 0.966, 'divinerpg:wildwood_arrow': 0.58, 'iceandfire:amphithere_arrow': 0.966, 'iceandfire:dragon_arrow': 0.58, 'iceandfire:hydra_arrow': 0.58, 'iceandfire:sea_serpent_arrow': 0.821, 'iceandfire:stymphalian_arrow': 0.773, 'minecraft:arrow': 0.966, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.869, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.435, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.821, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.386, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.966, 'spartan_weaponry_unofficial:explosive_arrow': 0.271},
  'mysticalagriculture:imperium_crossbow': {'divinerpg:darven_arrow': 0.917, 'divinerpg:eden_arrow': 0.917, 'divinerpg:ender_arrow': 0.917, 'divinerpg:ever_arrow': 0.413, 'divinerpg:fury_arrow': 0.55, 'divinerpg:hunter_arrow': 0.917, 'divinerpg:icicle_arrow': 0.917, 'divinerpg:inferno_arrow': 0.917, 'divinerpg:karos_arrow': 0.917, 'divinerpg:pardimal_arrow': 0.917, 'divinerpg:shadow_arrow': 0.917, 'divinerpg:snowstorm_arrow': 0.917, 'divinerpg:soulfire_arrow': 0.78, 'divinerpg:teaker_arrow': 0.917, 'divinerpg:wildwood_arrow': 0.55, 'iceandfire:amphithere_arrow': 0.917, 'iceandfire:dragon_arrow': 0.55, 'iceandfire:hydra_arrow': 0.55, 'iceandfire:sea_serpent_arrow': 0.78, 'iceandfire:stymphalian_arrow': 0.734, 'minecraft:arrow': 0.917, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.825, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.413, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.78, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.367, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.917, 'spartan_weaponry_unofficial:explosive_arrow': 0.257},
  'mysticalagriculture:inferium_bow': {'divinerpg:darven_arrow': 0.934, 'divinerpg:eden_arrow': 0.934, 'divinerpg:ender_arrow': 0.934, 'divinerpg:ever_arrow': 0.42, 'divinerpg:fury_arrow': 0.561, 'divinerpg:hunter_arrow': 0.934, 'divinerpg:icicle_arrow': 0.934, 'divinerpg:inferno_arrow': 0.934, 'divinerpg:karos_arrow': 0.934, 'divinerpg:pardimal_arrow': 0.934, 'divinerpg:shadow_arrow': 0.934, 'divinerpg:snowstorm_arrow': 0.934, 'divinerpg:soulfire_arrow': 0.794, 'divinerpg:teaker_arrow': 0.934, 'divinerpg:wildwood_arrow': 0.561, 'iceandfire:amphithere_arrow': 0.934, 'iceandfire:dragon_arrow': 0.561, 'iceandfire:hydra_arrow': 0.561, 'iceandfire:sea_serpent_arrow': 0.794, 'iceandfire:stymphalian_arrow': 0.747, 'minecraft:arrow': 0.934, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.841, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.42, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.794, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.374, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.934, 'spartan_weaponry_unofficial:explosive_arrow': 0.262},
  'mysticalagriculture:inferium_crossbow': {'divinerpg:darven_arrow': 0.984, 'divinerpg:eden_arrow': 0.984, 'divinerpg:ender_arrow': 0.984, 'divinerpg:ever_arrow': 0.443, 'divinerpg:fury_arrow': 0.59, 'divinerpg:hunter_arrow': 0.984, 'divinerpg:icicle_arrow': 0.984, 'divinerpg:inferno_arrow': 0.984, 'divinerpg:karos_arrow': 0.984, 'divinerpg:pardimal_arrow': 0.984, 'divinerpg:shadow_arrow': 0.984, 'divinerpg:snowstorm_arrow': 0.984, 'divinerpg:soulfire_arrow': 0.836, 'divinerpg:teaker_arrow': 0.984, 'divinerpg:wildwood_arrow': 0.59, 'iceandfire:amphithere_arrow': 0.984, 'iceandfire:dragon_arrow': 0.59, 'iceandfire:hydra_arrow': 0.59, 'iceandfire:sea_serpent_arrow': 0.836, 'iceandfire:stymphalian_arrow': 0.787, 'minecraft:arrow': 0.984, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.885, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.443, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.836, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.394, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.984, 'spartan_weaponry_unofficial:explosive_arrow': 0.275},
  'mysticalagriculture:prudentium_bow': {'divinerpg:darven_arrow': 0.873, 'divinerpg:eden_arrow': 0.873, 'divinerpg:ender_arrow': 0.873, 'divinerpg:ever_arrow': 0.393, 'divinerpg:fury_arrow': 0.524, 'divinerpg:hunter_arrow': 0.873, 'divinerpg:icicle_arrow': 0.873, 'divinerpg:inferno_arrow': 0.873, 'divinerpg:karos_arrow': 0.873, 'divinerpg:pardimal_arrow': 0.873, 'divinerpg:shadow_arrow': 0.873, 'divinerpg:snowstorm_arrow': 0.873, 'divinerpg:soulfire_arrow': 0.742, 'divinerpg:teaker_arrow': 0.873, 'divinerpg:wildwood_arrow': 0.524, 'iceandfire:amphithere_arrow': 0.873, 'iceandfire:dragon_arrow': 0.524, 'iceandfire:hydra_arrow': 0.524, 'iceandfire:sea_serpent_arrow': 0.742, 'iceandfire:stymphalian_arrow': 0.698, 'minecraft:arrow': 0.873, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.785, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.393, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.742, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.349, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.873, 'spartan_weaponry_unofficial:explosive_arrow': 0.244},
  'mysticalagriculture:prudentium_crossbow': {'divinerpg:darven_arrow': 0.893, 'divinerpg:eden_arrow': 0.893, 'divinerpg:ender_arrow': 0.893, 'divinerpg:ever_arrow': 0.402, 'divinerpg:fury_arrow': 0.536, 'divinerpg:hunter_arrow': 0.893, 'divinerpg:icicle_arrow': 0.893, 'divinerpg:inferno_arrow': 0.893, 'divinerpg:karos_arrow': 0.893, 'divinerpg:pardimal_arrow': 0.893, 'divinerpg:shadow_arrow': 0.893, 'divinerpg:snowstorm_arrow': 0.893, 'divinerpg:soulfire_arrow': 0.759, 'divinerpg:teaker_arrow': 0.893, 'divinerpg:wildwood_arrow': 0.536, 'iceandfire:amphithere_arrow': 0.893, 'iceandfire:dragon_arrow': 0.536, 'iceandfire:hydra_arrow': 0.536, 'iceandfire:sea_serpent_arrow': 0.759, 'iceandfire:stymphalian_arrow': 0.715, 'minecraft:arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.804, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.402, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.759, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.357, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.893, 'spartan_weaponry_unofficial:explosive_arrow': 0.25},
  'spartan_weaponry_unofficial:heavy_crossbow_bronze_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_copper_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_diamond_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_electrum_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_golden_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_iron_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_lead_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_leather_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_nickel_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_platinum_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_silver_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_steel_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_tin_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:heavy_crossbow_wooden_strengthened': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 0.728, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 0.811, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.599, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 0.921, 'spartan_weaponry_unofficial:spectral_bolt': 0.728},
  'spartan_weaponry_unofficial:longbow_bronze_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_copper_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_diamond_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_electrum_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_golden_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_iron_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_lead_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_leather_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_nickel_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_platinum_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_silver_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_steel_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_tin_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartan_weaponry_unofficial:longbow_wooden_strengthened': {'divinerpg:darven_arrow': 0.992, 'divinerpg:eden_arrow': 0.992, 'divinerpg:ender_arrow': 0.992, 'divinerpg:ever_arrow': 0.446, 'divinerpg:fury_arrow': 0.595, 'divinerpg:hunter_arrow': 0.992, 'divinerpg:icicle_arrow': 0.992, 'divinerpg:inferno_arrow': 0.992, 'divinerpg:karos_arrow': 0.992, 'divinerpg:pardimal_arrow': 0.992, 'divinerpg:shadow_arrow': 0.992, 'divinerpg:snowstorm_arrow': 0.992, 'divinerpg:soulfire_arrow': 0.843, 'divinerpg:teaker_arrow': 0.992, 'divinerpg:wildwood_arrow': 0.595, 'iceandfire:amphithere_arrow': 0.992, 'iceandfire:dragon_arrow': 0.595, 'iceandfire:hydra_arrow': 0.595, 'iceandfire:sea_serpent_arrow': 0.843, 'iceandfire:stymphalian_arrow': 0.793, 'minecraft:arrow': 0.992, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 0.893, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.446, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 0.843, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.397, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 0.992, 'spartan_weaponry_unofficial:explosive_arrow': 0.278},
  'spartanfire:fire_dragonsteel_heavy_crossbow': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 1.065, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 1.187, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.876, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 1.348, 'spartan_weaponry_unofficial:spectral_bolt': 1.065},
  'spartanfire:fire_dragonsteel_longbow': {'divinerpg:darven_arrow': 1.415, 'divinerpg:eden_arrow': 1.415, 'divinerpg:ender_arrow': 1.415, 'divinerpg:ever_arrow': 0.637, 'divinerpg:fury_arrow': 0.849, 'divinerpg:hunter_arrow': 1.415, 'divinerpg:icicle_arrow': 1.415, 'divinerpg:inferno_arrow': 1.415, 'divinerpg:karos_arrow': 1.415, 'divinerpg:pardimal_arrow': 1.415, 'divinerpg:shadow_arrow': 1.415, 'divinerpg:snowstorm_arrow': 1.415, 'divinerpg:soulfire_arrow': 1.203, 'divinerpg:teaker_arrow': 1.415, 'divinerpg:wildwood_arrow': 0.849, 'iceandfire:amphithere_arrow': 1.415, 'iceandfire:dragon_arrow': 0.849, 'iceandfire:hydra_arrow': 0.849, 'iceandfire:sea_serpent_arrow': 1.203, 'iceandfire:stymphalian_arrow': 1.132, 'minecraft:arrow': 1.415, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.274, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.637, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.203, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.566, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.415, 'spartan_weaponry_unofficial:explosive_arrow': 0.396},
  'spartanfire:ice_dragonsteel_heavy_crossbow': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 1.065, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 1.187, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.876, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 1.348, 'spartan_weaponry_unofficial:spectral_bolt': 1.065},
  'spartanfire:ice_dragonsteel_longbow': {'divinerpg:darven_arrow': 1.415, 'divinerpg:eden_arrow': 1.415, 'divinerpg:ender_arrow': 1.415, 'divinerpg:ever_arrow': 0.637, 'divinerpg:fury_arrow': 0.849, 'divinerpg:hunter_arrow': 1.415, 'divinerpg:icicle_arrow': 1.415, 'divinerpg:inferno_arrow': 1.415, 'divinerpg:karos_arrow': 1.415, 'divinerpg:pardimal_arrow': 1.415, 'divinerpg:shadow_arrow': 1.415, 'divinerpg:snowstorm_arrow': 1.415, 'divinerpg:soulfire_arrow': 1.203, 'divinerpg:teaker_arrow': 1.415, 'divinerpg:wildwood_arrow': 0.849, 'iceandfire:amphithere_arrow': 1.415, 'iceandfire:dragon_arrow': 0.849, 'iceandfire:hydra_arrow': 0.849, 'iceandfire:sea_serpent_arrow': 1.203, 'iceandfire:stymphalian_arrow': 1.132, 'minecraft:arrow': 1.415, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.274, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.637, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.203, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.566, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.415, 'spartan_weaponry_unofficial:explosive_arrow': 0.396},
  'spartanfire:lightning_dragonsteel_heavy_crossbow': {'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:bolt': 1.065, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:copper_bolt': 1.187, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:diamond_bolt': 0.876, 'spartan_weaponry_unofficial:bolt@spartan_weaponry_unofficial:netherite_bolt': 1.348, 'spartan_weaponry_unofficial:spectral_bolt': 1.065},
  'spartanfire:lightning_dragonsteel_longbow': {'divinerpg:darven_arrow': 1.415, 'divinerpg:eden_arrow': 1.415, 'divinerpg:ender_arrow': 1.415, 'divinerpg:ever_arrow': 0.637, 'divinerpg:fury_arrow': 0.849, 'divinerpg:hunter_arrow': 1.415, 'divinerpg:icicle_arrow': 1.415, 'divinerpg:inferno_arrow': 1.415, 'divinerpg:karos_arrow': 1.415, 'divinerpg:pardimal_arrow': 1.415, 'divinerpg:shadow_arrow': 1.415, 'divinerpg:snowstorm_arrow': 1.415, 'divinerpg:soulfire_arrow': 1.203, 'divinerpg:teaker_arrow': 1.415, 'divinerpg:wildwood_arrow': 0.849, 'iceandfire:amphithere_arrow': 1.415, 'iceandfire:dragon_arrow': 0.849, 'iceandfire:hydra_arrow': 0.849, 'iceandfire:sea_serpent_arrow': 1.203, 'iceandfire:stymphalian_arrow': 1.132, 'minecraft:arrow': 1.415, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:copper_arrow': 1.274, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:diamond_arrow': 0.637, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:iron_arrow': 1.203, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:netherite_arrow': 0.566, 'spartan_weaponry_unofficial:arrow@spartan_weaponry_unofficial:wooden_arrow': 1.415, 'spartan_weaponry_unofficial:explosive_arrow': 0.396}
}
// --- fin des paires générées ---
// Armes à projectile propre (DivineRPG, Cursed Bow, Seeds Launcher ; plan-armes-tir.md, 2026-12-12) : facteur de dégâts par arme,
// noté sur le projectile à son entrée dans le monde (arme en main du joueur, ou objet lancé lui-même) ; il multiplie celui de
// l'entité (ARGO_DIST_FACTEURS), posé sur les dégâts de base du projectile quand il en a (DivineRPG), sinon à l'impact.
// Bloc écrit par `py -3.13 -I scripts/armes_distance.py generer` : ne pas l'éditer à la main.
// Coût d'arcana par usage (champ arcanaConsumedUse) et recharge (champ cooldown) réglés quand le facteur seul porterait un coup
// au-dessus du plafond de l'acte : la cadence monte, chaque coup reste sous ce plafond.
// --- début des armes générées ---
const ARGO_DIST_ARMES = {
  'cataclysm:cursed_bow': 1.8619,
  'divinerpg:amthirmis_cannon': 17.25,
  'divinerpg:amthirmis_staff': 17.25,
  'divinerpg:arksiane_cannon': 1.9472,
  'divinerpg:arksiane_staff': 1.9472,
  'divinerpg:cermile_cannon': 6.92,
  'divinerpg:cermile_staff': 6.92,
  'divinerpg:corrupted_cannon': 0.9382,
  'divinerpg:darven_cannon': 10.6308,
  'divinerpg:darven_staff': 10.6308,
  'divinerpg:eversight': 1.919,
  'divinerpg:halite_blitz': 1.7273,
  'divinerpg:halite_phaser': 3.1056,
  'divinerpg:halite_slicer': 1.8933,
  'divinerpg:heliosis_cannon': 3.0022,
  'divinerpg:heliosis_staff': 3.0022,
  'divinerpg:karos_cannon': 3.9714,
  'divinerpg:karos_staff': 3.9714,
  'divinerpg:meriks_missile': 5.772,
  'divinerpg:meteor_mash': 1.2242,
  'divinerpg:pardimal_cannon': 5.544,
  'divinerpg:pardimal_staff': 5.544,
  'divinerpg:quadrotic_cannon': 4.4127,
  'divinerpg:quadrotic_staff': 4.4127,
  'divinerpg:sound_of_whales': 2.814,
  'divinerpg:staff_of_starlight': 4.2846,
  'divinerpg:teaker_cannon': 27.56,
  'divinerpg:teaker_staff': 27.56
}
const ARGO_DIST_ARCANA = {
  'divinerpg:amthirmis_cannon': 6.0,
  'divinerpg:amthirmis_staff': 6.0,
  'divinerpg:arksiane_cannon': 5.0,
  'divinerpg:arksiane_staff': 5.0,
  'divinerpg:cermile_cannon': 6.0,
  'divinerpg:cermile_staff': 6.0,
  'divinerpg:darven_cannon': 6.0,
  'divinerpg:darven_staff': 6.0,
  'divinerpg:eversight': 5.0,
  'divinerpg:heliosis_cannon': 6.0,
  'divinerpg:heliosis_staff': 6.0,
  'divinerpg:karos_cannon': 6.0,
  'divinerpg:karos_staff': 6.0,
  'divinerpg:meriks_missile': 5.0,
  'divinerpg:meteor_mash': 5.0,
  'divinerpg:pardimal_cannon': 6.0,
  'divinerpg:pardimal_staff': 6.0,
  'divinerpg:quadrotic_cannon': 6.0,
  'divinerpg:quadrotic_staff': 6.0,
  'divinerpg:staff_of_starlight': 5.0,
  'divinerpg:teaker_cannon': 6.0,
  'divinerpg:teaker_staff': 6.0
}
const ARGO_DIST_RECHARGES_TIR = {
  'divinerpg:halite_phaser': 20,
  'divinerpg:meteor_mash': 20,
  'divinerpg:staff_of_starlight': 20
}
// --- fin des armes générées ---
// Arme de DivineRPG : ticks de recharge entre deux tirs
const ARGO_DIST_RECHARGES = {
  'divinerpg:golden_fury': 12
}
// Projectile : impacts arrêtés dans un chunk revendiqué (« bloc » : seulement contre un bloc)
const ARGO_DIST_FEU = { 'mekanism:flame': 'bloc', 'minecraft:small_fireball': 'bloc', 'divinerpg:eden_sparkles': 'tout' }
// Projectiles sans ProjectileImpactEvent, retirés dès qu'ils approchent d'un chunk revendiqué
const ARGO_DIST_SUIVIS = { 'reliquary:blaze_shot': true }

const ArgoDistArcDrpg = Java.loadClass('divinerpg.items.ranged.ItemBow')
// Arcs de Mystical Agriculture : tension par arc (champ drawSpeedMulti d'EssenceBowItem, mêmes valeurs que scripts/armes_distance.py), lue
// par l'identifiant : la classe BaseBowItem de Cucumber cite ClientLevel, que Rhino ne peut charger sur un serveur dédié (chantier D, 2026-12-17).
const ARGO_DIST_TENSIONS = { 'mysticalagriculture:inferium_bow': 1.1, 'mysticalagriculture:prudentium_bow': 1.2, 'mysticalagriculture:tertium_bow': 1.35,
  'mysticalagriculture:imperium_bow': 1.55, 'mysticalagriculture:supremium_bow': 1.8, 'mysticalagriculture:awakened_supremium_bow': 2.1 }
const ArgoDistReg = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
const ArgoDistId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoDistChunks = Java.loadClass('dev.ftb.mods.ftbchunks.api.FTBChunksAPI')
const ArgoDistPosChunk = Java.loadClass('dev.ftb.mods.ftblibrary.math.ChunkDimPos')
const ArgoDistBloc = Java.loadClass('net.minecraft.core.BlockPos')
const ArgoDistFentes = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')
const ArgoDistFlecheJeu = Java.loadClass('net.minecraft.world.entity.projectile.AbstractArrow')
// Clé des facteurs d'un projectile : son entité, ou entité@munition pour les munitions de Spartan (ARGO_DIST_PAR_MUNITION)
const argoDistCle = p => {
  let type = String(p.type)
  if (!ARGO_DIST_PAR_MUNITION[type] || !(p instanceof ArgoDistFlecheJeu)) return type
  let pile = p.getPickupItemStackOrigin()
  if (!pile || pile.isEmpty()) return type
  return type + '@' + String(pile.id).replace(':tipped_', ':')
}
const ArgoDistProjectile = Java.loadClass('net.minecraft.world.entity.projectile.Projectile')
const ArgoDistLance = Java.loadClass('net.minecraft.world.entity.projectile.ThrowableItemProjectile')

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
  let tension = ARGO_DIST_TENSIONS[String(arc.id)]
  if (tension) {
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
    let type = argoDistCle(direct)
    let facteur = ARGO_DIST_FACTEURS[type] || 1
    let arme = direct.persistentData.contains('argo_arme') ? String(direct.persistentData.getString('argo_arme')) : ''
    // Projectile à base déjà réglée : seule son explosion (Meteor Mash, grenades) prend encore le facteur à l'impact
    if (!arme && direct.persistentData.contains('argo_arme_base') && String(source.getType()).indexOf('explosion') === 0) {
      arme = String(direct.persistentData.getString('argo_arme_base'))
    }
    // Arme à projectile propre : son facteur s'ajoute à celui de l'entité (flèches du Cursed Bow : fury x 0,6 x celui de l'arc),
    // sauf paire arc x flèche (facteur absolu, plus bas)
    let pairesArme = arme && direct instanceof ArgoDistFlecheJeu ? ARGO_DIST_PAIRES[arme] : null
    if (arme && ARGO_DIST_ARMES[arme] !== undefined && !(pairesArme && pairesArme[type] !== undefined)) facteur *= ARGO_DIST_ARMES[arme]
    else if (direct instanceof ArgoDistFlecheJeu) {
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

// Arme notée sur tout projectile d'un joueur tenant une arme d'ARGO_DIST_ARMES (main droite puis gauche) ; objet lancé (lame,
// disque, dissipateur, grenade) : l'objet du projectile lui-même, la pile en main pouvant être vide après le dernier lancer
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let p = event.getEntity()
    if (!(p instanceof ArgoDistProjectile) || p.persistentData.contains('argo_arme')) return
    let tireur = p.getOwner()
    if (!tireur || !tireur.isPlayer()) return
    let arme = ''
    if (p instanceof ArgoDistLance) {
      let id = String(p.getItem().id)
      if (ARGO_DIST_ARMES[id] !== undefined) arme = id
    }
    if (!arme) {
      let main = String(tireur.mainHandItem.id)
      let autre = String(tireur.offHandItem.id)
      arme = ARGO_DIST_ARMES[main] !== undefined ? main : (ARGO_DIST_ARMES[autre] !== undefined ? autre : '')
    }
    if (!arme) return
    // Projectile de DivineRPG à dégâts de base (DivineThrowableProjectile : canons, blitz, bâtons...) : facteur posé sur sa base,
    // ses dégâts étant parfois portés au nom du joueur (source « arcana » des bâtons) ; sinon, à l'impact (gestionnaire ci-dessus)
    // (pas les flèches : DivineRPG pose leurs dégâts à l'impact, la base y serait remplacée)
    if (!(p instanceof ArgoDistFlecheJeu) && typeof p.baseDamage === 'number') {
      p.baseDamage = p.baseDamage * ARGO_DIST_ARMES[arme]
      p.persistentData.putString('argo_arme', '')
      p.persistentData.putString('argo_arme_base', arme)
    } else p.persistentData.putString('argo_arme', arme)
  } catch (err) {
    argoDistErreur('arme', err)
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

// Arcana par usage des armes de DivineRPG (ItemRangedWeapon.arcanaConsumedUse)
Object.keys(ARGO_DIST_ARCANA).forEach(id => {
  if (id === 'divinerpg:meriks_missile') return  // coût dans son code : rendu au tir (plus bas)
  try {
    let objet = ArgoDistReg.ITEM.get(ArgoDistId.parse(id))
    if (typeof objet.arcanaConsumedUse !== 'number') throw new Error('pas de champ arcanaConsumedUse')
    objet.arcanaConsumedUse = ARGO_DIST_ARCANA[id]
  } catch (err) {
    console.error('armes_distance : arcana de ' + id + ' : ' + err)
  }
})

// Merik's Missile : coût écrit dans son code (50 x charge, plein dégât dès 7 ticks, soit 17,5). Le coût réglé
// (ARGO_DIST_ARCANA, pour 17,5 d'origine) se rend au tick suivant le tir, en proportion de l'arcana dépensée : charge relevée à
// la fin de l'usage (LivingEntityUseItemEvent.Stop, avant releaseUsing).
const ArgoDistArcana = Java.loadClass('divinerpg.attachments.Arcana')
const argoDistCharges = {}
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingEntityUseItemEvent$Stop'), event => {
  try {
    let e = event.getEntity()
    if (!e.isPlayer() || e.level.isClientSide() || ARGO_DIST_ARCANA['divinerpg:meriks_missile'] === undefined) return
    if (String(event.getItem().id) !== 'divinerpg:meriks_missile') return
    argoDistCharges[String(e.uuid)] = Math.min(1, (72000 - Number(event.getDuration())) / 20)
  } catch (err) {
    argoDistErreur('missile', err)
  }
})
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let p = event.getEntity()
    if (String(p.type) !== 'divinerpg:meriks_missile') return
    let tireur = p.getOwner()
    let cout = ARGO_DIST_ARCANA['divinerpg:meriks_missile']
    if (!tireur || !tireur.isPlayer() || cout === undefined) return
    let charge = argoDistCharges[String(tireur.uuid)]
    delete argoDistCharges[String(tireur.uuid)]
    if (!(charge >= 0.2)) return
    let rendu = 50 * charge * Math.max(0, 1 - cout / 17.5)
    tireur.server.scheduleInTicks(1, () => {
      try { ArgoDistArcana.modifyAmount(tireur, rendu) } catch (err) { argoDistErreur('missile', err) }
    })
  } catch (err) {
    argoDistErreur('missile', err)
  }
})

Object.keys(ARGO_DIST_RECHARGES_TIR).forEach(id => { ARGO_DIST_RECHARGES[id] = ARGO_DIST_RECHARGES_TIR[id] })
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
