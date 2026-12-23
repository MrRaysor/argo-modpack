// L'Œuvre posée (startup_scripts/oeuvre.js, scripts/oeuvre.py, docs/etudes/oeuvre.md). Posée sur un bloc (clic droit,
// trois blocs de haut libres), elle devient un socle grec de nuit et d'or portant cinq pièces animées (entités
// d'affichage) : sphère armillaire dont les trois anneaux tournent chacun sur son axe, la nef Argo au centre, la
// couronne des six éclats au-dessus du socle ; une inscription (qui, quand), de la lumière, des étincelles, un carillon.
// Clic droit sur le socle : la fête de fin du voyage pour tout le serveur (une fois par minute) ; accroupi, rien. Cassée,
// elle rend l'objet avec son inscription. Aucun pouvoir, et rien après elle (décision de l'hôte du 2026-12-22).
const ArgoOeuvreAABB = Java.loadClass('net.minecraft.world.phys.AABB')
const ArgoOeuvreParticules = Java.loadClass('net.minecraft.core.particles.ParticleTypes')
const ArgoOeuvreComposants = Java.loadClass('net.minecraft.core.component.DataComponents')
const ArgoOeuvreDonnees = Java.loadClass('net.minecraft.world.item.component.CustomData')
const ArgoOeuvreLore = Java.loadClass('net.minecraft.world.item.component.ItemLore')
const ArgoOeuvreNbt = Java.loadClass('net.minecraft.nbt.CompoundTag')
const ArgoOeuvreListe = Java.loadClass('java.util.ArrayList')
const ArgoOeuvreEquipes = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')

// [rôle, custom_model_data, centre au-dessus du pied du bloc (16 = un bloc), échelle, axe, degrés par seconde] :
// mêmes valeurs que scripts/oeuvre.py (ECHELLE_*, HAUTEUR_*, scene()), qui en rend l'aperçu
const ARGO_OEUVRE_PIECES = [
  ['anneau_1', 1, 31, 0.72, 'y', 12],
  ['anneau_2', 2, 31, 0.72, 'x', 16],
  ['anneau_3', 3, 31, 0.72, 'z', 21],
  ['nef', 4, 31, 0.72, 'y', -6],
  ['couronne', 5, 19, 0.85, 'y', 9]
]
// Sceaux de l'acte VI : chacun est rendu à sa quête (acte6/sceau_<domaine>), trois au choix ouvrent la quête de l'Œuvre
// (acte6/trois_sceaux). Même liste que ARGO_SCEAUX_ACTE6 (startup_scripts/oeuvre.js) ; contrôle : scripts/quetes.py verifier
const ARGO_OEUVRE_SCEAUX = ['energie', 'exploration', 'nuit', 'contrats', 'recolte']
const ARGO_OEUVRE_PAS = 40            // ticks entre deux mises à jour ; le client interpole entre elles
const ARGO_OEUVRE_INSCRIPTION = 2.95  // hauteur de l'inscription au-dessus du pied du bloc, en blocs
const argoOeuvreFetes = {}            // dernière fête par socle (heure du jeu)

const argoOeuvreHorloge = niveau => {
  try { return Number(niveau.getLevelData().getGameTime()) } catch (err) { return Number(niveau.gameTime) }
}

// Titre à l'écran de tous (quoi : times, subtitle ou title ; composant JSON traduit)
const argoOeuvreTitre = (serveur, quoi, composant) => serveur.runCommandSilent('title @a ' + quoi + ' ' + composant)

const argoOeuvreAncre = pos => 'argo_oeuvre_' + pos.x + '_' + pos.y + '_' + pos.z

// Quaternion [x, y, z, w] d'une rotation de « degres » autour d'un axe
const argoOeuvreQuat = (axe, degres) => {
  let a = degres * Math.PI / 360
  let s = Math.sin(a)
  return [axe === 'x' ? s : 0.0, axe === 'y' ? s : 0.0, axe === 'z' ? s : 0.0, Math.cos(a)]
}

