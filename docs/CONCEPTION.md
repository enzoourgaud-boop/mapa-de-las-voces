# « El Mapa de las Voces » : document de conception

*Projet de jeu d'exploration en espagnol, de la 5e à la terminale. **Validé par le professeur le 2 décembre 2026 (« oui à tout »).***

Le titre est provisoire. Les décisions de la section 10 sont validées. Ajout du professeur : la séquence Sevilla comprendra une activité d'itinéraires à travers **Sevilla, Córdoba et Granada** (document à venir).

---

## En une page

- **Le jeu.** Un monde en 2D vu de dessus, façon jeu d'aventure sur console portable. L'élève se déplace, parle aux habitants, accomplit des quêtes et affronte des épreuves. **L'espagnol est le moyen d'agir** : on suit un itinéraire parce qu'on comprend *gira a la izquierda*, on retrouve une personne parce qu'on comprend sa description, on ouvre une porte en épelant un nom.
- **L'histoire.** Le Silencio efface les mots du monde hispanique : les rues perdent leur nom, les tableaux leurs couleurs, les gens leur mémoire. Avec Totopo, son xoloitzcuintle, l'élève rend leurs voix aux lieux, une région après l'autre.
- **La progression.** Une région par niveau, un quartier par séquence, **calqués sur ta progression 2026-27**. L'élève de 4e joue dans la région de 4e, mais peut revenir réviser dans celle de 5e.
- **Ce qu'on garde du jeu actuel** : la banque de questions et sa correction (accents, articles, réponses acceptées), les almas pendientes, l'espace professeur, les codes de classe et de fin de partie, le hors-ligne, l'hébergement gratuit, l'accessibilité, aucun compte.
- **La technique.** Phaser pour dessiner et animer le monde, Tiled pour construire les cartes, et le moteur pédagogique actuel pour tout le reste. Les dialogues et les questions s'affichent en texte, par-dessus le monde, pour rester accessibles.
- **Premier objectif.** Une **tranche jouable** : une seule région de bout en bout, testée en classe, avant d'investir dans le reste. Ma proposition : **Sevilla (4e, séquence 3)**, parce que s'orienter dans une ville avec des indications en espagnol *est* de l'exploration.

---

## 1. Ce que dit ta progression

J'ai lu « Progression 2026-27 ». Elle couvre la **5e, la 4e et la 3e**.

| Niveau | Séquences | État dans le document |
|---|---|---|
| **5e** | 0-1 Presentarse · 2 La familia · Transition Navidad · 4 Modo de vida · 6 Gastronomía mexicana | complet, avec tes bilans |
| **4e** | 1 Vuelta al cole · 2 Día de Muertos · 3 Sevilla · 4 El artista soy yo · 5 Civilizaciones precolombinas | complet |
| **3e** | 1 Lo que se ve, lo que no se ve · 2 et 6 Guerra civil · 3 Profesiones · 4 EEUU / América Latina | plusieurs cases vides (lexique, grammaire) |
| **Lycée** | — | **absent** : il me faudra ta progression de seconde à terminale |

Tes bilans comptent pour la conception :
- *« L'hétérogénéité s'installe dès La familia »* : le jeu doit adapter la difficulté **par notion et par élève** (section 5).
- *« Civilisations précolombiennes trop long et répétitif avec les 3 civilisations »* : dans le jeu, **une seule civilisation par passage**, tirée au sort ou choisie par toi, les autres en exploration libre.
- *« Les élèves aiment la séquence comida »* : la gastronomie devient une mécanique récurrente (marchés, recettes, cadeaux aux habitants).
- *« Rentrée de 4e : ça les rassure de revoir la 5e »* : chaque région commence par un quartier de révision du niveau précédent.

---

## 2. Le monde et l'histoire

### 2.1 Trame

L'élève arrive dans un monde où les mots s'effacent : le **Silencio**, une brume grise, original, sans visage, avale les noms des rues, les couleurs des tableaux, les souvenirs des gens. Là où il passe, les habitants ne savent plus se présenter ni dire où ils vont.

Totopo, le xoloitzcuintle déjà validé pour la version 2, guide l'élève. Chaque quartier libéré rend une **voz** à la carte : le Mapa de las Voces se colore au fil des années de collège et de lycée.

- **Le ton** : lumineux et drôle en 5e et 4e, plus grave en 3e et au lycée, au rythme des thèmes de ta progression.
- **Les personnages** : tous inventés pour le jeu. Aucun personnage de film (ni Coco, ni Encanto), aucune personne réelle de l'établissement (section 8).

### 2.2 Une région par niveau

