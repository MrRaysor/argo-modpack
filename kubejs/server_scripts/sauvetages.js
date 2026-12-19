// Sauvetages de la mort : recharge commune de 10 minutes (décision de l'hôte du 2026-12-09 : « les totems et la Soulstone
// auront un cooldown », étendue à tout ce qui refuse la mort pour ne laisser aucune faille ; inventaire des sources :
// docs/etudes/soins.md, progression/soins.json, catégorie « sauvetage »).
// Règle : un joueur sauvé de la mort, par quoi que ce soit, ne peut plus l'être pendant 10 minutes (temps du monde, gardé
// d'une session à l'autre) ; en combat de boss (soins_combat.js), un seul sauvetage par combat, même au-delà des 10 minutes.
// Pendant la recharge, chaque mécanisme est refusé par son propre levier, sans user ni détruire l'objet :
//   - Totem of Undying : LivingUseTotemEvent annulé ;
//   - totems de L2 (Totem of the Sea, of Dream, Eternal), Chorus Totem, Essence of Continuity, Phoenix Down, Angelheart
//     Vial : mis de côté (mains, inventaire, Curios) dès la chute à 0 de vie, rendus avant le butin de la mort ;
//   - Chorus Totem (Artifacts) et Essence of Continuity (Bumblezone) : en plus, recharge d'objet du jeu de base, que leur
//     code respecte (le Totem of Undying la reçoit aussi, pour l'affichage) ;
//   - Soulstone (Cyclic) : éteinte le temps de la mort (son interrupteur), rallumée ensuite dans l'inventaire ;
//   - Undying d'Ars Nouveau (fil d'armure, réarmé à chaque nuit) : désarmé le temps de la mort, réarmé ensuite ;
//   - Cursium Chestplate (Cataclysm) : Ghost Sickness, son propre verrou, posée le temps de la mort ;
//   - Slime et Enderman d'Inventory Pets (coup mortel ramené à 0, puis soin, ou vie à 0,5 et téléportation) : mis de côté
//     le temps du coup ;
//   - prière de protection de Tombstone (Ankh of Prayer) : protection suspendue le temps du coup ;
//   - Death Collection Eyes (Mahou Tsukai) : l'effet se dissipe pendant la recharge ; la collection de morts elle-même
//     (usages gardés sur le joueur, IMahou.getDeathCollectionUsesLeft : vie rendue par setHealth, sans l'effet) est mise
//     à zéro le temps du coup mortel, pendant la recharge et en tout combat de boss (mahou.js, point 7), puis rendue
//     (2026-12-09 : 13 sauvetages non refusés contre Ignis, chacun repris aussitôt par soins_combat.js : coups à répétition) ;
//   - Charm of the Void et Ultimate Charm (Cyclic : téléportation au sommet du monde 40 blocs sous son bas) : mis de côté
//     dès 20 blocs sous le bas du monde pendant la recharge, rendus en remontant ou à la mort (décision du 2026-12-09) ;
//     un joueur remonté d'un coup du vide avec l'un d'eux a été sauvé.
//   - familier gardien d'Occultism (annule la mort : 1 de vie, Regeneration II 10 s, Absorption II, un membre perdu ; porté
//     dans l'anneau des familiers ou à côté) : désactivé dans les réglages de familiers du joueur le temps du coup mortel
//     (FamiliarSettingsData, que lit son gestionnaire), réactivé au tick suivant (chantier F, 2026-12-17).
// Exceptés : Hardcore Revival (mise à terre, relevé par un coéquipier : règle de coopération du pack) ; Voodoo Poppet
// (retiré de tout inventaire par tombstone_allege.js).
// Détection : un joueur tombé à 0 de vie (ou dont le coup mortel a été annulé par le Slime ou la prière) et vivant à la
// fin du tick a été sauvé : la recharge commence. Un sauvetage pendant la recharge (mécanisme oublié) est écrit dans le
// journal (« sauvetage non refusé ») : à corriger ici.
// Essai : scripts/essais_banc/zz_essai_sauvetages.js.
const ARGO_SV_RECHARGE = 12000   // ticks (10 min)
const ARGO_SV_CLE = 'argo_sauvetages'
const ArgoSVPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoSVObjets = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ITEM
const ArgoSVId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ArgoSVEffet = Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
const ArgoSVVide = Java.loadClass('net.minecraft.world.item.ItemStack').EMPTY
const ArgoSVMort = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent')
const ArgoSVEntrant = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent')
const ArgoSVAvant = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Pre')
const ArgoSVApres = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post')
// Mis de côté dès la chute à 0 de vie, avant les totems et la mort (mains, inventaire, Curios) : L2 lance LivingUseTotemEvent
// sans lire son annulation (TotemHelper.process, code lu) ; ses totems se portent aussi en Curios (charm)
const ARGO_SV_DE_COTE_MORT = ['reliquary:phoenix_down', 'reliquary:angelheart_vial', 'l2complements:totem_of_the_sea',
  'l2complements:totem_of_dream', 'l2complements:eternal_totem_of_dream', 'artifacts:chorus_totem',
  'the_bumblezone:essence_continuity']
