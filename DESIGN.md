# GoodNy — DESIGN.md

Système de design de l’application GoodNy. Ce document décrit les décisions et les règles ;
`src/styles/tokens.css` et les feuilles de style sont la source d’exécution.

## 1. Principes

1. **La carte d’abord.** La carte reste visible dès qu’elle porte du sens (exploration,
   préparation, navigation, arrivée). Le panneau ne recouvre jamais la carte sur desktop.
2. **Une action principale par état.** Explorer → chercher ; Préparer → lancer la navigation ;
   Naviguer → suivre la consigne ; Arriver → terminer.
3. **Lisible en une seconde.** Hiérarchie typographique nette, chiffres tabulaires, une
   couleur = un sens (violet = itinéraire et marque, corail/orange = signalement/action,
   menthe = fluide, ambre/rouge = ralentissement).
4. **Chaleureux, pas surchargé.** Arrondis généreux, ombres douces, sourires et humeurs,
   mais aucun élément décoratif ne prend la place d’une information utile.
5. **Honnête et robuste.** Les estimations sont signalées (repli OSRM, trafic estimé), la
   navigation n’avance qu’avec une position réelle, aucun itinéraire n’est inventé sans
   position, les services en ligne ont un repli, et aucun état vide ne laisse l’utilisateur
   sans issue. Deux thèmes (clair et nuit) suivent la même structure et les mêmes tokens.

## 2. Fondations

### 2.1 Couleurs (`tokens.css`)

Deux thèmes partagent les mêmes tokens : le **clair** par défaut sur `:root`, le **nuit**
sous `:root[data-theme='dark']`. Le thème est appliqué sur `<html data-theme="light|dark">`
(script inline dans `index.html` pour éviter un flash, puis état React et
`localStorage` `goodny.theme.v1`).

| Token | Clair | Nuit | Rôle |
| --- | --- | --- | --- |
| `--brand` / `--brand-fill` | `#6c4dff` / `#6c4dff` | `#a994ff` / `#6c4dff` | Texte et icônes de marque / aplats et boutons. |
| `--brand-strong` / `--brand-deep` | `#5130e8` | `#c9bcff` / `#4b2ae0` | Texte sur fond violet doux / dégradé du CTA. |
| `--brand-cyan` | `#22c7e8` | `#22c7e8` | Accent cyan (tuiles Travail, progression, énergie). |
| `--brand-sky` / `--brand-sky-2` | `#ede8ff` / `#ddd4ff` | `#2b2560` / `#3b337f` | Fonds sélectionnés, survols. |
| `--ink` / `--ink-2` | `#171433` / `#39345c` | `#f4f2ff` / `#d6d1f5` | Texte principal / secondaire. |
| `--muted` / `--muted-2` | `#76738f` / `#8a86a6` | `#a5a1cc` / `#b7b2e0` | Texte tertiaire, notes, placeholders. |
| `--surface` / `--surface-2` / `--surface-3` | `#ffffff` / `#f1eefc` / `#f6f4fd` | `#201d45` / `#0c0a1f` / `#2b2759` | Cartes, fond général, états doux. |
| `--line` / `--line-strong` | `#e6e1f6` / `#d8d1ef` | `#37336b` / `#4a4680` | Bordures, séparateurs, squelettes. |
| `--coral` / `--sun` | `#ff8a34` / `#ffc83d` | `#ff8a34` / `#ffc83d` | Accent orange / jaune soleil. |
| `--mint` / `--brand-cyan` / `--danger` | `#12c98a` / `#22c7e8` / `#ff4d67` | idem | Fluide, cyan, alerte. |
| `--violet` | `#8b6bff` | `#8b6bff` | Humeur Super star et accents. |

Le thème nuit assombrit aussi la carte : un filtre CSS sur `.gn-tiles` (couche de tuiles
uniquement) donne un fond indigo sombre sans toucher aux marqueurs, au tracé ni aux
contrôles.

**Règles de contraste.** Le texte courant utilise `--ink`, `--ink-2`, `--muted` ou
`--muted-2` sur `--surface` ou `--surface-2`. Le bouton « Signaler » garde un texte blanc
sur un dégradé orange foncé. Les couleurs vives (soleil, orange, menthe) sont réservées aux
aplats, icônes, pastilles et jauges.

### 2.2 Typographie

