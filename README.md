# GoodNy

> Votre GPS qui a le sourire.

GoodNy est une web app de GPS moderne, communautaire et chaleureuse, pensée comme une
alternative « bonne humeur » à Waze : une carte réelle, des itinéraires calculés par la Géoplateforme (IGN),
la recherche d’adresses OpenStreetMap, des signalements communautaires, un profil d’humeur
et une navigation tour par tour pilotée par la position réelle (GPS du navigateur).

L’application est entièrement en français, sans compte : la carte, les itinéraires et les
préférences tournent dans le navigateur, et les signalements sont stockés 24 h sur une API
publique (Cloudflare Worker + deux bases Neon).

## Site GitHub Pages

- Application : <https://goodny.vth-mc.fr/>
- Brand board : <https://goodny.vth-mc.fr/brand/>
- Ancienne URL GitHub Pages (redirigée) : <https://grungyyt.github.io/GoodNy-GPS/>

Le build statique prêt à publier est sur la branche `gh-pages` (contenu de `dist/` +
`.nojekyll`). La branche `main` garde les sources. Le site utilise le domaine personnalisé
`goodny.vth-mc.fr` (fichier `public/CNAME`, repris dans `dist/CNAME` à chaque build).
`npm run build` compile l’app à la racine `/` et copie `brand/` dans `dist/brand`.
Pour mettre le site à jour :
`npm run deploy:pages` (build + reconstruction de `gh-pages`), puis
`git push origin gh-pages`.

Le site répond aussi sur des URLs propres : `/traffic` (trafic en direct),
`/gps/start` (démarrer le GPS), `/itineraire` (recherche), `/signaler`
(signalement), `/parametres`, `/voix`, `/favoris`, `/proximite`, `/personnages`,
`/connexion`, ainsi que les pages `/aide`, `/a-propos`, `/confidentialite`,
`/conditions`, `/contact`, `/securite`, `/accessibilite` et `/nouveautes`.
`src/lib/siteRoutes.ts` contient la liste complète, avec les alias et les titres.
Le fichier `dist/404.html` (copie de `index.html`) sert ces chemins sur GitHub
Pages, puis React affiche la carte ou la page correspondante.