const argoOeuvreTransformation = (piece, secondes) => {
  let e = piece[3]
  let angle = ((piece[5] * secondes) % 360 + 360) % 360
  return { translation: [0.0, 0.0, 0.0], left_rotation: argoOeuvreQuat(piece[4], angle), scale: [e, e, e],
    right_rotation: [0.0, 0.0, 0.0, 1.0] }
}

const argoOeuvrePoserPiece = (niveau, pos, piece, secondes) => {
  let e = niveau.createEntity('minecraft:item_display')
  e.setPosition(pos.x + 0.5, pos.y + piece[2] / 16, pos.z + 0.5)
  e.mergeNbt({
    Tags: ['argo_oeuvre', 'argo_oeuvre_' + piece[0], piece[2] === 31 ? 'argo_oeuvre_sphere' : 'argo_oeuvre_bas',
      argoOeuvreAncre(pos)],
    item: { id: 'argo:oeuvre_piece', count: 1, components: { 'minecraft:custom_model_data': piece[1] } },
    item_display: 'none',
    transformation: argoOeuvreTransformation(piece, secondes),
    interpolation_duration: 0,
    view_range: 1.5
  })
  e.spawn()
}

const argoOeuvrePoserInscription = (niveau, pos, texte) => {
  let e = niveau.createEntity('minecraft:text_display')
  e.setPosition(pos.x + 0.5, pos.y + ARGO_OEUVRE_INSCRIPTION, pos.z + 0.5)
  e.mergeNbt({
    Tags: ['argo_oeuvre', 'argo_oeuvre_inscription', argoOeuvreAncre(pos)],
    text: texte,
    billboard: 'center',
    alignment: 'center',
    line_width: 240,
    background: 1342177280,  // noir à 31 % d'opacité (0x50000000)
    shadow: true,
    view_range: 0.2,
    transformation: { translation: [0.0, 0.0, 0.0], left_rotation: [0.0, 0.0, 0.0, 1.0], scale: [0.5, 0.5, 0.5],
      right_rotation: [0.0, 0.0, 0.0, 1.0] }
  })
  e.spawn()
}

// Entités d'affichage d'un socle, par rôle ; doublons retirés, comme les panneaux d'étoiles de la 0.4.0 (retirés le 2026-12-22)
const argoOeuvreEntites = (niveau, pos) => {
  let ancre = argoOeuvreAncre(pos)
  let boite = new ArgoOeuvreAABB(pos.x - 1, pos.y - 1, pos.z - 1, pos.x + 2, pos.y + 5, pos.z + 2)
  let par = {}
  niveau.getEntities(null, boite).forEach(e => {
    let tags = e.getTags()
    if (!tags.contains(ancre)) return
    let role = tags.contains('argo_oeuvre_inscription') ? 'inscription' : null
    ARGO_OEUVRE_PIECES.forEach(p => { if (tags.contains('argo_oeuvre_' + p[0])) role = p[0] })
    if (!role) {
      if (tags.contains('argo_oeuvre_constellation')) e.discard()
      return
    }
    if (par[role]) e.discard()
    else par[role] = e
  })
  return par
}

// Pose ce qui manque, puis donne à chaque pièce sa position à venir (le client l'atteint en ARGO_OEUVRE_PAS ticks)
const argoOeuvreEntretenir = (niveau, bloc, temps) => {
  let pos = bloc.pos
  let par = argoOeuvreEntites(niveau, pos)
  let cible = (temps + ARGO_OEUVRE_PAS) / 20
  ARGO_OEUVRE_PIECES.forEach(p => {
    let e = par[p[0]]
    if (!e) {
      argoOeuvrePoserPiece(niveau, pos, p, temps / 20)
      return
    }
    e.mergeNbt({ transformation: argoOeuvreTransformation(p, cible), start_interpolation: 0,
      interpolation_duration: ARGO_OEUVRE_PAS })
  })
  if (!par.inscription) {
    let texte = ''
    try { texte = String(bloc.getEntity().data.getString('inscription')) } catch (err) { texte = '' }
    if (texte) argoOeuvrePoserInscription(niveau, pos, texte)
  }
}

