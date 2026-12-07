// Tir parfait en maintenant le clic droit (demande de l'hôte, 2026-12-07), pendant d'attaque.js pour les arcs. Tant que le bouton
// d'utilisation reste enfoncé avec un arc en main (BowItem : arcs du jeu, de DivineRPG, de Mystical Agriculture, de Mekanism, d'Ice
// and Fire), la flèche part dès que l'arc est entièrement bandé, par le même chemin que le relâchement du bouton ; le jeu rebande
// aussitôt, le bouton étant toujours tenu. Charge pleine lue comme le jeu la dessine (propriété « pull » de chaque arc : 10 ticks
// pour un arc rapide de DivineRPG, 20 pour celui du jeu) ; à défaut, 20 ticks. Dégâts et cadence d'un tir à pleine charge, ceux que
// compte déjà l'échelle des armes à distance (docs/etudes/armes_distance.md) : aucune règle du jeu changée. Arbalètes exclues (le
// tir y demande un second clic). Arrêt après une minute sans bouger ni tourner la tête, comme pour la mêlée : pas de tir sans joueur.
const ARGO_T_ABSENT = 1200  // ticks sans geste
let ArgoT = null            // classes du jeu, lues au premier tir
let argoTErreur = false
let argoTPresse = false     // bouton enfoncé au tick précédent
let argoTPose = ''          // dernier geste du joueur
let argoTGeste = 0

const argoTClasses = () => ({
  Arc: Java.loadClass('net.minecraft.world.item.BowItem'),
  Proprietes: Java.loadClass('net.minecraft.client.renderer.item.ItemProperties'),
  Bander: Java.loadClass('net.minecraft.resources.ResourceLocation').withDefaultNamespace('pull')
})

// Charge de l'arc, de 0 à 1, comme son modèle l'affiche
const argoTCharge = (j, pile) => {
  let f = ArgoT.Proprietes.getProperty(pile, ArgoT.Bander)
  if (f) return Number(f.call(pile, j.level, j, 0))
  return j.getTicksUsingItem() / 20
}

const argoTSuivre = j => {
  let t = j.tickCount
  let pose = [Math.round(j.x * 4), Math.round(j.z * 4), Math.round(j.yaw), Math.round(j.pitch)].join(' ')
  if (pose !== argoTPose || !argoTPresse) argoTGeste = t
  argoTPose = pose
  argoTPresse = true
  if (!j.isUsingItem() || t - argoTGeste > ARGO_T_ABSENT) return
  let pile = j.getUseItem()
  if (!(pile.getItem() instanceof ArgoT.Arc)) return
  if (argoTCharge(j, pile) < 1) return
  Client.gameMode.releaseUsingItem(j)
}

ClientEvents.tick(event => {
  if (!Client.player || Client.screen || !Client.options.keyUse.isDown()) {
    argoTPresse = false
    return
  }
  try {
    if (!ArgoT) ArgoT = argoTClasses()
    argoTSuivre(Client.player)
  } catch (err) {
    if (!argoTErreur) console.error('tir : ' + err)
    argoTErreur = true
  }
})
