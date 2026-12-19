// Touches par défaut du pack (regroupe l'ancien client_scripts/ceinture.js ; choix de l'hôte du 2026-12-11 pour Seatbelt et
// du 2026-12-17 pour les autres, docs/etudes/qualite.md). Pour chaque touche : la valeur par défaut devient celle du pack
// (« Réinitialiser » des contrôles y revient ; FieldUtils, accord de l'hôte du 2026-12-11 : champ privé) ; une seule fois par
// installation, une touche encore sur l'ancienne valeur par défaut passe à la nouvelle. Un choix du joueur est toujours gardé, et
// une touche remise ensuite à l'ancienne valeur n'est plus déplacée : les changements faits sont notés dans
// local/argo_touches.json. Au premier tick du client, une fois tout chargé : un appel Java pendant la construction parallèle
// des mods a figé le client au chargement (banc du 2026-12-11 ; verifier_kubejs.py refuse un script de démarrage qui le fait).
// [nom de la touche, ancienne touche par défaut, nouvelle] ; 'key.keyboard.unknown' : déliée.
const ARGO_TOUCHES = [
  // Seatbelt : B servait déjà au Guide de terrain et aux bottes de Mekanism ; virgule (« ; » en AZERTY)
  ['key.seatbelt.toggle', 'key.keyboard.b', 'key.keyboard.comma'],
  // Guide de terrain : B partagé avec le sac (Sophisticated Backpacks) et les bottes de Mekanism. J est pris (jambières de
  // Mekanism) : apostrophe (« ù » en AZERTY), seule touche de lettre ou de ponctuation libre de toutes les touches enregistrées
  ['key.fieldguide.open', 'key.keyboard.b', 'key.keyboard.apostrophe'],
  // Kubedex de KubeJS (outil de développeur) et verrou de rotation de Quark (construction) : K reste aux compétences
  ['key.kubejs.kubedex', 'key.keyboard.k', 'key.keyboard.unknown'],
  ['quark.keybind.lock_rotation', 'key.keyboard.k', 'key.keyboard.unknown'],
  // Chantiers E et F (2026-12-17) : touches par défaut lues dans les jars, toutes déjà prises (client du banc) ; déliées, les
  // objets s'ouvrent aussi au clic droit. Carquois de Spartan (I : Dank Storage), sacoche d'Occultism (B : sac de Sophisticated
  // Backpacks, bottes de Mekanism), sac de l'Ender (V : six actions, dont le carquois de Supplementaries), télécommande de
  // stockage (N : mode de Mekanism, nom des animaux d'Inventory Pets)
  ['key.spartan_weaponry_unofficial.access_quiver', 'key.keyboard.i', 'key.keyboard.unknown'],
  ['key.occultism.backpack', 'key.keyboard.b', 'key.keyboard.unknown'],
  ['key.occultism.ender_bag', 'key.keyboard.v', 'key.keyboard.unknown'],
  ['key.occultism.storage_remote', 'key.keyboard.n', 'key.keyboard.unknown']
]
const ARGO_TOUCHES_NOTE = 'local/argo_touches.json'
let argoTouchesFait = false

ClientEvents.tick(event => {
  if (argoTouchesFait) return
  argoTouchesFait = true
  try {
    let Entree = Java.loadClass('com.mojang.blaze3d.platform.InputConstants')
    let Champs = Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils')
    let note = {}
    try {
      let lue = JsonIO.read(ARGO_TOUCHES_NOTE)
      if (lue) Object.keys(lue).forEach(k => { note[k] = String(lue[k]) })
    } catch (err) {
      // pas encore de note : première fois sur cette installation
    }
    let changees = []
    let notees = 0
    Client.options.keyMappings.forEach(touche => {
      let nom = String(touche.getName())
      ARGO_TOUCHES.forEach(r => {
        if (r[0] !== nom) return
        let nouvelle = Entree.getKey(r[2])
        Champs.writeField(touche, 'defaultKey', nouvelle, true)
        if (note[nom]) return
        note[nom] = r[2]
        notees++
        if (String(touche.getKey().getName()) !== r[1]) return
        touche.setKey(nouvelle)
        changees.push(nom + ' ' + r[1] + ' -> ' + r[2])
      })
    })
    if (changees.length > 0) {
      Java.loadClass('net.minecraft.client.KeyMapping').resetMapping()
      Client.options.save()
    }
    if (notees > 0) JsonIO.write(ARGO_TOUCHES_NOTE, note)
    console.info('touches : ' + (changees.length ? changees.join(', ') : 'rien à changer') + ' ; ' + notees + ' notée(s)')
  } catch (err) {
    console.error('touches : ' + err)
  }
})