const argoOeuvreRetirer = (niveau, pos) => {
  let par = argoOeuvreEntites(niveau, pos)
  Object.keys(par).forEach(r => par[r].discard())
}

// Étincelles autour de la sphère et des éclats ; carillon de temps en temps
const argoOeuvreEtincelles = (niveau, pos, temps) => {
  let x = pos.x + 0.5
  let z = pos.z + 0.5
  let a = Math.random() * Math.PI * 2
  let r = 0.5 + Math.random() * 0.35
  niveau.spawnParticles(ArgoOeuvreParticules.END_ROD, false, x + Math.cos(a) * r, pos.y + 1.55 + Math.random() * 0.8,
    z + Math.sin(a) * r, 0, 1, 0, 0, 0.012)
  if (Math.random() < 0.6) {
    let b = Math.random() * Math.PI * 2
    niveau.spawnParticles(ArgoOeuvreParticules.WAX_ON, false, x + Math.cos(b) * 0.38, pos.y + 1.15,
      z + Math.sin(b) * 0.38, 0, 1, 0, 0, 0.06)
  }
  if (temps % 160 < 10 && Math.random() < 0.5) {
    niveau.server.runCommandSilent('execute in ' + niveau.dimension + ' positioned ' + x + ' '
      + (pos.y + 1.5) + ' ' + z + ' run playsound minecraft:block.amethyst_block.chime block @a[distance=..16] ~ ~ ~ '
      + '0.6 ' + (0.8 + Math.random() * 0.7).toFixed(2))
  }
}

BlockEvents.blockEntityTick('argo:oeuvre_trophee', event => {
  let niveau = event.level
  if (niveau.isClientSide()) return
  let temps = argoOeuvreHorloge(niveau)
  if (temps % ARGO_OEUVRE_PAS < 10) argoOeuvreEntretenir(niveau, event.block, temps)
  argoOeuvreEtincelles(niveau, event.block.pos, temps)
})

// Inscription : l'équipage (membres de l'équipe FTB du poseur, sinon joueurs connectés), la date et le jour du voyage
const argoOeuvreNouvelleInscription = (joueur, niveau) => {
  let noms = []
  try {
    let equipe = ArgoOeuvreEquipes.api().getManager().getTeamForPlayer(joueur)
    if (equipe.isPresent()) {
      let cache = joueur.server.getProfileCache()
      equipe.get().getMembers().forEach(u => {
        let profil = cache.get(u)
        if (profil.isPresent()) noms.push(String(profil.get().getName()))
      })
    }
  } catch (err) {
    console.warn('oeuvre : équipe illisible (' + err + '), joueurs connectés à la place')
  }
  if (!noms.length) joueur.server.getPlayerList().getPlayers().forEach(p => noms.push(String(p.username)))
  noms.sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1)
  let d = new Date()
  let jour = 1
  try { jour = Math.floor(Number(niveau.getLevelData().getDayTime()) / 24000) + 1 } catch (err) { jour = 1 }
  // Composants traduits (argo_textes/lang) : chacun lit l'inscription dans sa langue ; les noms restent tels quels
  let quand = { translate: jour === 1 ? 'argo.msg.oeuvre.erigee_premier' : 'argo.msg.oeuvre.erigee', color: 'gray',
    italic: true, 'with': [String(d.getDate()), { translate: 'argo.msg.oeuvre.mois.' + (d.getMonth() + 1) },
      String(d.getFullYear()), String(jour)] }
  return JSON.stringify([
    { translate: 'argo.msg.oeuvre.titre', color: 'gold', bold: true }, { text: '\n' },
    quand, { text: '\n' },
    { text: noms.join(' · '), color: 'white' }
  ])
}

// Composant d'une partie de l'inscription (traduite, ou texte des inscriptions d'avant le 2026-12-16)
const argoOeuvrePartie = p => {
  if (p && p.translate) {
    let args = (p['with'] || []).map(a => (a && a.translate) ? Text.translate(a.translate) : String(a))
    if (args.length === 4) return Text.translate(p.translate, args[0], args[1], args[2], args[3])
    return Text.translate(p.translate)
  }
  return Text.of(String(p && p.text ? p.text : '').replace(/\n$/, ''))
}

