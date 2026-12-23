// L'Œuvre, objectif final (docs/progression.md, quetes/oeuvre.toml, docs/etudes/oeuvre.md). Chaque merveille accomplie
// donne un éclat (récompense de quête, par équipe) ; six éclats s'assemblent dans le livre de quêtes, après les étoiles
// conquises, en l'Œuvre. Ni l'un ni l'autre ne se fabrique : rien à exploiter.
// L'Œuvre se pose (server_scripts/oeuvre.js) : un socle (argo:oeuvre_trophee, sans objet propre) et, au-dessus, des
// pièces animées montrées par des entités d'affichage (objet caché argo:oeuvre_piece : une pièce par custom_model_data).
// Modèles et textures : scripts/oeuvre_nouvelle/nouvelle.py (pièces), scripts/images.py (éclat, sceaux de l'acte
// VI) ; noms : kubejs/assets/argo/lang/.
// Sceaux de l'acte VI (docs/etudes/oeuvre.md, « Les sceaux de l'acte VI ») : pas de clé à l'acte VI ; trois sceaux différents,
// rendus à leurs quêtes, sont exigés par la quête de l'Œuvre. Domaines dont le sceau a une source : ARGO_SCEAUX_ACTE6, copie de
// ARGO_OEUVRE_SCEAUX (server_scripts/oeuvre.js), contrôlée par scripts/quetes.py verifier.
const ArgoOeuvreSon = Java.loadClass('net.minecraft.world.level.block.SoundType')
// Pièces animées, dans l'ordre de leur custom_model_data (scripts/oeuvre.py, ORDRE_PIECES)
const ARGO_OEUVRE_MODELES = ['anneau_1', 'anneau_2', 'anneau_3', 'nef', 'couronne']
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