const ARGO_SV_DE_COTE_COUP = ['inventorypets:pet_slime', 'inventorypets:pet_enderman']
const ARGO_SV_RECHARGES_OBJETS = ['artifacts:chorus_totem', 'the_bumblezone:essence_continuity', 'minecraft:totem_of_undying']
const ARGO_SV_VIDE = ['cyclic:charm_void', 'cyclic:charm_ultimate']   // sauvent du vide (Cyclic, CharmBase.tryVoidTick)
const ARGO_SV_VIDE_MARGE = 20   // blocs sous le bas du monde : Cyclic sauve à 40, mis de côté avant
const ARGO_SV_MAHOU = 'mahoutsukai:death_collection_eyes'
const ARGO_SV_MAHOU_ACTIF = Platform.isLoaded('mahoutsukai')

const argoSVClasse = nom => {
  try {
    return Java.loadClass(nom)
  } catch (err) {
    return null
  }
}
const ArgoSVRevival = Platform.isLoaded('hardcorerevival') ? argoSVClasse('net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI') : null
const ArgoSVProtection = Platform.isLoaded('tombstone') ? argoSVClasse('ovh.corail.tombstone.capability.ProtectedEntityHandler') : null
const ArgoSVArsPerk = Platform.isLoaded('ars_nouveau') ? argoSVClasse('com.hollingsworth.arsnouveau.api.util.PerkUtil') : null
const ArgoSVArsTotem = ArgoSVArsPerk ? argoSVClasse('com.hollingsworth.arsnouveau.common.perk.TotemPerk') : null
const ArgoSVArsDonnees = ArgoSVArsPerk ? argoSVClasse('com.hollingsworth.arsnouveau.setup.registry.DataComponentRegistry') : null
const ArgoSVCataclysm = Platform.isLoaded('cataclysm') ? argoSVClasse('com.github.L_Ender.cataclysm.init.ModEffect') : null
const ArgoSVCurios = Platform.isLoaded('curios') ? argoSVClasse('top.theillusivec4.curios.api.CuriosApi') : null
const ArgoSVMahouUtils = ARGO_SV_MAHOU_ACTIF ? argoSVClasse('stepsword.mahoutsukai.util.Utils') : null

let argoSVDernier = {}     // uuid -> temps du monde du dernier sauvetage (-1 : aucun), copie de server.persistentData
let argoSVCombat = {}      // uuid -> sauvetage déjà pris dans le combat de boss en cours
let argoSVLetal = {}       // uuid -> { refuse } : tombé à 0 de vie dans ce tick, issue pas encore connue
let argoSVCoupAnnule = {}  // uuid -> { refuse } : coup mortel que le Slime peut annuler
let argoSVProtPrete = {}   // uuid -> prière de Tombstone active avant un coup mortel
let argoSVCaches = {}      // uuid -> objets mis de côté [{ slot, pile }]
let argoSVLeviers = {}     // uuid -> { ars, cursium, protection } : leviers posés, à défaire
let argoSVObjetsRecharge = null
let argoSVCharme = null    // CharmUtil de Cyclic, lu à la première mort
let argoSVPierre = null
let argoSVFuites = 0
let argoSVChute = {}       // uuid -> { y, mis } : sous le bas du monde (hauteur au tick précédent, charmes mis de côté)
let argoSVVideErreur = false

const argoSVHorloge = joueur => Number(joueur.level.getLevelData().getGameTime())

const argoSVEnCombat = joueur => {
  try {
    return (typeof argoSCEnCombat === 'function' && argoSCEnCombat(joueur))
      || (typeof argoSCEnCombatSpecial === 'function' && argoSCEnCombatSpecial(joueur))
  } catch (err) {
    return false
  }
}

