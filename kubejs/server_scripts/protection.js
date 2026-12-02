// Aucun bloc cassé par une créature dans les chunks de l'équipe (docs/cadrage.md). FTB Chunks coupe la casse des
// créatures dans un chunk revendiqué (EntityMobGriefingEvent de NeoForge) seulement pour les types de son tag
// « ftbchunks:entity_mob_griefing_blacklist », qui ne contient par défaut que l'enderman (lu dans son code, 2101.1.24).
// Le tag reçoit ici toutes les créatures hostiles (catégorie MONSTER : zombies et portes, ravageurs, Wither, dragon...)
// et les boss ; animaux et villageois restent hors du tag (cultures des villageois, moutons qui broutent), comme le
// piglin : la même règle décide s'il ramasse l'or qu'on lui lance (troc), et il ne casse rien.
// Les explosions ont leur propre protection (def_allow_explosions: false). Créatures qui lisent la règle mobGriefing
// sans cet événement : hors d'atteinte du tag (Ice and Fire : iceandfire.js et sa configuration).
const ArgoProtTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE

ServerEvents.tags('entity_type', event => {
  let hostiles = []
  ArgoProtTypes.forEach(type => {
    let id = String(ArgoProtTypes.getKey(type))
    if (String(type.getCategory().name()) === 'MONSTER' && id !== 'minecraft:piglin') hostiles.push(id)
  })
  event.add('ftbchunks:entity_mob_griefing_blacklist', hostiles.concat(['#c:bosses']))
  console.info('protection : ' + hostiles.length + ' types de créatures hostiles protégés dans les chunks de l\'équipe')
})