- **Titres, corps et contrôles** : `'Nunito Variable'`, arrondie, poids 400 à 900.
- Police embarquée via Fontsource (`@fontsource-variable/nunito`) ; pas de requête réseau
  pour les polices.
- Échelle principale : eyebrows 11 px (majuscules, `letter-spacing: 0.1em`) ; corps 12,5 à
  15 px ; titres de section 16,5 à 21 px ; héros d’itinéraire 36 à 44 px ; titre d’accueil
  28 px ; bannière de navigation 20 à 22 px.
- `font-variant-numeric: tabular-nums` sur tous les nombres qui changent (ETA, distance,
  vitesse, progression, compteurs).
- Les textes de plus de deux lignes sont limités à une largeur lisible ; les adresses sont
  tronquées avec ellipse plutôt que de casser la mise en page.

### 2.3 Espacement, rayons, ombres

- Grille de base : 4 px. Pas de padding de panneau : `--panel-pad: 22px` (20 px entre 960
  et 1180 px), 16 px sur les bottom sheets mobiles.
- Rayons : `12` (`--radius-xs`), `16` (`--radius-sm`), `20` (`--radius-md`), `26`
  (`--radius-lg`), `32` (`--radius-xl`), `999` (`--radius-pill`).
- Ombres : `--shadow-xs` (puce), `--shadow-sm` (carte au survol), `--shadow-md` (contrôles
  flottants), `--shadow-lg` (popovers, sheets, carte d’arrivée). Les ombres colorées sont
  réservées aux actions (bleu pour le CTA, corail pour « Signaler »).

### 2.4 Mouvement

Tokens : `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-in-out`,
`--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1)`. Durées d’interface : 0,15 à 0,36 s ;
entrées de panneau 0,42 s ; arrivée 0,5 s. Détail et vocabulaire dans
[MOTION.md](MOTION.md).

## 3. Mise en page et responsive

### Desktop (≥ 960 px)

- `.app` est un flex horizontal : `.panel` de largeur fixe `--panel-w` (412 px ; 388 px
  entre 960 et 1180 px) + `.map-shell` qui occupe le reste.
- Le panneau contient un en-tête fixe (logo, indicateur « En direct », bouton de thème
  lune/soleil, bouton d’humeur, champ de recherche en exploration) et un corps défilant
  (`.panel__body`).
- En navigation et à l’arrivée, le panneau sort par la gauche (`margin-left: -panel-w`),
  devient `inert` et `aria-hidden`, et la carte occupe tout l’écran.
- Calques sur la carte : `map-live` en haut à gauche (20 px), contrôles en haut à droite,
  attribution sous la pastille live (top 64 px, gauche 20 px), bouton « Signaler » en bas à
  droite (24 px). En navigation : contrôles et nom de rue, attribution au-dessus du bouton
  Signaler (bas 102 px), FAB rond en bas à gauche, carburant/vitesse en bas à droite,
  barre de trajet centrée en bas.

### Mobile et tablette (< 960 px)

- `.app` passe en `display: block` ; la carte est plein écran.
- `.panel` devient un calque transparent (`pointer-events: none`, `z-index: 60`) composé de :
  - `.panel__top` : dégradé clair en haut, logo + humeur, puis champ de recherche en
    exploration ;
  - `.panel__body` : bottom sheet blanc à coins arrondis (28 px en haut), ancré en bas, avec
    `--sheet-h` : exploration `49dvh`, préparation `60dvh`.
- Positions dépendantes du sheet : FAB `bottom: calc(var(--sheet-h) + 14px)`, attribution
  `bottom: calc(var(--sheet-h) + 10px)`, fiche de détail `bottom: calc(var(--sheet-h) + 14px)`.
- Contrôles carte : `top: 148px` en exploration (sous la recherche), `84px` en préparation
  (sous le logo), `158px` en navigation (sous la bannière). En préparation, le cadrage
  mobile réserve la colonne droite : `paddingBottomRight: [80, 62vh]`, `maxZoom: 15`, et
  l’étiquette de destination glisse automatiquement pour rester à 60 px du bord droit.
