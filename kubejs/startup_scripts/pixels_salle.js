// Blocs « pixel » de la salle des cartes (demande de l'hôte du 2026-12-10) : un bloc uni par couleur exacte des visages des
// skins des quatre joueurs (couche de base et chapeau, skins du 2026-12-10), 145 couleurs, aucune partagée entre deux visages.
// Sans recette ni autre source : l'hôte se les donne en créatif (le reste de la salle se bâtit en survie). Les identifiants
// argo:pixel_<rrggbb> sont ceux du schéma de la salle (Create) : ne pas les renommer. Un skin changé avant la construction
// change ses couleurs : refaire la liste.
// Textures : kubejs/assets/argo/textures/block/pixel/<rrggbb>.png (16 x 16, couleur unie exacte, opaques, vérifiées).
// KubeJS 2101 n'a plus textureAll : modèle par modelGenerator (comme oeuvre.js).
const ArgoPixelSon = Java.loadClass('net.minecraft.world.level.block.SoundType')
const ARGO_PIXELS = [
  '050000', '090000', '0dffef', '110505', '140a04', '160606', '170609', '18060b',
  '1a0a07', '1c0d08', '1f0805', '1f1009', '210a06', '210b06', '21130a', '22160a',
  '240e08', '240f08', '291818', '2b1a0a', '2d1609', '300f06', '330e12', '351205',
  '391708', '391709', '3d0c05', '3f1306', '44171b', '452217', '4c2618', '4d2a1d',
  '501c21', '502023', '502124', '522620', '56301f', '582525', '591816', '5d3420',
  '5e2718', '602c2c', '611f1e', '612d2c', '612e21', '622e2c', '623226', '623728',
  '632f2d', '633c2e', '64302e', '652d23', '653026', '653e28', '6b3c21', '6e352f',
  '6f3423', '714135', '72342f', '734635', '783d31', '7a4239', '7d3126', '82291e',
  '84372e', '862b2e', '88342a', '8a312d', '8c1628', '90352e', '905045', '905145',
  '943a2d', '99402b', '9b3631', 'a33632', 'a56550', 'a59a8c', 'aa343b', 'aa6d12',
  'ba919b', 'bd8526', 'be976c', 'c19a6e', 'c42c31', 'c59d70', 'c88160', 'c9a073',
  'cca375', 'cea476', 'd14600', 'd19c3b', 'd64800', 'd69e4a', 'd94900', 'da4900',
  'dab080', 'dc4a00', 'dd4a00', 'df4b00', 'dfb584', 'dfc0b2', 'e04b00', 'e0b584',
  'e0b684', 'e14b00', 'e14c00', 'e1b785', 'e24c00', 'e2b685', 'e2b785', 'e34c00',
  'e44d00', 'e4b44f', 'e4b987', 'e54d00', 'e64d00', 'e6ba88', 'e6d5cd', 'e7bb88',
  'e84e00', 'e94e00', 'e9bc89', 'eabd8a', 'ebbe8b', 'ec4f00', 'ecbf8b', 'ecc08c',
  'edc08c', 'eec18c', 'eec18d', 'ef5000', 'efc28d', 'efeff7', 'f0c28e', 'f1c38e',
  'f7cb63', 'f9d0ad', 'f9e0c5', 'f9f3dc', 'fc0107', 'fc0207', 'fdfdfd', 'ffeba5',
  'fffcfb',
]

StartupEvents.registry('block', event => {
  ARGO_PIXELS.forEach(hex => {
    event.create('argo:pixel_' + hex)
      .displayName('Pixel #' + hex.toUpperCase())
      .modelGenerator(m => {
        m.parent('minecraft:block/cube_all')
        m.texture('all', 'argo:block/pixel/' + hex)
      })
      .soundType(ArgoPixelSon.STONE)
      .hardness(1.8)
      .resistance(1.8)
      .requiresTool(true)
      .tagBlock('minecraft:mineable/pickaxe')
  })
})
