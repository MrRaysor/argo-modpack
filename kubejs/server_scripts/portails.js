// Portails de Gateways to Eternity (demande de l'hôte, 2026-12-05 ; source et réglages : portails/portails.toml, scripts/portails.py).
// 1. Plus de joueurs, plus de vie : chaque joueur présent après le premier donne 50 % de vie en plus aux monstres du portail.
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
