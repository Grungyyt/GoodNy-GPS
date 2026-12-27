# GoodNy — MOTION.md

Vocabulaire et chorégraphie du mouvement dans GoodNy. Les termes employés suivent le
glossaire **animation-vocabulary** (philosophie d’Emil Kowalski) ; les définitions citées
sont volontairement reprises telles quelles. L’objectif : un mouvement utile, court et
fluide, qui oriente sans jamais ralentir l’action.

## 1. Principes

- **Purposeful animation** — « Motion should serve a function — orient, give feedback, show
  relationships — not just decorate. » Chaque animation sert l’orientation, la
  confirmation d’une action ou la continuité entre deux états.
- **Ease-out** — « Starts fast, ends slow. The default for most UI and anything responding
  to the user. » Les entrées et réponses utilisent `--ease-out`
  (`cubic-bezier(0.22, 1, 0.36, 1)`).
- **Frequency of use** — « The more often a user sees an animation, the shorter and subtler
  it should be. » Les survols et appuis durent 0,15 à 0,2 s ; les moments rares (arrivée)
  peuvent durer jusqu’à 0,95 s.
- **Hardware acceleration** — « Animating transform and opacity lets the GPU keep motion
  smooth. » Les keyframes ne déplacent que `transform` et `opacity` (plus
  `stroke-dashoffset` pour la coche d’arrivée et la largeur de la barre de progression).
- **Reduced motion** — « Respecting the user's prefers-reduced-motion setting by toning down
  or removing motion. » Voir la section 6.
- **Spatial consistency** — « Animating so an element keeps its identity and position
  across states, so users never lose track of where things went. » Le marqueur utilisateur
  reste au même endroit logique entre exploration, navigation et arrivée ; les popovers
  naissent de leur bouton.

## 2. Glossaire appliqué

| Terme | Définition (glossaire) | Où il vit dans GoodNy |
| --- | --- | --- |
| **Fade in / Fade out** | « Element appears or disappears by changing opacity. » | Scrims des overlays, marqueur de destination, voile d’arrivée, apparition des toasts en opacité. |
| **Slide in** | « Element enters by sliding in from off-screen (left, right, top, or bottom). » | Bottom sheets et cartes qui montent de quelques pixels (`panel-in-left/right`, `sheet-rise`, `search-in-mobile`). |
| **Scale in** | « Element grows from smaller to full size as it appears, often paired with a fade. » | `sheet-in` combine opacité et `scale(0.98)`→`1` ; `rise-in` combine opacité 0→1 et translation verticale, sans changement d’échelle. |
| **Pop in** | « Element appears with a slight overshoot, like it bounces into place. » | `pop-in` (fiche de signalement) : `scale(0.88)` → `1.02` → `1` ; `marker-pop` des épingles ; `arrival-in` avec `--ease-spring`. |
| **Stagger** | « Animate several items one after another with a small delay between each, creating a cascade. » | Entrée de l’exploration : 6 enfants, délais de 40 ms à 290 ms (20 ms à 180 ms sur mobile). Confettis : 8 pièces avec des délais de 20 ms à 180 ms. |
| **Origin-aware animation** | « An element animates out of its trigger, like a popover growing from the button that opened it instead of from its own center which is the default in CSS. » | Popover d’humeur (`transform-origin: top right`, `origin-pop` 0,28 s) ; feuille de signalement (`transform-origin: bottom right` sur desktop, `bottom center` en bottom sheet mobile, `origin-pop` 0,36 s) ; la fiche de détail (`pop-in`, origine `30% 100%`) naît près de la carte. |
| **Direction-aware transition** | « Content slides one way going forward and the opposite way going back, so navigation has a sense of direction. » | Bascule exploration ↔ préparation : `panel-in-left` (depuis la gauche, −22 px) pour l’exploration, `panel-in-right` (depuis la droite, +26 px) pour la préparation. |
| **Hover effect** | « Visual change when the cursor moves over an element. » | Boutons, tuiles, puces, marqueurs, options d’itinéraire et d’humeur : translation −1 à −2 px, ombre et couleur. |
| **Press / Tap feedback** | « A subtle scale-down when an element is clicked, so it feels physical. » | `:active` : boutons 0,975, icônes 0,94, tuiles 0,96, FAB 0,95, options d’humeur 0,97. |
| **Pulse** | « A gentle repeating scale or opacity change to draw attention. » | `live-pulse` (point « En direct », 2,2 s), `halo-pulse` (avatar utilisateur 2,6 s, lueur de navigation 2,2 s). |
| **Skeleton / Shimmer** | « A placeholder with a moving sheen shown while content loads. » | `.skeleton::after` : balayage linéaire toutes les 1,5 s pendant le chargement d’un itinéraire ou d’une recherche en ligne. |
| **Line drawing** | « An SVG path that draws itself in, like an invisible pen tracing it. » | Coche d’arrivée : `stroke-dasharray: 40`, `stroke-dashoffset: 40 → 0`, 0,5 s après un délai de 0,28 s. |
| **Tabular numbers** | « Fixed-width digits so numbers don't shift around as they change. Essential for tickers, timers, and counters. » | ETA, distance restante, vitesse, progression et compteurs de confirmations. |
| **Keyframes / Delay / Duration / Fill mode** | « Defined points in an animation (0%, 50%, 100%)… », « Time before an animation starts. », « How long an animation takes. », « Whether an element keeps its first or last frame's styles… (e.g. forwards). » | Toutes les animations CSS utilisent `both` ou `forwards` pour ne pas clignoter avant/après. |
| **Transform origin** | « The anchor point a scale or rotation grows or spins from. » | Voir Origin-aware animation : `top right`, `bottom right`, `bottom center`, `30% 100%`. |
| **Cubic-bezier / Spring** | « A custom easing curve you define for precise control. » / « Motion driven by physics (tension, mass, damping) rather than a set duration. » | `--ease-out` pour les entrées, `--ease-spring` (dépassement léger) pour les popovers, toasts, marqueurs et l’arrivée. |
| **Will-change / Compositing** | « A CSS hint that an element is about to animate, so the browser can promote it to its own layer ahead of time. » / « Letting the GPU move or fade an element on its own layer without redoing layout or paint. » | `will-change: transform` sur le marqueur de navigation ; marqueur déplacé par `translate3d` Leaflet + transition `transform 0.22s linear`. |
| **Perceived performance** | « The right animation makes an interface feel faster, even when it isn't. » | Squelettes de chargement, transition immédiate du bouton actif, popover qui répond en 0,28 s. |
| **Reduced motion** | Voir définition ci-dessus. | Media query globale et neutralisation ciblée (section 6). |

