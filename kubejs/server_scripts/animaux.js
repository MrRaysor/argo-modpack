// Inventory Pets (choisi par l'hôte, 2026-12-04, à équilibrer fortement). Un animal agit depuis la barre
// d'accès rapide tant qu'il est nourri. Réglés par la configuration (config/inventorypets-common.toml) : invincibilité de l'Enderman,
// sauvetages du slime payés d'un totem, explosion, objets gratuits, minerai arraché, recherches payées, dégâts multipliés. Ici :
// 1. Acte de chaque animal : une matière de l'acte dans sa recette. Coupé : Butin (il double tout ce qui tombe, objets posés compris).
// 2. Coffres de ses six donjons, remplis par le code du mod hors des tables de butin : animaux et objets d'un acte fermé remplacés.
// 3. Vol de vie du Wither : il rendait la moitié des dégâts infligés ; 2 points par coup au plus, comme les autres accessoires.
// 4. Trou noir : il figeait les boss ; la lenteur extrême ne prend plus sur eux.
// 5. Lit : il passait la nuit d'un clic, même une nuit de horde ou de lune de sang ; mêmes refus que pour un vrai lit.
// 6. Épée du solstice (cadeau du 25 décembre) : ses dégâts s'ajoutaient sans limite à chaque coup enchaîné ; bornés selon l'acte.
// 7. Enclume : elle répare l'inventaire et l'armure, mais le mod oublie la main gauche ; ajoutée au même rythme.
const ARGO_IP_ACTES = {
  2: ['blaze', 'ghast', 'magma_cube', 'nether_portal', 'enderman', 'ender_chest', 'house', 'ocelot', 'spider', 'pig', 'anvil', 'pixie'],
  3: ['iron_golem', 'lead', 'qcm', 'creeper', 'siamese', 'flying_saddle', 'heart', 'shield', 'pufferfish', 'sun', 'moon', 'dubstep', 'biome'],
  4: ['purplicious_cow', 'pingot', 'dingot', 'quiver', 'dirt', 'cobblestone', 'mickerson', 'black_hole'],
  5: ['cheetah', 'end_portal', 'wither', 'cloud', 'slime'],
  6: ['silverfish', 'cow', 'juggernaut', 'illuminati']
}
const ARGO_IP_MATIERES = { 2: 'minecraft:blaze_rod', 3: 'divinerpg:eden_gem', 4: 'divinerpg:skythern_gem', 5: 'minecraft:shulker_shell', 6: 'ad_astra:calorite_ingot' }
// Ingrédient que la matière de l'acte remplace : le lingot d'or, sauf pour ceux-ci
const ARGO_IP_INGREDIENTS = { anvil: 'minecraft:gold_block', pixie: 'minecraft:diamond', heart: 'minecraft:diamond', shield: 'minecraft:diamond',
  pufferfish: 'minecraft:diamond', sun: 'minecraft:diamond', moon: 'minecraft:diamond', dubstep: 'minecraft:diamond', black_hole: 'minecraft:diamond',
  cloud: 'minecraft:diamond', slime: 'minecraft:diamond', juggernaut: 'minecraft:diamond', illuminati: 'minecraft:diamond', dingot: 'minecraft:copper_ingot' }
const ARGO_IP_COUPES = ['loot']
const ARGO_IP_ACTE = {}
Object.keys(ARGO_IP_ACTES).forEach(a => ARGO_IP_ACTES[a].forEach(n => { ARGO_IP_ACTE['inventorypets:pet_' + n] = Number(a) }))

ServerEvents.recipes(event => {
  ARGO_IP_COUPES.forEach(n => event.remove({ output: 'inventorypets:pet_' + n }))
  Object.keys(ARGO_IP_ACTES).forEach(a => ARGO_IP_ACTES[a].forEach(n => {
    if (n !== 'flying_saddle') event.replaceInput({ output: 'inventorypets:pet_' + n }, ARGO_IP_INGREDIENTS[n] || 'minecraft:gold_ingot', ARGO_IP_MATIERES[a])
  }))
  event.remove({ output: 'inventorypets:pet_flying_saddle' })
  event.shaped('inventorypets:pet_flying_saddle', ['DGD', 'DSD', 'DGD'], {
    D: 'minecraft:diamond', G: 'divinerpg:eden_gem', S: 'inventorypets:pet_saddle'
  }).id('inventorypets:flying_saddle_pet')
  // Animaux changeants (ils prennent la forme de n'importe quel autre) et pétrificateur (il change une créature en son animal) : acte VI
  ;[['', 'all', 3], ['_aoe', 'aoe', 4], ['_fan', 'fan', 4], ['_mob', 'mob', 4], ['_peaceful', 'peaceful', 4], ['_special', 'special', 4],
    ['_utility', 'utility', 4], ['_youtuber', 'youtuber', 4], ['_100', 'legendary', 4]].forEach(m => {
    event.remove({ output: 'inventorypets:pet_meta' + m[0] })
    event.shapeless('inventorypets:pet_meta' + m[0], [m[2] + 'x #inventorypets:' + m[1] + '_pets', 'ad_astra:calorite_ingot'])
      .id('argo:animaux/meta' + m[0])
  })
  ;[['_25', 1], ['_50', 2], ['_75', 3]].forEach(m => {
    event.remove({ output: 'inventorypets:pet_meta' + m[0] })
    event.shapeless('inventorypets:pet_meta' + m[0], [m[1] + 'x #inventorypets:legendary_pets', (4 - m[1]) + 'x #inventorypets:nonlegendary_pets',
      'ad_astra:calorite_ingot']).id('argo:animaux/meta' + m[0])
  })
  event.replaceInput({ output: 'inventorypets:item_petrifier' }, 'minecraft:gold_ingot', 'ad_astra:calorite_ingot')
})

const ArgoIPPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoIPClic = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$RightClickBlock')
const ArgoIPCoup = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent')
const ArgoIPEffet = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable')
const ArgoIPEffetResultat = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable$Result')
const ARGO_IP_COFFRES = ['Sky Dungeon', 'Space Dungeon', 'Sea Cave', 'Tree Top', 'Underground Dungeon']
let argoIPCoffre = false
let argoIPVie = null

// Coffre d'un donjon encore vide : nom du donjon et pomme de terre empoisonnée en cinquième case (marques du mod)
const argoIPMarque = event => {
  if (event.getLevel().isClientSide()) return null
  let coffre = event.getLevel().getBlockEntity(event.getPos())
  if (!coffre || String(coffre.getBlockState().getBlock().id) !== 'minecraft:chest' || !coffre.hasCustomName()) return null
  let nom = String(coffre.getCustomName().getString())
  return ARGO_IP_COFFRES.indexOf(nom) >= 0 || nom.indexOf('Nether Dungeon') >= 0 ? coffre : null
}

NativeEvents.onEvent(ArgoIPPriorite.HIGHEST, ArgoIPClic, event => {
  argoIPCoffre = false
  try {
    let coffre = argoIPMarque(event)
    argoIPCoffre = !!coffre && String(coffre.getItem(4).id) === 'minecraft:poisonous_potato'
  } catch (err) {
    console.error('animaux (coffre) : ' + err)
  }
})

NativeEvents.onEvent(ArgoIPPriorite.LOWEST, ArgoIPClic, event => {
  if (!argoIPCoffre) return
  argoIPCoffre = false
  try {
    let coffre = event.getLevel().getBlockEntity(event.getPos())
    let ouverts = Object.keys(ARGO_IP_ACTE).filter(id => ARGO_IP_ACTE[id] <= ARGO_ACTE_OUVERT)
      .concat(['chest', 'bed', 'furnace', 'chicken', 'sheep', 'squid', 'sponge', 'wolf', 'snow_golem', 'torch', 'saddle', 'mooshroom'].map(n => 'inventorypets:pet_' + n))
    for (let i = 0; i < coffre.getContainerSize(); i++) {
      let pile = coffre.getItem(i)
      if (pile.isEmpty()) continue
      let id = String(pile.id)
      let coupe = ARGO_IP_COUPES.indexOf(id.replace('inventorypets:pet_', '')) >= 0
      if (coupe || (ARGO_IP_ACTE[id] || 0) > ARGO_ACTE_OUVERT) coffre.setItem(i, Item.of(ouverts[Math.floor(Math.random() * ouverts.length)]))
      else if (argoButinActe(pile) > ARGO_ACTE_OUVERT) coffre.setItem(i, Item.of('minecraft:emerald', Math.max(1, pile.count)))
    }
  } catch (err) {
    console.error('animaux (butin du coffre) : ' + err)
  }
})

// Vol de vie : la vie du joueur est relevée avant le gestionnaire du mod, puis bornée après lui
const argoIPPorte = (joueur, id) => {
  for (let i = 0; i < 9; i++) if (String(joueur.inventory.getItem(i).id) === id) return true
  return false
}

NativeEvents.onEvent(ArgoIPPriorite.HIGHEST, ArgoIPCoup, event => {
  argoIPVie = null
  try {
    let joueur = argoBossDirect(event.getSource())
    if (joueur && joueur.isPlayer() && !joueur.level.isClientSide() && argoIPPorte(joueur, 'inventorypets:pet_wither')) argoIPVie = [joueur, joueur.health]
  } catch (err) {
    console.error('animaux (vol de vie) : ' + err)
  }
})

NativeEvents.onEvent(ArgoIPPriorite.LOWEST, ArgoIPCoup, event => {
  if (!argoIPVie) return
  let joueur = argoIPVie[0]
  let avant = argoIPVie[1]
  argoIPVie = null
  if (joueur.health > avant + 2) joueur.health = avant + 2
})

