// Boss d'Eternal Starlight renforcés pour l'acte IV (tour 85, docs/etudes/acte4.md) : leurs chiffres d'origine (175 à 200 de
// vie, coups de 3 à 20) sont faits pour un joueur en netherite ; dans ce pack, l'acte IV frappe jusqu'à 58 par seconde
// (plafond des armes) avec 27 à 30 points d'armure. Étalon (dragons, tours 79-80) : le Warden de l'acte I, 109 s seul au
// plafond de son acte, coups de 60 (31,6 après la meilleure armure de l'acte I). Leurs mécaniques comptent dans le temps de
// combat : le Golem n'est touché que pendant ses charges (environ un tiers du temps), la Monstrosity voit chaque coup
// plafonné à 3 tant qu'elle ne brûle pas.
// Une fois pour toutes (drapeau dans ses données), à son entrée dans le monde, le boss reçoit une vie de base multipliée
// (ARGO_BS_VIE) et revient à sa vie pleine : boss_joueurs.js ajoute ensuite 100 % de cette base par joueur présent. Chacun de
// ses coups, projectiles compris, compte ARGO_BS_DEGATS fois. VALEURS CALCULÉES, NON ÉPROUVÉES AU BANC (2026-12-07) : à
// régler sur les retours de l'hôte et un essai. Retour de l'hôte du 2026-12-08 (tour 86) sur le Gantelet du Nether : son
// invincibilité presque constante a rendu le combat interminable ; les boss à phases d'invulnérabilité ou de dégâts plafonnés
// visent donc un combat plus court (~70 s seul) : Golem x4 au lieu de x6, Monstrosity x7 au lieu de x10.
// Coups x6 (2026-12-08, tour 90) : leurs attaques ont des dégâts fixés dans leur code (écrasement du golem 4, poison de la
// Lunar Monstrosity 3, Gatekeeper selon son arme), trop faibles pour la règle de l'hôte ; le haut est borné par
// boss_coups.js (plein coup de l'acte, réserve contre les rafales et poisons continus).
const ARGO_BS_BOSS = {
  'eternal_starlight:the_gatekeeper': { vie: 9, degats: 6 },     // 175 -> 1 575 (boss d'entrée, duel)
  'eternal_starlight:starlight_golem': { vie: 4, degats: 6 },    // 200 -> 800, vulnérable un tiers du temps
  'eternal_starlight:lunar_monstrosity': { vie: 7, degats: 6 },  // 200 -> 1 400, plafond de 3 hors du feu
  'eternal_starlight:permafrost': { vie: 6, degats: 6 }          // 120 -> 720 (mini-boss)
}
const ARGO_BS_DRAPEAU = 'argo_boss_starlight'
const ArgoBSAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const argoBSEntres = []
let argoBSErreur = false

const argoBSErreurUne = (ou, err) => {
  if (argoBSErreur) return
  argoBSErreur = true
  console.error('boss de Starlight (' + ou + ') : ' + err)
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    if (event.getLevel().isClientSide()) return
    let e = event.getEntity()
    if (ARGO_BS_BOSS[String(e.type)]) argoBSEntres.push(e)
  } catch (err) {
    argoBSErreurUne('entrée', err)
  }
})

// Au tick suivant l'entrée : attributs prêts, vie pleine après le changement de base
ServerEvents.tick(event => {
  while (argoBSEntres.length > 0) {
    let e = argoBSEntres.pop()
    try {
      if (e.isRemoved() || e.persistentData.getBoolean(ARGO_BS_DRAPEAU)) continue
      let regle = ARGO_BS_BOSS[String(e.type)]
      let vie = e.getAttribute(ArgoBSAttributs.MAX_HEALTH)
      vie.setBaseValue(vie.getBaseValue() * regle.vie)
      e.persistentData.putBoolean(ARGO_BS_DRAPEAU, true)
      e.setHealth(e.getMaxHealth())
    } catch (err) {
      argoBSErreurUne('vie', err)
    }
  }
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let auteur = argoBossAuteur(event.getSource())   // boss_joueurs.js (getEntity introuvable pour Rhino sur une explosion)
    if (!auteur) return
    let regle = ARGO_BS_BOSS[String(auteur.type)]
    if (!regle) return
    event.setAmount(event.getAmount() * regle.degats)
  } catch (err) {
    argoBSErreurUne('coups', err)
  }
})
