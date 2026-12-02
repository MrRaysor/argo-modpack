// L'Œuvre (quetes/oeuvre.toml, startup_scripts/oeuvre.js) : la tenir et l'utiliser (clic droit) célèbre la fin du
// voyage pour tout le serveur : titre à chaque joueur connecté, son de défi accompli, feux d'artifice autour du
// porteur. Rien d'autre : l'Œuvre ne donne aucun pouvoir. Une fois par minute au plus (temps de recharge de l'objet).
ItemEvents.rightClicked('argo:oeuvre', event => {
  let joueur = event.player
  if (!joueur || joueur.cooldowns.isOnCooldown(event.item.item)) return
  joueur.cooldowns.addCooldown(event.item.item, 1200)
  let serveur = event.server
  let nom = joueur.username
  serveur.runCommandSilent('title @a times 20 100 40')
  serveur.runCommandSilent('title @a subtitle {"text":"' + nom + ' et les siens ont accompli l\'Œuvre","color":"gold"}')
  serveur.runCommandSilent('title @a title {"text":"Argo","color":"light_purple","bold":true}')
  serveur.runCommandSilent('execute as @a at @s run playsound minecraft:ui.toast.challenge_complete master @s ~ ~ ~ 1 1')
  ;[[3, 0], [-3, 0], [0, 3], [0, -3]].forEach(d => {
    serveur.runCommandSilent('execute at ' + nom + ' run summon minecraft:firework_rocket ~' + d[0] + ' ~1 ~' + d[1]
      + ' {LifeTime:30,FireworksItem:{id:"minecraft:firework_rocket",count:1,components:{"minecraft:fireworks":'
      + '{flight_duration:1,explosions:[{shape:"star",colors:[I;16766720,11141290],fade_colors:[I;16777215],'
      + 'has_trail:true,has_twinkle:true}]}}}}')
  })
  event.cancel()
})