// Lenteur extrême (trou noir : niveau 21) sur un boss : refusée
NativeEvents.onEvent(ArgoIPEffet, event => {
  try {
    let effet = event.getEffectInstance()
    if (!effet || effet.getAmplifier() < 10 || String(effet.getEffect().unwrapKey().get().location()) !== 'minecraft:slowness') return
    if (argoEstBoss(event.getEntity())) event.setResult(ArgoIPEffetResultat.DO_NOT_APPLY)
  } catch (err) {
    console.error('animaux (lenteur) : ' + err)
  }
})

// Lit : le mod avance l'heure lui-même, sans passer par le sommeil du jeu. Les hordes (événement du jeu) et Lunar (sa fonction) disent
// s'il est permis de dormir, et préviennent le joueur ; la règle des 50 % de dormeurs (sommeil.js) compte le porteur comme endormi.
// L'événement est posé directement : EventHooks cite des classes du client, ses méthodes sont invisibles sur un serveur dédié
const ArgoIPSommeil = Java.loadClass('net.neoforged.neoforge.event.entity.player.CanPlayerSleepEvent')
const ArgoIPBus = Java.loadClass('net.neoforged.neoforge.common.NeoForge').EVENT_BUS
const ArgoIPLune = Java.loadClass('com.mrbysco.lunar.handler.LunarHandler')

const argoIPNuitRefusee = j => {
  try {
    if (j.level.isClientSide() || j.isCrouching() || j.level.isDay()) return false
    let demande = new ArgoIPSommeil(j, j.blockPosition(), null)
    ArgoIPBus.post(demande)
    if (demande.getProblem()) return true
    if (String(ArgoIPLune.canSleep(j, j.blockPosition())) === 'DENY') return true
    let presents = 0
    let couches = 1
    j.server.players.forEach(p => {
      if (p.isSpectator() || String(p.level.dimension) !== String(j.level.dimension)) return
      presents++
      if (String(p.uuid) !== String(j.uuid) && p.isSleeping()) couches++
    })
    if (couches * 2 >= presents) return false
    j.setStatusMessage(Text.red('Il faut que la moitié des joueurs dorme.'))
    return true
  } catch (err) {
    console.error('animaux (lit) : ' + err)
    return false
  }
}
// Annulation hors du « try » : elle passe par une exception
ItemEvents.rightClicked('inventorypets:pet_bed', event => {
  if (argoIPNuitRefusee(event.player)) event.cancel()
})

// Épée du solstice : 9 dégâts de plus par coup enchaîné en moins de trois secondes. Coups comptés au plus, par acte ouvert (deux coups pleins par
// seconde : 20 dégâts par seconde aux actes II et III, 56 aux IV et V, 74 au VI, sous le plafond de chacun) ; aucun à l'acte I.
const ARGO_IP_SOLSTICE = { 1: 0, 2: 1, 3: 1, 4: 3, 5: 3, 6: 4 }
const ArgoIPDonnees = Java.loadClass('com.inventorypets.init.ModDataAttachments')

NativeEvents.onEvent(ArgoIPPriorite.HIGHEST, ArgoIPCoup, event => {
  try {
    let joueur = argoBossDirect(event.getSource())
    if (!joueur || !joueur.isPlayer() || joueur.level.isClientSide() || String(joueur.mainHandItem.id) !== 'inventorypets:solstice_sword') return
    let max = ARGO_IP_SOLSTICE[ARGO_ACTE_OUVERT] || 0
    if (max === 0) joueur.removeData(ArgoIPDonnees.TIME.get())
    if (joueur.getData(ArgoIPDonnees.MULTIPLIER.get()) >= max) joueur.removeData(ArgoIPDonnees.MULTIPLIER.get())
  } catch (err) {
    console.error('animaux (solstice) : ' + err)
  }
})

// Enclume : avant chaque repas (toutes les 3 à 6 minutes), le mod rend 300 points aux 36 cases et à l'armure, jamais à la main gauche (bouclier de l'hôte,
// 2026-12-04). Même effet ici, au rythme moyen, avec ses conditions : animal nourri dans la barre, objet réparable.
const ARGO_IP_REPARATION = { ticks: 5400, points: 300 }

const argoIPReparerMain = joueur => {
  let pile = joueur.offHandItem
  if (pile.isEmpty() || !pile.isDamaged() || !pile.isRepairable() || /pet_|_canteen|chisel/.test(String(pile.getDescriptionId()))) return false
  let nourrie = false
  for (let i = 0; i < 9; i++) {
    let animal = joueur.inventory.getItem(i)
    if (String(animal.id) === 'inventorypets:pet_anvil' && animal.getDamageValue() === 0) nourrie = true
  }
  if (!nourrie) return false
  pile.setDamageValue(Math.max(0, pile.getDamageValue() - ARGO_IP_REPARATION.points))
  return true
}

ServerEvents.tick(event => {
  if (event.server.tickCount % ARGO_IP_REPARATION.ticks !== 0) return
  event.server.players.forEach(joueur => {
    try {
      argoIPReparerMain(joueur)
    } catch (err) {
      console.error('animaux (enclume) : ' + err)
    }
  })
})
