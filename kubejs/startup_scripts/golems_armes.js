// Armes de golem de Modular Golems ramenées sous le plafond de dégâts de leur acte (choix de l'utilisateur, tour 41 :
// les golems restent sous le même plafond par acte que les armes ; docs/etudes/verrous.md, section Compagnons).
// Un golem frappe au plus une fois par seconde (GolemMeleeGoal : 20 / min(1, vitesse d'attaque) ticks) ; ses dégâts
// sont l'attribut ATTACK_DAMAGE : matière des bras (données, pack/kubejs/data/*/modulargolems_config/materials/),
// + 2 par niveau d'amélioration d'attaque (quartz, « Attack Upgrade V » : 5 niveaux au plus, +10, dès l'acte I),
// + l'arme : épée et lance ajoutent des dégâts (ADD_VALUE), la hache un pourcentage de la base (ADD_MULTIPLIED_BASE).
// D'origine : fer +6 ou +30 %, diamant +8 ou +40 % (acte I), netherite +10 ou +50 % (acte II), lance lourde +10 :
// avec l'amélioration, une épée en diamant seule passait déjà le plafond de l'acte I (16). Portée et balayage gardés.
// [dégâts ajoutés, pourcentage] par arme
const ARGO_GOLEM_ARMES = {
  'modulargolems:iron_golem_sword': [1, 0], 'modulargolems:iron_golem_spear': [1, 0],
  'modulargolems:iron_golem_axe': [0, 0.05],
  'modulargolems:diamond_golem_sword': [2, 0], 'modulargolems:diamond_golem_spear': [2, 0],
  'modulargolems:diamond_golem_axe': [0, 0.08],
  'modulargolems:netherite_golem_sword': [3, 0], 'modulargolems:netherite_golem_spear': [3, 0],
  'modulargolems:netherite_golem_axe': [0, 0.1],
  'modulargolems:heavy_golem_spear': [3, 0]
}
const ArgoGolemAttributs = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
const ArgoGolemModificateur = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier')
const ArgoGolemOperation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation')
const ArgoGolemEmplacements = Java.loadClass('net.minecraft.world.entity.EquipmentSlotGroup')
const ArgoGolemId = Java.loadClass('net.minecraft.resources.ResourceLocation')

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.ItemAttributeModifierEvent'), event => {
  let valeurs = ARGO_GOLEM_ARMES[String(event.itemStack.id)]
  if (!valeurs) return
  event.removeAllModifiersFor(ArgoGolemAttributs.ATTACK_DAMAGE)
  event.addModifier(ArgoGolemAttributs.ATTACK_DAMAGE, new ArgoGolemModificateur(
    ArgoGolemId.fromNamespaceAndPath('modulargolems', 'weapon_attack_add'), valeurs[0], ArgoGolemOperation.ADD_VALUE),
    ArgoGolemEmplacements.MAINHAND)
  event.addModifier(ArgoGolemAttributs.ATTACK_DAMAGE, new ArgoGolemModificateur(
    ArgoGolemId.fromNamespaceAndPath('modulargolems', 'weapon_attack_percent'), valeurs[1],
    ArgoGolemOperation.ADD_MULTIPLIED_BASE), ArgoGolemEmplacements.MAINHAND)
})
