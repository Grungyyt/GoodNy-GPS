# GoodNy — EXPERIENCE.md

Contrat d’expérience utilisateur de GoodNy : pour qui, dans quels moments, avec quelles
émotions, quels parcours et quelles preuves de réussite.

## 1. Principes d’expérience

1. **Orienté, jamais perdu.** À tout moment, l’utilisateur sait où il est, ce qui se passe
   et quelle est la prochaine action utile.
2. **La route reste le centre.** En navigation, une seule consigne domine l’écran ; tout le
   reste (ETA, vitesse, signalement) est secondaire et atteignable d’un pouce.
3. **La communauté comme compagnon.** Signaler et confirmer sont rapides, gratifiants et
   jamais culpabilisants.
4. **Le sourire comme signature.** L’humeur, les libellés et l’arrivée apportent de la
   légèreté sans masquer l’information.
5. **Pas de fausse promesse.** Ce qui est estimé est nommé ; la navigation et les
   itinéraires n’utilisent qu’une position réelle, et ce qui échoue propose un repli ou une
   action claire.

## 2. Personas

| Persona | Contexte | Objectif | Frustration | Ce que GoodNy apporte |
| --- | --- | --- | --- | --- |
| **Camille, 29 ans, Paris 15e** | Trajets domicile-travail, 20 min en voiture | Arriver à l’heure sans stress, savoir si ça bouchonne | Les applis qui crient, les changements d’itinéraire surprises | ETA lisible, trafic coloré, deux itinéraires clairs, humeur « Pressé » pour se détendre. |
| **Karim, 41 ans, chauffeur VTC** | Passe ses journées sur la route, connaît mal certains quartiers | Trouver une adresse précise et éviter les rues bloquées | Les recherches lentes, les signalements noyés dans le bruit | Recherche unique (lieux + adresses OSM), signalements visibles sur la carte, confirmation en un tap. |
| **Léa, 34 ans, en week-end à Paris** | Ne connaît pas la ville, circule en voiture de location | Se garer, manger, visiter sans perdre de temps | Ne pas savoir où aller, les interfaces en anglais | Raccourcis utiles, catégories, tuiles « À proximité », arrivée claire et rassurante. |
| **Nadia, 26 ans, contributrice** | Signale régulièrement des dangers | Se sentir utile, voir que son signalement sert | Les signalements qui disparaissent sans retour | Toast de remerciement, compteur de confirmations, persistance de ses signalements. |

## 3. Jobs to be done

- **Quand je dois aller quelque part en ville**, je veux choisir ma destination en moins de
  15 secondes et voir combien de temps ça prend, **pour partir sereinement**.
- **Quand le trafic est dense**, je veux comprendre où ça ralentit et comparer une
  alternative, **pour ne pas subir un bouchon évitable**.
- **Quand je conduis**, je veux suivre la prochaine manœuvre sans quitter la route des
  yeux, **pour rester concentré et en sécurité**.
- **Quand je rencontre un obstacle**, je veux le signaler en deux taps et confirmer ceux des
  autres, **pour me sentir utile à la communauté**.
- **Quand un service en ligne tombe**, je veux quand même une estimation et un message
  clair, **pour ne pas rester bloqué**.

## 4. Carte des déclencheurs

| Situation | Émotion / besoin | Comportement attendu | Réponse GoodNy | Preuve dans l’app |
| --- | --- | --- | --- | --- |
| « Je dois partir, mais je ne sais pas si ça bouchonne. » | Incertitude, peur d’être en retard | Ouvrir l’app, jeter un œil à la carte | Accueil immédiat sur la carte, tuiles de raccourcis, fil d’info « Signalements » | Tuile « Travail » à un tap ; carte centrée sur Paris avec signalements visibles. |
| « Je ne trouve pas l’adresse exacte. » | Agacement, perte de temps | Taper quelques lettres | Un seul champ, résultats locaux instantanés puis adresses en ligne, récents en tête | Recherche `/`, regroupement « Lieux connus » / « Adresses », état vide avec conseil. |
| « Deux itinéraires se valent, lequel choisir ? » | Doute, besoin de contrôle | Comparer durée et trafic | Héros ETA + jauge de trafic + options radio + trafic sur la carte | Deux options avec durée, distance, via, badge « Le plus rapide ». |
| « Je suis dans les embouteillages. » | Tension, impatience | Suivre les consignes sans se perdre | HUD dépouillé, bannière de manœuvre, carte qui suit le véhicule | Bannière pleine largeur, flèche orientée, ETA et distance restantes. |
| « Il y a un accident / un contrôle devant. » | Besoin d’agir, d’aider | Signaler vite, sans lâcher le volant | Bouton « Signaler » toujours visible, grille de 8 types, confirmation immédiate | Toast de remerciement, nouveau marqueur près de soi, compteur d’alertes mis à jour. |
| « Je vois un signalement déjà là. » | Méfiance, curiosité | Vérifier si c’est toujours d’actualité | Fiche de détail claire, bouton « Toujours là » à un tap | Âge relatif, nombre de confirmations, bouton qui passe à « Confirmé ». |
| « Je veux que l’app me ressemble. » | Envie de personnalisation, de plaisir | Choisir une humeur | 4 humeurs illustrées, appliquées tout de suite à la carte | Popover depuis l’avatar, marqueur mis à jour, choix mémorisé. |
| « Je suis arrivé. » | Soulagement, envie de tourner la page | Clôturer le trajet | Carte d’arrivée chaleureuse avec bilan et retour à l’accueil | Coche animée, confettis, durée, distance, bouton « Terminer ». |
| « Le réseau est mauvais. » | Inquiétude | Avoir quand même une réponse | Repli sur un itinéraire direct estimé + notice transparente | Bandeau ambre explicite, toast dédié, CTA toujours actif. |

