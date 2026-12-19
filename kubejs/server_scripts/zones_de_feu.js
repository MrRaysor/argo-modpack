// Zones de feu des joueurs (Block Factory's Bosses ; chantier D, 2026-12-18 ; docs/serveur-eteint.md). Le plastron Dragon Bones
// (armure de l'acte I) renvoie une fois sur dix une boule de feu (blazing_fire_ball, lanceur : le porteur) vers qui le frappe de plus
// de 3 blocs. À l'impact, le mod pose une zone de feu (fire_area : 1,5 par tick en feu, 130 ticks) ; sur un bloc, il y ajoute une
// explosion de rayon 2 dont la source est la zone (BlazingFireBallProjectileHitsBlockProcedure, lu dans le jar 2.1.2). Ni la zone ni
// l'explosion n'ont d'auteur : au banc, 25,8 bruts hors de tout filet (plafond des joueurs, règle de distance contre les boss), et le
// porteur touché par sa propre explosion.
// Ici : la zone née d'une boule de feu lancée par un joueur prend ce joueur pour auteur. Son explosion est rejouée sur une créature avec
// lui pour auteur : elle passe par les filets comme tout coup du joueur. Elle épargne les joueurs (porteur et alliés). Le feu de la zone
// reste un feu ordinaire (1,5 par coup, un coup sur dix ticks), dont on sort. Auteur déconnecté : explosion annulée.
// Zones des boss (boules de feu de l'Infernal Dragon et de ses gardiens) inchangées. Essai : scripts/essais_banc/zz_essai_zones_feu.js.
const ARGO_ZF_ZONE = 'block_factorys_bosses:fire_area'
const ARGO_ZF_BOULE = 'block_factorys_bosses:blazing_fire_ball'
const ARGO_ZF_CLE = 'argo_zone_auteur'
const ArgoZFSource = Java.loadClass('net.minecraft.world.damagesource.DamageSource')
const ArgoZFUUID = Java.loadClass('java.util.UUID')
const ArgoZFPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
let argoZFRelance = false

// Native : EntityEvents.spawned de KubeJS ignore certaines entités (mutants.js)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'), event => {
  try {
    let zone = event.getEntity()
    if (String(zone.type) !== ARGO_ZF_ZONE || event.getLevel().isClientSide()) return
    if (zone.persistentData.contains(ARGO_ZF_CLE)) return
    // La boule existe encore quand le mod pose la zone (elle est retirée juste après), à moins d'un bloc et demi
    let auteur = null
    let d = 9
    event.getLevel().getEntities(zone, zone.getBoundingBox().inflate(2)).forEach(e => {
      if (String(e.type) !== ARGO_ZF_BOULE) return
      let lanceur = e.getOwner()
      if (!lanceur || !lanceur.isPlayer()) return
      let dd = Number(e.distanceToSqr(zone))
      if (dd < d) { d = dd; auteur = lanceur }
    })
    if (auteur) zone.persistentData.putString(ARGO_ZF_CLE, String(auteur.uuid))
  } catch (err) {
    console.error('zones de feu (pose) : ' + err)
  }
})

// Zone d'un joueur source directe du coup (explosion), sinon null. Le feu de la zone (inFire, sans source) reste un feu ordinaire,
// hors des règles comme le feu et la lave : rejoué au nom du joueur à chaque tick, il déclenchait 130 fois en 6 s ce que déclenche un
// coup du joueur (banc du 2026-12-18), quand l'invulnérabilité de coup n'en laisse porter qu'un sur dix
const argoZFZone = source => {
  let direct = source.immediate
  return direct && String(direct.type) === ARGO_ZF_ZONE && direct.persistentData.contains(ARGO_ZF_CLE) ? direct : null
}

// Avant tout autre réglage des dégâts : le coup rejoué passe ensuite par tous les filets
NativeEvents.onEvent(ArgoZFPriorite.HIGHEST, Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  if (argoZFRelance) return
  let annuler = false
  let relance = null
  let cible = null
  let montant = 0
  try {
    let source = event.getSource()
    cible = event.getEntity()
    let zone = argoZFZone(source)
    if (!zone) return
    montant = Number(event.getAmount())
    if (cible.isPlayer()) {
      annuler = true
    } else {
      annuler = true
      let auteur = cible.server.getPlayerList().getPlayer(ArgoZFUUID.fromString(String(zone.persistentData.getString(ARGO_ZF_CLE))))
      if (auteur && montant > 0) relance = new ArgoZFSource(source.typeHolder(), zone, auteur)
    }
  } catch (err) {
    console.error('zones de feu : ' + err)
  }
  if (annuler) event.setCanceled(true)
  if (relance) {
    argoZFRelance = true
    try {
      cible.attack(relance, montant)
    } catch (err) {
      console.error('zones de feu (coup rejoué) : ' + err)
    }
    argoZFRelance = false
  }
})