- **Paysage mobile** (`max-width: 959px`, `max-height: 560px`, `orientation: landscape`) :
  la fiche devient un panneau latéral à droite (`width: min(46vw, 370px)`, marges 8 px,
  `top` et `bottom` à 8 px) et la carte reste visible à gauche. L’en-tête est compact
  (`width: min(48vw, 340px)`), les contrôles carte passent en rangée en bas à gauche,
  l’attribution au-dessus (`bottom: 58px`), le FAB et la fiche de détail à gauche de la
  fiche latérale. Le héros de trajet masque « via » et « depuis » pour garder le CTA
  visible sans défilement. Le cadrage réserve la fiche
  (`paddingBottomRight: [min(46vw, 370px) + 24, 84]`, `paddingTopLeft: [20, 100]`) et
  l’étiquette de destination s’arrête à 22 px de la fiche.
- En navigation, le panneau est masqué (`opacity: 0`, `visibility: hidden`, `inert`) ; le
  HUD occupe la carte : bannière d’instruction en haut, bouton recentrer, attribution en
  haut à gauche, vitesse + limite à droite au-dessus de la barre de trajet, FAB « Signaler »
  rond à gauche.
- Points de rupture : `960px` (bascule mobile), `1180px` (panneau compact),   `560px` de haut
  (paysage, bascule vers la fiche latérale), `380px` (micro-ajustements de tailles). Les zones sûres iOS sont prises en
  compte via `env(safe-area-inset-top/bottom)`.

## 4. États de l’application

| Mode | Panneau | Carte | Action principale |
| --- | --- | --- | --- |
| `explore` | Accueil + recherche + raccourcis + à proximité | Carte (Paris par défaut), humeur, position et signalements de l’utilisateur, FAB Signaler | Choisir un lieu ou chercher. |
| `planning` | En-tête de trajet + héros ETA + options + alertes | Itinéraire sélectionné (violet + trafic), alternatifs cliquables, destination, signalements cliquables | Lancer la navigation. |
| `navigating` | Masqué (`inert`) | Suivi du véhicule, flèche orientée, HUD, FAB rond | Suivre la consigne, signaler, arrêter. |
| `arrived` | Masqué | Zoom destination, voile flouté | Terminer. |

**Calques et priorités.**

1. Toast (`z-index: 3000`) — message temporaire, `role="status"`, `aria-live="polite"`.
2. Feuille de signalement (`report-layer`, `z-index: 2000`) — modale, scrim flouté ; popover
   438 px en bas à droite sur desktop, bottom sheet plein largeur sur mobile.
3. Question de proximité (`report-prompt-layer`, `position: fixed`, `z-index: 1500`) —
   centrée sur la carte (à droite du panneau sur desktop), sous l’en-tête du panneau mobile
   (`top` 142 px en exploration, 84 px en préparation, 100 px en navigation, plus la zone
   sûre). Elle est rendue hors de `.map-stage` pour ne pas être piégée sous le panneau
   (`z-index: 60` sur mobile), et masquée dès qu’une recherche, l’humeur ou la feuille de
   signalement est ouverte.
4. Recherche (`z-index: 1100`, `1200` en plein écran mobile) — dans le panneau sur desktop,
   plein écran sur mobile.
5. Popover d’humeur (`z-index: 1050`, scrim 1040) — ancré en haut à droite sous le bouton
   d’humeur ; pleine largeur max 360 px sur mobile.
6. Fiche de signalement (`.report-detail`, `z-index: 40`) — carte flottante en bas à gauche
   de la carte sur desktop, au-dessus du sheet sur mobile ; le FAB s’efface sur mobile
   quand elle est ouverte.
7. HUD de navigation (`z-index` 50 à 55), arrivée (`z-index` 60), attribution d’arrivée
   (`70`), panneau (40), contrôles carte (30), FAB (35), marqueurs Leaflet (panneau dédié),
   fond de carte (0).

**Règles d’empilement.** Un seul overlay modal à la fois : ouvrir la recherche (y compris
le choix d’adresse Domicile/Travail), l’humeur ou le signalement ferme les autres. Un clic
sur la carte ou sur un marqueur de signalement ferme la recherche ou le choix d’adresse.
`Échap` ferme dans l’ordre : signalement, recherche ou choix d’adresse, humeur, fiche de
détail.
À l’arrivée, les calques transitoires (signalement, recherche, humeur, fiche de détail)
sont fermés automatiquement pour laisser place au récapitulatif.

## 5. Composants