const argoSVLire = (serveur, cle) => {
  if (argoSVDernier[cle] !== undefined) return argoSVDernier[cle]
  let t = -1
  try {
    let d = serveur.persistentData.getCompound(ARGO_SV_CLE)
    if (d.contains(cle)) t = Number(d.getLong(cle))
  } catch (err) {
    console.error('sauvetages (lecture) : ' + err)
  }
  argoSVDernier[cle] = t
  return t
}

const argoSVEcrire = (serveur, cle, t) => {
  argoSVDernier[cle] = t
  try {
    let racine = serveur.persistentData
    let d = racine.getCompound(ARGO_SV_CLE)
    if (t < 0) d.remove(cle)
    else d.putLong(cle, t)
    racine.put(ARGO_SV_CLE, d)
  } catch (err) {
    console.error('sauvetages (écriture) : ' + err)
  }
}

// Ticks de recharge restants (0 : sauvetage possible)
const argoSVReste = joueur => {
  let t = argoSVLire(joueur.server, String(joueur.uuid))
  if (t < 0) return 0
  let maintenant = argoSVHorloge(joueur)
  if (maintenant < t) return 0
  return Math.max(0, ARGO_SV_RECHARGE - (maintenant - t))
}

const argoSVRefuse = joueur => argoSVReste(joueur) > 0 || (argoSVCombat[String(joueur.uuid)] === true && argoSVEnCombat(joueur))

const argoSVMotif = joueur => {
  let reste = argoSVReste(joueur)
  return reste > 0 ? Text.translatable('argo.msg.sauvetage.recharge', String(Math.max(1, Math.ceil(reste / 1200))))
    : Text.translatable('argo.msg.sauvetage.un_par_combat')
}

// Effacement (essai de banc, commande d'opérateur)
const argoSVEffacer = joueur => {
  argoSVEcrire(joueur.server, String(joueur.uuid), -1)
  delete argoSVCombat[String(joueur.uuid)]
}

// Recharge d'objet du jeu de base : respectée par le Chorus Totem et l'Essence of Continuity, affichée sur les objets
const argoSVAppliquerRecharges = joueur => {
  let reste = argoSVReste(joueur)
  if (reste <= 0) return
  if (argoSVObjetsRecharge === null) {
    argoSVObjetsRecharge = []
    ARGO_SV_RECHARGES_OBJETS.forEach(id => {
      let o = ArgoSVObjets.get(ArgoSVId.parse(id))
      if (o && String(ArgoSVObjets.getKey(o)) === id) argoSVObjetsRecharge.push(o)
    })
  }
  let cd = joueur.getCooldowns()
  argoSVObjetsRecharge.forEach(o => {
    if (!cd.isOnCooldown(o)) cd.addCooldown(o, reste)
  })
}

const argoSVNoter = (joueur, origine) => {
  let cle = String(joueur.uuid)
  argoSVEcrire(joueur.server, cle, argoSVHorloge(joueur))
  if (argoSVEnCombat(joueur)) argoSVCombat[cle] = true
  delete argoSVLetal[cle]
  delete argoSVCoupAnnule[cle]
  argoSVAppliquerRecharges(joueur)
  argoSVDissiper(joueur)
  if (typeof argoSCIgnorer === 'function') argoSCIgnorer(joueur)
  joueur.tell(Text.translatable('argo.msg.sauvetage.sauve').gold())
  console.info('sauvetages : ' + joueur.username + ' sauvé (' + origine + ')')
}

// Death Collection Eyes de Mahou Tsukai : dissipé pendant la recharge ; vrai si l'effet était là
const argoSVDissiper = joueur => {
  if (!ARGO_SV_MAHOU_ACTIF || !joueur.potionEffects.isActive(ARGO_SV_MAHOU)) return false
  joueur.removeEffect(ARGO_SV_MAHOU)
  return true
}

// Objets mis de côté le temps d'un coup ou d'une mort, rendus à leur case (sinon ailleurs, sinon à ses pieds)
const argoSVMettreDeCote = (joueur, ids) => {
  let inv = joueur.getInventory()
  let cle = String(joueur.uuid)
  let mis = argoSVCaches[cle] || []
  let n = 0
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let pile = inv.getItem(i)
    if (!pile.isEmpty() && ids.indexOf(String(pile.id)) >= 0) {
      mis.push({ slot: i, pile: pile.copy() })
      inv.setItem(i, ArgoSVVide)
      n++
    }
  }
  let cur = argoSVCuriosDe(joueur)
  if (cur) {
    for (let i = 0; i < cur.getSlots(); i++) {
      let pile = cur.getStackInSlot(i)
      if (!pile.isEmpty() && ids.indexOf(String(pile.id)) >= 0) {
        mis.push({ curio: i, pile: pile.copy() })
        cur.setStackInSlot(i, ArgoSVVide)
        n++
      }
    }
  }
  if (n > 0) argoSVCaches[cle] = mis
  return n
}

