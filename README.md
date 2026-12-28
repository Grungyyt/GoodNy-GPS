# GoodNy

> Votre GPS qui a le sourire.

GoodNy est une web app de GPS moderne, communautaire et chaleureuse, pensée comme une
alternative « bonne humeur » à Waze : une carte réelle, des itinéraires calculés par OSRM,
la recherche d’adresses OpenStreetMap, des signalements communautaires, un profil d’humeur
et une navigation tour par tour simulée.

L’application est entièrement en français, sans backend ni compte : tout tourne dans le
navigateur.

## Site GitHub Pages

- Application : <https://grungyyt.github.io/GoodNy-GPS/>
- Brand board : <https://grungyyt.github.io/GoodNy-GPS/brand/>

Le build statique prêt à publier est sur la branche `gh-pages` (contenu de `dist/` +
`.nojekyll`). La branche `main` garde les sources. `npm run build` compile l’app avec le
préfixe `/GoodNy-GPS/` et copie `brand/` dans `dist/brand`. Pour mettre le site à jour :
`npm run deploy:pages` (build + reconstruction de `gh-pages`), puis
`git push origin gh-pages`.

**Première activation** (une seule fois, dans les réglages du dépôt) : ouvrir
<https://github.com/Grungyyt/GoodNy-GPS/settings/pages>, puis dans « Build and deployment »
choisir Source : **Deploy from a branch**, branche **gh-pages**, dossier **/ (root)** et
cliquer sur **Save**. Le site apparaît ensuite aux adresses ci-dessus.

## Lancer le projet

