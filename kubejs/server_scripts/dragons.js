// Dragon Care (choisi par l'hôte le 2026-12-04) : soins et apprivoisement des dragons d'Ice and Fire, donc acte III.
// Réglages du mod : config/dragoncare-common.toml. Coupé là-bas :
// - bâtiments (guilde, campements de chasseurs, forges près des villages) : posés au chargement des chunks, même déjà explorés, en
//   aplanissant le terrain, donc aussi près des bases ; leur butin (cœurs de dragon, acier de dragon) est de l'acte III ;
// - cendres toxiques : le mod lit 9 261 blocs autour de chaque créature chargée toutes les 5 s, pour un danger limité aux nids. Le
//   détecteur et les comprimés, sans objet, n'ont plus de recette (retirés ici, masqués dans JEI par dragons_masquer.js) ;
// - vieillissement des dragons sauvages (réglage d'Ice and Fire gardé) ; écailles et sang : une récolte par jour de jeu, au lieu de
//   85 écailles par minute sur un dragon adulte.
// Ici, ce que ses réglages ne donnent pas :
// 1. Bébés dragons errants du monde normal : à partir de l'acte III (iceandfire.js, entrée dans le monde).
// 2. Repas d'exception : apprivoise un dragon sauvage en trois minutes. Un adulte (stade 4 et 5) refuse : la merveille « Le dragon » de
//    l'Œuvre demande d'élever le sien.
// 3. Affection : au plus Résistance II, Régénération II et Force I (le mod va jusqu'à Résistance IV, Régénération III et Force III : un
//    dragon qui ne meurt plus, au-dessus des armes de l'acte).
if (Platform.isLoaded('dragoncare')) {
  let lien = Java.loadClass('com.dragoncare.taming.BondManager')
  let borner = (table, valeurs) => { for (let i = 0; i < valeurs.length; i++) table[i] = valeurs[i] }
  borner(lien.RESISTANCE_AMP_BY_LEVEL, [-1, 0, 0, 0, 1, 1])
  borner(lien.REGENERATION_AMP_BY_LEVEL, [-1, -1, 0, 0, 0, 1])
  borner(lien.STRENGTH_AMP_BY_LEVEL, [-1, -1, -1, -1, 0, 0])
}

ItemEvents.entityInteracted('dragoncare:exceptional_dragon_meal', event => {
  let dragon = event.target
  if (ARGO_IAF_DRAGONS.indexOf(String(dragon.type)) < 0 || dragon.isTame() || dragon.getDragonStage() < 4) return
  event.player.setStatusMessage(Text.gold('Trop vieux pour changer de maître. Cherchez un dragon plus jeune.'))
  event.cancel()
})

ServerEvents.recipes(event => {
  event.remove({ output: ['dragoncare:ash_sensor', 'dragoncare:ash_tablets'] })
})
