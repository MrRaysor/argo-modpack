// Chantier E (docs/etudes/spartan-l2artifacts.md) : lancers de Spartan Weaponry et de son extension Ice and Fire.
// Le projectile prend ses dégâts du champ de l'objet (ThrowingWeaponItem.getDirectAttackDamage, ThrowableMeleeWeaponTrait
// .releaseUsing : dégâts du mod), pas de l'attribut de mêlée qu'equipement.js règle. Un lancer au-dessus du haut de la tranche
// de son acte (2 coups par seconde sur une même cible, invulnérabilité de coup) est ramené ici par le facteur de son arme
// (ARGO_LANCERS_SPARTAN, spartan_lancers_donnees.js, généré par evaluations/spartan-l2artifacts/outils/recenser.py).
// Lancer d'un joueur seulement, avant les filets du pack (priorité haute). Essai : zz_essai_spartan.js (cas 10 et 11).
const ArgoLancerProjectile = Java.loadClass('org.xiyu.spartanweaponryunofficial.entity.projectile.ThrowingWeaponEntity')
const ArgoLancerPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')

NativeEvents.onEvent(ArgoLancerPriorite.HIGH,
  Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  try {
    let source = event.getSource()
    let direct = source.immediate
    if (!(direct instanceof ArgoLancerProjectile)) return
    let auteur = source.actual
    if (!auteur || !auteur.isPlayer()) return
    let arme = direct.getWeaponItem()
    if (!arme || arme.isEmpty()) return
    let f = ARGO_LANCERS_SPARTAN[String(arme.id)]
    if (f !== undefined) event.setAmount(event.getAmount() * f)
  } catch (err) {
    console.error('spartan_lancers : ' + err)
  }
})
