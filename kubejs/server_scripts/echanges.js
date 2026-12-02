// Échanges des villageois et du marchand ambulant (relevé du 2026-11-29, docs/etudes/verrous.md) : rien d'un acte pas
// encore ouvert. Le scribe d'Ice and Fire vendait os et chair de dragon (acte III) dès l'acte I, le sorcier louche
// d'Ars Nouveau la tablette du rituel de vol (acte III). Principe de l'utilisateur (2026-11-30) : verrouiller par
// acte, jamais pour toute la partie. Chaque échange est donc enveloppé quand le jeu assemble les échanges : au moment
// où un marchand tire ses offres (nouveau palier d'un villageois, arrivée d'un marchand ambulant), une offre dont la
// marchandise est une matière d'acte (ARGO_MATIERES_ACTE) ou un objet surveillé (ARGO_ATTENDUS_ACTE ; tous deux dans
// butin_donnees.js, générés) d'un acte pas encore ouvert (ARGO_ACTE_OUVERT, actes.js) est retirée ; un échange à
// tirage (livres, rituels...) retente plusieurs fois avant de céder sa place. Les marchands des dimensions de
// DivineRPG vendent dans la monnaie de leur dimension : laissés.
// Variables en `let` hors des `try` (piège de Rhino, docs/pieges/outils.md).
const ArgoEchObjets = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').ITEM
const ArgoEchListing = Java.loadClass('net.minecraft.world.entity.npc.VillagerTrades$ItemListing')
let argoEchErreur = false

const argoEchSignaler = (ou, err) => {
  if (argoEchErreur) return
  argoEchErreur = true
  console.error('échanges : ' + ou + ' : ' + err)
}

// Acte d'un objet (0 : aucun verrou)
const argoEchActe = id => Math.max(ARGO_MATIERES_ACTE[id] || 0, ARGO_ATTENDUS_ACTE[id] || 0)

// Échange enveloppé : son offre n'est faite que si sa marchandise appartient à un acte ouvert (en cas d'erreur,
// l'offre d'origine passe : un échange ne doit jamais empêcher un marchand d'exister)
const argoEchEnvelopper = liste => new ArgoEchListing({
  getOffer: (marchand, hasard) => {
    let offre = null
    let id = ''
    for (let k = 0; k < 8; k++) {
      offre = liste.getOffer(marchand, hasard)
      if (!offre) return null
      try {
        id = String(ArgoEchObjets.getKey(offre.getResult().getItem()))
      } catch (err) {
        argoEchSignaler('marchandise', err)
        return offre
      }
      if (argoEchActe(id) <= ARGO_ACTE_OUVERT) return offre
    }
    return null
  }
})

const argoEchEnvelopperListe = liste => {
  if (!liste) return
  for (let i = 0; i < liste.size(); i++) liste.set(i, argoEchEnvelopper(liste.get(i)))
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.village.VillagerTradesEvent'), event => {
  let echanges = null
  try {
    echanges = event.getTrades()
    // Int2ObjectMap de fastutil : méthodes Java accessibles (paliers 1 à 5)
    for (let palier = 1; palier <= 5; palier++) argoEchEnvelopperListe(echanges.get(palier))
  } catch (err) {
    argoEchSignaler(String(event.getType()), err)
  }
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.village.WandererTradesEvent'), event => {
  try {
    argoEchEnvelopperListe(event.getGenericTrades())
    argoEchEnvelopperListe(event.getRareTrades())
  } catch (err) {
    argoEchSignaler('marchand ambulant', err)
  }
})