| Composant | Fichier | Contrat |
| --- | --- | --- |
| `Logo` / `LogoMark` | `src/components/Logo.tsx` | Carré bleu `#2456F5` arrondi avec « N » blanc et point jaune `#FFB020` (viewBox 120) + mot-symbole linéaire SVG « GoodNy » (`.logo__good` en `--ink`, `.logo__ny` en `--brand`). |
| `MoodAvatar` | `src/components/MoodAvatar.tsx` | SVG 48 × 48 d’une humeur ; tailles 36 à 42 px dans l’UI, 42 px sur la carte. |
| `ExplorePanel` | `src/components/ExplorePanel.tsx` | Bandeau communauté, 3 tuiles de raccourcis (Domicile et Travail modifiables par crayon, Aéroport d’Orly), section « Lieux favoris » (étoile, 24 max), filtres `.chip-row`, liste de lieux triée par distance. Animation d’entrée en cascade. |
| `SearchOverlay` | `src/components/SearchOverlay.tsx` | Barre de recherche (focus automatique), catégories, favoris, récents, résultats locaux + Nominatim, squelettes, invite « Continuez à taper… » sous 3 caractères, état vide, `Échap`/`Entrée`. En mode choix d’adresse (`pickerFor`), invite et libellés dédiés au domicile ou au travail ; une étoile sur chaque ligne ajoute ou retire un favori (`aria-pressed`). |
| `RoutePanel` | `src/components/RoutePanel.tsx` | En-tête de destination (retour, partage, modifier), héros ETA / jauge de trafic / CTA, options en `radiogroup`, alertes sur le trajet, notice de repli, squelette. |
| `MapView` | `src/components/MapView.tsx` | Carte Leaflet (`preferCanvas`), tuiles Esri, tracé et trafic, marqueurs signalements, humeur, flèche de navigation, destination, contrôles, attribution, cadrage et suivi. |
| `NavigationHUD` | `src/components/NavigationHUD.tsx` | Bannière d’instruction avec pictogramme de la **prochaine** manœuvre et distance avant celle-ci, carte de trajet (ETA, restant, voix, Arrêter, progression), pastille vitesse + limite + statut `.nav-speed__gps` (`Recherche GPS…`, `GPS · ±N m`, `Hors itinéraire`, `GPS indisponible`). Alerte `.nav-gps-alert` sous l’instruction si la position manque ou si l’utilisateur quitte le tracé, avec bouton « Réessayer » en cas d’erreur GPS. |
| `ReportPrompt` | `src/components/ReportPrompt.tsx` | Question de proximité « Ce signalement est-il toujours là ? » avec distance, type, lieu et âge ; `role="dialog"`, `aria-modal="false"`, trois actions « Plus tard », « Non, plus là », « Oui, toujours là » (état « Envoi… » pendant l’appel). Calque `position: fixed`, masqué pendant la recherche, l’humeur, la feuille de signalement et à l’arrivée. |
| `ReportSheet` | `src/components/ReportSheet.tsx` | Grille 2 colonnes de 8 types ; `role="dialog"`, `aria-modal`, focus initial sur le panneau, piège `Tab`/`Maj+Tab` dans ses boutons, focus rendu au déclencheur à la fermeture ; fermeture par scrim, croix ou `Échap`. |
| `ReportDetail` | `src/components/ReportDetail.tsx` | Détail d’un signalement : type, lieu, âge, confirmations, bouton « Toujours là » qui passe à « Confirmé » et se désactive ; focus initial sur la fiche (`tabIndex={-1}`), rendu à l’élément précédent s’il existe encore. |
| `ArrivalOverlay` | `src/components/ArrivalOverlay.tsx` | Carte modale d’arrivée : coche animée, confettis, durée, distance, bouton « Terminer » autofocus. |
| `Toast` | `App.tsx` | Message unique, icône de validation, disparition automatique. |

**Boutons.** `.btn` (46 px), `.btn--sm` (38 px), `.btn--lg` (54 px) ; variantes `--primary`
(dégradé bleu), `--soft`, `--ghost`, `--primary-soft`, `--done` (menthe, désactivé),
`--stop` (corail doux). `.icon-btn` 42 px, `.icon-btn--soft` sur Brume. Tous ont un état
`hover`, `active` (échelle 0,94 à 0,975) et `disabled` (opacité réduite, curseur interdit).

**Champs et tuiles.** Le déclencheur de recherche est un bouton (pas un input) sur desktop
avec rappel `kbd /` ; la recherche réelle se fait dans l’overlay avec un input focalisé.
Les tuiles de raccourcis (`quick-tile`) et les lignes de lieux (`place-row`) sont des
boutons pleine largeur avec catégorie, nom, adresse et distance. Domicile et Travail ont
un bouton crayon séparé (`.quick-tile__edit`, zone tactile élargie) pour choisir une
autre adresse ; chaque ligne de lieu a une étoile favori (`.place-row__fav`, 40 px,
`aria-pressed`, fond Soleil doux quand elle est active).