const argoSVCuriosDe = joueur => {
  if (!ArgoSVCurios) return null
  try {
    let o = ArgoSVCurios.getCuriosInventory(joueur)
    return o.isPresent() ? o.get().getEquippedCurios() : null
  } catch (err) {
    return null
  }
}

const argoSVPorte = (joueur, ids) => {
  let inv = joueur.getInventory()
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let pile = inv.getItem(i)
    if (!pile.isEmpty() && ids.indexOf(String(pile.id)) >= 0) return true
  }
  return false
}

// Fil Undying d'Ars Nouveau : seul le premier porteur compte pour le mod ; vrai si l'état a changé
const argoSVArsBasculer = (joueur, actif) => {
  if (!ArgoSVArsPerk || !ArgoSVArsTotem || !ArgoSVArsDonnees) return false
  let paire = ArgoSVArsPerk.getHolderForPerk(ArgoSVArsTotem.INSTANCE, joueur)
  if (!paire) return false
  let pile = paire.getA()
  let porteur = paire.getB()
  let tag = porteur ? porteur.getTagForPerk(ArgoSVArsTotem.INSTANCE) : null
  if (!tag || tag.getBoolean('isActive') === actif) return false
  tag = tag.copy()
  tag.putBoolean('isActive', actif)
  // ItemStack.set de KubeJS convertit la valeur en JSON et applyComponents lui est introuvable : table de l'objet directement
  pile.getComponents().set(ArgoSVArsDonnees.ARMOR_PERKS.get(), porteur.setTagForPerk(ArgoSVArsTotem.INSTANCE, tag))
  return true
}

// Leviers défaits : objets rendus, fil réarmé, Ghost Sickness posée retirée, prière rendue (dernier : filet du tick suivant,
// qui ne remet jamais à plus tard : une prière n'est rendue qu'à un joueur vivant)
const argoSVDefaire = (joueur, dernier) => {
  let cle = String(joueur.uuid)
  let mis = argoSVCaches[cle]
  if (mis) {
    delete argoSVCaches[cle]
    let inv = joueur.getInventory()
    let cur = argoSVCuriosDe(joueur)
    mis.forEach(m => {
      if (m.curio !== undefined) {
        if (cur && m.curio < cur.getSlots() && cur.getStackInSlot(m.curio).isEmpty()) cur.setStackInSlot(m.curio, m.pile)
        else if (!inv.add(m.pile)) joueur.drop(m.pile, false)
      } else if (inv.getItem(m.slot).isEmpty()) inv.setItem(m.slot, m.pile)
      else if (!inv.add(m.pile)) joueur.drop(m.pile, false)
    })
  }
  let l = argoSVLeviers[cle]
  if (l) {
    delete argoSVLeviers[cle]
    try {
      if (l.ars) argoSVArsBasculer(joueur, true)
      if (l.cursium && ArgoSVCataclysm) joueur.removeEffect(ArgoSVCataclysm.EFFECTGHOST_SICKNESS)
      if (l.mahou && ArgoSVMahouUtils) {
        let m = ArgoSVMahouUtils.getPlayerMahou(joueur)
        if (m) m.setDeathCollectionUsesLeft(Number(m.getDeathCollectionUsesLeft()) + l.mahou)
      }
      if (l.protection && ArgoSVProtection) {
        if (joueur.isAlive() && Number(joueur.getHealth()) > 0) ArgoSVProtection.setActive(joueur, true)
        else if (!dernier) argoSVLeviers[cle] = { protection: true }   // mourant : au tick suivant, s'il vit encore
      }
    } catch (err) {
      console.error('sauvetages (leviers) : ' + err)
    }
  }
}

