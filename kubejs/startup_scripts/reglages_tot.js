// Runelic ne lit ses réglages qu'au premier besoin : pendant le chargement des données du monde, depuis plusieurs fils à la fois. Ils se gênent
// parfois, et le serveur refuse alors de démarrer (« Failed to load datapacks », vu au banc le 2026-12-04 : un démarrage sur une trentaine).
// Lus ici, une fois, sur le fil principal.
StartupEvents.postInit(event => {
  if (!Platform.isLoaded('runelic')) return
  try {
    Java.loadClass('net.darkhax.runelic.common.impl.RunelicMod').CONFIG.get()
  } catch (err) {
    console.error('reglages_tot : ' + err)
  }
})
