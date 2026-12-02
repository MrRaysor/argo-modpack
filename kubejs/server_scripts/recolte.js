// Verrou de récolte des matières d'acte (docs/etudes/verrous.md, « Matières d'acte posées dans les structures »).
// Les structures de la surface posent des blocs et des objets d'actes ultérieurs (débris antiques, blocs de netherite,
// pierre de l'End, chorus, laiton de Create, armures de netherite, yeux de l'Ender...) : trouvés à l'acte I, ils
// court-circuiteraient leur acte. Tant qu'un acte n'est pas ouvert :
// - un joueur sans l'étape ne casse pas ces blocs (message) ; une machine, une explosion ou un faux joueur les casse
//   sans butin (LootJS, butin du bloc) ;
// - les cadres, porte-armures, wagonnets et conteneurs à contenu fixe des structures mettent ces objets sous scellés
//   quand ils apparaissent (objet scellé, argo:objet_scelle, startup_scripts/sceaux.js) : l'objet redevient lui-même
//   dans l'inventaire d'un joueur qui a l'étape de son acte (principe de l'utilisateur, 2026-11-30 : verrouiller par
//   acte, jamais pour toute la partie ; avant, un substitut moins fort le remplaçait pour toujours) ;
// - les créatures équipées gardent un substitut (diamant pour la netherite...) : leur équipement passe avec elles ;
// - les endermen ne portent pas ces blocs.
// Listes : recolte_donnees.js (généré par scripts/structures_actes.py, d'après le contrôle de progression).
// Un acte est ouvert dès qu'un joueur a son étape (`argo_acte2`...) ; mémorisé dans les données du serveur, pour les
// chunks générés sans joueur (prégénération).
// Prudence (plantage du 2026-11-28) : une erreur dans un gestionnaire de chunk ou d'entité fait tomber le serveur ;
// chaque gestionnaire est donc protégé, et les objets Java ne se comparent jamais à null (égalité spéciale de KubeJS,
// qui plante sur null) : on teste leur vérité (`if (!x)`).
let ARGO_REG = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
let ARGO_PARAMS = Java.loadClass('net.minecraft.world.level.storage.loot.parameters.LootContextParams')
let ARGO_FAUX_JOUEUR = Java.loadClass('net.neoforged.neoforge.common.util.FakePlayer')
let ARGO_FENTES = Java.loadClass('net.minecraft.world.entity.EquipmentSlot').values()
let ARGO_CADRE = Java.loadClass('net.minecraft.world.entity.decoration.ItemFrame')
let ARGO_VIVANT = Java.loadClass('net.minecraft.world.entity.LivingEntity')
let ARGO_CONTENEUR = Java.loadClass('net.minecraft.world.Container')
let ARGO_PILLABLE = Java.loadClass('net.minecraft.world.RandomizableContainer')
let ARGO_PILE = Java.loadClass('net.minecraft.world.item.ItemStack')
let ARGO_COMPOSANTS = Java.loadClass('net.minecraft.core.component.DataComponents')
let ARGO_DONNEES_OBJET = Java.loadClass('net.minecraft.world.item.component.CustomData')
let ARGO_NBT = Java.loadClass('net.minecraft.nbt.CompoundTag')
let ARGO_TEXTE = Java.loadClass('net.minecraft.network.chat.Component')
let ARGO_PORTE_ARMURE = Java.loadClass('net.minecraft.world.entity.decoration.ArmorStand')
let ARGO_OBJET_SOL = Java.loadClass('net.minecraft.world.entity.item.ItemEntity')
let ARGO_REINE = Java.loadClass('com.telepathicgrunt.the_bumblezone.entities.mobs.BeeQueenEntity')
// Récompenses de la Reine sans acte dans les données générées (grenouillumière ocre : crème de magma du Nether)
let ARGO_REINE_ACTE = { 'minecraft:ochre_froglight': 2 }
let ARGO_ACTES_ROMAINS = { argo_acte2: 'II', argo_acte3: 'III', argo_acte4: 'IV', argo_acte5: 'V', argo_acte6: 'VI' }
let argoSceauxTicks = 0
let ARGO_A_NETTOYER = []  // conteneurs des chunks neufs, nettoyés au tick suivant (pas pendant la promotion du chunk)

function argoActeOuvert(serveur, etape) {
  let donnees = serveur.persistentData
  if (donnees.getBoolean('argo_ouvert_' + etape)) return true
  let ouvert = false
  serveur.players.forEach(j => { if (j.stages.has(etape)) ouvert = true })
  if (ouvert) donnees.putBoolean('argo_ouvert_' + etape, true)
  return ouvert
}

