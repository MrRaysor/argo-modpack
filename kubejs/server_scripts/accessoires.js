// Accessoires d'Artifacts (ajoutés le 2026-12-03, choix de l'hôte). Force : config/artifacts/items.toml. Acte de chacun :
// progression/etapes.json (matières d'acte), d'où butin_donnees.js ; butin.js les retire des coffres et des créatures tant
// que leur acte est fermé (docs/etudes/verrous.md). Restent deux cas :
// 1. Une mimique donne toujours un accessoire : d'un acte encore fermé, il devient un accessoire d'un acte ouvert, tiré au sort
//    (sinon, une mimique vaincue ne donnerait rien une fois sur quatre). Fichier lu avant butin.js (ordre alphabétique).
// 2. Foudre appelée par un joueur (pendentif électrique d'Artifacts, sceptres de Cyclic...) dans un chunk revendiqué ou à
//    quatre blocs : sans feu ni dégâts, car elle brûlerait la base et changerait les villageois en sorcières.
const ARGO_ACC_EXCLUS = ['artifacts:mimic_spawn_egg', 'artifacts:eternal_steak', 'artifacts:everlasting_beef']
let argoAccListe = null

// Accessoires d'un acte ouvert (liste des objets du mod lue une fois)
const argoAccOuverts = () => {
  if (!argoAccListe) {
    argoAccListe = []
    Item.getTypeList().forEach(id => {
      id = String(id)
      if (id.indexOf('artifacts:') === 0 && ARGO_ACC_EXCLUS.indexOf(id) < 0) argoAccListe.push(id)
    })
  }
  return argoAccListe.filter(id => (ARGO_MATIERES_ACTE[id] || 0) <= ARGO_ACTE_OUVERT)
}

LootJS.modifiers(event => {
  event.addTableModifier('artifacts:entities/mimic').customAction((contexte, butin) => {
    butin.modifyItems(pile => {
      if ((ARGO_MATIERES_ACTE[String(pile.id)] || 0) <= ARGO_ACTE_OUVERT) return pile
      let ouverts = argoAccOuverts()
      return Item.of(ouverts[Math.floor(Math.random() * ouverts.length)])
    })
  })
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  let foudre = event.getEntity()
  if (String(foudre.type) !== 'minecraft:lightning_bolt') return
  try {
    if (event.getLevel().isClientSide() || !foudre.getCause()) return
    if (argoDistRevendique(event.getLevel(), foudre.x, foudre.y, foudre.z)) foudre.setVisualOnly(true)
  } catch (err) {
    console.error('accessoires (foudre) : ' + err)
  }
})