## 5. Parcours

### Parcours A — Trajet rapide depuis l’accueil

1. L’app s’ouvre en mode **exploration** : carte centrée sur Paris, panneau d’accueil.
2. L’utilisateur touche une tuile de raccourci (ex. « Travail »).
3. Le mode **planning** s’ouvre, la carte se cadre sur l’itinéraire, le squelette laisse
   place au héros ETA, aux options et aux alertes.
4. Il touche « Lancer la navigation ».
5. Le panneau se replie, la carte passe en **navigation** : bannière de consigne, suivi du
   véhicule par la position réelle (GPS), ETA, voix. Sans position, le trajet reste à 0 %
   et le HUD explique pourquoi.
6. À 100 % (position à moins de 20 m de l’arrivée), l’écran d’**arrivée** s’affiche ;
   « Terminer » ramène à l’exploration.

### Parcours B — Recherche d’une adresse précise

1. `/` ou clic sur le champ de recherche.
2. Saisie (« tour montparnasse ») : résultats locaux, puis section « Adresses —
   OpenStreetMap » avec lignes squelettes pendant l’appel.
3. Sélection d’un résultat → planning ; la destination est ajoutée aux récents (5 max).
4. Retour arrière possible depuis l’en-tête du trajet ; « Modifier la destination » rouvre
   la recherche.

### Parcours C — Naviguer, signaler, arriver

1. En navigation, le bouton « Signaler » (rond sur mobile, pilule sur desktop) ouvre la
   grille des 8 types.
2. Choix d’un type : le signalement est placé près de la position courante (décalage de
   22 à 44 m selon le nombre de signalements ajoutés), ajouté à la carte, compté dans le fil
   live et persisté ; un toast confirme.
3. En exploration ou en préparation, un clic sur un marqueur ouvre la fiche détail ;
   « Toujours là » incrémente les confirmations et désactive le bouton.
4. À l’arrivée, le trajet est résumé ; « Terminer » vide la destination et remet la carte au
   centre d’exploration.

### Parcours D — Service d’itinéraire indisponible

1. L’utilisateur choisit une destination pendant que OSRM est injoignable.
2. L’app affiche un itinéraire direct estimé, une notice explicite dans le panneau et un
   toast.
3. Aucun bouton d’option n’est proposé (une seule estimation) ; la navigation reste
   possible sur ce tracé simple.

### Parcours E — Arrêter ou reprendre

1. En navigation, « Arrêter » annule la voix et l’intervalle, revient en **planning** sur le
   même itinéraire, avec la carte recadrée sur le trajet.
2. « Modifier la destination » ou une nouvelle recherche remplace la destination ; une
   requête précédente est annulée (`AbortController`).

### Parcours F — Changer d’humeur

1. Clic sur l’avatar dans l’en-tête → popover d’humeur (scrim cliquable).
2. Sélection → avatar et marqueur mis à jour, toast, fermeture du popover, persistance.
3. `Échap` ou clic à l’extérieur ferment sans changer l’humeur.

## 6. États, priorités et récupération

- **Une seule tâche modale à la fois** : signalement > recherche (y compris le choix
  d’adresse Domicile/Travail) > humeur. Ouvrir l’une ferme les autres ; la fiche de détail
  se ferme au clic sur la carte ou via sa croix.
- **Chargement** : squelettes pour la recherche en ligne et pour l’itinéraire ; jamais
  d’écran blanc.
- **Erreurs** : le repli OSRM et l’état vide de recherche ont chacun une action de sortie
  (continuer avec l’estimation, effacer la recherche).
- **Persistance** : recents, humeur, thème, signalements, domicile, travail et lieux
  favoris survivent au rechargement ; en cas de stockage indisponible ou de données
  corrompues, l’app continue avec les valeurs par défaut, sans persistance.
- **Thème** : l’app suit le thème du navigateur au premier lancement ; le bouton
  lune/soleil de l’en-tête bascule clair/nuit immédiatement et mémorise le choix.
- **Réversibilité** : retour arrière depuis le planning, arrêt de la navigation, fermeture
  des overlays par `Échap`, scrim ou croix.
