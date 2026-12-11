// Enchantements de contrôle de Redomesticate neutralisés contre les boss (décision de l'hôte du 2026-12-10, tour 118 ; revue de
// la défense des compagnons, banc zz_essai_compagnons_boss.js sur Ignis). Le mod n'exclut aucun boss : Bubbling l'enfermait
// dès la première morsure (6,5 s, soulevé de 10 blocs, à refaire à chaque morsure), Warping Bite le téléportait 19 morsures
// sur 20 (jusqu'à 11 blocs), Frost Fang le gelait tout entier, Magnetic l'attirait vers l'animal, Intimidation lui ordonnait de
// fuir toutes les 3,5 s, Psychic Wall dressait un mur qui arrêtait ses flèches et lui barrait le passage.
// Règle : ces six enchantements dorment sur tout animal à moins de 64 blocs d'un boss (argoEstBoss, et les boss spéciaux de
// soins_combat.js : Warden, dragons sauvages) ; ils lui reviennent au-delà de 80 blocs. Mis de côté dans les données de
// l'animal (persistentData « argo_rd_sommeil »), ils survivent à un arrêt du serveur. Les murs psychiques déjà dressés à moins
// de 64 blocs d'un boss tombent ; un boss pris dans une bulle en sort. Gardées : les défenses propres à l'animal (Deflection,
// Immunity Frame, Health Boost, Total Recall, Health Siphon, Blazing Protection), et ses soins (bornés en combat de boss,
// defenses_boss.js).
// Ronde d'une seconde autour des joueurs (96 blocs) : coût borné, aucun gestionnaire au tick de chaque créature.
// Essai : scripts/essais_banc/zz_essai_redomesticate_boss.js.
const ArgoRDTameable = Platform.isLoaded('redomesticate') ? Java.loadClass('com.evandev.redomesticate.util.TameableUtils') : null
const ArgoRDVivant = Java.loadClass('net.minecraft.world.entity.LivingEntity')
const ArgoRDEnchs = Java.loadClass('net.minecraft.world.item.enchantment.ItemEnchantments')
const ArgoRDEnchsMod = Java.loadClass('net.minecraft.world.item.enchantment.ItemEnchantments$Mutable')
const ArgoRDCles = Java.loadClass('net.minecraft.core.registries.Registries')
const ArgoRDCle = Java.loadClass('net.minecraft.resources.ResourceKey')
const ArgoRDId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoRDMur = ArgoRDTameable ? Java.loadClass('com.evandev.redomesticate.content.entity.PsychicWallEntity') : null
const ARGO_RD_CONTROLE = {
  'redomesticate:bubbling': true,
  'redomesticate:warping_bite': true,
  'redomesticate:frost_fang': true,
  'redomesticate:magnetic': true,
  'redomesticate:intimidation': true,
  'redomesticate:psychic_wall': true
}
const ARGO_RD = { pas: 20, ronde: 96, sommeil: 64, reveil: 80, marque: 'argo_rd_sommeil' }
let argoRDErreurs = {}

const argoRDErreur = (ou, err) => {
  if (argoRDErreurs[ou]) return
  argoRDErreurs[ou] = true
  console.error('redomesticate et boss (' + ou + ') : ' + err)
}

const argoRDBoss = e => {
  try {
    return (typeof argoEstBoss === 'function' && argoEstBoss(e)) || (typeof argoSCEstSpecial === 'function' && argoSCEstSpecial(e))
  } catch (err) {
    return false
  }
}

// Enchantements d'un animal : { id: niveau }
const argoRDLire = e => {
  let r = {}
  // Sans données du mod (chien de Doggy Talents tout juste créé, banc du 2026-12-11) : aucune liste, pas d'enchantement
  let liste = ArgoRDTameable.getEnchants(e)
  if (!liste) return r
  liste.entrySet().forEach(x => { r[String(x.getKey())] = Number(x.getValue()) })
  return r
}

