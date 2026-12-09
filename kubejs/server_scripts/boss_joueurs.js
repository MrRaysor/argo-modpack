// Boss à plusieurs (docs/progression.md : vie et butin selon le nombre de joueurs présents).
// Un boss (tag c:bosses : Bosses'Rise, Bosses of Mass Destruction, DivineRPG, Wither, dragon...) recompte les joueurs
// à moins de ARGO_BOSS_PORTEE blocs à chaque coup d'un joueur ; s'ils sont plus nombreux qu'avant, sa vie maximale
// passe à 1 + (n - 1) x ARGO_BOSS_VIE_PAR_JOUEUR fois sa base, sa vie actuelle gardant la même proportion (jamais à la
// baisse). À sa mort, sa table de butin est tirée n - 1 fois de plus, avec le joueur tueur dans le contexte (conditions
// « tué par un joueur » des boss de DivineRPG : statues, cœurs) ; les règles de LootJS (verrous de butin.js)
// s'appliquent à chaque tirage.
// Multiplayer Bosses écarté le 2026-11-28 : il compte les joueurs quand le boss entre dans le monde (souvent personne :
// un boss posé par sa structure y entre à la distance d'affichage) et tire le butin sans joueur tueur (statues et cœurs
// de DivineRPG jamais donnés à plusieurs).
const ARGO_BOSS_PORTEE = 100
const ARGO_BOSS_VIE_PAR_JOUEUR = 1.0
const ArgoBossId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoBossTag = Java.loadClass('net.minecraft.tags.TagKey').create(
  Java.loadClass('net.minecraft.core.registries.Registries').ENTITY_TYPE, ArgoBossId.parse('c:bosses'))
const ArgoBossTypes = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ENTITY_TYPE
const ArgoBossAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoBossModif = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const ArgoBossOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const ArgoBossJoueur = Java.loadClass('net.minecraft.world.entity.player.Player')
const ArgoBossParams = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
const ArgoBossJeux = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParamSets')
const ArgoBossConstructeur = Java.loadClass('net.minecraft.world.level.storage.loot.LootParams$Builder')
const ArgoBossObjet = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
const ArgoBossVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const ARGO_BOSS_MODIF = ArgoBossId.fromNamespaceAndPath('argo', 'joueurs_boss')
const argoBossCache = {}

const argoEstBoss = entite => {
  if (entite.tags && entite.tags.contains('argo_boss')) return true  // boss construits (boss_reglages.js)
  let id = String(entite.type)
  if (!(id in argoBossCache)) {
    let type = ArgoBossTypes.get(ArgoBossId.parse(id))
    // Surcharge nommée : les conversions de KubeJS rendent « is » et « removeModifier » ambigus pour Rhino
    argoBossCache[id] = !!type && type['is(net.minecraft.tags.TagKey)'](ArgoBossTag)
  }
  return argoBossCache[id]
}

// Auteur et entité directe d'un coup : méthodes du jeu, sinon noms de KubeJS (actual, immediate) ; jamais undefined.
// Aides d'un boss (2026-12-09) : les lances et rayons de l'Impératrice de lumière de Stellarity frappent au nom d'un marqueur
// (étiquette stellarity.eol...) ; le coup revient à l'Impératrice la plus proche, pour toutes les règles des boss.
const argoBossAuteur = source => {
  let e = null
  try { e = source.getEntity() } catch (err) { e = null }
  if (!e) { try { e = source.actual } catch (err) { e = null } }
  if (e && String(e.type) === 'minecraft:marker') {
    try {
      let aide = false
      e.tags.forEach(t => { if (String(t).indexOf('stellarity.eol') === 0) aide = true })
      if (aide) {
        let proche = null
        let d = 64 * 64
        e.level.getEntities().forEach(x => {
          if (String(x.type) !== 'minecraft:vindicator' || !x.tags.contains('stellarity.eol')) return
          let dd = x.distanceToSqr(e.x, e.y, e.z)
          if (dd < d) { d = dd; proche = x }
        })
        if (proche) e = proche
      }
    } catch (err) { /* marqueur ordinaire */ }
  }
  return e || null
}
const argoBossDirect = source => {
  let e = null
  try { e = source.getDirectEntity() } catch (err) { e = null }
  if (!e) { try { e = source.immediate } catch (err) { e = null } }
  return e || null
}