- **Confort visuel** : mouvement réduit respecté ; cibles tactiles et contrastes vérifiés.

## 7. Décisions produit et justifications

| Décision | Pourquoi |
| --- | --- |
| Géolocalisation réelle sans repli | Partir uniquement de la vraie position de l’utilisateur : sans position, l’app demande la localisation et n’invente ni départ ni signalement. |
| Navigation pilotée par la position réelle | Le trajet ne doit pas avancer tout seul : un suivi `watchPosition` unique et continu (dès le chargement, `maximumAge: 0`) met à jour la position, et seules les nouvelles positions réelles projetées sur le tracé font avancer le trajet. Le marqueur et la flèche glissent entre les positions, la carte ne se recentre qu’en cas d’écart important, un cercle discret montre la précision GPS et le HUD affiche « GPS en direct · ±X m ». Sans nouvelle position, la progression reste figée ; sans position, le HUD reste à 0 % et propose « Réessayer » en cas d’erreur. |
| Thèmes clair et nuit | Deux ambiances demandées (fond lilas clair / encre indigo), même structure et mêmes tokens ; bascule en un tap, choix mémorisé, carte assombrie la nuit. |
| Nouveau logo « N-itinéraire » | Carré bleu, tracé blanc et point de départ jaune : lisible en icône comme en en-tête, décliné en 12 fichiers et dans le brand board. |
| Trafic estimé d’après OSRM, signalements locaux | Ne dépendre d’aucune API de trafic payante ni d’un serveur communautaire ; l’app reste honnête sur l’origine des données. |
| Signalements persistés en `localStorage` | Donner une continuité immédiate sans compte ni backend. |
| Domicile, Travail et favoris en `localStorage` | Retrouver ses adresses et ses lieux utiles sans compte ; tout reste sur l’appareil et des données invalides retombent sur Passy, Station F et une liste vide. |
| Signalement décalé de la position | Éviter que le marqueur soit caché sous l’avatar et permettre plusieurs signalements visibles. |
| Voix via WAV Piper pré-générés | Guidage vocal identique sur tous les appareils, sans dépendre des voix du navigateur ; la phrase de distance et la phrase de manœuvre sont choisies dans `audio/manifest.json`, et une lecture impossible laisse simplement la navigation silencieuse. |
| Partage Web Share puis presse-papiers | Fonctionne sur mobile, sur desktop et en environnement restreint. |
| Repli direct OSRM | Un service public peut tomber : l’app doit rester utilisable et honnête. |
| Étiquette de destination bornée | Garder le nom de la destination lisible près des bords et des contrôles, surtout sur mobile. |

## 8. Accessibilité et inclusion

- Langue unique : français, avec formats locaux pour distances, durées et heures.
- Information jamais portée par la couleur seule : chaque signalement a une icône et un
  libellé ; le trafic combine couleur, texte (« Trafic dense ») et pourcentage de fluidité.
- Navigation clavier et focus visible ; overlays annoncés (`role="dialog"`, `aria-modal`,
  `aria-labelledby`) ; toasts en `aria-live="polite"`.
- Respect de `prefers-reduced-motion` pour les personnes sensibles au mouvement.
- Compatibilité mobile : cibles généreuses, boutons replacés au-dessus du sheet, zones
  sûres iOS.

## 9. Mesure de succès

**Étoile polaire** : *part des trajets lancés qui sont menés jusqu’à l’écran d’arrivée sans
abandon ni blocage.*

Aucune télémétrie n’est implémentée (choix de confidentialité). Les indicateurs ci-dessous
sont les mesures à instrumenter lors d’une future mise en production :

| Indicateur | Définition | Cible initiale |
| --- | --- | --- |
| Temps jusqu’au premier itinéraire | Ouverture → héros ETA affiché | < 6 s (réseau normal) |
| Taux de lancement | Trajets lancés / itinéraires calculés | ≥ 60 % |
| Taux de complétion | Arrivées / navigations lancées | ≥ 80 % (hors arrêts volontaires) |
| Taux de repli | Itinéraires estimés / itinéraires demandés | < 3 % |
| Signalements utiles | Confirmations / signalements vus | ≥ 25 % |
| Recherche fructueuse | Recherches avec sélection / recherches | ≥ 70 % |
| Temps de fermeture d’overlay | `Échap`, scrim ou croix | < 1 s |
| Accessibilité | Part des parcours réalisables au clavier | 100 % des actions principales |

**Contrôles qualitatifs** : test des 5 secondes sur l’accueil (« où suis-je, que puis-je
faire ? »), test de compréhension du HUD en roulant (simulateur), entretiens sur la clarté
des signalements et la charge émotionnelle.

## 10. Hors périmètre actuel

Recalcul automatique d’itinéraire hors tracé, trafic temps réel, comptes et synchronisation
multi-appareils, modération des signalements, cartes hors ligne / PWA, partage de position
en direct, mode piéton, multilingue, notifications, mesure d’audience.
