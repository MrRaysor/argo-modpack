// Aliments de Cyclic : Saturation corrigée (demande de l'hôte du 2026-12-09 : « la saturation de la Honey Apple est absurde
// pour son prix » ; la Saturation nourrit la régénération naturelle, laissée entière par soins_combat.js).
// Code lu (ItemRegistry de Cyclic 1.14.2, portage 1.21) : les pommes prennent Foods.APPLE.saturation() (2,4, la Saturation
// déjà calculée de la pomme) comme modificateur au lieu de 0,3 : huit fois la Saturation voulue par l'auteur (Honey Apple :
// 16 de nourriture, modificateur 9,6, soit 307 de Saturation, plafonnée à 20 : une pomme remplissait tout).
// Règle : tout aliment de Cyclic au modificateur de 2,4 ou plus le voit divisé par 8 (valeur de l'auteur, effets gardés) ;
// la Honey Apple (une pomme et un seau de miel au Solidifier) reçoit 8 de nourriture et 7,2 de Saturation, à peu près une
// pomme et quatre fioles de miel. Chaque changement est écrit au journal de démarrage (« aliments de Cyclic : … »).
const ArgoACComposants = Java.loadClass('net.minecraft.core.component.DataComponents')
const ArgoACRegistres = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')

ItemEvents.modification(event => {
  event.modify('@cyclic', objet => {
    try {
      let item = objet.item()
      let id = String(ArgoACRegistres.ITEM.getKey(item))
      let f = item.components().get(ArgoACComposants.FOOD)
      if (!f || Number(f.nutrition()) <= 0) return
      let nourriture = Number(f.nutrition())
      let modif = Number(f.saturation()) / (2 * nourriture)
      if (id === 'cyclic:apple_honey') {
        objet.modifyFood(food => { food.nutrition(8); food.saturation(0.45) })
        console.info('aliments de Cyclic : ' + id + ' ' + nourriture + '/' + modif.toFixed(2) + ' -> 8/0.45')
      } else if (modif >= 2.39) {
        objet.modifyFood(food => food.saturation(modif / 8))
        console.info('aliments de Cyclic : ' + id + ' ' + nourriture + '/' + modif.toFixed(2) + ' -> ' + nourriture + '/' + (modif / 8).toFixed(2))
      }
    } catch (err) {
      console.error('aliments de Cyclic : ' + err)
    }
  })
})
