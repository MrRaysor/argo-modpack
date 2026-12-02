# Argo : surcharge de Stellarity 3.1.0. Poisson de vitalité plafonné à +5 cœurs (+10 PV) au lieu de +10 cœurs
# (choix de l'utilisateur, tour 41). Appelée en mangeant et à chaque réapparition (tag kohara:on_respawn) : un
# compteur au-delà de 5 (monde plus ancien) retombe aussi à +10 PV.
attribute @s generic.max_health modifier remove stellarity:crystal_heartfish.max_hp

execute if score @s stellarity.items.fish.crystal_heartfish.total_consumed matches 1 run attribute @s generic.max_health modifier add stellarity:crystal_heartfish.max_hp 2 add_value
execute if score @s stellarity.items.fish.crystal_heartfish.total_consumed matches 2 run attribute @s generic.max_health modifier add stellarity:crystal_heartfish.max_hp 4 add_value
execute if score @s stellarity.items.fish.crystal_heartfish.total_consumed matches 3 run attribute @s generic.max_health modifier add stellarity:crystal_heartfish.max_hp 6 add_value
execute if score @s stellarity.items.fish.crystal_heartfish.total_consumed matches 4 run attribute @s generic.max_health modifier add stellarity:crystal_heartfish.max_hp 8 add_value
execute if score @s stellarity.items.fish.crystal_heartfish.total_consumed matches 5.. run attribute @s generic.max_health modifier add stellarity:crystal_heartfish.max_hp 10 add_value
