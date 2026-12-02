# Argo : surcharge de Stellarity 3.1.0 (variante sans effets, non appelée par le mod) ; succès au 5e poisson.
scoreboard players add @s stellarity.items.fish.crystal_heartfish.total_consumed 1
function stellarity:items/food/fish/crystal_heartfish/increase_max_hp

execute if score @s stellarity.items.fish.crystal_heartfish.total_consumed matches 5 run advancement grant @s only stellarity:void_fishing/topped_off

summon area_effect_cloud ~ ~ ~ {Tags:["stellarity.items.fish.crystal_heartfish.aec","stellarity.aec"],Duration:21}
