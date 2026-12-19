// Tir parfait en maintenant le clic droit (demande de l'hôte, 2026-12-07), pendant d'attaque.js pour les arcs. Tant que le bouton
// d'utilisation reste enfoncé avec un arc en main (BowItem : arcs du jeu, de DivineRPG, de Mystical Agriculture, de Mekanism, d'Ice
// and Fire), la flèche part dès que l'arc est entièrement bandé, par le même chemin que le relâchement du bouton ; le jeu rebande
// aussitôt, le bouton étant toujours tenu. Charge lue comme le jeu la dessine (propriété « pull »), seuil abaissé pour les arcs plus
// rapides que leur dessin (ARGO_T_PLEINE, valeurs de scripts/armes_distance.py), flèche lâchée deux ticks après. Dégâts et cadence d'un tir à pleine charge, ceux que
// compte déjà l'échelle des armes à distance (docs/etudes/armes_distance.md) : aucune règle du jeu changée. Arbalètes exclues (le
// tir y demande un second clic). Arrêt après une minute sans bouger ni tourner la tête, comme pour la mêlée : pas de tir sans joueur.
const ARGO_T_ABSENT = 1200  // ticks sans geste
// 2026-12-17 (chantier D, banc avec fenêtre) : la propriété « pull » se dessine sur 20 ticks pour les arcs rapides de DivineRPG (Shadow
// Bow : un tir toutes les 21 ticks au lieu de 11) : seuil = charge pleine / 20 ; et lâchée au tick exact, 2 flèches sur 5 partaient sous
// la charge pleine (le serveur comptait un tick de moins) : un tick de marge, compté ici (le compteur du joueur peut être retenu).
// (Les arcs de Mystical Agriculture dessinent déjà leur tension : hors de la table.)
// 2026-12-18 (D3, banc avec fenêtre, lâchers relevés côté client) : chaque arc lâché à sa charge pleine plus la marge (arc du jeu 20 puis
// 21 ticks, Shadow Bow 10 puis 11, inferium 19 puis 20). Le critique se décide au serveur, sur ses propres ticks d'utilisation, comptés
// depuis la réception : le serveur intégré du banc tournait sous 20 TPS (0 critique sur 8 au Shadow Bow, avec un ou deux ticks de
// marge), rien n'est donc prouvé côté serveur. Deux ticks de marge pour l'écart d'un tick entre client et serveur à 20 TPS : un tir ne
// peut qu'être plus lent qu'au relâchement parfait, jamais plus fort.
const ARGO_T_MARGE = 2
const ARGO_T_PLEINE = { 'divinerpg:shadow_bow': 10, 'divinerpg:icicle_bow': 7, 'divinerpg:wildwood_bow': 10, 'divinerpg:skythern_bow': 10,
  'divinerpg:halite_bow': 10, 'divinerpg:twilight_bow': 4 }
// 2026-12-18 (chantiers E et F) : les arcs longs de Spartan Weaponry (et ceux de son extension Ice and Fire) dessinent leur charge par
// leur propre propriété, spartan_weaponry_unofficial:pull = ticks / 25 (LongbowItem.getNockProgress, drawTime 1,25 s), pas par
// minecraft:pull : sans elle, la charge retombait sur ticks / 20 et la flèche partait à 21 ticks, sous la vitesse pleine (1,25, atteinte
// à 24 ticks : (f² + 2f) / 3 avec f = ticks / 20) et sans critique. Seuil : 24 / 25 de leur dessin.
const ARGO_T_SPARTAN_SEUIL = 24 / 25
// Flèches spéciales (même liste que ARGO_DIST_SPECIALES d'armes_distance.js, à tenir ensemble) : armes_distance.js ramène leur pleine
// charge à 20 ticks quel que soit l'arc ; la table ci-dessus ne vaut qu'avec les autres flèches. 2026-12-18 (D3, banc avec fenêtre) : le
// Shadow Bow, en flèche d'ombre infinie, partait à 12 ticks, demi-charge pour le serveur (0 critique sur 8, 3 passages)
const ARGO_T_SPECIALES = ['divinerpg:', 'iceandfire:', 'spartan_weaponry_unofficial:explosive_arrow']
// Munition que l'arc va tirer : celle du joueur, sinon la flèche infinie de l'arc de DivineRPG (même règle que le serveur)
const argoTMunition = (j, pile) => {
  let m = j.getProjectile(pile)
  let id = m.isEmpty() ? '' : String(m.id)
  let infinie = null
  try { infinie = pile.getItem().infinityArrow } catch (err) { infinie = null }
  if (infinie) {
    let idInfinie = String(Item.of(infinie.get()).id)
    if (id === '' || id === idInfinie) return idInfinie
  }
  return id
}
let ArgoT = null            // classes du jeu, lues au premier tir
let argoTErreur = false
let argoTPresse = false     // bouton enfoncé au tick précédent
let argoTPose = ''          // dernier geste du joueur
let argoTGeste = 0

let argoTTicks = 0          // ticks de ce script
let argoTPlein = -1         // tick où l'arc a atteint son seuil, -1 sinon

const argoTClasses = () => ({
  Arc: Java.loadClass('net.minecraft.world.item.BowItem'),
  Proprietes: Java.loadClass('net.minecraft.client.renderer.item.ItemProperties'),
  Bander: Java.loadClass('net.minecraft.resources.ResourceLocation').withDefaultNamespace('pull'),
  BanderSpartan: Java.loadClass('net.minecraft.resources.ResourceLocation').fromNamespaceAndPath('spartan_weaponry_unofficial', 'pull')
})

// Charge de l'arc, de 0 à 1 (seuil compris), comme son modèle l'affiche : [charge, seuil de la charge pleine]
// Arc long de Spartan : 24/25 de son dessin avec toute flèche (plus lent que les 20 ticks d'une flèche spéciale) ; autres arcs : leur
// table, ou 20 ticks avec une flèche spéciale
const argoTCharge = (j, pile, speciale) => {
  let seuil = Math.min(1, ((speciale ? 0 : ARGO_T_PLEINE[String(pile.id)]) || 20) / 20)
  let f = ArgoT.Proprietes.getProperty(pile, ArgoT.Bander)
  if (f) return [Number(f.call(pile, j.level, j, 0)), seuil]
  f = ArgoT.Proprietes.getProperty(pile, ArgoT.BanderSpartan)
  if (f) return [Number(f.call(pile, j.level, j, 0)), ARGO_T_SPARTAN_SEUIL]
  return [j.getTicksUsingItem() / 20, seuil]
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
  let munition = argoTMunition(j, pile)
  let speciale = ARGO_T_SPECIALES.some(e => munition.indexOf(e) === 0)
  let lu = argoTCharge(j, pile, speciale)
  if (lu[0] < lu[1] - 1e-6) { argoTPlein = -1; return }
  if (argoTPlein < 0) argoTPlein = argoTTicks
  if (argoTTicks - argoTPlein < ARGO_T_MARGE) return
  argoTPlein = -1
  Client.gameMode.releaseUsingItem(j)
}

ClientEvents.tick(event => {
  argoTTicks++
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