// Objet scellé : la pile d'origine (nombre et composants) et l'étape qui la rendra, dans ses données
function argoSceller(pile, etape, serveur) {
  let nbt = new ARGO_NBT()
  nbt.put('argo_contenu', pile.save(serveur.registryAccess()))
  nbt.putString('argo_etape', etape)
  let sceau = Item.of('argo:objet_scelle')
  sceau.set(ARGO_COMPOSANTS.CUSTOM_DATA, ARGO_DONNEES_OBJET.of(nbt))
  // Nom de l'objet en composant (traduit chez chaque joueur), pas en texte du serveur
  sceau.set(ARGO_COMPOSANTS.CUSTOM_NAME, ARGO_TEXTE.literal('Scellé jusqu\'à l\'acte ' + (ARGO_ACTES_ROMAINS[etape] || etape)
    + ' : ').append(pile.getHoverName()).append(ARGO_TEXTE.literal(pile.getCount() > 1 ? ' ×' + pile.getCount() : '')))
  return sceau
}

// Objet d'un acte fermé : scellé (sceller) ou substitut (même nombre) ou pile vide ; null si rien à changer
function argoNettoyer(pile, serveur, sceller) {
  if (!pile || pile.isEmpty()) return null
  let id = String(ARGO_REG.ITEM.getKey(pile.getItem()))
  let etape = ARGO_OBJETS_ACTE[id]
  if (!etape || argoActeOuvert(serveur, etape)) return null
  console.info('récolte : ' + id + (sceller ? ' scellé' : ' remplacé') + ' (étape ' + etape + ' fermée)')
  if (sceller) return argoSceller(pile, etape, serveur)
  let sub = ARGO_SUBSTITUTS[id]
  return sub ? Item.of(sub, pile.getCount()) : ARGO_PILE.EMPTY
}

function argoNettoyerConteneur(c, serveur) {
  for (let i = 0; i < c.getContainerSize(); i++) {
    let r = argoNettoyer(c.getItem(i), serveur, true)
    if (r) c.setItem(i, r)
  }
}

// Objets scellés de l'inventaire d'un joueur qui a l'étape de leur acte : rendus (toutes les deux secondes)
function argoDesceller(serveur) {
  serveur.players.forEach(j => {
    let inv = j.getInventory()
    for (let i = 0; i < inv.getContainerSize(); i++) {
      let p = inv.getItem(i)
      if (p.isEmpty() || String(ARGO_REG.ITEM.getKey(p.getItem())) !== 'argo:objet_scelle') continue
      let donnees = p.get(ARGO_COMPOSANTS.CUSTOM_DATA)
      if (!donnees) continue
      let nbt = donnees.copyTag()
      let etape = String(nbt.getString('argo_etape'))
      if (!etape || !j.stages.has(etape)) continue
      let rendu = ARGO_PILE.parse(serveur.registryAccess(), nbt.get('argo_contenu'))
      if (!rendu.isPresent()) continue
      inv.setItem(i, rendu.get())
      console.info('récolte : objet scellé rendu à ' + j.username + ' (' + etape + ')')
      j.setStatusMessage(Text.gold('Un objet scellé se libère : son acte est ouvert.'))
    }
  })
}

// Vrai si la casse doit être refusée (le message part au joueur) ; l'annulation se fait hors de toute protection :
// `event.cancel()` de KubeJS lève une exception qu'un `catch` intercepterait
function argoRefuserCasse(event) {
  let etape = ARGO_BLOCS_ACTE[String(event.block.id)]
  if (!etape) return false
  let joueur = event.player
  if (!joueur || joueur.isCreative() || joueur.stages.has(etape)) return false
  joueur.setStatusMessage(Text.gold("Ce bloc vient d'un autre monde : il se récoltera une fois son acte ouvert."))
  return true
}

function argoButinBloc(contexte, butin) {
  let etat = contexte.getParamOrNull(ARGO_PARAMS.BLOCK_STATE)
  if (!etat) return
  let id = String(ARGO_REG.BLOCK.getKey(etat.getBlock()))
  let etape = ARGO_BLOCS_ACTE[id]
  if (!etape) return
  let casseur = contexte.getParamOrNull(ARGO_PARAMS.THIS_ENTITY)
  if (casseur && casseur.isPlayer() && !(casseur instanceof ARGO_FAUX_JOUEUR)) {
    if (casseur.stages.has(etape)) return
  } else if (argoActeOuvert(contexte.getLevel().getServer(), etape)) return
  console.info('récolte : butin de ' + id + ' retiré (' + (casseur ? String(casseur.type) : 'sans casseur') +
    ', étape ' + etape + ' fermée)')
  butin.clear()
}

