// Enchantements déjà au-dessus de l'acte du joueur (2026-12-06, demande de l'hôte : un joueur a pu en tirer de la table
// avant son plafond, table_enchantement.js ; vu le jour même : Fortune V sur une pioche en or à l'acte III) : bridés au
// niveau de l'acte, jamais retirés. Le niveau d'origine reste dans les données de l'objet (custom_data argo_brides :
// { "<enchantement>": { o: origine, b: niveau bridé } }) et revient avec l'acte (principe de l'utilisateur, 2026-11-30).
// Plafond : règle d'enclume.js (argoEnclumePlafond, acte du joueur qui porte l'objet). Inventaire de chaque joueur en
// ligne relu toutes les deux secondes (sac, armure, main gauche). Les livres ne sont pas bridés : ils ne servent qu'à
// l'enclume, et l'objet qui en reçoit un niveau trop haut l'est ensuite. Un niveau changé par autre chose depuis le
// bridage (meule, nouvel enchantement) efface sa note : rien n'est rendu. Un niveau qu'aucun acte n'ouvre (Tranchant
// VIII : la table s'arrête à VII) reste bridé au plus haut niveau du pack. Hors jeu : scripts/plafonds_enchantements.py.
const ArgoBrideAide = Java.loadClass('net.minecraft.world.item.enchantment.EnchantmentHelper')
const ArgoBrideModifiable = Java.loadClass('net.minecraft.world.item.enchantment.ItemEnchantments$Mutable')
const ArgoBrideEnchantement = Java.loadClass('net.minecraft.world.item.enchantment.Enchantment')
const ArgoBrideComposants = Java.loadClass('net.minecraft.core.component.DataComponents')
const ArgoBrideDonnees = Java.loadClass('net.minecraft.world.item.component.CustomData')
const ArgoBrideNbt = Java.loadClass('net.minecraft.nbt.CompoundTag')
const ArgoBrideTexte = Java.loadClass('net.minecraft.network.chat.Component')
const ARGO_BRIDE_CLE = 'argo_brides'
const ARGO_BRIDE_PERIODE = 40
let argoBrideTicks = 0
let argoBrideErreur = false
let argoBrideVu = false

// Bride ou rend les enchantements d'une pile pour cet acte ; rend [[enchantement, avant, après], ...]
const argoBrider = (pile, acte) => {
  let changes = []
  if (!pile || pile.isEmpty() || String(pile.id) === 'minecraft:enchanted_book') return changes
  let enchs = ArgoBrideAide.getEnchantmentsForCrafting(pile)
  let donnees = pile.get(ArgoBrideComposants.CUSTOM_DATA)
  let tag = donnees && donnees.contains(ARGO_BRIDE_CLE) ? donnees.copyTag() : null
  if (enchs.isEmpty() && !tag) return changes
  let notes = tag ? tag.getCompound(ARGO_BRIDE_CLE) : new ArgoBrideNbt()
  let notesChangees = false
  let presents = {}
  let it = enchs.entrySet().iterator()
  while (it.hasNext()) {
    let entree = it.next()
    let ench = entree.getKey()
    let nom = String(ench.getRegisteredName())
    let n = Number(entree.getIntValue())
    let plafond = argoEnclumePlafond(ench, acte)
    let cible = n
    let note = notes.contains(nom) ? notes.getCompound(nom) : null
    presents[nom] = true
    // Niveau changé par autre chose depuis le bridage, ou note incohérente : elle ne vaut plus
    if (note && (n !== Number(note.getInt('b')) || Number(note.getInt('o')) <= n)) {
      notes.remove(nom)
      notesChangees = true
      note = null
    }
    if (note) {
      let origine = Number(note.getInt('o'))
      cible = Math.min(origine, plafond)
      if (cible >= origine) notes.remove(nom)
      else note.putInt('b', cible)
      if (cible !== n) notesChangees = true
    } else if (n > plafond) {
      let note = new ArgoBrideNbt()
      note.putInt('o', n)
      note.putInt('b', plafond)
      notes.put(nom, note)
      notesChangees = true
      cible = plafond
    }
    if (cible !== n) changes.push([ench, n, cible])
  }
  // Note d'un enchantement disparu (meule) : effacée
  let cles = []
  let itc = notes.getAllKeys().iterator()
  while (itc.hasNext()) cles.push(String(itc.next()))
  cles.forEach(c => {
    if (!presents[c]) {
      notes.remove(c)
      notesChangees = true
    }
  })
  if (changes.length) {
    let modifiable = new ArgoBrideModifiable(enchs)
    changes.forEach(c => modifiable.set(c[0], c[2]))
    ArgoBrideAide.setEnchantments(pile, modifiable.toImmutable())
  }
  if (notesChangees) {
    if (!tag) tag = donnees ? donnees.copyTag() : new ArgoBrideNbt()
    if (notes.isEmpty()) tag.remove(ARGO_BRIDE_CLE)
    else tag.put(ARGO_BRIDE_CLE, notes)
    if (tag.isEmpty()) pile.remove(ArgoBrideComposants.CUSTOM_DATA)
    else pile.set(ArgoBrideComposants.CUSTOM_DATA, ArgoBrideDonnees.of(tag))
  }
  return changes
}

// « Bridé jusqu'à son acte : Pioche en or (Fortune V → Fortune IV) » ; « Rendu avec l'acte : ... »
const argoBrideMessage = (pile, changes) => {
  let texte = ArgoBrideTexte.literal(changes[0][2] < changes[0][1] ? "Bridé jusqu'à son acte : " : "Rendu avec l'acte : ")
  texte.append(pile.getHoverName())
  texte.append(ArgoBrideTexte.literal(' ('))
  changes.forEach((c, i) => {
    if (i > 0) texte.append(ArgoBrideTexte.literal(', '))
    texte.append(ArgoBrideEnchantement.getFullname(c[0], c[1]))
    texte.append(ArgoBrideTexte.literal(' → '))
    texte.append(ArgoBrideEnchantement.getFullname(c[0], c[2]))
  })
  texte.append(ArgoBrideTexte.literal(')'))
  return texte
}

ServerEvents.tick(event => {
  if (++argoBrideTicks % ARGO_BRIDE_PERIODE) return
  let inv = null
  let pile = null
  let changes = null
  let acte = 1
  event.server.players.forEach(j => {
    try {
      acte = argoEnclumeActe(j)
      inv = j.getInventory()
      for (let i = 0; i < inv.getContainerSize(); i++) {
        pile = inv.getItem(i)
        changes = argoBrider(pile, acte)
        if (!changes.length) continue
        j.displayClientMessage(argoBrideMessage(pile, changes), false)
        console.info('brides : ' + j.username + ', acte ' + acte + ', ' + String(pile.id) + ' : ' + changes.map(c =>
          String(c[0].getRegisteredName()) + ' ' + c[1] + ' -> ' + c[2]).join(', '))
      }
      if (!argoBrideVu) {
        argoBrideVu = true
        console.info('brides : premier passage, ' + j.username + ' (acte ' + acte + ')')
      }
    } catch (err) {
      if (!argoBrideErreur) {
        argoBrideErreur = true
        console.error('brides : ' + err)
      }
    }
  })
})
