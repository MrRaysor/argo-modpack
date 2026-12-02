// Équipe commune (direction du pack du 2026-11-26 : équipe partagée ; essai à deux du 2026-12-02 : rien ne la formait,
// chaque joueur restait seul). Deux secondes après sa première connexion, chaque joueur entre dans le groupe FTB Teams
// du serveur, « Argo », créé par le premier qui arrive. FTB Quests compte la progression par équipe : la former d'emblée
// évite de perdre celle d'un joueur qui aurait commencé seul. Un joueur déjà dans un groupe n'est pas déplacé ; celui
// qui quitte le groupe n'y est pas remis (une seule fois par joueur, mémoire du joueur).
const ArgoEquipeApi = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')
const ArgoEquipeUuid = Java.loadClass('java.util.UUID')
const ArgoEquipeCouleur = Java.loadClass('dev.ftb.mods.ftblibrary.icon.Color4I')
const ARGO_EQUIPE_NOM = 'Argo'

const argoEquipePlacer = (serveur, joueur) => {
  if (joueur.persistentData.getBoolean('argo_equipe_placee')) return
  let api = ArgoEquipeApi.api()
  if (!api.isManagerLoaded()) return
  let gestion = api.getManager()
  let actuelle = gestion.getTeamForPlayer(joueur)
  if (actuelle.isPresent() && actuelle.get().isPartyTeam()) {
    joueur.persistentData.putBoolean('argo_equipe_placee', true)
    return
  }
  let donnees = serveur.persistentData
  let equipe = null
  let id = String(donnees.getString('argo_equipe'))
  if (id) {
    let trouvee = gestion.getTeamByID(ArgoEquipeUuid.fromString(id))
    if (trouvee.isPresent() && trouvee.get().isPartyTeam()) equipe = trouvee.get()
  }
  if (equipe) {
    equipe.join(joueur)
    console.info('equipe : ' + joueur.username + ' entre dans ' + ARGO_EQUIPE_NOM)
  } else {
    // fromString : rgb(int) est ambigu pour Rhino (KubeJS tente rgb(Vec3) : « Invalid Vec3 input », banc du 2026-12-02)
    equipe = gestion.createPartyTeam(joueur, ARGO_EQUIPE_NOM, "L'équipe d'Argo", ArgoEquipeCouleur.fromString('#2E8B57'))
    donnees.putString('argo_equipe', String(equipe.getId()))
    console.info('equipe : groupe ' + ARGO_EQUIPE_NOM + ' créé par ' + joueur.username)
  }
  joueur.persistentData.putBoolean('argo_equipe_placee', true)
}

PlayerEvents.loggedIn(event => {
  let serveur = event.server
  let joueur = event.player
  // Après FTB Teams, qui installe l'équipe personnelle du joueur à la connexion
  serveur.scheduleInTicks(40, () => {
    try {
      argoEquipePlacer(serveur, joueur)
    } catch (err) {
      console.error('equipe : ' + joueur.username + ' : ' + err)
    }
  })
})
