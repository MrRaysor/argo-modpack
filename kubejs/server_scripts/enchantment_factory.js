// Enchantment Factory d'Industrial Foregoing (faille relevée par l'hôte le 2026-12-08). Code lu (EnchantmentFactoryTile,
// 3.6.39) : elle appelle EnchantmentHelper.enchantItem sans liste d'enchantements permis, au niveau choisi dans sa
// fenêtre : un livre y reçoit n'importe quel enchantement du jeu, trésors, malédictions et enchantements des mods compris
// (Mending, Soulbound, livres fabriqués de L2 Complements verrouillés par acte...), dès l'acte II (cadre de machine avancé).
// Même défaut que l'enchanteur d'Oritech, déjà placé à l'acte VI (oritech.js) : même remède. La recette prend deux lingots
// de calorite (Ad Astra, acte VI) au lieu des diamants, et une machine déjà posée ou fabriquée avant ne sert pas avant
// l'acte VI : pose refusée, et un clic sur une machine posée la démonte en objet (elle revient à l'acte VI ; rien n'est
// retiré pour toute la partie). Les niveaux trop hauts déjà obtenus restent bridés par enchantements_brides.js.
// L'Enchantment Applicator (fusion de livres) et l'Extractor ne donnent rien de plus que l'enclume : inchangés.
const ARGO_EF_BLOC = 'industrialforegoing:enchantment_factory'
const ARGO_EF_ACTE = 6

const argoEFOuvert = () => (typeof ARGO_ACTE_OUVERT === 'number' ? ARGO_ACTE_OUVERT : 1) >= ARGO_EF_ACTE

ServerEvents.recipes(event => {
  event.replaceInput({ id: 'industrialforegoing:enchantment_factory' }, 'minecraft:diamond', 'ad_astra:calorite_ingot')
})

BlockEvents.placed(ARGO_EF_BLOC, event => {
  if (argoEFOuvert()) return
  let joueur = event.player
  if (joueur) joueur.tell(Text.red("L'Enchantment Factory ne s'ouvre qu'à l'acte VI."))
  event.cancel()
})

BlockEvents.rightClicked(ARGO_EF_BLOC, event => {
  if (argoEFOuvert()) return
  let fait = false
  try {
    event.level.destroyBlock(event.block.pos, true)
    fait = true
  } catch (err) {
    console.error('enchantment_factory : ' + err)
  }
  if (event.player) {
    event.player.tell(Text.red("L'Enchantment Factory ne s'ouvre qu'à l'acte VI"
      + (fait ? ' : la machine est démontée, gardez-la pour plus tard.' : '.')))
  }
  event.cancel()
})
