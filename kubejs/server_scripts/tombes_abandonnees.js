// Tombes abandonnées de Corail Tombstone (structure de la surface et de l'océan ; signalé par l'hôte le 2026-12-06 : armures et
// armes en netherite trouvées dedans à l'acte I). Touchée, la tombe donne 3 à 5 objets directement dans l'inventaire (table du
// mod, config/tombstone/loottables/tombstone-pool-abandoned_grave.json) : ni coffre ni table de butin du jeu, le verrou des
// structures (recolte.js) ne les voyait pas. Son équipement enchanté était tiré parmi toutes les armes, armures et outils
// enchantables des mods (1 048 objets, dont 618 d'actes ultérieurs, jusqu'au jet suit d'Ad Astra) : `only_vanilla_for_equipment
// = true` (tombstone-common.toml) le ramène aux 59 objets vanilla. Ici, ce que la tombe vient de donner et qui appartient à un
// acte fermé (netherite : acte II ; masse : acte V ; liste de recolte_donnees.js) est scellé jusqu'à son acte (argoNettoyer,
// recolte.js), dans l'inventaire comme au sol quand il est plein. Le réceptacle de familier a son verrou (tombstone_allege.js).
// La photo de l'inventaire ne garde que des noms et des nombres : aucun objet joueur au-delà de l'événement.
const ARGO_TA_TOMBE = 'tombstone:abandoned_grave'
let argoTAOuvertes = []   // { nom, photo : « id×nombre » par case, t : tick de l'ouverture }
let argoTAErreur = false

const argoTAPhoto = joueur => {
  let inv = joueur.getInventory()
  let photo = []
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let p = inv.getItem(i)
    photo.push(p.isEmpty() ? '' : String(p.id) + '×' + p.getCount())
  }
  return photo
}

const argoTAErreurUne = err => {
  if (argoTAErreur) return
  argoTAErreur = true
  console.error('tombes : ' + err)
}

BlockEvents.rightClicked(event => {
  try {
    if (String(event.block.id) !== ARGO_TA_TOMBE) return
    let j = event.player
    if (!j || j instanceof ARGO_FAUX_JOUEUR) return
    argoTAOuvertes.push({ nom: String(j.username), photo: argoTAPhoto(j), t: event.server.tickCount })
  } catch (err) {
    argoTAErreurUne(err)
  }
})

// Tick suivant : la tombe a donné ses objets pendant l'ouverture
const argoTASceller = (s, o) => {
  let j = s.getPlayerList().getPlayerByName(o.nom)
  if (!j) return
  let inv = j.getInventory()
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let p = inv.getItem(i)
    if (p.isEmpty() || (o.photo[i] || '') === String(p.id) + '×' + p.getCount()) continue
    let id = String(p.id)
    let r = argoNettoyer(p, s, true)
    if (r) {
      inv.setItem(i, r)
      console.info('tombes : ' + id + ' de la tombe scellé pour ' + o.nom)
    }
  }
  // Inventaire plein : le mod pose le reste au sol, près du joueur
  j.level.getEntitiesOfClass(ARGO_OBJET_SOL, j.getBoundingBox().inflate(3)).forEach(e => {
    if (e.getAge() > 5) return
    let id = String(e.getItem().id)
    let r = argoNettoyer(e.getItem(), s, true)
    if (r) {
      e.setItem(r)
      console.info('tombes : ' + id + ' de la tombe scellé au sol pour ' + o.nom)
    }
  })
}

ServerEvents.tick(event => {
  if (argoTAOuvertes.length === 0) return
  let s = event.server
  let restantes = []
  argoTAOuvertes.forEach(o => {
    if (s.tickCount <= o.t) {
      restantes.push(o)
      return
    }
    try {
      argoTASceller(s, o)
    } catch (err) {
      argoTAErreurUne(err)
    }
  })
  argoTAOuvertes = restantes
})