function argoEntite(event) {
  let niveau = event.getLevel()
  if (niveau.isClientSide()) return
  let ent = event.getEntity()
  if (ent.isPlayer()) return
  let serveur = niveau.getServer()
  if (ent instanceof ARGO_CADRE) {
    let r = argoNettoyer(ent.getItem(), serveur, true)
    if (r) ent.setItem(r, false)
  } else if (ent instanceof ARGO_VIVANT) {
    // Porte-armures : décor qu'on dépouille, sous scellés ; créatures : substitut (leur équipement passe avec elles)
    let sceller = ent instanceof ARGO_PORTE_ARMURE
    for (let i = 0; i < ARGO_FENTES.length; i++) {
      let r = argoNettoyer(ent.getItemBySlot(ARGO_FENTES[i]), serveur, sceller)
      if (r) ent.setItemSlot(ARGO_FENTES[i], r)
    }
  }
  if (ent instanceof ARGO_CONTENEUR) argoNettoyerConteneur(ent, serveur)
  if (ent instanceof ARGO_OBJET_SOL) argoRecompenseReine(ent, niveau, serveur)
}

// Récompenses de la Reine des abeilles (The Bumblezone, acte I ; 2026-11-30) : ses échanges d'origine sont rendus
// (étoile du Nether, rose du Wither, balise, coffre de l'Ender, objets du dragon...) ; une récompense d'un acte pas
// encore ouvert sort scellée. Objet au sol sans lanceur, apparu à moins de 6 blocs d'une reine.
function argoRecompenseReine(ent, niveau, serveur) {
  if (String(niveau.dimension) !== 'the_bumblezone:the_bumblezone' || ent.getOwner()) return
  let pile = ent.getItem()
  let id = String(ARGO_REG.ITEM.getKey(pile.getItem()))
  let etape = ARGO_OBJETS_ACTE[id]
  let acte = Math.max(argoButinActe(pile), etape ? Number(String(etape).replace('argo_acte', '')) : 0,
    ARGO_REINE_ACTE[id] || 0)
  if (acte <= ARGO_ACTE_OUVERT) return
  if (niveau.getEntitiesOfClass(ARGO_REINE, ent.getBoundingBox().inflate(6)).isEmpty()) return
  ent.setItem(argoSceller(pile, 'argo_acte' + acte, serveur))
  console.info('récolte : récompense de la Reine scellée (' + id + ', acte ' + acte + ')')
}

function argoChunkNeuf(event) {
  if (!event.isNewChunk()) return
  let niveau = event.getLevel()
  if (niveau.isClientSide()) return
  let troncon = event.getChunk()
  if (typeof troncon.getBlockEntities !== 'function') return
  troncon.getBlockEntities().values().forEach(be => {
    if (!(be instanceof ARGO_CONTENEUR)) return
    if (be instanceof ARGO_PILLABLE && be.getLootTable()) return  // table de butin : LootJS (butin.js)
    ARGO_A_NETTOYER.push([niveau, be.getBlockPos()])
  })
}

function argoTick(event) {
  if (++argoSceauxTicks >= 40) {
    argoSceauxTicks = 0
    argoDesceller(event.server)
  }
  let n = 0
  while (ARGO_A_NETTOYER.length > 0 && n < 64) {
    let suivant = ARGO_A_NETTOYER.shift()
    let be = suivant[0].getBlockEntity(suivant[1])
    if (be && be instanceof ARGO_CONTENEUR) argoNettoyerConteneur(be, event.server)
    n++
  }
}

function argoSur(nom, f, a, b) {
  try {
    return f(a, b)
  } catch (erreur) {
    console.error('récolte : erreur dans ' + nom + ' : ' + erreur)
    return false
  }
}

function argoProtege(nom, f) {
  return function (a, b) { argoSur(nom, f, a, b) }
}

// Joueur : la casse est refusée sans l'étape (le bloc reste, rien ne se perd)
BlockEvents.broken(event => {
  if (argoSur('casse', argoRefuserCasse, event)) event.cancel()
})

// Butin du bloc, quel que soit le casseur (machines, faux joueurs, explosions, commandes)
LootJS.modifiers(event => {
  event.addTableModifier(LootType.BLOCK).customAction(argoProtege('butin', argoButinBloc))
})

// Entités posées par les structures (et toute entité qui apparaît tant que l'acte est fermé)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'),
  argoProtege('entité', argoEntite))

// Conteneurs à contenu fixe des chunks neufs (ceux à table de butin passent par LootJS, butin.js)
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.level.ChunkEvent$Load'),
  argoProtege('chunk', argoChunkNeuf))
ServerEvents.tick(argoProtege('tick', argoTick))

// Endermen : pas de bloc d'acte porté puis lâché ailleurs
ServerEvents.tags('block', event => {
  event.remove('minecraft:enderman_holdable', ['minecraft:crimson_fungus', 'minecraft:warped_fungus',
    'minecraft:crimson_nylium', 'minecraft:warped_nylium', 'minecraft:crimson_roots', 'minecraft:warped_roots'])
})