Le site est aussi une **PWA** : `public/manifest.webmanifest`, les icônes
`public/icons/` et un service worker généré au build (`dist/sw.js`) qui précache
l’application, les voix et les tuiles de carte déjà consultées. Un bandeau
s’affiche quand le navigateur passe hors ligne. La CI GitHub Actions
(`.github/workflows/ci.yml`) vérifie les scripts et compile le site à chaque push
sur `main` et à chaque pull request.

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
npm run preview    # prévisualiser le build : http://localhost:4173/
npm run check:prod # vérifier l’API en production sans laisser de données de test
npm run brand:logos  # régénérer les 15 SVG du kit de marque
```

## Ce que fait l’application

- **Carte interactive** : fond Esri World Street Map (Leaflet), marqueurs de signalements
  cliquables, avatar utilisateur, contrôles de zoom et de recentrage, attribution intégrée.
- **Prévisions horaires** : des points noirs connus (Périphérique de Paris aux heures de
  pointe, rocades et axes des grandes villes, retours de week-end) apparaissent comme
  alertes « Prévu » sur la carte et dans « Sur votre route » selon le jour et l’heure de
  Paris, même sans flux Waze.
- **Géolocalisation réelle** : au chargement, GoodNy demande la position du navigateur (API
  Geolocation). Les mesures sont filtrées comme sur un téléphone : rejet des sauts
  improbables et des mesures très imprécises, lissage pondéré par la précision, moyenne
  renforcée à l’arrêt, et calage sur l’itinéraire en navigation. Un indicateur affiche la
  qualité GPS (précis, moyen, imprécis) et un message apparaît quand la position est
  mauvaise ; le cercle de précision sur la carte est bleu (précis), orange (moyen) ou rouge
  (imprécis). Elle sert au marqueur, au cadrage, aux distances, au départ des itinéraires,
  au biais de la recherche d’adresses et aux signalements. Le bouton « Recentrer sur ma
  position » de la carte (ou « Autour de vous » dans la section « À proximité ») actualise
  la position. Si la permission est refusée ou indisponible, l’app n’invente pas de
  position : elle l’indique, propose « Réessayer » et ne calcule ni itinéraire ni
  signalement tant qu’elle n’a pas de position réelle.
- **Exploration** : raccourcis Domicile et Travail modifiables (bouton crayon) aux côtés
  de l’Aéroport d’Orly, lieux favoris (étoile sur chaque lieu), filtres par catégorie et
  liste de lieux parisiens à proximité, avec distance calculée depuis votre position réelle
  (distances masquées sans position, et liste remplacée par un appel à la recherche si vous
  êtes loin de Paris).
- **Lieux personnels en local** : Domicile, Travail et lieux favoris (24 maximum) sont
  enregistrés dans le `localStorage` de l’appareil, sans compte. Vider les données du
  navigateur remet les adresses par défaut (Passy et Station F) et efface les favoris.
- **Recherche** : un seul champ (`/` au clavier). Elle combine une trentaine de lieux
  parisiens connus, les catégories, l’historique des 5 derniers lieux et la recherche
  d’adresses en ligne Nominatim (OpenStreetMap), avec squelettes de chargement et état vide.
  Quand la position réelle est loin de Paris, les catégories et suggestions parisiennes
  sont masquées et les lieux intégrés ne sortent que si leur nom correspond : la recherche
  en ligne cherche autour de vous. Sans position, la recherche en ligne fonctionne sans
  biais géographique.
- **Itinéraires réels** : l’API Géoplateforme (IGN, BD TOPO) calcule au moins 3 trajets **en voiture ou à pied** (étapes, géométrie,
  durée, distance, annotations). En voiture, des filtres permettent d’éviter les autoroutes,
  d’éviter les péages (les autoroutes gratuites restent possibles, les trajets à péage sont
  remplacés), de privilégier un itinéraire **extérieur** (plusieurs contournements hors de
  l’axe direct, avec écart du centre sur les trajets urbains) ou d’éviter les routes **non
  goudronnées** (contrainte réelle sur la nature des voies : chemins et routes empierrées
  interdits via `bdtopo-pgr`, calcul plus lent sur les longs trajets). Les itinéraires PGR
  demandent les noms de voies (`getSteps=true`) pour afficher les badges Autoroute, Péage et
  Extérieur sans calcul supplémentaire. Chaque trajet affiche ses types de voie
  (Autoroute, Péage, Extérieur) et le filtre indique l’écart de temps et de
  distance par rapport au trajet le plus rapide sans filtre. Le trafic Waze est demandé sur
  tous les trajets proposés. Jusqu’à 8 **étapes intermédiaires** peuvent être ajoutées avant
  la destination finale ; elles sont numérotées sur la carte. Le trafic du trajet principal vient de Waze via le
  service Waze Scraper quand `WAZE_SCRAPER_API_KEY` est définie côté API (secret côté
  serveur, cache 5 minutes). Le site envoie le tracé OSRM à l’API : les embouteillages
  Waze sont comparés au trajet pour donner le retard, les parts lentes/saturées, les
  bandes colorées et le nombre d’alertes Waze sur le trajet. Un ralentissement est
  confirmé si Waze voit des véhicules ralentis ET qu’un signalement (Waze ou communauté :
  trafic, accident, danger, travaux, route barrée) est sur le trajet. Sans clé configurée
  ou si le service ne répond pas, le trafic reste estimé par la Géoplateforme (segments fluide, dense,
  lent, saturé). Les signalements le long du trajet sont affichés et le partage passe par
  Web Share API, sinon le presse-papiers.
- **Alertes Waze sur la carte** : le même service alimente `GET /traffic/alerts` (zone de
  la carte ou du trajet). Les accidents, contrôles de police, dangers, nids-de-poule,
  travaux, routes barrées et bouchons Waze s’affichent en lecture seule, sans badge
  « Waze » ; les bouchons montrent aussi leur tracé (orange si ralenti, rouge si saturé).
  Rafraîchissement toutes les 2 minutes. Si la clé ou le service manque, les seuls
  signalements de la communauté restent sur la carte.
- **Mode secours** : si la Géoplateforme ne répond pas, un itinéraire direct estimé est proposé avec un
  message explicite, pour que l’application reste utilisable.
- **Navigation GPS** : consignes tour par tour en français, bannière d’instruction,
  véhicule animé sur le tracé, suivi de carte, ETA et distance restantes, limitation de
  vitesse et vitesse réelle, annonces vocales WAV pré-générées avec Piper TTS (voix
  `fr_FR-siwis-medium`, dossier `audio/`) lues selon leur manifeste : phrase de distance puis phrase
  de manœuvre (rond-point selon le numéro de sortie), rappels à l’approche, « C’est parti »
  au départ et « Vous êtes arrivé » à l’arrivée ; le bouton haut-parleur coupe ou réactive
  la voix. Pendant la navigation, la voix annonce aussi les signalements actifs : dès
  qu’un signalement est à moins de 500 m devant sur le trajet et à moins de 120 m de la
  route, elle dit « Bouchon signalé. », « Accident signalé. », « Danger sur la route. »,
  « Police signalée. » ou « Route fermée. » (travaux, nid-de-poule et carburant utilisent
  « Danger sur la route. »). Chaque signalement est dit une seule fois par trajet, y
  compris s’il arrive en direct ; l’annonce se met en file après la consigne en cours.
- **Voix Waze** : dans l’écran d’exploration, « Voix de navigation » permet de choisir
  la voix GoodNy (français) ou un pack Waze du dépôt communautaire
  [pipeeeeees/waze-voicepack-links](https://github.com/pipeeeeees/waze-voicepack-links)
  (français en tête, puis les autres langues). Le pack `.tar.gz` est relayé par l’API
  (`GET /voicepacks/waze/:uuid`), décompressé dans le navigateur et ses MP3 servent aux
  manœuvres, aux alertes et au départ/arrivée. Les distances ne sont pas dites en Waze
  (le bandeau affiche la distance). Si une phrase manque dans le pack (recalcul, par
  exemple) ou si le pack n’est plus disponible chez Waze (`404`), GoodNy le signale et
  utilise la voix GoodNy. Le choix est mémorisé (`goodny.voicepack.v1`). Certains packs
  du dépôt ne sont plus téléchargeables chez Waze (réponse `403` signalée par le dépôt). Pendant la navigation vers une destination, l’URL affiche un identifiant de
  trajet alphanumérique de 20 caractères (`/<id>/` en production),
  retiré à l’arrêt, à la fin de l’arrivée et au rechargement. La progression n’avance **que**
  lorsque le navigateur fournit une position : sans position, le HUD reste à 0 % avec la
  mention « Recherche GPS… » et un message clair (localisation refusée, hors itinéraire…).
- **Thèmes clair et nuit** : l’app suit le thème du navigateur au premier lancement, puis
  le bouton lune/soleil de l’en-tête bascule entre le thème clair (fond lilas, cartes
  blanches, violet `#6C4DFF`) et le thème nuit (fond encre `#0C0A1F`, cartes indigo
  `#201D45`, carte assombrie). Le choix est mémorisé (`goodny.theme.v1`).