## 3. Tokens et durées

| Token / usage | Valeur |
| --- | --- |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` (dépassement doux, sans vraie physique) |
| Micro-interactions (survol, appui) | 0,15 à 0,2 s |
| Entrées de panneau / bottom sheet | 0,36 à 0,42 s |
| Popovers et toasts | 0,28 à 0,36 s |
| Arrivée | 0,5 s (carte), 0,95 s (confettis), 0,5 s + 0,28 s de délai (coche) |
| Pouls et squelettes | 1,5 à 2,6 s en boucle |

Règle : au-delà de trois animations simultanées, privilégier l’orchestration (un seul
mouvement principal, les autres en fondu) plutôt que l’accumulation.

## 4. Chorégraphie par moment

### Premier chargement de l’exploration

1. Le panneau et la carte apparaissent ensemble ; aucun rideau de chargement.
2. Les sections de l’exploration montent en cascade (`rise-in`, 0,5 s, `--ease-out`,
   délais 40 → 290 ms sur desktop, 20 → 180 ms sur mobile).
3. Le marqueur « En direct » pulse discrètement ; les épingles de signalement ont déjà
   `marker-pop` à l’ajout (0,46 s, `--ease-spring`).

### Exploration → Préparation → Retour

- Préparation : le corps du panneau entre par la droite (`panel-in-right`, +26 px → 0),
  comme la fiche latérale en paysage mobile ; la carte se cadre sur l’itinéraire avec
  `fitBounds` animé (désactivé en mouvement réduit).
- Retour : exploration entre par la gauche (`panel-in-left`, −22 px → 0) ; la carte revient
  sur Paris avec `flyTo` (0,8 s).
- La sélection d’un itinéraire remet à jour le tracé et le cadrage sans recharger l’écran.

### Recherche

- Desktop : l’overlay de recherche glisse dans le panneau (`search-in`, 0,28 s,
  `--ease-out`) ; il ne masque jamais la carte.
- Mobile : l’overlay plein écran monte depuis le bas (`search-in-mobile`, 0,28 s,
  translation 14 px) ; le champ reçoit le focus immédiatement.
- Les lignes squelettes shimmer pendant l’appel Nominatim puis laissent place aux
  résultats ; l’échange est instantané, sans fondu.

### Humeur

- Popover ancré sous le bouton d’avatar, origine `top right` ; `origin-pop` 0,28 s avec
  `--ease-spring` : il semble sortir du bouton.
- Le scrim apparaît en fondu (pas de flou) ; `Échap` ou clic à l’extérieur ferment
  instantanément.
- La sélection met à jour l’avatar et le marqueur sans animation supplémentaire ; un toast
  confirme.

### Feuille de signalement

- Desktop : popover 438 px ancré en bas à droite, `transform-origin: bottom right`, il naît
  du FAB « Signaler » ; scrim flouté en fondu 0,22 s.
- Mobile : bottom sheet plein largeur, `transform-origin: bottom center`, montée 26 px +
  `scale(0.98)` → 1 en 0,36 s, `--ease-spring`.
- Les options réagissent au survol (bordure et fond colorés) et à l’appui (`scale(0.97)`).

### Chargement et sélection d’itinéraire

- Squelettes shimmer (1,5 s) pour l’en-tête et les cartes.
- À l’arrivée des données, le héros, la jauge de trafic et les options remplacent le
  squelette ; la carte affiche le tracé bleu, les spans de trafic et les alternatifs.

### Navigation

- Départ : le panneau se retire (0,18 s), la carte vole vers le véhicule après 360 ms
  (100 ms sur mobile) pour laisser le layout se stabiliser ; pendant le vol, le marqueur
  coupe sa transition pour éviter un double mouvement.
- À chaque tick (200 ms), le marqueur se déplace avec `transition: transform 0.22s linear`
  (mouvement continu, pas de rebond), la flèche est orientée par `rotate(bearing)`.
- La carte se recentre par à-coups doux (`panTo`, 0,6 s) dès que le véhicule sort d’une
  zone centrale (environ 16 % de la largeur et 14 % de la hauteur de chaque côté), avec un
  temps de repos de 720 ms.
- La bannière d’instruction entre par le haut (`instruction-in`, 0,34 s, translation −8 px,
  `scale(0.985)` → 1) à chaque nouvelle manœuvre.
- La barre de progression se met à jour en 0,22 s linéaire ; les nombres sont tabulaires.
- Les pouls du véhicule et du point « En direct » sont masqués en mouvement réduit.

### Arrivée

1. Le voile et la carte d’arrivée apparaissent en fondu ; la carte entre avec
   `arrival-in` (0,5 s, `--ease-spring`, montée 18 px, `scale(0.92)` → 1).
2. La coche se dessine (Line drawing, 0,5 s, délai 0,28 s).
3. Huit confettis jaillisent du centre avec des trajectoires et délais variés
   (`confetti-burst`, 0,95 s, `--ease-out`, 20 à 180 ms de décalage).
4. « Terminer » est autofocus ; le retour à l’exploration fond le voile et fait voler la
   carte vers Paris.

### Toasts

- Desktop : montée de 12 px + `scale(0.96)` → 1, `--ease-spring`, 0,32 s, centrés sur la
  zone carte pour ne pas recouvrir l’attribution.
- Mobile : descente de 10 px, 0,3 s ; en navigation, ils s’affichent sous la bannière.
- Toujours `role="status"` + `aria-live="polite"` ; un seul toast à la fois.

## 5. Cartographie des fichiers

| Effet | Fichier / sélecteur |
| --- | --- |
| `pop-in`, `origin-pop`, `sheet-in`, `instruction-in`, `arrival-in`, `toast-in` | `src/styles/overlays.css` (début de fichier) |
| `panel-in-left`, `panel-in-right`, `rise-in` + délais stagger | `src/styles/app.css` |
| `marker-pop`, `halo-pulse`, `fade-in`, `gn-tiles` | `src/styles/map.css` |
| `live-pulse`, `shimmer`, `spin`, mouvement réduit | `src/styles/base.css` |
| `sheet-rise`, `search-in-mobile`, `toast-in-mobile` | `src/styles/responsive.css` |
| Confettis et trajectoires | `src/components/ArrivalOverlay.tsx` |
| Mouvement de carte, vol de navigation, suivi | `src/components/MapView.tsx` |

## 6. Mouvement réduit

Sous `@media (prefers-reduced-motion: reduce)` :

- Toutes les animations et transitions passent à `0.001ms`, avec un seul cycle et sans
  délai ; `scroll-behavior` revient à `auto`.
- Les pouls (`.live-dot::after`, `.user-puck__halo`, `.nav-puck__glow`), le shimmer des
  squelettes et les confettis sont masqués (`display: none`).
- La coche d’arrivée est affichée directement (`stroke-dashoffset: 0`, sans animation).
- Les vols de carte (`flyTo`, `fitBounds`) et les panoramiques sont remplacés par des
  changements de vue instantanés (`animate: false`, `duration: 0`).
- La navigation continue de mettre à jour positions et consignes, mais sans transition de
  marqueur.

## 7. Ajouter une animation

1. Choisir d’abord la fonction : orienter, confirmer, relier. Si aucune ne s’applique, ne
   pas animer.
2. Réutiliser un token d’easing et une durée existants ; privilégier `--ease-out` pour une
   entrée, `--ease-spring` pour un popover ou un toast.
3. Animer uniquement `transform` et `opacity` ; éviter `width`, `height`, `top` ou `left`
   hors cas très courts (barre de progression).
4. Définir l’origine quand l’élément naît d’un déclencheur (`transform-origin`).
5. Prévoir la neutralisation en mouvement réduit et vérifier que l’état final reste
   compréhensible sans animation.
6. Ne pas dépasser 0,3 s pour une interaction fréquente ; réserver les animations plus
   longues aux moments uniques (arrivée).