| Région | Niveau | Lieu | Quartiers = séquences |
|---|---|---|---|
| **El Pueblo** | 5e | une petite ville hispanique imaginaire, son collège, ses familles, son marché | Presentarse (avec l'alphabet et les couleurs) · La familia · Navidad (événement de décembre) · Modo de vida · La comida mexicana |
| **El Viaje** | 4e | un voyage : la rentrée ailleurs, le Mexique, l'Andalousie, le musée, les ruines | Vuelta al cole · Día de Muertos · Sevilla · El museo (El artista soy yo) · Las ruinas (précolombien) |
| **La Memoria** | 3e | une ville et ses archives, un atelier d'artiste, un bureau de journal, une frontière | Autorretrato · El archivo (Guerra civil) · Profesiones · La frontera (EEUU / América Latina) |
| **Lycée** | 2de à Tle | à construire avec ta progression et les axes du programme | — |

Chaque région reste ouverte une fois débloquée : un élève de 3e peut retourner réviser à Sevilla.

### 2.3 Les thèmes graves (guerre civile, migration)

**Pas de combat dans ces quartiers.** Le jeu y passe en mode récit et enquête : l'élève écoute des témoignages fictifs, reconstitue une chronologie, décrit une œuvre, prépare un reportage. On ne transforme pas la guerre ou l'exil en jeu de score. **☑ Validé**

---

## 3. L'espagnol comme mécanique : un geste par séquence

Le principe de la version 2 : chaque notion devient une **action** dans le monde, pas une question entre deux actions.

### 5e · El Pueblo

| Séquence | Ce que fait l'élève dans le jeu | Notions |
|---|---|---|
| **Presentarse** | crée son personnage en espagnol (*me llamo…, tengo 12 años, mi color preferido es…*) ; ouvre la grille du collège en **épelant** un nom dicté par le gardien ; retrouve des élèves d'après leur présentation | alphabet, nombres, couleurs, ser/estar, llamarse, tener, hay |
| **La familia** | une fête de famille : **identifier qui est qui** d'après les descriptions (*es alta, tiene el pelo rizado, es más simpática que su hermano*) et compléter l'arbre généalogique | caractère, physique, famille, nombres 31-100, comparaison, 3e personne du pluriel |
| **Navidad** | événement saisonnier en décembre : préparer la visite des Reyes Magos, la loterie de El Gordo | Navidad, Reyes Magos, *usted* |
| **Modo de vida** | les habitants ont des **horaires** : on trouve le boulanger *a las ocho*, on rend visite *los sábados* ; offrir à chacun un cadeau selon ses goûts (*le gusta el fútbol*) | l'heure, fréquence, loisirs, diphtongues, pronominaux, gustar, comparatifs, *mientras que* |
| **La comida mexicana** | le marché : acheter, cuisiner une recette lue en espagnol ; **préparer le voyage** de l'été (*mañana iré…*) qui ouvre la région suivante | vacances, futur, villes et pays |

### 4e · El Viaje

| Séquence | Ce que fait l'élève dans le jeu | Notions |
|---|---|---|
| **Vuelta al cole** | des collèges du monde : comparer les emplois du temps, lire les **émotions** des élèves pour les aider ; quêtes avec obligation (*tienes que…*) | heure, émotions, présent, irréguliers, gustar, obligation |
| **Día de Muertos** | **le jeu actuel devient un quartier** : l'altar à décorer en suivant des descriptions (*la foto está en el centro*), la ofrenda, la Catrina | description, altar, prépositions de lieu, hay, estar, soler |
| **Sevilla** | **s'orienter dans la ville** : un habitant indique le chemin (*sigue todo recto y gira a la derecha*), l'élève le suit ; puis il **guide lui-même** un touriste perdu ; il prépare son programme (*voy a visitar…*) | ville/campagne, directions, itinéraire, obligation personnelle et impersonnelle, quantité, futur proche |
| **El museo** | les tableaux ont perdu leurs couleurs : l'élève les **rend en décrivant** (*el cielo es azul, la mujer está triste*) ; il donne la parole à un personnage peint | art, couleurs, intention, ser/estar, diphtongues |
| **Las ruinas** | une seule civilisation par passage : déchiffrer des fresques qui racontent **comment on vivait** (*los mayas cultivaban…*) | description d'image, opinion, imparfait, quantité |

### 3e · La Memoria

| Séquence | Ce que fait l'élève dans le jeu | Notions |
|---|---|---|
| **Lo que se ve, lo que no se ve** | un atelier d'autoportraits : ce que montre le visage, ce qu'il cache ; argumenter avec des connecteurs | connecteurs, présent, ser/estar, irréguliers, gustar, traduction de « on » |
| **El archivo** (Guerra civil) | des archives à remettre en ordre : témoignages fictifs, dates, une œuvre à **décrire sans la voir reproduite** (Guernica, section 8) | imparfait, passé simple, ser/estar |
| **Profesiones** | un bureau des métiers : rencontrer des habitants, deviner leur métier, choisir le sien | métiers, art |
| **La frontera** | l'élève est **journaliste** : il interroge des personnages fictifs, comprend les causes du départ, trace un parcours sur une carte | migration, causes, parcours |

Les cases vides de ta progression de 3e (lexique et grammaire de plusieurs séquences) seront à compléter ensemble avant d'écrire les questions.

---

## 4. Une partie, une séance

- **Exploration libre** dans le quartier : parler, chercher, ramasser des objets (les mots du quartier).
- **Quêtes** : chacune s'appuie sur une notion de la séquence ; la quête principale suit ta tâche finale (se présenter, présenter sa famille, guider un touriste…).
- **Épreuves** : les rencontres avec le Silencio reprennent le combat du jeu actuel, avec la banque de questions du quartier. Désactivées dans les quartiers graves.
- **Durée** : une séance de 15 à 25 minutes fait avancer une quête ; un quartier se termine en 3 ou 4 séances. Sauvegarde automatique.

---

## 5. Un niveau progressif, pour chaque élève

- **La région suit la classe** : le code de classe ouvre la région et le quartier du moment. Tu choisis la séquence, le jeu suit.
- **La difficulté suit l'élève, notion par notion** : la même quête se joue en choisissant parmi des étiquettes, en complétant ou en écrivant tout, selon ce que l'élève maîtrise déjà (comme prévu dans la conception de la version 2). Ça répond directement à l'hétérogénéité de tes bilans.
- **Les erreurs reviennent** : les almas pendientes, déjà en place, restent.
- **Tu vois où en est chacun** : le code de fin de séance, collé dans l'espace professeur, montre les notions ratées par élève et par classe.

---

## 6. La technique

### 6.1 Les outils

| Outil | Rôle | Prix |
|---|---|---|
| **Phaser** | dessiner et animer le monde, les personnages, les déplacements | gratuit, libre |
| **Tiled** | dessiner les cartes (rues, maisons, collisions, portes, emplacements des personnages) ; les fichiers sont lus par Phaser | gratuit |
| **Moteur actuel** (TypeScript) | questions, correction, almas pendientes, codes, espace professeur | déjà fait |
| **Preact** (déjà utilisé) | dialogues, questions, menus, en texte HTML par-dessus le monde | gratuit |
| **GitHub Pages** | hébergement | gratuit |

### 6.2 Le principe

```
┌──────────────────────────────────────────┐
│  Monde (Phaser, dessiné)                 │
│  carte Tiled · personnages · Totopo      │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │ Dialogues, questions, menus        │  │  ← texte HTML : police dyslexie,
│  │ (Preact, comme le jeu actuel)      │  │    lecteur d'écran, zoom, clavier
│  └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
        ▲ événements          │ actions
        │                    ▼
   Moteur pédagogique (banque, correction, révision, codes)
```

### 6.3 Le contenu, dans des fichiers que tu peux relire

```
content/
  5e/
    presentarse/  questions/  dialogos.json  mapa.tmj  quetes.json
    familia/      …
  4e/
    sevilla/      …
    dia-de-muertos/   ← la banque actuelle, reprise telle quelle
```

Chaque quartier est un dossier : ses questions (même format qu'aujourd'hui, donc l'espace professeur fonctionne), ses dialogues, sa carte, ses quêtes. Tout est vérifié automatiquement, comme la banque actuelle.

### 6.4 Les contraintes, inchangées

| Contrainte | Comment |
|---|---|
| Aucun compte, aucune donnée personnelle | sauvegarde sur l'appareil ; pseudo conseillé plutôt que le vrai nom |
| Hors ligne | chaque région se télécharge une fois, puis fonctionne sans réseau |
| PC de collège, tablette, téléphone | 2D légère ; flèches, clavier, ou toucher l'écran pour se déplacer |
| Accessibilité | textes en HTML, police dyslexie, chrono coupé par défaut, « réduire les animations », jouable entièrement au clavier |
| Visuels originaux | pixel art créé pour le jeu, ou décors libres de droits (CC0) ; aucun personnage de film |

### 6.5 Le problème des sauvegardes sur plusieurs années

Le jeu ne garde la progression que sur l'appareil. Or un élève change de PC, de salle, d'année. Sans compte, je propose un **code de sauvegarde** : à la fin d'une séance, le jeu donne un code (comme le code de fin de partie actuel) que l'élève recopie ou photographie, et qu'il saisit sur un autre appareil pour retrouver ses régions et sa maîtrise des notions. **☑ Validé**

Sans lui, rien n'est perdu d'essentiel : le code de classe ouvre toujours la région de l'année.

---

## 7. Le contenu à produire

C'est le gros du travail, bien plus que le logiciel.

| Pour chaque quartier | Ordre de grandeur |
|---|---|
| Questions | 60 à 120 (la banque Día de Muertos en a près de 500, pour un seul thème) |
| Dialogues | 20 à 40 répliques en espagnol, au niveau de la classe |
| Carte | 1 à 3 cartes Tiled |
| Graphismes | habitants, objets, décors du quartier |

Méthode, comme pour le jeu actuel : tu me donnes les documents de la séquence, je les transcris dans `sources/`, j'écris les questions et dialogues **à partir d'eux seuls**, tout ce qui n'en vient pas va dans `A_VERIFIER.md`, et tu relis.

---

## 8. Droits et personnes : ce qu'on ne mettra pas dans le jeu

| Élément de ta progression | Problème | Ce que je propose |
|---|---|---|
| **Encanto**, la famille Madrigal (5e, La familia) | personnages Disney, protégés | une famille inventée, nombreuse et colorée ; Encanto reste en classe |
| **Coco** | idem, déjà écarté | — |
| **Guernica** (Picasso), **Dalí**, **Botero** | œuvres encore protégées par le droit d'auteur (à vérifier pour chacun) | **décrire sans reproduire** : le jeu donne la description en espagnol, l'élève reconstruit la scène ; ou des tableaux inventés « à la manière de » |
| **Frida Kahlo** | situation juridique à vérifier pour ses œuvres | même solution tant que ce n'est pas vérifié |
| **Velázquez** (Las Meninas), **Goya** | domaine public | reproductions possibles |
| Les deux intervenantes citées par leur prénom dans la progression (entraînement oral, présentation de Séville) | si ce sont des personnes réelles (assistantes de langue ?), pas de nom ni de portrait dans un jeu public | des personnages fictifs qui jouent le même rôle |
| Ton nom, celui de l'établissement | même règle | — |

---

## 9. Par où commencer : la tranche jouable

Avant de bâtir tout le monde, **une région de bout en bout, testée en classe**.

**Ma proposition : Sevilla (4e, séquence 3).**
1. C'est la séquence où l'exploration *est* l'espagnol : suivre un itinéraire, puis en donner un. Si le principe marche là, il marchera ailleurs.
2. Son contenu est bien défini dans ta progression (directions, obligation, quantité, futur proche).
3. Elle tombe au bon moment de l'année pour la tester avec une vraie classe de 4e.

Ce qu'elle contiendrait : un quartier de Séville inventé (rues, plaza, río, monuments évoqués sans reproduction fidèle), Totopo, 5 à 6 habitants, 3 quêtes (suivre un itinéraire, guider un touriste, préparer son programme), une épreuve contre le Silencio, environ 80 questions, l'espace professeur et les codes.

**Alternative** : commencer par la 5e (Presentarse), parce que c'est le début de l'histoire. C'est plus logique pour le récit, mais l'exploration y est moins centrale.

### Étapes

| Étape | Contenu | Résultat |
|---|---|---|
| **0** | nouveau dépôt, Phaser + Tiled branchés sur le moteur actuel, un personnage qui se promène sur une carte de test | la base technique |
| **1** | dialogues, quêtes, Totopo, sauvegarde | on peut parler et accomplir une quête |
| **2** | le quartier de Sevilla complet, ses questions, ses épreuves | **tranche jouable**, aperçu privé |
| **3** | test en classe, corrections | décision : on continue, on ajuste, ou on arrête |
| **4 et +** | une région après l'autre, au rythme de ta progression | — |

Comme pour le jeu actuel : une branche par étape, tests automatiques (correction des réponses, une partie entière jouée par un robot, « jouable sans défiler » sur trois tailles d'écran), captures et résumé de ce que tu peux tester. **Le jeu actuel reste en ligne et intact pendant tout ce temps.**

---

## 10. Décisions à prendre

| | Question | Ma recommandation |
|---|---|---|
| 1 | Le monde et l'histoire (Silencio, Totopo, une région par niveau) te vont-ils ? | oui, quitte à changer les noms |
| 2 | Pas de combat dans les quartiers graves (guerre civile, migration) | oui |
| 3 | Code de sauvegarde pour changer d'appareil et d'année | oui |
| 4 | Première région à construire | **Sevilla (4e)** |
| 5 | Un **nouveau dépôt** GitHub pour ce jeu (le jeu actuel n'est pas touché) ; nom proposé : `mapa-de-las-voces`. Il doit être public pour être hébergé gratuitement sur GitHub Pages | oui ; je te dirai comment le créer, ou je le crée si tu me le permets |
| 6 | Ta progression de lycée (2de à Tle) | à m'envoyer quand tu l'as ; rien ne presse avant la 3e |
| 7 | Les documents de la séquence Sevilla (textes, fiches, audio transcrits) | à m'envoyer pour écrire les questions |
| 8 | Les intervenantes citées dans la progression : personnes réelles ? | si oui, personnages fictifs à leur place |