- **Communauté** : 8 types de signalements (trafic, police, accident, danger, travaux,
  route barrée, nid-de-poule, carburant), ajout depuis le bouton « Signaler », détail
  cliquable et confirmation « Toujours là ». Les signalements sont partagés par l’API
  serveur et supprimés automatiquement après 24 h. En passant à moins de 120 m d’un
  signalement, l’app demande « Ce signalement est-il toujours là ? » : « Oui, toujours là »
  le confirme, « Non, plus là » le retire pour tout le monde et « Plus tard » reporte la
  question de 30 minutes. Aucun signalement prédéfini : seuls ceux présents sur le serveur
  apparaissent.
- **Points communauté et compte** : il faut un compte pour gagner des points.
  Créer un signalement rapporte **+10 points** (10 gains maximum par 24 h) et confirmer un
  signalement (« Toujours là » ou la question de proximité) rapporte **+2 points**
  (20 gains maximum par 24 h). Le total s’affiche dans l’en-tête et dans l’accueil, et un
  toast annonce chaque gain. La fenêtre de compte propose uniquement **Continuer avec
  VTH** (OAuth VTH) ou **Continuer avec Google** (OAuth), actifs dès que leurs clés sont
  dans les secrets de l’API. Aucun compte GoodNy avec mot de passe n’est proposé. Sans
  compte, les signalements et confirmations restent possibles,
  mais aucun point n’est gagné et un message invite à se connecter. Le jeton de session
  est gardé dans `localStorage` (`goodny.auth.token.v1`) ; la déconnexion se fait depuis
  l’accueil et laisse les points sur le compte.
