# Crédits : personnages et mouvements

| Ressource | Auteur | Licence | Adresse |
|---|---|---|---|
| 43 avatars, tous adultes (dont trois repris d'autres corps et vieillis, et un gilet repris de `Police_Male_06`), de la bibliothèque Rocketbox (maillages, squelettes, mimiques, textures) | Microsoft, Copyright (c) 2020 ; art d'origine : équipe Rocketbox | MIT | https://github.com/microsoft/Microsoft-Rocketbox |
| 78 clips d'animation (marche, course, attente, discussion, assis, réactions…) de la même bibliothèque | Microsoft, Copyright (c) 2020 | MIT | https://github.com/microsoft/Microsoft-Rocketbox (Assets/Animations) |
| Conversion des avatars en .glb | CodePawl | MIT | https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb |
| Captures de marches et de courses : extraits CMU convertis en .glb | Carnegie Mellon University Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), financée par la NSF, EIA-0196217 | usage libre, y compris commercial (revente des données brutes exclue) | http://mocap.cs.cmu.edu ; https://huggingface.co/datasets/codepawl/cmu-mocap-glb |
| 100STYLE (visée, accroupi, boiterie, départs et arrêts) | Ian Mason, Sebastian Starke, Taku Komura | CC BY 4.0 | https://www.ianxmason.com/100style/ ; https://huggingface.co/datasets/codepawl/100style-glb |
| Universal Animation Library 1 et 2 (sauts, roulade, coups, nage, escalade, gestes) | Quaternius | CC0 | https://quaternius.com ; https://github.com/J-Ponzo/gltf-universal-animation-library ; https://github.com/IAFahim/humanoid-clips |

100STYLE demande la mention : Mason, Starke, Komura, « Real-Time Style Modelling of Human Locomotion via Feature-Wise Transformations and Local Motion Phases », 2022. Modifications : reciblage sur le squelette Rocketbox, 30 images par seconde, appuis nettoyés.
Mention demandée par CMU : « The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. »

Référence demandée par les auteurs : Gonzalez-Franco et al., « The Rocketbox Library and the Utility of Freely Available Rigged Avatars », Frontiers in Virtual Reality, 2020, doi:10.3389/frvir.2020.561558.

Le texte de la licence MIT accompagne les fichiers : `public/assets/gens/LICENCE-rocketbox.txt` (à garder dans toute copie du jeu).

Fait maison, par calcul (aucune source extérieure) : manteaux, doudounes, parkas, écharpes, bonnets, sacs, téléphone, parapluie, tablier et leurs textures (`tools/gens/habits.py`, `tools/gens/etoffes.py`).

Modifications des avatars : inscriptions, drapeaux et logos effacés, uniforme de police reteint et recomposé (gilet, brassard, bandes), arme de service retirée, jambes nues transformées en collants, tissus rendus teintables, carnations corrigées.
