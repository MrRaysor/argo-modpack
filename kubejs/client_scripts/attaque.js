// Attaque parfaite en maintenant le clic (demande de l'hôte, 2026-12-04). Tant que le bouton d'attaque reste enfoncé, un coup part
// dès que l'arme est entièrement chargée, par le même chemin qu'un vrai clic. Sur une même cible, jamais avant dix ticks : le jeu y
// ignore les coups donnés plus tôt (deux coups pleins par seconde au plus, règle comptée dans les plafonds d'armes de chaque acte).
// Frappés : les monstres, et l'espèce visée par le premier clic. Jamais un joueur, ni une créature qui a un maître, ni un monstre
// neutre qui n'attaque pas (piglins, endermen...) s'il n'a pas été visé lui-même. Un clic commencé sur un bloc continue de miner,
// sauf l'épée en main. Arrêt après une minute sans bouger ni tourner la tête : pas de ferme à monstres sans joueur.
const ARGO_A_REPOS = 10     // ticks entre deux coups pleins sur une même cible
const ARGO_A_ABSENT = 1200  // ticks sans geste
let ArgoA = null            // classes du jeu, lues à la première attaque
let argoAErreur = false

let argoAPresse = false     // bouton enfoncé au tick précédent
let argoAActif = false      // le clic a commencé pour frapper, pas pour miner
let argoAEspece = ''        // espèce visée par le premier clic
let argoACible = -1         // dernier coup donné : cible et tick
let argoACoup = 0
let argoAPose = ''          // dernier geste du joueur
let argoAGeste = 0

const argoAClasses = () => ({
  Touche: Java.loadClass('net.minecraft.client.KeyMapping'),
  Vivant: Java.loadClass('net.minecraft.world.entity.LivingEntity'),
  Joueur: Java.loadClass('net.minecraft.world.entity.player.Player'),
  Ennemi: Java.loadClass('net.minecraft.world.entity.monster.Enemy'),
  Neutre: Java.loadClass('net.minecraft.world.entity.NeutralMob'),
  Maitre: Java.loadClass('net.minecraft.world.entity.OwnableEntity'),
  Partie: Java.loadClass('net.neoforged.neoforge.entity.PartEntity')
})

const argoAFrappable = cible => {
  let espece = String(cible.type)
  if (!(cible instanceof ArgoA.Vivant) || !cible.isAlive() || cible instanceof ArgoA.Joueur) return false
  if (cible instanceof ArgoA.Maitre && cible.getOwnerUUID()) return false
  if (espece === argoAEspece) return true
  if (!(cible instanceof ArgoA.Ennemi)) return false
  return !(cible instanceof ArgoA.Neutre || espece === 'minecraft:piglin') || cible.isAggressive()
}

const argoASuivre = j => {
  let t = j.tickCount
  let vise = Client.crosshairPickEntity
  // Corps en plusieurs parties (dragons...) : la créature entière
  let cible = vise && vise instanceof ArgoA.Partie ? vise.getParent() : vise
  let pose = [Math.round(j.x * 4), Math.round(j.z * 4), Math.round(j.yaw), Math.round(j.pitch)].join(' ')
  if (pose !== argoAPose || !argoAPresse) argoAGeste = t
  argoAPose = pose
  if (!argoAPresse) {
    // Premier instant : le jeu vient de donner ce coup lui-même
    argoAPresse = true
    argoAEspece = cible ? String(cible.type) : ''
    argoACible = cible ? cible.getId() : -1
    argoACoup = t
    let sol = Client.hitResult && String(Client.hitResult.getType()) === 'BLOCK'
    argoAActif = !sol || j.mainHandItem.hasTag('minecraft:swords')
    return
  }
  if (!argoAActif || !cible || t - argoAGeste > ARGO_A_ABSENT || !argoAFrappable(cible)) return
  if (j.getAttackStrengthScale(0) < 1) return
  if (cible.invulnerableTime > ARGO_A_REPOS && (cible.getId() !== argoACible || t - argoACoup < ARGO_A_REPOS)) return
  ArgoA.Touche.click(Client.options.keyAttack.getKey())
  argoACible = cible.getId()
  argoACoup = t
}

ClientEvents.tick(event => {
  if (!Client.player || Client.screen || !Client.options.keyAttack.isDown()) {
    argoAPresse = false
    return
  }
  try {
    if (!ArgoA) ArgoA = argoAClasses()
    argoASuivre(Client.player)
  } catch (err) {
    if (!argoAErreur) console.error('attaque : ' + err)
    argoAErreur = true
  }
})
