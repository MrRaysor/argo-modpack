// L'Œuvre, objectif final (docs/progression.md, quetes/oeuvre.toml, docs/etudes/oeuvre.md). Chaque merveille accomplie
// donne un éclat (récompense de quête, par équipe) ; six éclats s'assemblent dans le livre de quêtes, après les étoiles
// conquises, en l'Œuvre. Ni l'un ni l'autre ne se fabrique : rien à exploiter.
// L'Œuvre se pose (server_scripts/oeuvre.js) : un socle (argo:oeuvre_trophee, sans objet propre) et, au-dessus, des
// pièces animées montrées par des entités d'affichage (objet caché argo:oeuvre_piece : une pièce par custom_model_data).
// Modèles et textures : scripts/oeuvre_nouvelle/nouvelle.py (pièces), scripts/oeuvre_constellations.py (constellations et
// sceaux de l'acte VI), scripts/images.py (éclat) ; noms : kubejs/assets/argo/lang/.
// Sceaux de l'acte VI (chantier C de la finition, 2026-12-16 ; docs/etudes/oeuvre.md, « Constellations ») : pas de clé à
// l'acte VI ; chaque sceau, porté à l'Œuvre posée, y allume sa constellation (une des cinq qui formaient la nef Argo dans
// le ciel des anciens). Domaines dont le sceau a une source : ARGO_SCEAUX_ACTE6, copie de ARGO_OEUVRE_SCEAUX
// (server_scripts/oeuvre.js), contrôlée par scripts/quetes.py verifier.
const ArgoOeuvreSon = Java.loadClass('net.minecraft.world.level.block.SoundType')
// Pièces animées, dans l'ordre de leur custom_model_data (scripts/oeuvre.py, ORDRE_PIECES), puis les constellations
// (custom_model_data 6 à 10, ordre de ARGO_OEUVRE_CONSTELLATIONS de server_scripts/oeuvre.js)
const ARGO_OEUVRE_MODELES = ['anneau_1', 'anneau_2', 'anneau_3', 'nef', 'couronne', 'constellation_recolte',
  'constellation_energie', 'constellation_nuit', 'constellation_exploration', 'constellation_contrats']
const ARGO_SCEAUX_ACTE6 = ['energie', 'exploration', 'nuit', 'contrats', 'recolte']

StartupEvents.registry('item', event => {
  event.create('argo:eclat_oeuvre')
    .displayName('Shard of the Work')
    .rarity('rare')
    .glow(true)
    .maxStackSize(16)
  // Icône : l'ensemble au repos, en relief (modèle « vitrine »)
  event.create('argo:oeuvre')
    .displayName('The Work')
    .parentModel('argo:item/oeuvre_vitrine')
    .rarity('epic')
    .maxStackSize(1)
    .fireResistant(true)
  event.create('argo:oeuvre_piece')
    .displayName('Piece of the Work')
    .maxStackSize(1)
    .modelGenerator(m => {
      m.parent('argo:item/oeuvre_' + ARGO_OEUVRE_MODELES[0])
      ARGO_OEUVRE_MODELES.forEach((nom, i) => m.override('argo:item/oeuvre_' + nom,
        o => o.predicate('minecraft:custom_model_data', i + 1)))
    })
  // Étoile d'Argo : souvenir d'une épreuve des étoiles gagnée (server_scripts/oeuvre_epreuve.js) ; cosmétique, sans usage,
  // sans recette ni tag : rien ne la convertit en matière
  event.create('argo:etoile_argo')
    .displayName('Star of Argo')
    .rarity('epic')
    .glow(true)
    .maxStackSize(64)
  ARGO_SCEAUX_ACTE6.forEach(domaine => {
    event.create('argo:sceau_acte6_' + domaine)
      .displayName('Act Seal')
      .rarity('epic')
      .maxStackSize(1)
  })
})

StartupEvents.registry('block', event => {
  event.create('argo:oeuvre_trophee')
    .displayName('The Work')
    .noItem()
    .modelGenerator(m => {
      m.parent('argo:block/oeuvre_socle')
      m.texture('particle', 'argo:block/oeuvre_or')
    })
    .soundType(ArgoOeuvreSon.AMETHYST)
    .hardness(5)
    .resistance(1200)
    .requiresTool(true)
    .tagBlock('minecraft:mineable/pickaxe')
    .lightLevel(1)
    .notSolid()
    .box(1, 0, 1, 15, 16, 15)
    .noDrops()
    // Entité de bloc : immobile pour les pistons ; elle anime les pièces et garde l'inscription
    .blockEntity(info => {
      info.serverTicking()
      info.tickFrequency(10)
    })
})