| Géolocalisation | La position reste sur l’appareil. Les coordonnées de départ du trajet sont envoyées à l’API Géoplateforme pour le calcul d’itinéraire, et un cadre de recherche autour de la position (viewbox) est envoyé à Nominatim. Si « Personnes à proximité » est activé, la position précise (6 décimales, environ 10 cm), la précision GPS (`accuracy`) et l’humeur sont envoyées à l’API de présence par WebSocket toutes les 2 s ; le partage s’arrête et la présence est supprimée du serveur quand l’option est désactivée ou la page fermée.
- **Arrivée** : carte de félicitations, statistiques de trajet, confettis et retour à
  l’exploration.
- **Responsive** : panneau latéral de 412 px sur desktop ; en-tête flottant + carte plein
  écran + bottom sheet sur mobile et tablette (< 960 px) ; en paysage mobile, fiche
  latérale à droite et carte à gauche ; HUD plein écran en navigation.
- **Accessibilité** : contrastes vérifiés, focus visible et géré dans les overlays (piège
  `Tab` dans la feuille de signalement, retour du focus au déclencheur), libellés ARIA,
  panneau rendu `inert` en navigation, respect de `prefers-reduced-motion`, chiffres
  tabulaires.

## Données et services en ligne

| Élément | Source / comportement |
| --- | --- |
| Fond de carte | Tuiles **Esri World Street Map** (ArcGIS REST). Attribution visible sur la carte et détail des sources dans l’infobulle. |
| Calcul d’itinéraire | **API Géoplateforme** (`data.geopf.fr/navigation/itineraire`, ressource `bdtopo-osrm`) : profils `car` et `pedestrian`, 3 itinéraires proposés (plus rapide, plus court, sans autoroute, extérieur ou détours), étapes et géométrie GeoJSON. Filtres voiture : sans autoroute (`waytype=autoroute`), sans péage (trajets à péage écartés selon les noms d’autoroutes, remplacés par un trajet sans autoroute), extérieur (points intermédiaires à 1, 2,2 et 3,5 fois le détour, écart du point médian sur trajet urbain) et sans route non goudronnée (ressource `bdtopo-pgr`, contraintes `nature` interdites `chemin` et `route_empierree`, manœuvres reconstruites depuis le tracé). Avec « Sans autoroute », PGR ajoute `waytype=autoroute` (trois contraintes maximum). Avec « Sans péage », PGR garde les autoroutes dans ses contraintes et lit les noms de voies (`getSteps=true`) pour écarter seulement les trajets à péage ; des variantes sans autoroute complètent les propositions. Au-delà de 100 km de distance à vol d’oiseau, les variantes PGR avec détour intermédiaire sont ignorées : plus rapide, plus court et sans autoroute. Les résultats réussis sont mis en cache 30 minutes (mémoire et `localStorage`, 6 entrées maximum). Étapes multiples : `intermediates` au format `lng,lat` séparés par `|` (8 étapes maximum côté interface, 15 côté API). |
| Recherche d’adresses | **Nominatim** (OpenStreetMap), 5 résultats max, `accept-language=fr`, anti-rebond de 480 ms, biais autour de la position réelle de l’utilisateur et filtre des correspondances lointaines (seules les localités dont le nom correspond sont gardées au-delà de 250 km). Sans position, pas de biais ni de filtre de distance. |
| Repli hors ligne | Itinéraire direct estimé (`buildFallbackRoute`) + notice « Le service d’itinéraire ne répond pas… ». |
| Départ | **Position réelle du navigateur uniquement** via l’API `Geolocation` : un `watchPosition` continu haute précision (`maximumAge: 0`) suit la position dès le chargement, en exploration, en préparation et en navigation. Si elle est refusée ou indisponible : aucun repli, aucun marqueur, aucun itinéraire et aucun signalement tant que la position manque. |
| Géolocalisation | La position reste sur l’appareil. Les coordonnées de départ du trajet sont envoyées à l’API Géoplateforme pour le calcul d’itinéraire, et un cadre de recherche autour de la position (viewbox) est envoyé à Nominatim. Un seul `watchPosition` continu alimente la carte et la navigation pendant toute la session ; la position n’est jamais lue depuis un cache. Le marqueur glisse entre les positions, la carte ne se recentre qu’au premier point puis hors d’une zone confortable, et un cercle discret montre la précision GPS. |
| Trafic et signalements | Trafic et alertes **Waze** via l’API et le service Waze Scraper (`POST /traffic`, `GET /traffic/alerts`, secrets `WAZE_SCRAPER_API_KEY` et `WAZE_SCRAPER_API_KEY2` répartis entre les appels, cache mémoire 5 min et cache persistant Neon 24 h), avec repli sur l’estimation Géoplateforme et les signalements de la communauté si le service manque ou ne répond pas. Budget plafonné à 32 appels par jour (2 appels par tuile, sans blocage horaire) ; le dernier flux en cache (y compris un cache plus large chevauchant la zone) est servi si le budget est épuisé ou si Waze échoue, et sinon `/traffic` renvoie une estimation neutre (`fallback: true`) et `/traffic/alerts` une liste vide en 200 (`fallback: true`). Les comptes VTH ayant le rôle personnalisé **Access** voient un bouton **Fetch** dans la section **Paramètres** pour forcer un rafraîchissement Waze de toute la France métropolitaine et la Corse (`POST /traffic/fetch`, 20 appels d’alertes répartis entre les deux clés, avec nouvelles tentatives, et les bouchons de la zone locale ; un résultat incomplet renvoie une erreur 502). Aucun signalement prédéfini ni compteur de conducteurs fictif : les signalements et confirmations viennent de l’API serveur (`GET /reports`, rafraîchi toutes les 60 s), qui les purge après 24 h. |
| API signalements | Worker Cloudflare (Sites, environnement `production`) : <https://goodny-gps-api-cyvq2o.freebuff.site>, relié aux deux bases Neon (`reports`, `presences`). Limite de débit par IP (120 lectures/min, 15 créations/5 min, 60 confirmations ou retraits/min) et validation stricte des corps JSON. Le build de production utilise `VITE_REPORTS_API_URL` si elle est définie (fichier local `.env.production`, non versionné), sinon cette URL publique par défaut. En développement, Vite proxifie `/api` vers `http://127.0.0.1:8787`. Si l’API ne répond pas, l’accueil affiche « Signalements indisponibles · Serveur injoignable » et aucun signalement local n’est utilisé en repli. |
| Navigation | **Pilotée par la position réelle** (`watchPosition` continu, haute précision, `maximumAge: 0`) : chaque nouvelle position est projetée sur le tracé de l’itinéraire et fait avancer le trajet de façon monotone ; une position ancienne ou déjà traitée est ignorée, et sans nouvelle position la progression reste figée. Le marqueur et la flèche glissent entre les positions, la carte ne se recentre qu’en cas d’écart important, et le HUD indique clairement l’état du GPS (« GPS en direct · ±X m », « Recherche GPS… », « Hors itinéraire » ou « GPS indisponible »). La vitesse vient du GPS ou du déplacement entre deux positions, et l’arrivée est déclenchée à moins de 20 m du bout. Hors itinéraire, la progression se met en pause avec un message. Aucun minuteur ne déplace le véhicule. L’URL de navigation contient un identifiant de 20 caractères (`/<id>/`), nettoyé à la sortie. |
| Voix | WAV 22,05 kHz mono pré-générés avec Piper TTS (`fr_FR-siwis-medium`) dans `audio/`, décrits par `audio/manifest.json` (`clé -> fichier, texte`). La navigation charge le manifeste puis joue les phrases selon la manœuvre du tracé et la distance restante (`distance_50` à `distance_5000`), avec des rappels à 2 km, 500 m, 200 m et 50 m. Les alertes de signalements (`alert_traffic`, `alert_accident`, `alert_danger`, `alert_police`, `alert_road_closed`) sont jouées quand un signalement approche sur le trajet (`lib/navVoice.ts`). Un pack Waze choisi (`lib/wazeVoice.ts`, dépôt `pipeeeeees/waze-voicepack-links`) remplace ces WAV par ses MP3 quand la phrase existe, avec repli GoodNy sinon. Les 30 WAV sont copiés dans `dist/audio` au build. |
| Signalements serveur | Table `reports` des deux bases Neon, répartie par hachage de l’identifiant. `createdAt` fixe le début, `expiresAt = createdAt + 24 h` ; les confirmations n’allongent pas la durée. Purge au démarrage de l’API Node, toutes les 5 min, et à chaque `GET`/`POST /reports` ; une confirmation sur un signalement expiré renvoie `404` et supprime la ligne. |
| Confirmations locales | `localStorage` (`goodny.reports.confirmed.v1`) mémorise les identifiants déjà confirmés sur l’appareil pour ne pas compter deux fois ; les confirmations elles-mêmes sont comptées sur le serveur. |
| Question de proximité | Rayon 120 m, fermée au-delà de 220 m. Snoozes locales dans `localStorage` (`goodny.reports.prompts.v1`) : 24 h après « Oui, toujours là » ou « Non, plus là », 30 min après « Plus tard ». Un signalement créé par l’utilisateur est confirmé et mis en sourdine localement. |
| Comptes | Connexion VTH OAuth (`https://auth.vth-mc.fr`) ou Google OAuth uniquement, sans compte GoodNy avec mot de passe. Les retours arrivent sur le site (`https://goodny.vth-mc.fr/auth/vth/callback` et `https://goodny.vth-mc.fr/auth/google/callback`), puis la page relaie aussitôt vers l’API. Tables `accounts`, `sessions` (jetons hachés SHA-256, 30 jours) et `oauth_states` sur le shard 1. L’app garde le jeton de session dans `localStorage` (`goodny.auth.token.v1`) et l’envoie en `Authorization: Bearer`. Secrets requis dans l’API : `VTH_PUBLIC_ID`, `VTH_PRIVATE_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. |
| Points communauté | Tables `points` (total par compte) et `point_events` (journal des gains) des deux bases Neon, réparties par identifiant de compte `user-<uuid>`. `GET /points/me` lit le total ; `POST /points/me/earn` crédite +10 pour un signalement créé ou +2 pour une confirmation, avec identifiant d’événement unique et plafond sur 24 h. Sans compte connecté, l’API répond `401` et aucun point n’est gagné. En cas d’échec de l’API, le signalement et la confirmation restent fonctionnels et aucun point n’est affiché comme gagné. |
| Personnages | Dix personnages : `happy`, `chill`, `speedy` et `star` gratuits, puis `fox` (30 pts), `cat` (45), `robot` (60), `panda` (75), `astro` (100) et `dragon` (150). La boutique s’ouvre depuis l’avatar de l’en-tête ou le bouton « Personnages » de l’accueil. Achats et personnage équipé sont stockés sur le compte (`GET /characters/me`, `POST /characters/:id/buy`, `POST /characters/:id/equip`, tables `character_purchases` et `player_profiles`). Le personnage est mémorisé dans `localStorage` (`goodny.mood.v1`) et visible sur la carte et dans « Personnes à proximité ». |
| Signalements en direct | WebSocket `/ws/reports` (WSS en production) en push serveur : le serveur vérifie les signalements en base chaque seconde et envoie aussitôt la liste complète à tous les clients connectés dès qu’elle change (création, confirmation, retrait, expiration). Le site renouvelle le socket toutes les 8 s sans coupure visible pour garder un budget de sous-requêtes Cloudflare neuf (50 par connexion Worker). Le serveur envoie la liste dès qu'elle change. Le rafraîchissement HTTP toutes les 60 s reste un filet de sécurité. L’accueil affiche « En direct » quand le socket est connecté. |
| Personnes à proximité | WebSocket `/ws/presence` (WSS en production) : le site envoie humeur, position et précision GPS (`accuracy`) toutes les secondes et reçoit aussitôt les personnes autour ; une arrivée, un départ ou un déplacement apparaît en moins d'une seconde. Le socket est renouvelé toutes les 8 s sans coupure visible pour garder un budget de sous-requêtes Cloudflare neuf. Rayon 5 km, 50 personnes maximum. Table `presences` des deux bases Neon : identifiant anonyme `presence-<uuid>` créé à chaque chargement de page (deux onglets restent distincts), humeur, position précise (6 décimales), `expires_at` à 5 minutes. La présence est retirée à la fermeture de la page (`pagehide`). L’accueil indique « En direct », « Connexion en direct… » ou « Serveur injoignable ». L’API stocke aussi le cap et la vitesse, renvoie la qualité GPS (`precise`, `medium`, `poor`), la distance, le cap et l’âge de chaque présence, et n’exclut plus les présences imprécises par défaut (`maxAccuracy` optionnel, 10 à 100 000 m). Reconnexion automatique ; `leave` ou fermeture du socket retire la présence. Interrupteur mémorisé dans `localStorage` (`goodny.nearby.enabled.v1`). |
| Thème | Choix clair/nuit dans `localStorage` (`goodny.theme.v1`) ; sinon préférence du système (`prefers-color-scheme`). |
| Lieux récents | 5 derniers lieux dans `localStorage` (`goodny.recents.v1`). |
| Domicile et Travail | Adresses par défaut (Passy, Station F) remplacées via le bouton crayon, puis enregistrées dans `localStorage` (`goodny.quick.home.v1`, `goodny.quick.work.v1`). |
| Lieux favoris | Étoile sur chaque lieu, 24 favoris maximum, enregistrés dans `localStorage` (`goodny.favorites.v1`). |

Aucun traceur analytique n’est utilisé. Les services applicatifs sont l’API des
signalements (type, position, lieu, date d’expiration 24 h), l’API de présence
(identifiant anonyme, humeur, position précise à 6 décimales, expiration 5 min), que
l’interrupteur « Personnes à proximité » désactive entièrement, l’API des points
communauté (compte, action et identifiant d’événement) et, uniquement si la personne
choisit « Continuer avec Google », Google OAuth (e-mail, nom et identifiant Google).
Les signalements, confirmations et présences restent utilisables sans compte.

## Raccourcis clavier

| Touche | Action |
| --- | --- |
| `/` | Ouvrir la recherche depuis l’exploration. |
| `Échap` | Fermer le choix d’humeur, la recherche (ou le choix d’adresse Domicile/Travail), la fiche de signalement, la fenêtre de compte ou le détail d’un signalement. |
| `Entrée` | Dans la recherche, sélectionner le premier résultat. |

## Structure du projet

```text
src/
  App.tsx                 Machine à états explore → planning → navigating → arrived
  components/             Carte, panneaux, HUD, overlays, logo, humeurs, signalements
  components/ReportPrompt.tsx  Question de proximité « Ce signalement est-il toujours là ? »
  components/AuthModal.tsx      Fenêtre de compte (VTH ou Google)
  brand/moods.ts          Avatars, prix et configuration des 10 personnages
  data/places.ts          Lieux parisiens, catégories, filtres, raccourcis
  data/reports.ts         Types de signalements et marqueurs SVG
  lib/api.ts              Géoplateforme + Nominatim et repli
  lib/route.ts            Construction des itinéraires Géoplateforme, étapes, trafic estimé
  lib/navigation.ts       Avancement de la navigation à partir de la position GPS
  lib/navVoice.ts         Choix des phrases WAV de manœuvre et de distance
  lib/voice.ts            Manifeste audio et lecteur WAV (file d’attente, coupure)
  lib/tripId.ts           Identifiant de trajet de 20 caractères dans l’URL
  lib/geo.ts              Haversine, projection sur tracé, formats français
  lib/geolocation.ts      API Geolocation, statuts et messages d’erreur
  lib/storage.ts          Persistance localStorage validée
  lib/reportsApi.ts       Client de l’API signalements (liste, ajout, confirmation, retrait)
  lib/nearbyApi.ts        Client HTTP de présence (partage, lecture, retrait)
  lib/nearbyRealtime.ts   Connexion WebSocket en direct des personnes à proximité
  lib/reportsRealtime.ts  Connexion WebSocket en direct des signalements
  lib/pointsApi.ts        Client de l’API points et personnages (total, gains, achats, équipement)
  lib/authApi.ts          Client des comptes (connexion, session, Google)
  lib/uuid.ts             Génération d’UUID partagée
  styles/                 Tokens, base, panneau, carte, overlays, responsive