// Filet : leviers défaits au tick suivant si la mort n'a pas eu lieu (coup non mortel, mort annulée par un autre mod)
const argoSVPrevoirDefaire = joueur => {
  let cle = String(joueur.uuid)
  let serveur = joueur.server
  serveur.scheduleInTicks(1, () => {
    try {
      if (!argoSVCaches[cle] && !argoSVLeviers[cle]) return
      let p = null
      serveur.players.forEach(x => { if (String(x.uuid) === cle) p = x })
      if (p) argoSVDefaire(p, true)
      else delete argoSVLeviers[cle]   // déconnecté : les objets mis de côté attendent sa reconnexion
    } catch (err) {
      console.error('sauvetages (filet) : ' + err)
    }
  })
}

const argoSVLevier = (joueur, nom) => {
  let cle = String(joueur.uuid)
  let l = argoSVLeviers[cle] || {}
  l[nom] = true
  argoSVLeviers[cle] = l
}

// Soulstones éteintes de l'inventaire d'un joueur : rallumées
const argoSVRallumer = (serveur, uuid) => {
  try {
    serveur.players.forEach(p => {
      if (String(p.uuid) !== uuid) return
      let inv = p.getInventory()
      for (let i = 0; i < inv.getContainerSize(); i++) {
        let pile = inv.getItem(i)
        if (!pile.isEmpty() && String(pile.id) === 'cyclic:soulstone' && !pile.getItem().isOn(pile)) pile.getItem().toggle(p, pile)
      }
    })
  } catch (err) {
    console.error('sauvetages (rallumage) : ' + err)
  }
}

const argoSVKO = joueur => {
  try {
    return ArgoSVRevival !== null && ArgoSVRevival.isKnockedOut(joueur)
  } catch (err) {
    return false
  }
}

// Totems (jeu de base et L2 Complements) : refusés pendant la recharge ; un totem accepté lance la recharge aussitôt
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingUseTotemEvent'), event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || !argoSVRefuse(j)) return
    event.setCanceled(true)
    j.tell(Text.translatable('argo.msg.sauvetage.totem', argoSVMotif(j)).red())
  } catch (err) {
    console.error('sauvetages (totem) : ' + err)
  }
})
NativeEvents.onEvent(ArgoSVPriorite.LOWEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingUseTotemEvent'), event => {
  try {
    let j = event.getEntity()
    if (j.isPlayer()) argoSVNoter(j, 'totem ' + String(event.getTotem().id))
  } catch (err) {
    console.error('sauvetages (totem) : ' + err)
  }
})

// Coup reçu : le Slime et l'Enderman d'Inventory Pets (barre d'action, nourris) ramènent à 0 un coup au moins égal à la vie,
// puis soignent, ou posent 0,5 de vie et téléportent (code lu : DeathSaveHandler, LifeSaveAttackHandler)
NativeEvents.onEvent(ArgoSVPriorite.HIGHEST, ArgoSVEntrant, event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || !(Number(event.getAmount()) >= Number(j.getHealth()))) return
    let refuse = argoSVRefuse(j)
    if (refuse) argoSVDissiper(j)
    if (!argoSVPorte(j, ARGO_SV_DE_COTE_COUP)) return
    if (refuse) {
      argoSVMettreDeCote(j, ARGO_SV_DE_COTE_COUP)
      argoSVPrevoirDefaire(j)
    } else {
      argoSVCoupAnnule[String(j.uuid)] = { refuse: false }
    }
  } catch (err) {
    console.error('sauvetages (coup) : ' + err)
  }
})
NativeEvents.onEvent(ArgoSVPriorite.LOWEST, ArgoSVEntrant, event => {
  try {
    // Le Slime et l'Enderman ramènent le coup à 0 : la marque reste pour la fin du tick ; sinon, coup ordinaire
    if (event.getEntity().isPlayer() && Number(event.getAmount()) > 0) delete argoSVCoupAnnule[String(event.getEntity().uuid)]
  } catch (err) {
    console.error('sauvetages (coup) : ' + err)
  }
})