**Marqueurs de carte.** Signalement : épingle blanche 46 × 54, pastille colorée, icône,
compteur de confirmations ; au clic, fiche détaillée. Utilisateur : avatar 48 px, halo pulsé.
Navigation : disque violet 52 px avec flèche blanche orientée par le cap. Destination :
épingle orange 38 × 48 + étiquette Encre Nuit, au-dessus du tracé (violet `#6C4DFF`).

## 6. États limites et robustesse

| Situation | Comportement |
| --- | --- |
| OSRM en cours | `RouteSkeleton` (en-tête + cartes + lignes + bouton factices animés) ; le CTA reste désactivé tant que l’itinéraire n’est pas prêt. |
| OSRM indisponible | Itinéraire direct estimé (`isFallback`), notice ambre explicite, note de bas de panneau « Estimation directe (OSRM indisponible) », toast « Itinéraire estimé : le service en ligne ne répond pas. », pas d’options alternatives. |
| Recherche en ligne en cours | Lignes squelettes sous « Adresses » après 480 ms de saisie. À 1 ou 2 caractères, aucun appel n’est lancé et l’état vide affiche « Continuez à taper… ». |
| Recherche en ligne (Nominatim) | Biais doux Paris / Île-de-France (`viewbox`, `bounded=0`). Au-delà de 250 km du centre de Paris, un résultat n’est gardé que s’il s’agit d’une localité (ville, village, région — `place_rank` ≤ 20) dont le nom ou l’adresse contient la saisie : « Lyon » reste trouvé, les correspondances floues sans rapport sont écartées. |
| Recherche sans résultat | À partir de 3 caractères : état vide illustré « Aucun lieu trouvé », requête rappelée, bouton « Effacer la recherche ». |
| Recherche en ligne en erreur | Les résultats locaux restent affichés ; l’erreur réseau n’interrompt pas la saisie. |
| Signalement déjà confirmé | Bouton désactivé, libellé « Confirmé », note « Merci pour la communauté ! » ; la confirmation est comptée une seule fois sur le serveur et l’identifiant confirmé est persisté (`goodny.reports.confirmed.v1`), donc l’état reste « Confirmé » après rechargement. |
| Signalement expiré ou retiré | Le serveur renvoie `404` ; l’app retire le signalement de la liste et de la carte, ferme sa fiche s’il était sélectionné et enregistre la réponse. Un signalement expiré n’est jamais proposé à la confirmation. |
| Question de proximité | Affichée à moins de 120 m d’un signalement actif, fermée au-delà de 220 m ; « Oui, toujours là » confirme sur le serveur puis masque la question 24 h, « Non, plus là » supprime le signalement puis masque 24 h, « Plus tard » masque 30 min. Les snoozes sont dans `localStorage` (`goodny.reports.prompts.v1`). Un signalement créé par l’utilisateur est mis en sourdine et marqué confirmé localement. |
| API signalements indisponible | L’accueil affiche « Signalements indisponibles » et « Serveur injoignable » ; aucun repli sur `localStorage` n’est utilisé. Un nouvel essai a lieu toutes les 60 s ; ajout, confirmation et suppression affichent un toast d’échec. |
| Stockage local indisponible | Lecture/écriture encapsulées dans `try/catch` ; l’app fonctionne en mémoire. |
| Navigation sans position | Un seul `watchPosition` continu (`maximumAge: 0`) alimente la navigation ; aucun minuteur ne déplace le véhicule et aucune position ancienne ou en double n’est traitée : sans nouvelle position, la progression reste figée (0 % au départ), le statut affiche « Recherche GPS… » ou « GPS en direct · ±X m » selon la dernière position. Le marqueur glisse entre les positions, la caméra ne recentre que hors zone confortable, et un cercle discret montre la précision GPS. En cas de refus ou d’erreur, alerte explicite avec « Réessayer ». |
| Position hors itinéraire | Au-delà de max(75 m, 2,5 × précision), la progression se met en pause, la vitesse passe à 0 et une alerte indique la distance à l’itinéraire ; elle reprend dès qu’une position revient sur le tracé. |
| Arrivée | Déclenchée quand la position projetée est à moins de 20 m du bout de l’itinéraire ; la progression est monotone (le bruit GPS ne fait pas reculer). |
| Libellé de destination près d’un bord | `clampDestLabel` fait glisser l’étiquette pour garder 60 px (mobile), 82 px (desktop) ou 22 px de la fiche latérale (paysage mobile) de marge à droite des contrôles. |
| Mouvement réduit | `prefers-reduced-motion: reduce` neutralise animations et transitions, masque pouls, squelettes et confettis, affiche la coche d’arrivée immédiatement, et désactive les vols de carte. |
| Écran court en paysage | Fiche latérale à droite, carte et contrôles à gauche, CTA visible sans défilement ; en navigation, tailles d’instruction réduites. |