scripts/
  generate-logos.mjs      Générateur du kit de logos (15 SVG)
  copy-brand.mjs          Copie brand/ dans dist/brand après le build
  copy-audio.mjs          Copie audio/ dans dist/audio après le build
  copy-spa-fallback.mjs   Crée dist/404.html pour les URL /<id>/ sur GitHub Pages
  publish-pages.mjs       Reconstruit la branche gh-pages depuis dist/
audio/                    30 WAV (Piper TTS, fr_FR-siwis-medium) + manifest.json
brand/
  index.html              Brand board interactif (dev : /brand/index.html ; build : dist/brand/)
  logos/                  1 concept GoodNy × 5 mises en page × 3 variantes
BRAND.md                  Identité de marque, logos, couleurs, ton
DESIGN.md                 Système de design, tokens, composants, accessibilité
EXPERIENCE.md             Parcours, carte des déclencheurs, états, mesures
MOTION.md                 Vocabulaire et chorégraphie des animations
GoodNy-GPS-API/           API Node + Worker Cloudflare des signalements (Hono, deux Neon)
```

## Marque et design

- **Logo** : un carré bleu `#2456F5` arrondi portant un « N » blanc tracé comme un
  itinéraire, avec un point de départ jaune `#FFB020`, suivi du mot-symbole linéaire
  « GoodNy » (« Good » en couleur de texte, « Ny » en violet `#6C4DFF`).