// Lignes de l'inscription (sans les retours à la ligne), en composants
const argoOeuvreLignes = inscription => {
  try {
    return JSON.parse(inscription).filter(p => !(p && p.text === '\n')).map(argoOeuvrePartie)
  } catch (err) {
    return []
  }
}

// La fête de fin du voyage : titre pour chacun, son de défi accompli, feux d'artifice autour du socle
const argoOeuvreFete = (niveau, pos, joueur) => {
  let serveur = niveau.server
  let cle = String(niveau.dimension) + argoOeuvreAncre(pos)
  let temps = argoOeuvreHorloge(niveau)
  if (argoOeuvreFetes[cle] && temps - argoOeuvreFetes[cle] < 1200) return false
  argoOeuvreFetes[cle] = temps
  argoOeuvreTitre(serveur, 'times', '20 100 40')
  argoOeuvreTitre(serveur, 'subtitle', JSON.stringify({ translate: 'argo.msg.oeuvre.fete',
    'with': [String(joueur.username)], color: 'gold' }))
  argoOeuvreTitre(serveur, 'title', JSON.stringify({ translate: 'argo.msg.oeuvre.fete_titre',
    color: 'light_purple', bold: true }))
  serveur.runCommandSilent('execute as @a at @s run playsound minecraft:ui.toast.challenge_complete master @s ~ ~ ~ 1 1')
  let ou = 'execute in ' + niveau.dimension + ' positioned ' + (pos.x + 0.5) + ' ' + (pos.y + 1) + ' '
    + (pos.z + 0.5) + ' run '
  ;[[3, 0], [-3, 0], [0, 3], [0, -3]].forEach(d => {
    serveur.runCommandSilent(ou + 'summon minecraft:firework_rocket ~' + d[0] + ' ~ ~' + d[1]
      + ' {LifeTime:30,FireworksItem:{id:"minecraft:firework_rocket",count:1,components:{"minecraft:fireworks":'
      + '{flight_duration:1,explosions:[{shape:"star",colors:[I;16766720,11141290],fade_colors:[I;16777215],'
      + 'has_trail:true,has_twinkle:true}]}}}}')
  })
  niveau.spawnParticles(ArgoOeuvreParticules.TOTEM_OF_UNDYING, true, pos.x + 0.5, pos.y + 1.9, pos.z + 0.5, 0.6, 0.6,
    0.6, 60, 0.4)
  return true
}

// Pose : clic droit sur un bloc, l'Œuvre en main ; un bloc qui ouvre un écran garde son clic (accroupi : on pose)
BlockEvents.rightClicked(event => {
  let pile = event.item
  if (!pile || String(pile.id) !== 'argo:oeuvre') return
  let joueur = event.player
  let clique = event.block
  let niveau = clique.level
  let menu = null
  try { menu = clique.blockState.getMenuProvider(niveau, clique.pos) } catch (err) { menu = null }
  if (menu && !joueur.isShiftKeyDown()) return
  argoOeuvreEriger(joueur, niveau, clique.offset(event.facing), pile)
  event.cancel()  // en dernier : il sort du gestionnaire par une exception, rien ne s'exécute après lui
})

