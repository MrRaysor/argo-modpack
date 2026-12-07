// Boussoles de la nature et de l'explorateur (demande d'un joueur, formule choisie par l'hôte le 2026-12-02 :
// « gagnées, puis payées à l'usage »). Aucune recette de fabrication : Nature's Compass récompense le palier
// 25 créatures du Guide de terrain (quetes/trophees.toml), Explorer's Compass la victoire sur un boss de l'acte I
// (quetes/acte1.toml), une par équipe. La réparation avec une boussole reste. Coûts d'usage (2 niveaux par recherche,
// 3 pour les cibles rares, 8 recherches avant réparation, aiguille seule, la plus proche puis jusqu'à 5 suivantes au même prix
// (demande de l'hôte, 2026-12-06), pas de téléportation) :
// config/naturescompass-common.toml et config/explorerscompass-common.toml. Recettes retirées contrôlées par
// progression/etapes.json (coupes.recettes).
ServerEvents.recipes(event => {
  event.remove({ id: 'naturescompass:natures_compass' })
  event.remove({ id: 'explorerscompass:explorers_compass' })
})