## 7. Accessibilité

Cibles de conception, vérifiées par calcul de contraste et revue de code ; pas d’audit
WCAG complet ni de test lecteur d’écran à ce stade.

- **Contraste** : texte ≥ 4,5:1 sur son fond pour les tokens de texte ; composants
  interactifs et icônes ≥ 3:1. Les textes fins n’utilisent jamais le Corail clair ni le
  Soleil sur blanc.
- **Focus** : `:focus-visible` global de 3 px violet translucide, décalé de 2 px. La
  recherche place le focus dans son champ ; la feuille de signalement dans son panneau
  (`tabIndex={-1}`), piège `Tab`/`Maj+Tab` dans ses boutons et rend le focus au FAB à la
  fermeture ; la fiche de détail dans son panneau (`tabIndex={-1}`) et rend le focus à
  l’élément précédent s’il existe encore ; le popover d’humeur sur l’option active et rend
  le focus au bouton d’humeur à la fermeture ; le choix d’adresse Domicile/Travail dans
  son champ puis rend le focus au bouton crayon à la fermeture ou après sélection ;
  l’arrivée sur « Terminer » (`autoFocus`).
  À l’arrivée, la feuille de signalement, la recherche, le popover d’humeur et la fiche de
  détail ouverts sont fermés. Les overlays se ferment au clavier via `Échap`.
- **Thèmes** : le bouton lune/soleil porte un `aria-label` explicite (« Passer en mode nuit » /
  « Passer en mode clair ») ; le thème choisi est appliqué avant le premier rendu et
  mémorisé ; `color-scheme` suit le thème pour les contrôles natifs.
- **Sémantique** : boutons réels, `aria-label` sur les actions icônes, `aria-pressed` sur
  les options d’humeur, la voix et les étoiles de favoris, `aria-expanded` sur le bouton
d’humeur, `role="dialog"`
  avec `aria-modal` pour l’arrivée et `aria-labelledby`, `role="status"` + `aria-live` pour
  les toasts, `role="radiogroup"`/`radio` pour les itinéraires.
- **Navigation clavier** : `/` ouvre la recherche en exploration, `Échap` ferme les
  overlays, `Entrée` sélectionne le premier résultat. Les marqueurs de signalement Leaflet
  sont interactifs au clavier (`keyboard: true`).
- **Mouvement** : respect de `prefers-reduced-motion` ; aucun clignotement rapide ; les
  animations ne bloquent jamais une action.
- **Cibles tactiles** : boutons principaux 42 à 58 px ; puces de filtre 34 px de haut,
  lignes de lieux ≥ 56 px ; sur mobile, les contrôles et le FAB sont agrandis ou déplacés
  au-dessus du sheet pour rester atteignables au pouce.
- **Langue** : `lang="fr"` dans `index.html`, libellés et consignes vocales en français.

## 8. Conventions de contribution

- Ne pas coder de couleur ou de durée en dur dans un composant : ajouter un token dans
  `tokens.css` ou réutiliser l’existant.
- Les styles sont découpés par responsabilité (`base`, `app`, `map`, `overlays`,
  `responsive`) et importés dans cet ordre depuis `src/main.tsx`.
- Toute nouvelle interaction a un état `hover`, `active`, `focus-visible`, `disabled` si
  applicable, et une variante mouvement réduit.
- Les textes visibles sont en français, avec apostrophes typographiques et espaces
  insécables dans les unités (`4,5 km`, `12 min`).
- Toute évolution du logo ou de la palette met à jour `BRAND.md`, le brand board et, si
  besoin, `scripts/generate-logos.mjs`.