- **Kit de logos** : 15 fichiers SVG dans `brand/logos/goodny/<mise-en-page>/<variante>.svg`
  (horizontal, vertical, icône, icône ronde, mot-symbole seul × couleur, monochromes foncé
  et clair).
- **Thèmes** : clair (fond `#F1EEFC`, cartes blanches, violet `#6C4DFF`) et nuit (fond
  `#0C0A1F`, cartes `#201D45`, violet clair `#A994FF`), police arrondie **Nunito**.
- **Brand board** : <https://goodny.vth-mc.fr/brand/>, ou en local avec
  `npm run dev` puis [`/brand/index.html`](http://localhost:3000/brand/index.html) pour
  voir les déclinaisons, la palette, la typographie et les règles d’usage.
- **Documentation** : [BRAND.md](BRAND.md) · [DESIGN.md](DESIGN.md) ·
  [EXPERIENCE.md](EXPERIENCE.md) · [MOTION.md](MOTION.md).

## Limites connues

- Les services Géoplateforme et Nominatim publics sont des services gratuits à usage limité : pas de
  garantie de disponibilité ni de quota. Pour la production, prévoyez un fournisseur de
  calcul d’itinéraire et de géocodage dédié (et vérifiez les conditions d’utilisation des
  tuiles Esri).
- Le trafic est une estimation calculée à partir des temps Géoplateforme, pas une donnée temps réel.
  La limite affichée dans le HUD (50 km/h) est fixe. Seuls les lieux ajoutés par
  l’utilisateur ou le répertoire parisien intégré sont proposés.
- Les signalements serveur disparaissent au bout de 24 h sans prolongation possible par les
  confirmations. L’API publique utilisée par le site est déployée dans l’environnement
  `production` de Sites (URL ci-dessus). Sans
  réseau ou si l’API tombe, les signalements sont indisponibles (message explicite) et les
  autres fonctions de l’app restent utilisables.
- La navigation suit la position réelle, mais il n’y a ni recalcul automatique hors
  itinéraire ni guidage hors connexion : si l’utilisateur quitte le tracé, la progression
  se met en pause et un message l’invite à le rejoindre. Sans autorisation de
  géolocalisation, la navigation reste à 0 % (aucune avance automatique).
- La voix utilise les WAV pré-générés de `audio/` : si le navigateur bloque la lecture
  audio ou si un fichier manque, la navigation reste silencieuse sans bloquer le trajet.
  Les phrases d’alerte (`alert_*`) et `trip_reroute` sont disponibles dans le manifeste mais
  ne sont pas encore déclenchées automatiquement.
- L’identifiant de trajet dans l’URL n’est pas conservé après un rechargement : l’app
  revient à l’accueil et retire l’identifiant ; la navigation en cours n’est pas reprise.
- Les préférences (humeur, thème, favoris, adresses, snoozes et confirmations locales)
  restent dans le navigateur courant (pas de compte ni de synchronisation) ; seuls les
  signalements sont partagés via l’API.
- Aucune suite de tests automatisés n’est fournie ; les vérifications effectuées sont le
  typecheck, le build de production et des parcours manuels dans Chromium (desktop et
  mobile 390 × 844).

## Crédits et licences

- Police **Nunito** (variable) : SIL Open Font License 1.1, embarquée via Fontsource.
  Le logo et le mot-symbole GoodNy sont des tracés SVG vectoriels.
- **Leaflet** : licence BSD-2-Clause.
- **Lucide** (icônes) : licence ISC.
- Données cartographiques © OpenStreetMap contributors (ODbL) ; tuiles © Esri et ses
  partenaires (voir l’attribution sur la carte) ; itinéraires : API Géoplateforme (IGN).