Prérequis : Node.js 20 ou plus (développé avec Node 24) et npm.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # vérification TypeScript + build + copie du brand board dans dist/
npm run preview    # prévisualiser le build : http://localhost:4173/GoodNy-GPS/
npm run brand:logos  # régénérer les 48 SVG du kit de marque
```

## Ce que fait l’application

- **Carte interactive** : fond Esri World Street Map (Leaflet), marqueurs de signalements
  cliquables, avatar utilisateur, contrôles de zoom et de recentrage, attribution intégrée.
- **Géolocalisation réelle** : au chargement, GoodNy demande la position du navigateur (API
  Geolocation). Elle sert au marqueur, au cadrage, aux distances, au départ des itinéraires,
  au biais de la recherche d’adresses et aux signalements. Le bouton « Recentrer sur ma
  position » de la carte (ou « Autour de vous » dans la section « À proximité ») actualise
  la position. Si la permission est refusée ou indisponible, l’app revient au point de démo
  Trocadéro et l’indique clairement.
- **Exploration** : raccourcis Domicile et Travail modifiables (bouton crayon) aux côtés
  de l’Aéroport d’Orly, lieux favoris (étoile sur chaque lieu), filtres par catégorie et
  liste de lieux parisiens à proximité, avec distance calculée depuis votre position
  (remplacée par un appel à la recherche si vous êtes loin de Paris).
- **Lieux personnels en local** : Domicile, Travail et lieux favoris (24 maximum) sont
  enregistrés dans le `localStorage` de l’appareil, sans compte. Vider les données du
  navigateur remet les adresses par défaut (Passy et Station F) et efface les favoris.
- **Recherche** : un seul champ (`/` au clavier). Elle combine une trentaine de lieux
  parisiens connus, les catégories, l’historique des 5 derniers lieux et la recherche
  d’adresses en ligne Nominatim (OpenStreetMap), avec squelettes de chargement et état vide.
  Quand la position réelle est loin de Paris, les catégories et suggestions parisiennes
  sont masquées et les lieux de démo ne sortent que si leur nom correspond : la recherche
  en ligne cherche autour de vous.
- **Itinéraires réels** : OSRM calcule jusqu’à 3 trajets voiture (étapes, géométrie,
  durée, distance, annotations). GoodNy ajoute un trafic simulé lisible (segments fluide,
  dense, lent, saturé), des alertes communautaires le long du trajet et un partage
  (Web Share API, sinon presse-papiers).
- **Mode secours** : si OSRM ne répond pas, un itinéraire direct estimé est proposé avec un
  message explicite, pour que l’application reste utilisable.
- **Navigation** : consignes tour par tour en français, bannière d’instruction, véhicule
  animé sur le tracé, suivi de carte, ETA et distance restantes, limitation de vitesse et
  vitesse de démonstration, voix via la synthèse vocale du navigateur (`SpeechSynthesis`,
  `fr-FR`), arrêt possible à tout moment depuis le HUD.
- **Communauté** : 8 types de signalements (trafic, police, accident, danger, travaux,
  route barrée, nid-de-poule, carburant), ajout depuis le bouton « Signaler », détail
  cliquable et confirmation « Toujours là ».
- **Humeurs** : 4 avatars (Souriant, Détendu, Pressé, Super star) qui changent le marqueur
  de l’utilisateur sur la carte et persistent entre les sessions.
- **Arrivée** : carte de félicitations, statistiques de trajet, confettis et retour à
  l’exploration.
- **Responsive** : panneau latéral de 412 px sur desktop ; en-tête flottant + carte plein
  écran + bottom sheet sur mobile et tablette (< 960 px) ; en paysage mobile, fiche
  latérale à droite et carte à gauche ; HUD plein écran en navigation.
- **Accessibilité** : contrastes vérifiés, focus visible et géré dans les overlays (piège
  `Tab` dans la feuille de signalement, retour du focus au déclencheur), libellés ARIA,
  panneau rendu `inert` en navigation, respect de `prefers-reduced-motion`, chiffres
  tabulaires.

## Démo, données et services en ligne

| Élément | Source / comportement |
| --- | --- |
| Fond de carte | Tuiles **Esri World Street Map** (ArcGIS REST). Attribution visible sur la carte et détail des sources dans l’infobulle. |
| Calcul d’itinéraire | **OSRM** public de démonstration (`router.project-osrm.org`, profil voiture, `alternatives=2`, `steps=true`). |
| Recherche d’adresses | **Nominatim** (OpenStreetMap), 5 résultats max, `accept-language=fr`, anti-rebond de 480 ms, biais autour de la position de l’utilisateur (Trocadéro en démo) et filtre des correspondances lointaines (seules les localités dont le nom correspond sont gardées au-delà de 250 km). |
| Repli hors ligne | Itinéraire direct estimé (`buildFallbackRoute`) + notice « Le service d’itinéraire ne répond pas… ». |
| Départ | **Position réelle du navigateur** via l’API `Geolocation` (`getCurrentPosition`, délai 10 s), demandée au chargement. Si elle est refusée ou indisponible : repli sur le point de démonstration **Trocadéro, Paris** (`48.8626, 2.2872`). |
| Géolocalisation | La position reste sur l’appareil. Les coordonnées de départ du trajet sont envoyées à OSRM pour le calcul d’itinéraire, et un cadre de recherche autour de la position (viewbox) est envoyé à Nominatim. |
| Trafic, alertes, confirmations | **Simulés** pour la démo : 7 signalements de départ autour de Paris, trafic généré de façon déterministe sur le tracé, confirmations et compteur de conducteurs fictifs. |
| Navigation | **Simulée** à partir du tracé OSRM : la durée réelle du trajet est ramenée à environ 55 s (accélération ×5 à ×24), la vitesse est recalculée, le compteur affiche « Démo ×N ». |
| Voix | `speechSynthesis` du navigateur, locale `fr-FR` ; le rendu dépend donc des voix installées sur l’appareil. |
| Signalements ajoutés / confirmés | Persistés dans `localStorage` (`goodny.reports.added.v1`, `goodny.reports.confirms.v1`, `goodny.reports.confirmed.v1` pour les identifiants déjà confirmés par l’utilisateur). |
| Humeur | Persistée dans `localStorage` (`goodny.mood.v1`). |
| Lieux récents | 5 derniers lieux dans `localStorage` (`goodny.recents.v1`). |
| Domicile et Travail | Adresses par défaut (Passy, Station F) remplacées via le bouton crayon, puis enregistrées dans `localStorage` (`goodny.quick.home.v1`, `goodny.quick.work.v1`). |
| Lieux favoris | Étoile sur chaque lieu, 24 favoris maximum, enregistrés dans `localStorage` (`goodny.favorites.v1`). |

Aucun compte, aucun serveur applicatif, aucun traceur analytique n’est utilisé.

## Raccourcis clavier

| Touche | Action |
| --- | --- |
| `/` | Ouvrir la recherche depuis l’exploration. |
| `Échap` | Fermer le choix d’humeur, la recherche (ou le choix d’adresse Domicile/Travail), la fiche de signalement ou le détail d’un signalement. |
| `Entrée` | Dans la recherche, sélectionner le premier résultat. |

## Structure du projet

```text
src/
  App.tsx                 Machine à états explore → planning → navigating → arrived
  components/             Carte, panneaux, HUD, overlays, logo, humeurs, signalements
  brand/moods.ts          Avatars et configuration des 4 humeurs
  data/places.ts          Lieux parisiens, catégories, filtres, raccourcis
  data/reports.ts         Types de signalements, marqueurs SVG, signalements de démo
  lib/api.ts              OSRM + Nominatim et repli
  lib/route.ts            Construction des itinéraires, étapes, trafic simulé
  lib/navigation.ts       Avancement de la navigation de démonstration
  lib/geo.ts              Haversine, projection sur tracé, formats français
  lib/geolocation.ts      API Geolocation, statuts et messages de repli
  lib/storage.ts          Persistance localStorage validée
  styles/                 Tokens, base, panneau, carte, overlays, responsive
