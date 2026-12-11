# El Mapa de las Voces

Jeu d'exploration pour apprendre l'espagnol, de la 5e à la terminale. L'élève se promène dans un monde en 2D, parle aux habitants et leur rend leur voix en répondant en espagnol. Totopo, son xoloitzcuintle, l'accompagne.

Projet en construction : le document de conception est dans [`docs/CONCEPTION.md`](docs/CONCEPTION.md).

## Où en est le projet

| Étape | Contenu | État |
|---|---|---|
| **0** | base technique : une plaza de test, l'élève marche, parle à 3 habitants, répond à des questions tirées de la séquence Sevilla | **faite** |
| **1** | profils, missions (trouver le bon objet d'après un indice en espagnol), réponses à choisir dans les dialogues, aide de Totopo contre des os, almas pendientes, sauvegarde | **faite** |
| **2** | le quartier Sevilla complet : 3 villes reliées en train (Sevilla, Córdoba, Granada), suivre et donner des itinéraires, épreuve du Silencio, futur proche, 90 questions, code de sauvegarde et de bilan, espace professeur | **faite** |
| **3** | test en classe : jeu jouable hors ligne, mise en ligne automatique dès que le dépôt est public, guide de séance, grille d'observation, questionnaire élèves ([`docs/etape-3/`](docs/etape-3/GUIDE-SEANCE.md)) | **prêt, à mener en classe** |

## Jouer

- **Se déplacer** : flèches, ou Z Q S D, ou W A S D ; sur tablette et téléphone, la croix à l'écran.
- **Parler** : Espace ou Entrée face à un habitant, ou le bouton « Parler ».
- **Traduire** : dans un dialogue, le bouton 🐾 affiche la traduction française (gratuit, toujours).
- **Combats** (⚔️) : rendre une voix, c'est un combat contre le Silencio caché dans l'habitant. Chaque bonne réponse lui fait perdre 1 PV (il en a 3), chaque erreur en fait perdre 1 à l'élève (3 aussi). À 0 PV, l'élève bat en retraite et peut revenir plus tard.
- **Missions** (📜) : un habitant qui retrouve sa voix demande un service, avec un indice en espagnol (« Mi cesta está a la derecha de la fuente »). Il y a des leurres : il faut comprendre l'indice pour trouver le bon objet.
- **Os de Totopo** (🦴) : 3 au départ, +1 par voix rendue, plus en fin de mission. Un os = deux mauvaises réponses retirées (ou un indice), ou la direction de l'objet cherché.
- **Almas pendientes** (👻) : une question ratée revient plus tard, même lors d'une autre séance ; un habitant qui a déjà retrouvé sa voix propose de la réviser.
- **Profils** : sur un PC partagé, chaque élève choisit son surnom ; sa progression est enregistrée à chaque pas.
- **Itinéraires** : un habitant explique le chemin en espagnol (« toma la calle del Sol, sigue todo recto… »), l'élève le suit ; le nom de la rue s'affiche sous la carte (📍). Plus loin, c'est l'élève qui indique le chemin à un touriste.
- **Le Silencio** bloque la gare : un combat plus dur (4 PV pour lui, 2 pour l'élève). Ensuite, le train mène à Córdoba et à Granada.
- **Code de sauvegarde** (⚙️) : 22 caractères à recopier. Il sert à continuer sur un autre appareil, et c'est aussi le bilan à donner au professeur.
- **Options** (⚙️) : police adaptée à la dyslexie, animations réduites.

Rien n'est envoyé sur Internet : aucun compte, aucune donnée personnelle. La progression est gardée dans le navigateur de l'appareil.

## Espace professeur

Ajoute `#prof` à l'adresse du jeu (ou lien « Espace professeur » sur l'écran des profils). Colle les codes des élèves, un par ligne, avec un prénom devant : le tableau montre pour chacun les voix rendues, les missions terminées, les questions réussies et à revoir, les notions à retravailler, et en dessous les notions les plus ratées de la classe. Rien n'est envoyé ni enregistré.

## Le contenu : où le modifier

Chaque quartier est un dossier `content/<niveau>/<quartier>/` :

| Fichier | Ce qu'il contient |
|---|---|
| `quartier.json` | nom, notions, sources, habitants et leurs répliques (espagnol + traduction) |
| `questions.json` | les questions, au même format que le jeu El Camino de Cempasúchil |
| `mapas/*.tmj` | les cartes (une par ville), à ouvrir avec **Tiled** (logiciel gratuit, mapeditor.org) |

Après une modification, `npm run valider` vérifie que tout est cohérent : références, habitants présents sur la carte, tous atteignables.

Les documents de cours ne sont jamais publiés : leur texte est transcrit dans [`sources/contenu-sequence.md`](sources/contenu-sequence.md). Ce qui ne vient pas d'eux est listé dans [`docs/A_VERIFIER.md`](docs/A_VERIFIER.md).

## Graphismes, musique

- **Décors et habitants** : packs **« Tiny Town »** et **« RPG Urban Pack »** de Kenney (www.kenney.nl), sous licence **CC0** (domaine public : usage libre, même commercial, sans obligation de citer ; on le cite quand même). Les murs sont éclaircis à la chaux, la muraille de Granada rougie, deux habitants recolorés.
- **Dessinés pour le jeu** : Totopo et le Silencio dans le style Kenney (`scripts/criaturas.py`) ; le panier, le plan, le pont, les arcs de Córdoba (`scripts/dibujar.py`).
- **Musique et bruitages** : fabriqués par le navigateur (Web Audio), mélodies originales sur la cadence andalouse ; aucun fichier audio.
- Pour refaire les planches après une modification : télécharger les deux packs (gratuits), les décompresser, puis `python3 scripts/atlas.py <dossier tiny-town> <dossier rpg-urban-pack>` et `python3 scripts/mapas.py`.

## Pour le développement

| Commande | Rôle |
|---|---|
| `npm install` | installer (une fois) |
| `npm run dev` | lancer le jeu en local |
| `npm test` | tests (correction des réponses, contenu, banque de questions) |
| `npm run test:e2e` | un robot joue dans un vrai navigateur : marcher, parler, répondre |
| `npm run build` | construire la version à mettre en ligne (dans `dist/`) |

Technique : Phaser 4 dessine le monde ; Preact affiche les dialogues et les questions en HTML par-dessus (accessibilité) ; la correction des réponses et le format des questions viennent du jeu El Camino de Cempasúchil.
