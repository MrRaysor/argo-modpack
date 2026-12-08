// Coups des boss obligatoires (tour 90, règle de l'hôte du 2026-12-08 : « mal équipés, ils devraient perdre ; bien
// équipés, ils devraient survivre au moins 3/4 coups » ; boss spéciaux facultatifs comme le Warden ou les dragons, bien
// plus puissants, hors de cette règle ; docs/etudes/equilibrage.md). Joueur type de l'acte : meilleure armure, compétences
// de défense et de magie jusqu'au palier de l'acte, implants d'Oritech de l'acte (acte IV : 49 de vie, armure 49,5/16).
// Un coup brut de boss (avant armure, après les réglages du pack) ne dépasse pas ARGO_BC_COUP[acte ouvert] : le coup qui
// lui retire 28 % de sa vie (il survit à trois coups, pas au quatrième), par la formule d'armure du pack vérifiée au banc
// (part reçue = a / (a + armure + robustesse / 2), a = brut / 2 au-delà de 20 ; zz_essai_calibrage_boss.js). Rafales,
// rayons et poisons continus : réserve par boss et par joueur, un plein coup rechargé toutes les 1,5 s. Les multiplicateurs
// des boss (config de Cataclysm, boss_starlight.js) sont réglés pour que leurs grands coups atteignent ce plafond : un
// joueur mal équipé, qui encaisse davantage du même coup, perd.
const ARGO_BC_COUP = [0, 25, 29, 38, 47, 54, 60]
const ARGO_BC_RECHARGE = 30   // ticks pour un plein coup
const ARGO_BC_SPECIAUX = /^(minecraft:warden|iceandfire:(fire|ice|lightning)_dragon)$/
let argoBCSoldes = {}
let argoBCNombre = 0

const argoBCHorloge = niveau => {
  try {
    return Number(niveau.getLevelData().getGameTime())
  } catch (err) {
    return Number(niveau.gameTime)
  }
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let montant = event.getAmount()
    if (!(montant > 0)) return
    let joueur = event.getEntity()
    if (!joueur.isPlayer()) return
    let boss = typeof argoBossAuteur === 'function' ? argoBossAuteur(event.getSource()) : null
    if (!boss || boss.isPlayer() || typeof argoEstBoss !== 'function' || !argoEstBoss(boss)) return
    if (ARGO_BC_SPECIAUX.test(String(boss.type))) return
    let acte = typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1
    let coup = ARGO_BC_COUP[Math.max(1, Math.min(6, acte))]
    let t = argoBCHorloge(joueur.level)
    let cle = String(boss.uuid) + '|' + String(joueur.uuid)
    let f = argoBCSoldes[cle]
    if (!f || t < f.t) {
      if (!f) argoBCNombre++
      f = { t: t, solde: coup }
      argoBCSoldes[cle] = f
    } else {
      f.solde = Math.min(coup, f.solde + coup * (t - f.t) / ARGO_BC_RECHARGE)
      f.t = t
    }
    let permis = Math.max(0, Math.min(montant, f.solde))
    f.solde -= permis
    if (argoBCNombre > 200) {
      let garde = {}
      let n = 0
      Object.keys(argoBCSoldes).forEach(k => {
        if (t - argoBCSoldes[k].t < 2 * ARGO_BC_RECHARGE) {
          garde[k] = argoBCSoldes[k]
          n++
        }
      })
      argoBCSoldes = garde
      argoBCNombre = n
    }
    if (permis < montant) event.setAmount(permis)
  } catch (err) {
    console.error('boss_coups : ' + err)
  }
})
