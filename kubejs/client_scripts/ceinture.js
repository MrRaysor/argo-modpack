// Seatbelt (ceinture des montures, choix de l'hôte au tour 128) : sa touche par défaut, B, sert déjà au Guide de terrain et au
// mode des bottes de Mekanism (les trois partiraient ensemble). Touche du pack : la virgule (« ; » sur un clavier AZERTY), libre
// dans les réglages de départ du pack et chez l'hôte. Au premier tick du client, une fois tout chargé : une touche encore sur
// B passe à « , » et options.txt est enregistré ; tout autre choix du joueur est gardé. La touche par défaut devient « , »
// (« Réinitialiser » des contrôles y revient ; FieldUtils, accord de l'hôte du 2026-12-11 : champ privé).
// Pas dans un script de démarrage : un appel Java pendant la construction parallèle des mods a figé le client au chargement
// (interblocage entre le balayage des classes de KubeJS et Apothic Spawners, banc du 2026-12-11 ; verifier_kubejs.py le refuse).
let argoCEFait = false

ClientEvents.tick(event => {
  if (argoCEFait) return
  argoCEFait = true
  if (!Platform.isLoaded('seatbelt')) return
  try {
    let virgule = Java.loadClass('com.mojang.blaze3d.platform.InputConstants').getKey('key.keyboard.comma')
    let ceinture = Java.loadClass('b3hav1.seatbelt.Keybind').SEATBELT_KEY
    Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils').writeField(ceinture, 'defaultKey', virgule, true)
    if (String(ceinture.getKey().getName()) !== 'key.keyboard.b') return
    ceinture.setKey(virgule)
    Java.loadClass('net.minecraft.client.KeyMapping').resetMapping()
    Client.options.save()
    console.info('ceinture : touche passée de B à « , »')
  } catch (err) {
    console.error('ceinture : ' + err)
  }
})
