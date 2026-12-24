# El Mapa de las Voces

Jeu d'exploration pour apprendre l'espagnol, de la 5e à la terminale. L'élève se promène dans un monde en 2D, parle aux habitants et leur rend leur voix en répondant en espagnol. Totopo, son xoloitzcuintle, l'accompagne.

Projet en construction : le document de conception est dans [`docs/CONCEPTION.md`](docs/CONCEPTION.md).

## Où en est le projet

| Étape | Contenu | État |
|---|---|---|
| **0** | base technique : une plaza de test, l'élève marche, parle à 3 habitants, répond à des questions tirées de la séquence Sevilla | **faite** |
| **1** | profils, missions (trouver le bon objet d'après un indice en espagnol), réponses à choisir dans les dialogues, aide de Totopo contre des os, almas pendientes, sauvegarde | **faite** |
| **2** | le quartier Sevilla complet : 3 villes reliées en train (Sevilla, Córdoba, Granada), suivre et donner des itinéraires, épreuve du Silencio, futur proche, 90 questions, code de sauvegarde et de bilan, espace professeur | **faite** |
| **3** | test en classe : jeu jouable hors ligne, mise en ligne automatique dès que le dépôt est public, guide de séance, grille d'observation, questionnaire élèves ([`docs/etape-3/`](docs/etape-3/GUIDE-SEANCE.md)) | **prêt** |
| **5e · Presentarse** | « El colegio » : le jour de la rentrée, faire l'appel en retrouvant les absents (épeler, couleurs, émotions, dates), la date au tableau, la pochette de Karol G ; 110 questions ; guide de séance ([`docs/5e-presentarse/`](docs/5e-presentarse/GUIDE-SEANCE.md)) | **prêt, à tester en classe** |
| **5e · La familia** | « El barrio de Lucía » : retrouver chaque membre de la famille de Lucía d'après sa description, parmi des sosies ; 106 questions tirées de la séquence ; guide de séance ([`docs/5e-familia/`](docs/5e-familia/GUIDE-SEANCE.md)) | **prêt, à tester en classe** |

## Jouer

- **Se déplacer** : flèches, ou Z Q S D, ou W A S D ; sur tablette et téléphone, la croix à l'écran.
- **Parler** : Espace ou Entrée face à un habitant, ou le bouton « Parler ».
- **Traduire** : dans un dialogue, le bouton 🐾 affiche la traduction française (gratuit, toujours).
- **Combats** (⚔️) : rendre une voix, c'est un combat contre le Silencio caché dans l'habitant. Chaque bonne réponse lui fait perdre 1 PV (il en a 3), chaque erreur en fait perdre 1 à l'élève (3 aussi). À 0 PV, l'élève bat en retraite et peut revenir plus tard. L'élève lance sa réponse en espagnol sur le Silencio (plus fort si elle est écrite) ; au dernier coup, le Silencio s'enfuit et l'habitant reprend ses couleurs. Avec « Réduire les animations », on voit directement le résultat.
- **Missions** (📜) : un habitant qui retrouve sa voix demande un service, avec un indice en espagnol (« Mi cesta está a la derecha de la fuente »). Il y a des leurres : il faut comprendre l'indice pour trouver le bon objet.
- **Os de Totopo** (🦴) : 3 au départ, +1 par voix rendue, plus en fin de mission. Un os = deux mauvaises réponses retirées (ou un indice), ou la direction de l'objet cherché.
- **Almas pendientes** (👻) : une question ratée revient plus tard, même lors d'une autre séance ; un habitant qui a déjà retrouvé sa voix propose de la réviser.
- **Du QCM à l'écrit** (✍️) : une question se pose d'abord en QCM. Réussie, elle revient une fois à l'écrit : c'est le dernier coup d'un combat, ou une révision proposée par un habitant qui a retrouvé sa voix. Un accent oublié passe (« ¡Casi! »). Une seule lettre fausse dans un mot d'au moins 5 lettres aussi (« quinze »), et la bonne orthographe s'affiche. Cela reste une erreur si la lettre change le sens ou la grammaire : hermana pour hermano, tienen pour tiene, setenta pour sesenta, fuerte pour fuente. Pour exiger l'orthographe exacte, ajouter `"check": { "exact": true }` à la question, comme pour les mots épelés. Ratée à l'écrit, elle repasse d'abord en QCM. Les questions d'écoute deviennent des dictées.
- **Profils et classe** : sur un PC partagé, chaque élève choisit son surnom, puis sa classe (5e ou 4e) la première fois. Il commence au premier lieu de l'année, et reprend ensuite toujours là où il s'était arrêté. ⚙️ › « Changer de classe » pour recommencer le choix.
- **Un monde continu** : les quartiers sont reliés par des chemins au bord des cartes. En 5e, la rue du collège (Presentarse) mène au quartier de Lucía (La familia) ; de là, la route de l'est mène à Sevilla (4e). Chaque chemin est tracé (chemin de terre, ou la rue) et se termine au bord de la carte par une flèche jaune qui bouge ; son nom (« Camino del colegio », « Camino de Sevilla »…) s'affiche sous la carte quand on y marche. Quand toutes les missions d'un lieu sont finies, Totopo annonce le nouveau chemin. Un chemin vers la séquence suivante reste bloqué par le Silencio tant que toutes les missions du lieu ne sont pas finies ; revenir en arrière, ou retourner dans un lieu déjà visité, est toujours possible. La progression reste enregistrée séparément pour chaque séquence (un code de sauvegarde par séquence).
- **La photo de famille** (5e La familia, après le repas) : Elena décrit sa famille en six phrases (« Mi hermano… ») et l'élève place chacun sur la photo (« el tío de Hugo »), parmi huit personnes. Mission en plus (`"extra": true`) : le chemin vers Sevilla s'ouvre sans elle.
- **Le cours d’espagnol** (5e Presentarse, après le Silencio de la cour) : la professeure donne trois consignes (« Abrid el libro rojo y cerrad el cuaderno ») et l’élève touche les objets de la classe dans l’ordre ; la dernière est à l’écoute. Mission en plus elle aussi.
- **Guider Hans** (4e Sevilla, après « Un turista perdido ») : l’élève construit les consignes (« Gira » + « a la izquierda ») et Hans les suit sur la carte, quitte à se perdre. Trois trajets ; tout chemin qui mène au but est accepté. Mission en plus.
- **L’album de révision** (📖 Álbum, en haut de l’écran) : 200 mots et phrases de tous les quartiers, rangés par notion, avec leur voix. Les notions ratées portent « 👻 à revoir » ; on peut cacher le français pour s’interroger. Pour changer une page : le champ `album` de chaque notion dans `quartier.json`, puis `scripts/voces.py` pour enregistrer les lignes nouvelles.
- **Retrouver quelqu'un** (5e La familia) : sans voix, les habitants ne font que marmonner. Il faut reconnaître la personne décrite (cheveux, lunettes, barbe, casquette, tresses…) parmi des sosies qui se décrivent eux-mêmes.
- **Itinéraires** : un habitant explique le chemin en espagnol (« toma la calle del Sol, sigue todo recto… »), l'élève le suit ; le nom de la rue s'affiche sous la carte (📍). Plus loin, c'est l'élève qui indique le chemin à un touriste.
- **Le Silencio** bloque la gare : un combat plus dur (4 PV pour lui, 2 pour l'élève). Ensuite, le train mène à Córdoba et à Granada.
- **Code de sauvegarde** (⚙️) : 22 caractères à recopier. Il sert à continuer sur un autre appareil, et c'est aussi le bilan à donner au professeur.
- **Options** (⚙️) : police adaptée à la dyslexie, animations réduites.

Rien n'est envoyé sur Internet : aucun compte, aucune donnée personnelle. La progression est gardée dans le navigateur de l'appareil.

## Espace professeur

Ajoute `#prof` à l'adresse du jeu (ou lien « Espace professeur » sur l'écran des profils). Choisis la séquence, puis colle les codes des élèves, un par ligne, avec un prénom devant : le tableau montre pour chacun les voix rendues, les missions terminées, les questions réussies et à revoir, les notions à retravailler, et en dessous les notions les plus ratées de la classe. Rien n'est envoyé ni enregistré.

## Le contenu : où le modifier

Chaque quartier est un dossier `content/<niveau>/<quartier>/` (aujourd'hui `content/5e/presentarse/`, `content/5e/familia/` et `content/4e/sevilla/`). Un nouveau dossier apparaît tout seul dans le choix des séquences (le champ `orden` de `quartier.json` fixe sa place dans l'année ; sur les cartes, un objet `salida` au bord mène au quartier qui porte ce nom, et l'on arrive dans l'autre quartier sur son objet `entrada` du même nom) :

| Fichier | Ce qu'il contient |
|---|---|
| `quartier.json` | nom, notions, sources, habitants et leurs répliques (espagnol + traduction) |
| `questions.json` | les questions, au même format que le jeu El Camino de Cempasúchil |
| `mapas/*.tmj` | les cartes (une par ville), à ouvrir avec **Tiled** (logiciel gratuit, mapeditor.org) |

Dans `questions.json`, un QCM ou une écoute revient à l'écrit si on lui met `"writable": true` (même énoncé), ou un champ `escribir` qui change seulement ce qu'on y écrit : `label` (consigne), `prompt` (énoncé), `answer` (réponse), `accept` (autres réponses acceptées). Par exemple, « la madre → la mère » devient `"escribir": { "prompt": "la mère", "promptLang": "fr", "answer": "la madre" }`. Sans l'un ni l'autre, la question reste en QCM.

Après une modification, `npm run valider` vérifie que tout est cohérent : références, habitants présents sur la carte, tous atteignables.

Les documents de cours ne sont jamais publiés : leur texte est transcrit dans [`sources/contenu-sequence.md`](sources/contenu-sequence.md). Ce qui ne vient pas d'eux est listé dans [`docs/A_VERIFIER.md`](docs/A_VERIFIER.md).

## Graphismes, musique

- **Décors** : peints pour le jeu, pixel par pixel, par `scripts/pintar.py` (les cartes) et `scripts/paisajes.py` (l'accueil et les fonds de combat), avec `scripts/fiesta.py` pour le Día de Muertos du quartier de Lucía. Aucun pack, aucune licence à citer. Après une modification d'une carte, dans Tiled ou dans `scripts/mapas.py`, il faut relancer `python3 scripts/pintar.py` : sinon l'image ne correspond plus à la carte, et un test le signale.
- **Habitants et tuiles pour Tiled** : packs **« Tiny Town »** et **« RPG Urban Pack »** de Kenney (www.kenney.nl), sous licence **CC0** (domaine public : usage libre, même commercial, sans obligation de citer ; on le cite quand même). Les murs sont éclaircis à la chaux, la muraille de Granada rougie, des habitants recolorés ; pour la 5e, cheveux, lunettes, barbes, moustaches, casquettes et tresses sont ajoutés pixel par pixel (`scripts/rasgos.py`).
- **Tuiles visibles seulement dans Tiled** (sols, maisons, arbres, eau) : pack **« Ninja Adventure »** de Pixel-boy et AAA (pixel-boy.itch.io), sous licence **CC0**. Le mobilier urbain et les habitants restent ceux de Kenney.
- **Dessinés pour le jeu** : Totopo et le Silencio dans le style Kenney (`scripts/criaturas.py`) ; le panier, le plan, le pont, les arcs de Córdoba (`scripts/dibujar.py`).
- **Musique et bruitages** : fabriqués par le navigateur (Web Audio), sans fichier audio. Une composition originale par lieu (`src/ui/canciones.ts`) : bulería à Sevilla, guitare et flûte à Córdoba, gamme orientale à Granada, valse au marimba chez Lucía, rumba légère au collège, et un thème de combat. Les instruments sont dans `src/ui/instrumentos.ts`.
- **Voix des habitants** (🔊 et 🐢 sous chaque réplique) : huit types de voix (homme, femme, grand-père, grand-mère, garçon, fille, petite fille, Silencio), choisis par le champ `voz` de chaque habitant dans `quartier.json`. Une réplique ajoutée ou modifiée doit être enregistrée avec `scripts/voces.py` ; un test signale les oublis et les enregistrements devenus inutiles. Sans enregistrement, le bouton disparaît et le texte reste.
- **Voix des questions d'écoute** : enregistrées à l'avance dans `public/voces/`, donc présentes sur tous les appareils, même sans connexion. Voix de synthèse d'Espagne « sharvard » (Piper), tirée du corpus Sharvard de l'université d'Édimbourg, licence **CC BY 3.0** (à citer). Une question d'écoute ajoutée ou modifiée doit être enregistrée avec `scripts/voces.py` : sinon un test le signale, et le jeu affiche la phrase 5 secondes à la place.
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
