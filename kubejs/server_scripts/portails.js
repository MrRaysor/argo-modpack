// Portails de Gateways to Eternity (demande de l'hôte, 2026-12-05 ; source et réglages : portails/portails.toml, scripts/portails.py).
// 1. Plus de joueurs, plus de vie : chaque joueur présent après le premier donne 50 % de vie en plus aux monstres du portail.
// 0. Niveau de L2Hostility fixé par le portail (2026-12-12, banc : jamais appliqué jusque-là) : le réglage par portail de L2Hostility
//    (l2hostility_config/entity/portails.json, GatewayCondition) n'agit que sur une créature pas encore initialisée, or L2Hostility l'a
//    déjà initialisée à son entrée dans le monde (niveau de la zone : 0 à 7 au banc pour un portail de l'acte IV, 24 prévus). Juste
//    avant lui (priorité la plus haute), ses modificateurs sont retirés et la créature remise à neuf : son niveau de portail s'applique.
//    Étiquette argo_portail_vague : ses coups passent par le filet des élites (boss_coups.js), au plus ~1/6 de la vie du joueur type.
// 2. Portails sans fin : vagues comptées, record de l'équipe retenu (donnée du serveur « argo_portail_record_… ») et annoncé ; la quête du portail s'obtient à
//    la dixième vague (succès argo:portail/<id>, donné aux joueurs présents).
const ArgoPoRegistre = Java.loadClass('dev.shadowsoffire.gateways.gate.GatewayRegistry').INSTANCE
const ArgoPoSansFin = Java.loadClass('dev.shadowsoffire.gateways.gate.endless.EndlessGateway')
const ArgoPoAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoPoModif = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const ArgoPoOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const ARGO_PO_MODIF = Java.loadClass('net.minecraft.resources.ResourceLocation').fromNamespaceAndPath('argo', 'joueurs_portail')
const ARGO_PO_PORTEE = 48
const ARGO_PO_VIE = 0.5
const ARGO_PO_SUCCES = 10
const argoPoEvenement = (nom, suite) => NativeEvents.onEvent(Java.loadClass('dev.shadowsoffire.gateways.event.GateEvent$' + nom), event => {
  try {
    suite(event, event.getEntity())
  } catch (err) {
    console.error('portails (' + nom + ') : ' + err)
  }
})

const argoPoPresents = porte => {
  let presents = []
  let dim = String(porte.level.dimension)
  porte.server.players.forEach(p => {
    if (String(p.level.dimension) === dim && p.isAlive() && !p.isSpectator() && p.distanceToSqr(porte.x, porte.y, porte.z) <= ARGO_PO_PORTEE * ARGO_PO_PORTEE) presents.push(p)
  })
  return presents
}
const argoPoNom = porte => String(ArgoPoRegistre.getKey(porte.getGateway()))

const ArgoPoMiscs = Java.loadClass('dev.xkmc.l2hostility.init.registrate.LHMiscs')
const ArgoPoL2H = Java.loadClass('dev.xkmc.l2hostility.init.L2Hostility')
const ArgoPoDonnees = Java.loadClass('dev.xkmc.l2hostility.compat.gateway.WaveData')
const ArgoPoVagueId = Java.loadClass('dev.xkmc.l2hostility.compat.gateway.WaveId')
const ArgoPoZone = Java.loadClass('dev.xkmc.l2hostility.content.capability.chunk.ChunkDifficulty')
const ArgoPoTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoPoId = Java.loadClass('net.minecraft.resources.ResourceLocation')
let argoPoVagues = {}   // portail|vague -> données de vague de L2Hostility (compte des réglages à nombre borné : champion)
let argoPoVaguesN = 0
// Ce que fait GatewayToEternityCompat.onSpawn de L2Hostility, sans sa condition « pas encore initialisée »
NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').HIGHEST, Java.loadClass('dev.shadowsoffire.gateways.event.GateEvent$WaveEntitySpawned'), event => {
  try {
    let porte = event.getEntity()
    let monstre = event.getWaveEntity()
    // Filet des élites pour toute créature de vague (boss_coups.js)
    monstre.addTag('argo_portail_vague')
    let id = ArgoPoRegistre.getKey(porte.getGateway())
    if (!id) return
    let cle = String(porte.uuid) + '|' + porte.getWave()
    if (!argoPoVagues[cle]) {
      if (++argoPoVaguesN > 200) { argoPoVagues = {}; argoPoVaguesN = 1 }
      argoPoVagues[cle] = new ArgoPoDonnees(new ArgoPoVagueId(id, porte.getWave()))
    }
    let type = ArgoPoTypes.get(ArgoPoId.parse(String(monstre.type)))
    let config = ArgoPoL2H.ENTITY.getMerged().get(type, id, ArgoPoDonnees, argoPoVagues[cle])
    if (!config) return
    let zone = ArgoPoZone.at(monstre.level, monstre.blockPosition())
    if (!zone.isPresent()) return
    let cap = ArgoPoMiscs.MOB.type().getOrCreate(monstre)
    if (cap.isInitialized()) {
      if (typeof argoBLRetirer === 'function') argoBLRetirer(monstre)
      cap.deinit()
    }
    cap.setConfigCache(config)
    cap.init(monstre.level, monstre, zone.get())
    monstre.health = monstre.maxHealth
  } catch (err) {
    console.error('portails (niveau L2Hostility) : ' + err)
  }
})

argoPoEvenement('WaveEntitySpawned', (event, porte) => {
  let n = argoPoPresents(porte).length
  if (n < 2) return
  let monstre = event.getWaveEntity()
  let vie = monstre.getAttribute(ArgoPoAttributs.MAX_HEALTH)
  if (!vie || monstre.persistentData.getBoolean('argo_portail')) return
  monstre.persistentData.putBoolean('argo_portail', true)
  vie.addPermanentModifier(new ArgoPoModif(ARGO_PO_MODIF, (n - 1) * ARGO_PO_VIE, ArgoPoOperation.ADD_MULTIPLIED_TOTAL))
  monstre.health = monstre.maxHealth
})

argoPoEvenement('WaveEnd', (event, porte) => {
  if (!(porte.getGateway() instanceof ArgoPoSansFin)) return
  let vagues = porte.persistentData.getInt('argo_vagues') + 1
  porte.persistentData.putInt('argo_vagues', vagues)
  if (vagues !== ARGO_PO_SUCCES) return
  let nom = argoPoNom(porte)
  if (nom.indexOf('argo:portail/') === 0) argoPoPresents(porte).forEach(p => porte.server.runCommandSilent('advancement grant ' + p.username + ' only ' + nom))
})

argoPoEvenement('Failed', (event, porte) => {
  if (!(porte.getGateway() instanceof ArgoPoSansFin)) return
  let vagues = porte.persistentData.getInt('argo_vagues')
  if (vagues < 1) return
  let nom = argoPoNom(porte)
  let cle = 'argo_portail_record_' + nom
  let record = porte.server.persistentData.getInt(cle)
  let equipe = argoPoPresents(porte).map(p => p.username).join(', ')
  if (vagues > record) porte.server.persistentData.putInt(cle, vagues)
  porte.server.tell(Text.gold('').append(Text.yellow(Text.translate(nom.replace(':', '.')))).append(Text.gold(' : ' + vagues + ' vague' + (vagues > 1 ? 's' : '')
    + (vagues > record ? ', nouveau record' + (equipe ? ' (' + equipe + ')' : '') + ' !' : ', record à battre : ' + record + '.'))))
})
