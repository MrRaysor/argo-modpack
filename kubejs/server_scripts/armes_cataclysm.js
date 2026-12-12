// Armes à distance spéciales de Cataclysm relevées (décision de l'hôte du 2026-12-10, tour 120 ; mesures en tir réel :
// scripts/essais_banc/zz_essai_armes_cataclysm.js). Réglages de config/cataclysm-common.toml : Wrath of the Desert 19 par coup
// (~55 par seconde sur une cible), missiles de Wither Assault 87 (~30), Laser Gatling 6.
// Ici, ce que la config ne règle pas :
// 1. Laser Gatling : dix rayons par seconde, chacun un projectile qui touche une fois ; l'invulnérabilité de coup de la cible
//    n'en laissait porter qu'un sur cinq à dix (14,8 par seconde). Un rayon tiré par un joueur la traverse (remise à zéro juste
//    avant le coup) : ~52 par seconde. Les lasers du Harbinger (même type de dégâts, tirés par le boss) restent comme avant.
// 2. Void Assault : ses runes jaillissent en cercle à 2,5 blocs de l'impact et manquent une cible fine ; sur une cible, l'impact
//    (8, fixé dans le code), l'explosion et le flétrissement faisaient ~32 par tir (6 par seconde). Sa recharge est celle de
//    l'obus de Wither Assault (Cataclysm 3.33 lit howitzer_cooldown de wither_assault_shoulder_weapon, 100 ticks ; celui de
//    void_assault_shoulder_weapon n'est pas lu) : ramenée ici à 60 ticks, à chaque obus tiré par un joueur. Dégâts de son obus
//    (impact, explosion) x5 et de ses runes x4,4 ; obus et fumée d'un joueur traversent l'invulnérabilité de coup, qui bloquait
//    sinon la moitié du tout. Les runes la gardent : la traverser, sur un géant, en faisait porter des dizaines par tir.
//    Banc (essai-armes-13) : 34,6 par seconde sur une cible fine, 48,1 sur un géant (runes comprises), sous le plafond de l'acte V ;
//    l'obus de Wither Assault, dont la fumée traverse aussi, fait 24,8 (18,5 sur un géant), ses missiles ~30.
//    Le filet des joueurs rogne la salve d'un tir (impact et explosion dans le même tick) : la recharge plus courte y pourvoit.
// Ni le tireur, ni les autres joueurs, ni leurs alliés (argoDAAllie, dragons_allies.js) : leurs dégâts restent ceux de Cataclysm
// (au banc, l'explosion x4,4 a tué le joueur qui tirait sur une cible à 6 blocs).
// Le filet des joueurs (plafond_joueurs.js : 1,5 fois le plafond de l'acte par seconde) borne toujours le tout.
const ArgoCATAPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
// Actes V et VI par difficulté d'obtention (2026-12-11, docs/etudes/armes-actes-5-6.md) : Void Assault facile (Void Core d'un
// Ender Golem ordinaire), haut de la tranche facile à distance de l'acte V (57,4 à 61,6 sur un géant) : x1,281 a donné 64,9
// au banc (essai-armes du 2026-12-11), effet non linéaire ; x1,19 sur les deux : 62,6 (cible fine 49,3 aux deux essais, l'obus
// y plafonne) ; runes seules ramenées à 4,9 : 57,2 sur un géant, 41,5 sur une cible fine (banc, troisième essai).
// 2026-12-12 (docs/etudes/armes-actes-1-4.md) : Void Assault difficile (Wither Assault : witherite du Harbinger), tranche
// 62,3 à 66,5 : obus x6,25 et runes x5,5 donnaient 58,2 sur un géant, obus x7,2 encore 57,7 (rogné) ; recharge 60 -> 52 :
// 63,2 sur un géant, 46,1 sur une cible fine (banc). Wither Assault (missiles 154, Laser 6,4, Wrath 20 : cataclysm-common.toml).
// 2026-12-12 (coups_invulnerabilite.js) : ce rognage venait du filet des joueurs, vidé par les runes bloquées par l'invulnérabilité
// de coup ; sans lui, 83 sur un géant et 54,9 sur une cible fine (au-dessus du plafond de l'acte V) : recharge rendue à 60, obus
// x5,6 et runes x4,9 (banc plus bas, MESUREES d'armes_distance.py).
const ARGO_CATA_VIDE = { 'cataclysm:void_howitzer': 5.6, 'cataclysm:void_rune': 4.9 }
// Coups d'un joueur qui traversent l'invulnérabilité de coup (le multiplicateur reste à 1 hors de ARGO_CATA_VIDE)
const ARGO_CATA_TRAVERSE = { 'cataclysm:void_howitzer': true, 'cataclysm:wither_smoke_effect': true }
const ARGO_CATA_VIDE_RECHARGE = 60
let argoCATAVideObjet = null
let argoCATAErreur = false

NativeEvents.onEvent(ArgoCATAPriorite.HIGHEST, Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let source = event.getSource()
    let cause = null
    let directe = null
    try { cause = source.actual } catch (err) { cause = null }
    if (!cause || !cause.isPlayer()) return
    let cible = event.getEntity()
    if (cible.isPlayer() || (typeof argoDAAllie === 'function' && argoDAAllie(cible))) return
    if (String(source.getType()) === 'cataclysm.laser') {
      cible.invulnerableTime = 0
      return
    }
    try { directe = source.immediate } catch (err) { directe = null }
    if (!directe) return
    let genre = String(directe.type)
    if (ARGO_CATA_TRAVERSE[genre] === true) cible.invulnerableTime = 0
    let x = ARGO_CATA_VIDE[genre]
    if (x !== undefined) event.setAmount(Number(event.getAmount()) * x)
  } catch (err) {
    if (!argoCATAErreur) {
      argoCATAErreur = true
      console.error('armes de Cataclysm : ' + err)
    }
  }
})

// Recharge de Void Assault : l'obus tiré par un joueur entre dans le monde juste après la recharge posée par Cataclysm, qu'elle
// remplace (ItemCooldowns.addCooldown, envoyée au client)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    let e = event.getEntity()
    if (String(e.type) !== 'cataclysm:void_howitzer' || event.getLevel().isClientSide()) return
    let tireur = e.getOwner()
    if (!tireur || !tireur.isPlayer()) return
    if (!argoCATAVideObjet) argoCATAVideObjet = Item.of('cataclysm:void_assault_shoulder_weapon').getItem()
    tireur.getCooldowns().addCooldown(argoCATAVideObjet, ARGO_CATA_VIDE_RECHARGE)
  } catch (err) {
    if (!argoCATAErreur) {
      argoCATAErreur = true
      console.error('armes de Cataclysm (recharge) : ' + err)
    }
  }
})
