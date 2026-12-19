// Simple Backups (choix de l'hôte du 2026-12-17, docs/etudes/qualite.md) : « Backup started... » et « Backup completed in … »
// ne s'affichent plus dans le chat, au démarrage et toutes les 2 h de jeu. Les sauvegardes continuent et restent dans le
// journal du serveur (« Backup started... », « Backup completed in … », écrits par le mod lui-même). Un échec
// (simplebackups.backup_failed_*) reste affiché : le réglage `sendMessages` du mod les aurait coupés aussi.
// Le mod envoie une clé de traduction aux clients qui l'ont (tous), un texte anglais sinon : les deux formes sont reconnues.
const ARGO_SAUVEGARDES_MUETTES = ['simplebackups.backup_started', 'simplebackups.backup_finished']

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.client.event.ClientChatReceivedEvent$System'), event => {
  try {
    let message = event.getMessage()
    let contenu = String(message.getContents())
    let texte = String(message.getString())
    if (ARGO_SAUVEGARDES_MUETTES.some(k => contenu.indexOf("'" + k + "'") >= 0)
      || texte.indexOf('Backup started...') === 0 || texte.indexOf('Backup completed in ') === 0) event.setCanceled(true)
  } catch (err) {
    console.error('sauvegardes (chat) : ' + err)
  }
})