// Pose la liste complète des enchantements d'un animal (addEnchant remplace la liste du mod)
const argoRDPoser = (e, liste) => {
  let reg = e.server.registryAccess().registryOrThrow(ArgoRDCles.ENCHANTMENT)
  let m = new ArgoRDEnchsMod(ArgoRDEnchs.EMPTY)
  // getHolder est ambigu pour Rhino (clé ou identifiant) : getHolderOrThrow, enchantement par enchantement
  Object.keys(liste).forEach(id => {
    try {
      m.set(reg.getHolderOrThrow(ArgoRDCle.create(ArgoRDCles.ENCHANTMENT, ArgoRDId.parse(id))), liste[id])
    } catch (err) {
      argoRDErreur('enchantement ' + id, err)
    }
  })
  ArgoRDTameable.addEnchant(e, m.toImmutable())
}

const argoRDEndormir = e => {
  let tous = argoRDLire(e)
  let garde = {}
  let dort = {}
  Object.keys(tous).forEach(id => { if (ARGO_RD_CONTROLE[id]) dort[id] = tous[id]; else garde[id] = tous[id] })
  if (Object.keys(dort).length === 0) return
  // Déjà en sommeil (enchantements ajoutés depuis) : la réserve s'additionne
  let avant = String(e.persistentData.getString(ARGO_RD.marque) || '')
  if (avant) {
    try {
      let a = JSON.parse(avant)
      Object.keys(a).forEach(id => { if (dort[id] === undefined) dort[id] = a[id] })
    } catch (err) { /* réserve illisible : remplacée */ }
  }
  e.persistentData.putString(ARGO_RD.marque, JSON.stringify(dort))
  argoRDPoser(e, garde)
}

const argoRDReveiller = e => {
  let txt = String(e.persistentData.getString(ARGO_RD.marque) || '')
  if (!txt) return
  let dort = {}
  try { dort = JSON.parse(txt) } catch (err) { dort = {} }
  let tous = argoRDLire(e)
  Object.keys(dort).forEach(id => { if (tous[id] === undefined) tous[id] = dort[id] })
  argoRDPoser(e, tous)
  e.persistentData.remove(ARGO_RD.marque)
}

const argoRDProche = (e, boss, rayon) => boss.some(b => String(b.level.dimension) === String(e.level.dimension)
  && b.distanceToSqr(e) < rayon * rayon)

ServerEvents.tick(event => {
  if (!ArgoRDTameable || event.server.tickCount % ARGO_RD.pas !== 7) return
  try {
    let vus = {}
    event.server.players.forEach(p => {
      let boss = []
      let animaux = []
      let murs = []
      p.level.getEntitiesOfClass(ArgoRDVivant, p.boundingBox.inflate(ARGO_RD.ronde)).forEach(e => {
        if (e.isPlayer() || vus[e.getId()]) return
        vus[e.getId()] = true
        if (argoRDBoss(e)) boss.push(e)
        else if (ArgoRDTameable.isTamed(e)) animaux.push(e)
      })
      if (boss.length) {
        boss.forEach(b => b.level.getEntitiesOfClass(ArgoRDMur, b.boundingBox.inflate(ARGO_RD.sommeil)).forEach(x => murs.push(x)))
        murs.forEach(x => { if (!x.isRemoved()) x.discard() })
        boss.forEach(b => {
          let v = b.getVehicle()
          if (v && String(v.type) === 'redomesticate:giant_bubble') {
            b.stopRiding()
            v.discard()
          }
        })
      }
      animaux.forEach(e => {
        try {
          if (argoRDProche(e, boss, ARGO_RD.sommeil)) argoRDEndormir(e)
          else if (!argoRDProche(e, boss, ARGO_RD.reveil) && e.persistentData.contains(ARGO_RD.marque)) argoRDReveiller(e)
        } catch (err) {
          argoRDErreur('animal ' + e.type, err)
        }
      })
    })
  } catch (err) {
    argoRDErreur('ronde', err)
  }
})