// Érige l'Œuvre en « cible » (LevelBlock) depuis la pile tenue ; vrai si elle est posée
const argoOeuvreEriger = (joueur, niveau, cible, pile) => {
  if (!cible.blockState.canBeReplaced() || !cible.up.blockState.canBeReplaced()
      || !cible.up.up.blockState.canBeReplaced()) {
    joueur.setStatusMessage(Text.translate('argo.msg.oeuvre.place').gold())
    return false
  }
  let inscription = ''
  try {
    let donnees = pile.get(ArgoOeuvreComposants.CUSTOM_DATA)
    if (donnees) inscription = String(donnees.copyTag().getString('argo_oeuvre_inscription'))
  } catch (err) { inscription = '' }
  if (!inscription) inscription = argoOeuvreNouvelleInscription(joueur, niveau)
  cible.set('argo:oeuvre_trophee')
  let be = cible.getEntity()
  if (be) {
    be.data.putString('inscription', inscription)
    be.save()
  }
  if (!joueur.isCreative()) pile.shrink(1)
  niveau.server.runCommandSilent('execute in ' + niveau.dimension + ' positioned ' + (cible.x + 0.5) + ' '
    + (cible.y + 1) + ' ' + (cible.z + 0.5) + ' run playsound minecraft:block.beacon.activate block @a[distance=..32] '
    + '~ ~ ~ 1 0.8')
  argoOeuvreEntretenir(niveau, cible, argoOeuvreHorloge(niveau))
  argoOeuvreFete(niveau, cible.pos, joueur)
  console.info('oeuvre : érigée par ' + joueur.username + ' en ' + cible.x + ' ' + cible.y + ' ' + cible.z)
  return true
}

// L'objet en l'air : rappel de la façon de faire
ItemEvents.rightClicked('argo:oeuvre', event => {
  event.player.setStatusMessage(Text.translate('argo.msg.oeuvre.poser').gold())
})

// Clic droit sur le socle, quoi qu'on ait en main : la fête (une fois par minute). Accroupi : rien, le clic reste au jeu
BlockEvents.rightClicked('argo:oeuvre_trophee', event => {
  if (String(event.hand) !== 'MAIN_HAND' || event.player.isShiftKeyDown()) return
  argoOeuvreFete(event.block.level, event.block.pos, event.player)
  event.cancel()  // en dernier, comme à la pose
})

// Cassée : les pièces s'en vont, l'objet revient avec son inscription (au tick suivant, si le bloc est bien parti :
// une casse annulée par un autre mod ne doit rien dupliquer)
BlockEvents.broken('argo:oeuvre_trophee', event => {
  let bloc = event.block
  let niveau = bloc.level
  let pos = bloc.pos
  let inscription = ''
  try { inscription = String(bloc.getEntity().data.getString('inscription')) } catch (err) { inscription = '' }
  niveau.server.scheduleInTicks(1, () => argoOeuvreDemolie(niveau, pos, inscription))
})

// Après la casse : pièces retirées, objet rendu avec son inscription (rien si le socle est toujours là)
const argoOeuvreDemolie = (niveau, pos, inscription) => {
  if (String(niveau.getBlock(pos).id) === 'argo:oeuvre_trophee') return false
  argoOeuvreRetirer(niveau, pos)
  let pile = Item.of('argo:oeuvre')
  if (inscription) {
    let tag = new ArgoOeuvreNbt()
    tag.putString('argo_oeuvre_inscription', inscription)
    pile.set(ArgoOeuvreComposants.CUSTOM_DATA, ArgoOeuvreDonnees.of(tag))
    let lignes = new ArgoOeuvreListe()
    argoOeuvreLignes(inscription).slice(1).forEach(l => lignes.add(Text.gray(l)))
    pile.set(ArgoOeuvreComposants.LORE, new ArgoOeuvreLore(lignes))
  }
  niveau.getBlock(pos).popItem(pile)
  return true
}

// Pièces orphelines (socle retiré autrement qu'en le cassant) : retirées une fois par minute
ServerEvents.tick(event => {
  let serveur = event.server
  if (serveur.tickCount % 1200 !== 0) return
  serveur.runCommandSilent('execute as @e[type=item_display,tag=argo_oeuvre_sphere] at @s unless block ~ ~-1.9375 ~ '
    + 'argo:oeuvre_trophee run kill @s')
  serveur.runCommandSilent('execute as @e[type=item_display,tag=argo_oeuvre_bas] at @s unless block ~ ~-1.1875 ~ '
    + 'argo:oeuvre_trophee run kill @s')
  serveur.runCommandSilent('execute as @e[type=text_display,tag=argo_oeuvre_inscription] at @s unless block '
    + '~ ~-' + ARGO_OEUVRE_INSCRIPTION + ' ~ argo:oeuvre_trophee run kill @s')
})
