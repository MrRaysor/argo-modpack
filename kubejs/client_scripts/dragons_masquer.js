// Objets de Dragon Care sans usage dans le pack (server_scripts/dragons.js) : cendres toxiques et bâtiments coupés.
RecipeViewerEvents.removeEntries('item', event => {
  event.remove(['dragoncare:ash_sensor', 'dragoncare:ash_tablets', 'dragoncare:burnt_sheet', 'dragoncare:dracomania_icon'])
})
