// Mekanism Turrets (choisi par l'hôte le 2026-12-04, contre les hordes). Dégâts : config/mekanism_turrets-common.toml ; une tourelle
// vaut au plus un tiers d'un joueur de l'acte de ses circuits (armes : I 16, II 29, III 37, IV et V 58, VI 84 dégâts par seconde) :
// base 1 (acte I), avancée 3 (acte I), élite 13 (acte III), ultime 23 (acte IV), améliorations de vitesse comprises.
// Ici, ce que le mod ne sait pas régler : son laser blesse tout ce qu'il traverse, sa clôture tout ce qui la touche.
// - Boss : ni l'un ni l'autre (un boss se bat, il ne se pose pas au milieu d'une batterie de tourelles). Warden et dragons sauvages
//   d'Ice and Fire compris (2026-12-18, choix de l'agent après la limite des golems : un laser retirait 1,5 PV/s au Warden au banc).
// - Colons, villageois, golems, animaux apprivoisés, objets au sol, cadres et porte-armures : ni l'un ni l'autre.
// - Joueurs : le laser les traverse ; la clôture pique ceux qui la touchent, comme un cactus.
// - Clôture : 10 dégâts par demi-seconde pour deux barreaux de fer dès l'acte I ; plafonnée à la moitié des armes de l'acte ouvert.
const ArgoTourTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoTourId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoTourProprio = Java.loadClass('net.minecraft.world.entity.OwnableEntity')
const ARGO_TOUR_LASER = 'mekanism_turrets.laser'
const ARGO_TOUR_CLOTURE = 'mekanism_turrets.electric_fence'
const ARGO_TOUR_COLONS = ['minecolonies:citizen', 'minecolonies:visitor', 'minecolonies:mercenary']
const argoTourCibles = {}  // type -> blessable : monstres et bêtes ; les joueurs, golems, villageois et objets sont de catégorie MISC

const argoTourCible = entite => {
  let id = String(entite.type)
  if (!(id in argoTourCibles)) {
    let type = ArgoTourTypes.get(ArgoTourId.parse(id))
    argoTourCibles[id] = !!type && String(type.getCategory().name()) !== 'MISC' && ARGO_TOUR_COLONS.indexOf(id) < 0
  }
  return argoTourCibles[id]
}

const argoTourEpargne = (entite, arme) => {
  if (entite.isPlayer()) return arme === ARGO_TOUR_LASER
  return !argoTourCible(entite) || argoEstBoss(entite) || (entite instanceof ArgoTourProprio && !!entite.getOwnerUUID())
    || (typeof argoBASpecialSauvage === 'function' && argoBASpecialSauvage(entite))   // boss_allies.js
}

// Demandé pour chaque coup reçu par une entité, quelle qu'elle soit : la source est lue d'abord, rien d'autre pour les autres
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityInvulnerabilityCheckEvent'), event => {
  try {
    let arme = String(event.getSource().getType())
    if (arme !== ARGO_TOUR_LASER && arme !== ARGO_TOUR_CLOTURE) return
    if (argoTourEpargne(event.getEntity(), arme)) event.setInvulnerable(true)
  } catch (err) {
    console.error('tourelles (cible) : ' + err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    if (String(event.getSource().getType()) !== ARGO_TOUR_CLOTURE) return
    let acte = typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1
    let permis = ARGO_GOLEM_PLAFONDS[Math.max(1, Math.min(6, acte))] / 4
    if (event.getAmount() > permis) event.setAmount(permis)
  } catch (err) {
    console.error('tourelles (clôture) : ' + err)
  }
})