// Prière de protection de Tombstone : appliquée par le mod en fin de calcul des dégâts (LivingDamageEvent.Pre, LOWEST)
NativeEvents.onEvent(ArgoSVPriorite.HIGHEST, ArgoSVAvant, event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || !ArgoSVProtection || !ArgoSVProtection.hasCapability(j) || !ArgoSVProtection.isActive(j)) return
    if (Number(event.getNewDamage()) < Number(j.getHealth()) + Number(j.getAbsorptionAmount())) return
    if (argoSVRefuse(j)) {
      ArgoSVProtection.setActive(j, false)
      argoSVLevier(j, 'protection')
      argoSVPrevoirDefaire(j)
      j.tell(Text.translatable('argo.msg.sauvetage.priere', argoSVMotif(j)).red())
    } else {
      argoSVProtPrete[String(j.uuid)] = true
    }
  } catch (err) {
    console.error('sauvetages (prière) : ' + err)
  }
})
NativeEvents.onEvent(ArgoSVPriorite.LOWEST, ArgoSVAvant, event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || !argoSVProtPrete[String(j.uuid)]) return
    delete argoSVProtPrete[String(j.uuid)]
    if (!ArgoSVProtection.isActive(j)) argoSVNoter(j, 'prière de Tombstone')
  } catch (err) {
    console.error('sauvetages (prière) : ' + err)
  }
})

// Tombé à 0 de vie : issue lue à la fin du tick ; recharge d'objet posée avant les totems si la recharge court
NativeEvents.onEvent(ArgoSVPriorite.LOWEST, ArgoSVApres, event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || Number(j.getHealth()) > 0) return
    let cle = String(j.uuid)
    let avant = argoSVLetal[cle]
    if (avant) argoSVIssue(j, avant)   // un second coup mortel dans le même tick : le premier a été survécu
    let refuse = argoSVRefuse(j)
    argoSVLetal[cle] = { refuse: refuse }
    if (refuse || argoSVEnCombat(j)) argoSVMahouSuspendre(j)
    if (refuse) argoSVGardienSuspendre(j)
    if (refuse) {
      argoSVAppliquerRecharges(j)
      argoSVDissiper(j)
      if (argoSVMettreDeCote(j, ARGO_SV_DE_COTE_MORT) > 0) {
        j.tell(Text.translatable('argo.msg.sauvetage.objets', argoSVMotif(j)).red())
        argoSVPrevoirDefaire(j)
      }
    }
  } catch (err) {
    console.error('sauvetages (coup mortel) : ' + err)
  }
})

// Familier gardien d'Occultism : désactivé le temps du coup mortel pendant la recharge, réactivé au tick suivant ; noté dans les
// données du serveur jusque-là, pour être rendu à la reconnexion si le joueur part dans le tick même (réglage enregistré éteint)
const ARGO_SV_GARDIEN = 'argo_gardien_suspendu_'
let ArgoSVOccDonnees = null
let ArgoSVOccEntites = null
try {
  ArgoSVOccDonnees = Java.loadClass('com.klikli_dev.occultism.registry.OccultismDataStorage')
  ArgoSVOccEntites = Java.loadClass('com.klikli_dev.occultism.registry.OccultismEntities')
} catch (err) { /* Occultism absent */ }
const argoSVGardienSuspendre = joueur => {
  if (!ArgoSVOccDonnees) return
  let reglages = joueur.getData(ArgoSVOccDonnees.FAMILIAR_SETTINGS.get())
  let gardien = ArgoSVOccEntites.GUARDIAN_FAMILIAR.get()
  if (!reglages || !reglages.isFamiliarEnabled(gardien)) return
  let serveur = joueur.server
  let cle = String(joueur.uuid)
  serveur.persistentData.putBoolean(ARGO_SV_GARDIEN + cle, true)
  reglages.setFamiliarEnabled(gardien, false)
  joueur.tell(Text.translatable('argo.msg.sauvetage.gardien', argoSVMotif(joueur)).red())
  serveur.scheduleInTicks(1, () => {
    try {
      let present = false
      serveur.players.forEach(x => { if (String(x.uuid) === cle) present = true })
      if (!present) return   // déconnecté : rendu à sa reconnexion
      reglages.setFamiliarEnabled(gardien, true)
      serveur.persistentData.remove(ARGO_SV_GARDIEN + cle)
    } catch (err) {
      console.error('sauvetages (gardien rendu) : ' + err)
    }
  })
}

const argoSVGardienRendre = joueur => {
  let cle = ARGO_SV_GARDIEN + String(joueur.uuid)
  if (!ArgoSVOccDonnees || !joueur.server.persistentData.getBoolean(cle)) return
  joueur.getData(ArgoSVOccDonnees.FAMILIAR_SETTINGS.get()).setFamiliarEnabled(ArgoSVOccEntites.GUARDIAN_FAMILIAR.get(), true)
  joueur.server.persistentData.remove(cle)
}