scripts/
  generate-logos.mjs      Générateur du kit de logos (48 SVG)
  copy-brand.mjs          Copie brand/ dans dist/brand après le build
  publish-pages.mjs       Reconstruit la branche gh-pages depuis dist/
  wordmark-800.json       Logotype Outfit ExtraBold vectorisé
  monogram.json           Monogramme GN vectorisé
brand/
  index.html              Brand board interactif (dev : /brand/index.html ; build : dist/brand/)
  logos/                  4 concepts × 4 mises en page × 3 variantes
BRAND.md                  Identité de marque, logos, couleurs, ton
DESIGN.md                 Système de design, tokens, composants, accessibilité
EXPERIENCE.md             Parcours, carte des déclencheurs, états, mesures
MOTION.md                 Vocabulaire et chorégraphie des animations
```

## Marque et design

- **Concept retenu** : **Smile Pin**, une épingle de carte souriante bleu → cyan avec une
  étincelle de soleil jaune. Trois pistes alternatives sont fournies : Good Loop, Good Flow
  et Signature GoodNy (monogramme GN + logotype).
- **Kit de logos** : 48 fichiers SVG dans `brand/logos/<concept>/<mise-en-page>/<variante>.svg`
  (horizontal, vertical, icône, logotype seul × couleur, monochrome foncé, monochrome clair).
- **Brand board** : adresse prévue <https://grungyyt.github.io/GoodNy-GPS/brand/> (site à
  activer une fois), ou en local avec `npm run dev` puis
  [`/brand/index.html`](http://localhost:3000/brand/index.html) pour voir les concepts, les
  déclinaisons, la palette, la typographie et les règles d’usage.
- **Documentation** : [BRAND.md](BRAND.md) · [DESIGN.md](DESIGN.md) ·
  [EXPERIENCE.md](EXPERIENCE.md) · [MOTION.md](MOTION.md).

## Limites connues

- Les services OSRM et Nominatim publics sont des services de démonstration : pas de
  garantie de disponibilité ni de quota. Pour la production, prévoyez un fournisseur de
  calcul d’itinéraire et de géocodage dédié (et vérifiez les conditions d’utilisation des
  tuiles Esri).
- Le trafic, les alertes, les confirmations, les conducteurs en ligne, les limitations et
  la vitesse sont des données de démonstration : ils ne reflètent pas la réalité.
- La navigation ne suit pas la position GPS en continu : elle rejoue le tracé OSRM depuis
  la position de départ (position réelle ou Trocadéro). La position n’est pas actualisée
  pendant la navigation. Il n’y a ni recalcul automatique hors itinéraire, ni guidage hors
  connexion.
- Le rendu vocal dépend des voix `SpeechSynthesis` de l’appareil et peut ne pas être
  disponible.
- Les données persistées restent dans le navigateur courant (pas de synchronisation).
- Aucune suite de tests automatisés n’est fournie ; les vérifications effectuées sont le
  typecheck, le build de production et des parcours manuels dans Chromium (desktop et
  mobile 390 × 844).

## Crédits et licences

- Polices **Outfit** et **Plus Jakarta Sans** : SIL Open Font License 1.1, embarquées via
  Fontsource. Le logotype GoodNy et le monogramme GN sont vectorisés depuis Outfit ExtraBold.
- **Leaflet** : licence BSD-2-Clause.
- **Lucide** (icônes) : licence ISC.
- Données cartographiques © OpenStreetMap contributors (ODbL) ; tuiles © Esri et ses
  partenaires (voir l’attribution sur la carte) ; itinéraires : projet OSRM.