// Joueurs vivants, hors spectateurs, dans la même dimension et à portée du boss
const argoBossCompter = boss => {
  let n = 0
  let dim = String(boss.level.dimension)
  boss.server.players.forEach(p => {
    if (String(p.level.dimension) === dim && p.isAlive() && !p.isSpectator()
        && p.distanceToSqr(boss.x, boss.y, boss.z) <= ARGO_BOSS_PORTEE * ARGO_BOSS_PORTEE) n++
  })
  return n
}

// Vie du boss pour n joueurs (seulement à la hausse) ; n gardé dans ses données pour le butin
const argoBossEchelle = (boss, n) => {
  let pd = boss.persistentData
  if (n <= Math.max(pd.getInt('argo_joueurs'), 1)) return
  pd.putInt('argo_joueurs', n)
  // Boss de Cataclysm (acte IV refait, tour 85) : leur plafond de dégâts par seconde (13 à 20, config/cataclysm-common.toml)
  // fixe déjà la durée du combat quel que soit le nombre de joueurs ; leur vie ne monte pas, leur butin si.
  if (String(boss.type).indexOf('cataclysm:') === 0) return
  // Boss de duel (Gatekeeper d'Eternal Starlight : seul le joueur qui l'a défié le touche) : sa vie ne monte pas avec les
  // spectateurs (boss_donnees.js, « duel »)
  try {
    let cle = boss.persistentData.getString('argo_boss_cle')
    if (cle && typeof ARGO_BOSS_REGLAGES === 'object' && ARGO_BOSS_REGLAGES[cle] && ARGO_BOSS_REGLAGES[cle].duel) return
  } catch (err) { /* boss ordinaire */ }
  let vie = boss.getAttribute(ArgoBossAttributs.MAX_HEALTH)
  if (!vie) return
  let part = boss.maxHealth > 0 ? boss.health / boss.maxHealth : 1
  vie['removeModifier(net.minecraft.resources.ResourceLocation)'](ARGO_BOSS_MODIF)
  vie.addPermanentModifier(new ArgoBossModif(ARGO_BOSS_MODIF, (n - 1) * ARGO_BOSS_VIE_PAR_JOUEUR,
    ArgoBossOperation.ADD_MULTIPLIED_BASE))
  boss.health = part * boss.maxHealth
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let auteur = argoBossAuteur(event.source)
    if (!auteur || !(auteur instanceof ArgoBossJoueur) || !argoEstBoss(event.entity)) return
    argoBossEchelle(event.entity, argoBossCompter(event.entity))
  } catch (err) {
    console.error('boss_joueurs (vie) : ' + err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDropsEvent'), event => {
  try {
    let boss = event.entity
    if (!argoEstBoss(boss)) return
    let n = boss.persistentData.getInt('argo_joueurs')
    if (n < 2) return
    let niveau = boss.level
    let table = niveau.server.reloadableRegistries().getLootTable(boss.getLootTable())
    let source = event.source
    let tueur = argoBossAuteur(source)
    let constr = new ArgoBossConstructeur(niveau)
      .withParameter(ArgoBossParams.THIS_ENTITY, boss)
      .withParameter(ArgoBossParams.ORIGIN, new ArgoBossVec(boss.x, boss.y, boss.z))
      .withParameter(ArgoBossParams.DAMAGE_SOURCE, source)
      .withOptionalParameter(ArgoBossParams.ATTACKING_ENTITY, tueur)
      .withOptionalParameter(ArgoBossParams.DIRECT_ATTACKING_ENTITY, argoBossDirect(source))
    if (tueur && tueur instanceof ArgoBossJoueur) {
      constr = constr.withParameter(ArgoBossParams.LAST_DAMAGE_PLAYER, tueur).withLuck(tueur.getLuck())
    }
    let params = constr.create(ArgoBossJeux.ENTITY)
    for (let i = 1; i < n; i++) {
      table.getRandomItems(params).forEach(pile => {
        let objet = new ArgoBossObjet(niveau, boss.x, boss.y, boss.z, pile)
        objet.setDefaultPickUpDelay()
        event.drops.add(objet)
      })
    }
  } catch (err) {
    console.error('boss_joueurs (butin) : ' + err)
  }
})