// Collection de morts de Mahou Tsukai : usages mis à zéro le temps du coup mortel (rendus par argoSVDefaire)
const argoSVMahouSuspendre = joueur => {
  if (!ArgoSVMahouUtils) return
  let m = ArgoSVMahouUtils.getPlayerMahou(joueur)
  if (!m) return
  let usages = Number(m.getDeathCollectionUsesLeft())
  if (!(usages > 0)) return
  m.setDeathCollectionUsesLeft(0)
  let cle = String(joueur.uuid)
  let l = argoSVLeviers[cle] || {}
  l.mahou = (l.mahou || 0) + usages
  argoSVLeviers[cle] = l
  argoSVPrevoirDefaire(joueur)
  joueur.tell(Text.translatable('argo.msg.sauvetage.collection', argoSVEnCombat(joueur) && !(argoSVReste(joueur) > 0)
    ? Text.translatable('argo.msg.sauvetage.face_boss') : argoSVMotif(joueur)).red())
}

// Issue d'un coup mortel survécu : sauvetage noté, ou fuite écrite au journal s'il devait être refusé
const argoSVIssue = (joueur, marque) => {
  let cle = String(joueur.uuid)
  delete argoSVLetal[cle]
  delete argoSVCoupAnnule[cle]
  if (!marque.refuse) {
    argoSVNoter(joueur, 'mort évitée')
    return
  }
  argoSVFuites++
  let objets = []
  let inv = joueur.getInventory()
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let pile = inv.getItem(i)
    if (!pile.isEmpty()) objets.push(String(pile.id))
  }
  console.warn('sauvetages : sauvetage non refusé pendant la recharge (' + joueur.username + ', fuite n° ' + argoSVFuites
    + ') ; inventaire : ' + objets.slice(0, 40).join(' '))
}

// Mort : leviers posés avant les mods (priorité normale chez Ars, Cataclysm, Reliquary et Cyclic), défaits après eux
NativeEvents.onEvent(ArgoSVPriorite.HIGHEST, ArgoSVMort, event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer() || !argoSVRefuse(j)) return
    let cle = String(j.uuid)
    if (!argoSVLetal[cle]) argoSVLetal[cle] = { refuse: true }
    argoSVAppliquerRecharges(j)
    let quoi = []
    let levier = (nom, f) => {
      try {
        if (f()) quoi.push(nom)
      } catch (err) {
        console.error('sauvetages (levier ' + nom + ') : ' + err)
      }
    }
    levier('objets', () => argoSVMettreDeCote(j, ARGO_SV_DE_COTE_MORT) > 0)
    levier('Undying', () => {
      if (!argoSVArsBasculer(j, false)) return false
      argoSVLevier(j, 'ars')
      return true
    })
    levier('Cursium', () => {
      if (!ArgoSVCataclysm || String(j.getItemBySlot('chest').id) !== 'cataclysm:cursium_chestplate'
          || j.hasEffect(ArgoSVCataclysm.EFFECTGHOST_SICKNESS)) return false
      j.addEffect(new ArgoSVEffet(ArgoSVCataclysm.EFFECTGHOST_SICKNESS, 5, 0, false, false))
      argoSVLevier(j, 'cursium')
      return true
    })
    levier('Soulstone', () => {
      if (!Platform.isLoaded('cyclic')) return false
      if (!argoSVCharme) {
        argoSVCharme = Java.loadClass('com.lothrazar.cyclic.util.CharmUtil')
        argoSVPierre = ArgoSVObjets.get(ArgoSVId.parse('cyclic:soulstone'))
      }
      let eteintes = 0
      for (let i = 0; i < 60; i++) {
        let p = argoSVCharme.getIfEnabled(j, argoSVPierre)
        if (!p || p.isEmpty()) break
        p.getItem().toggle(j, p)
        eteintes++
      }
      if (eteintes === 0) return false
      let serveur = j.server
      serveur.scheduleInTicks(2, () => argoSVRallumer(serveur, cle))
      serveur.scheduleInTicks(40, () => argoSVRallumer(serveur, cle))
      return true
    })
    if (quoi.length > 0) {
      let leviers = Text.of('')
      quoi.forEach((q, i) => leviers.append((i ? ', ' : '')).append(q === 'objets' ? Text.translatable('argo.msg.sauvetage.levier_objets') : Text.of(q)))
      j.tell(Text.translatable(quoi.indexOf('Soulstone') >= 0 ? 'argo.msg.sauvetage.leviers_soulstone' : 'argo.msg.sauvetage.leviers',
        argoSVMotif(j), leviers).red())
      argoSVPrevoirDefaire(j)
    }
  } catch (err) {
    console.error('sauvetages (mort) : ' + err)
  }
})
NativeEvents.onEvent(ArgoSVPriorite.LOW, ArgoSVMort, event => {
  try {
    let j = event.getEntity()
    if (!j.isPlayer()) return
    delete argoSVLetal[String(j.uuid)]   // la mort a lieu : aucun sauvetage
    argoSVDefaire(j)
  } catch (err) {
    console.error('sauvetages (mort) : ' + err)
  }
})

// Charmes du vide de Cyclic : mis de côté pendant la recharge dès 20 blocs sous le bas du monde ; un joueur remonté d'un
// coup depuis 35 blocs sous ce bas, vivant et porteur d'un de ces charmes, a été sauvé (la recharge commence)
const argoSVTientVide = joueur => {
  if (argoSVPorte(joueur, ARGO_SV_VIDE)) return true
  let cur = argoSVCuriosDe(joueur)
  if (!cur) return false
  for (let i = 0; i < cur.getSlots(); i++) {
    if (ARGO_SV_VIDE.indexOf(String(cur.getStackInSlot(i).id)) >= 0) return true
  }
  return false
}

const argoSVSurveillerVide = joueur => {
  let cle = String(joueur.uuid)
  let bas = Number(joueur.level.getMinBuildHeight())
  let y = Number(joueur.getY())
  let c = argoSVChute[cle]
  if (y < bas - ARGO_SV_VIDE_MARGE && joueur.isAlive()) {
    if (!c) c = argoSVChute[cle] = { y: y, mis: false }
    if (!c.mis && argoSVRefuse(joueur) && argoSVMettreDeCote(joueur, ARGO_SV_VIDE) > 0) {
      c.mis = true
      joueur.tell(Text.translatable('argo.msg.sauvetage.charme_vide', argoSVMotif(joueur)).red())
    }
    c.y = y
    return
  }
  if (!c) return
  delete argoSVChute[cle]
  if (c.mis) argoSVDefaire(joueur, true)
  else if (c.y < bas - 35 && y > bas && joueur.isAlive() && argoSVTientVide(joueur)) argoSVNoter(joueur, 'Charm of the Void')
}

// Fin du tick : coups mortels survécus (sauvetage), chutes dans le vide ; chaque seconde : recharges d'objet, Death
// Collection Eyes, fin de combat
ServerEvents.tick(event => {
  try {
    event.server.players.forEach(p => {
      try {
        argoSVSurveillerVide(p)
      } catch (err) {
        if (!argoSVVideErreur) console.error('sauvetages (vide) : ' + err)
        argoSVVideErreur = true
      }
    })
    let lets = Object.keys(argoSVLetal)
    let coups = Object.keys(argoSVCoupAnnule)
    if (lets.length > 0 || coups.length > 0) {
      event.server.players.forEach(p => {
        let cle = String(p.uuid)
        let marque = argoSVLetal[cle] || argoSVCoupAnnule[cle]
        if (!marque) return
        delete argoSVLetal[cle]
        delete argoSVCoupAnnule[cle]
        if (p.isAlive() && Number(p.getHealth()) > 0 && !argoSVKO(p)) argoSVIssue(p, marque)
      })
      argoSVLetal = {}
      argoSVCoupAnnule = {}
    }
    if (event.server.tickCount % 20 !== 11) return
    event.server.players.forEach(p => {
      let cle = String(p.uuid)
      if (argoSVCombat[cle] && !argoSVEnCombat(p)) delete argoSVCombat[cle]
      if (argoSVReste(p) <= 0) return
      argoSVAppliquerRecharges(p)
      if (argoSVDissiper(p)) p.setStatusMessage(Text.translatable('argo.msg.sauvetage.collection_dissipee', argoSVMotif(p)).gold())
    })
  } catch (err) {
    console.error('sauvetages (tick) : ' + err)
  }
})

// Reconnexion : objets mis de côté rendus (déconnexion dans le tick même d'un coup mortel)
PlayerEvents.loggedIn(event => {
  try {
    if (argoSVCaches[String(event.player.uuid)]) argoSVDefaire(event.player, true)
    argoSVGardienRendre(event.player)
  } catch (err) {
    console.error('sauvetages (reconnexion) : ' + err)
  }
})
