/**
 * Routes du site GoodNy : URLs propres pour ouvrir la carte, une fonction de
 * l'application ou une page d'information. Le site est une application
 * statique : GitHub Pages sert 404.html (copie de index.html) pour toute URL
 * inconnue, puis React choisit la page ou l'action à afficher.
 */

export type SiteRouteAction =
  | 'home'
  | 'traffic'
  | 'gps'
  | 'search'
  | 'auth'
  | 'characters'
  | 'reports'
  | 'settings'
  | 'voice'
  | 'favorites'
  | 'nearby';

export interface SiteInfoSection {
  title: string;
  body: string;
  bullets?: string[];
}

export interface SiteRouteLink {
  href: string;
  label: string;
}

export interface SiteRouteInfo {
  eyebrow: string;
  description: string;
  sections: SiteInfoSection[];
  links?: SiteRouteLink[];
}

export interface SiteRoute {
  id: string;
  /** Chemin principal de la route. */
  path: string;
  kind: 'app' | 'info';
  /** Titre affiché dans l'onglet du navigateur. */
  title: string;
  action: SiteRouteAction;
  info?: SiteRouteInfo;
  /** Autres chemins qui ouvrent la même page. */
  aliases: string[];
}

const APP_LINKS: SiteRouteLink[] = [
  { href: '/traffic', label: 'Trafic en direct' },
  { href: '/gps/start', label: 'Démarrer le GPS' },
  { href: '/itineraire', label: 'Préparer un itinéraire' },
  { href: '/signaler', label: 'Signaler un événement' },
];

const INFO_LINKS: SiteRouteLink[] = [
  { href: '/aide', label: 'Aide' },
  { href: '/a-propos', label: 'À propos' },
  { href: '/confidentialite', label: 'Confidentialité' },
  { href: '/conditions', label: 'Conditions' },
  { href: '/contact', label: 'Contact' },
];

export const SITE_ROUTES: SiteRoute[] = [
  {
    id: 'home',
    path: '/',
    kind: 'app',
    title: 'GoodNy — Votre GPS qui a le sourire',
    action: 'home',
    aliases: ['/accueil', '/home', '/carte', '/map', '/explorer', '/explore'],
  },
  {
    id: 'traffic',
    path: '/traffic',
    kind: 'app',
    title: 'Trafic et alertes en direct · GoodNy',
    action: 'traffic',
    aliases: [
      '/trafic',
      '/traffic/live',
      '/trafic/live',
      '/traffic/alerts',
      '/trafic/alertes',
      '/alertes',
      '/alertes/waze',
    ],
  },
  {
    id: 'gps',
    path: '/gps/start',
    kind: 'app',
    title: 'Démarrer le GPS · GoodNy',
    action: 'gps',
    aliases: [
      '/gps',
      '/gps/demarrer',
      '/gps/depart',
      '/demarrer',
      '/start',
      '/navigation',
      '/naviguer',
      '/navigation/start',
    ],
  },
  {
    id: 'route',
    path: '/itineraire',
    kind: 'app',
    title: 'Préparer un itinéraire · GoodNy',
    action: 'search',
    aliases: [
      '/itineraire/nouveau',
      '/itinéraire',
      '/route',
      '/plan',
      '/planifier',
      '/destination',
      '/recherche',
      '/search',
    ],
  },
  {
    id: 'reports',
    path: '/signaler',
    kind: 'app',
    title: 'Signaler un événement · GoodNy',
    action: 'reports',
    aliases: [
      '/signalements',
      '/signalement',
      '/signalement/nouveau',
      '/signaler/evenement',
      '/reports',
      '/report',
    ],
  },
  {
    id: 'settings',
    path: '/parametres',
    kind: 'app',
    title: 'Paramètres · GoodNy',
    action: 'settings',
    aliases: ['/settings', '/reglages', '/configuration', '/parametres/voix'],
  },
  {
    id: 'voice',
    path: '/voix',
    kind: 'app',
    title: 'Voix de navigation · GoodNy',
    action: 'voice',
    aliases: ['/voice', '/voix/navigation', '/voice/navigation', '/voix/waze'],
  },
  {
    id: 'favorites',
    path: '/favoris',
    kind: 'app',
    title: 'Lieux favoris · GoodNy',
    action: 'favorites',
    aliases: ['/favorites', '/lieux/favoris', '/favoris/liste'],
  },
  {
    id: 'nearby',
    path: '/proximite',
    kind: 'app',
    title: 'Personnes à proximité · GoodNy',
    action: 'nearby',
    aliases: ['/nearby', '/personnes', '/presence', '/presence/proche'],
  },
  {
    id: 'characters',
    path: '/personnages',
    kind: 'app',
    title: 'Personnages et points · GoodNy',
    action: 'characters',
    aliases: [
      '/personnage',
      '/personnages/boutique',
      '/characters',
      '/avatar',
      '/humeur',
      '/points',
      '/recompenses',
      '/rewards',
    ],
  },
  {
    id: 'account',
    path: '/connexion',
    kind: 'app',
    title: 'Connexion · GoodNy',
    action: 'auth',
    aliases: [
      '/login',
      '/signin',
      '/se-connecter',
      '/inscription',
      '/register',
      '/compte',
      '/profil',
      '/profile',
      '/account',
    ],
  },
  {
    id: 'help',
    path: '/aide',
    kind: 'info',
    title: 'Aide · GoodNy',
    action: 'home',
    aliases: ['/help', '/faq', '/support'],
    info: {
      eyebrow: 'Aide',
      description:
        'Les réponses courtes pour lancer GoodNy, préparer un trajet et utiliser la navigation.',
      sections: [
        {
          title: 'Démarrer un itinéraire',
          body: 'Ouvrez la recherche depuis la carte, choisissez une destination ou un favori, puis laissez GoodNy calculer les itinéraires.',
          bullets: [
            'La touche / ouvre la recherche sur ordinateur.',
            'Les filtres permettent d’éviter l’autoroute, le péage ou les routes non goudronnées.',
            'Le domicile, le travail et les favoris restent sur cet appareil.',
          ],
        },
        {
          title: 'Navigation GPS',
          body: 'La navigation suit la position réelle du navigateur. Autorisez la localisation pour voir votre position et avancer sur le trajet.',
          bullets: [
            'Sans position GPS, GoodNy n’invente pas de trajet ni de marqueur.',
            'Les phrases de guidage sont jouées selon la distance restante.',
            'Une URL /<identifiant>/ est ajoutée pendant la navigation.',
          ],
        },
        {
          title: 'Trafic et signalements',
          body: 'Le trafic Waze et les signalements de la communauté s’affichent sur la carte. Les signalements sont partagés pendant 24 heures.',
          bullets: [
            'La page Trafic ouvre la carte avec les alertes en direct.',
            'Le bouton Signaler ajoute un événement près de votre position.',
            'Un compte VTH avec le rôle Access peut forcer un rafraîchissement Waze.',
          ],
        },
        {
          title: 'Compte et points',
          body: 'La connexion Google ou VTH est facultative. Elle sert à gagner des points en aidant la communauté et à choisir un personnage.',
          bullets: [
            'Les points sont attribués aux signalements et confirmations.',
            'La déconnexion se fait depuis le panneau de compte.',
          ],
        },
      ],
      links: APP_LINKS,
    },
  },
  {
    id: 'about',
    path: '/a-propos',
    kind: 'info',
    title: 'À propos · GoodNy',
    action: 'home',
    aliases: ['/about', '/goodny', '/presentation'],
    info: {
      eyebrow: 'À propos',
      description:
        'GoodNy est un GPS web moderne, communautaire et chaleureux, pensé comme une alternative souriante à Waze.',
      sections: [
        {
          title: 'Une carte réelle',
          body: 'Les itinéraires sont calculés par la Géoplateforme (IGN), les adresses viennent d’OpenStreetMap et la carte s’affiche dans le navigateur.',
        },
        {
          title: 'Communautaire',
          body: 'Les signalements et confirmations viennent de l’API serveur. Ils sont purgés après 24 heures et affichés en direct.',
        },
        {
          title: 'Ouvert et léger',
          body: 'Le site est une application web sans installation. Les préférences, favoris et réglages de voix restent sur l’appareil.',
        },
        {
          title: 'Trafic Waze',
          body: 'Les alertes et bouchons Waze sont lus via un service serveur, avec un cache persistant pour garder le trafic disponible.',
        },
      ],
      links: [
        { href: '/aide', label: 'Aide' },
        { href: '/nouveautes', label: 'Nouveautés' },
        { href: '/confidentialite', label: 'Confidentialité' },
        { href: '/conditions', label: 'Conditions' },
      ],
    },
  },
  {
    id: 'privacy',
    path: '/confidentialite',
    kind: 'info',
    title: 'Confidentialité · GoodNy',
    action: 'home',
    aliases: ['/privacy', '/donnees', '/rgpd', '/donnees-personnelles'],
    info: {
      eyebrow: 'Confidentialité',
      description:
        'GoodNy limite les données au nécessaire : la position reste sur l’appareil et les signalements expirent après 24 heures.',
      sections: [
        {
          title: 'Votre position',
          body: 'La position GPS est lue dans le navigateur et reste sur l’appareil. Elle sert à afficher la carte et à suivre la navigation.',
          bullets: [
            'Les coordonnées de départ du trajet sont envoyées à l’API Géoplateforme pour calculer l’itinéraire.',
            'Un cadre de recherche autour de la position est envoyé à Nominatim.',
            'La position n’est jamais lue depuis un cache.',
          ],
        },
        {
          title: 'Signalements et présence',
          body: 'Les signalements sont envoyés à l’API publique et supprimés après 24 heures. La présence « Personnes à proximité » est éphémère et se désactive dans les réglages.',
        },
        {
          title: 'Compte et stockage local',
          body: 'La connexion Google ou VTH est facultative. Le jeton de session, le thème, les favoris et les voix choisis restent dans le stockage local du navigateur.',
        },
        {
          title: 'Aucune publicité',
          body: 'GoodNy n’affiche pas de publicité et ne revend pas de données personnelles.',
        },
      ],
      links: INFO_LINKS,
    },
  },
  {
    id: 'terms',
    path: '/conditions',
    kind: 'info',
    title: 'Conditions d’utilisation · GoodNy',
    action: 'home',
    aliases: ['/terms', '/cgu', '/mentions-legales', '/mentions'],
    info: {
      eyebrow: 'Conditions',
      description:
        'En utilisant GoodNy, vous acceptez ces règles simples pour garder le service utile et agréable pour tous.',
      sections: [
        {
          title: 'Service fourni tel quel',
          body: 'GoodNy aide à préparer et suivre des trajets, sans garantie d’exactitude ni de disponibilité. Les informations de trafic et de carte peuvent être incomplètes ou retardées.',
        },
        {
          title: 'Usage raisonnable',
          body: 'Les signalements doivent décrire des événements réels. Les contenus abusifs, faux ou dangereux peuvent être retirés.',
          bullets: [
            'Ne consultez pas l’écran en conduisant : préparez votre trajet à l’arrêt.',
            'Les limites de vitesse et le code de la route restent votre responsabilité.',
          ],
        },
        {
          title: 'Données communautaires',
          body: 'Les signalements, confirmations et présences sont temporaires. Ils sont purgés automatiquement et ne constituent pas un dossier personnel.',
        },
        {
          title: 'Comptes',
          body: 'Vous êtes responsable de l’usage de votre compte Google ou VTH. Vous pouvez vous déconnecter à tout moment depuis le site.',
        },
      ],
      links: INFO_LINKS,
    },
  },
  {
    id: 'contact',
    path: '/contact',
    kind: 'info',
    title: 'Contact · GoodNy',
    action: 'home',
    aliases: ['/nous-contacter', '/signaler-un-bug'],
    info: {
      eyebrow: 'Contact',
      description:
        'Une question, une idée d’amélioration ou un problème à signaler ? Le dépôt GitHub du projet est le bon endroit.',
      sections: [
        {
          title: 'Signaler un problème',
          body: 'Ouvrez une issue sur le dépôt GitHub du projet en décrivant l’écran, l’action et le message observé.',
        },
        {
          title: 'Proposer une amélioration',
          body: 'Les idées d’itinéraires, de voix, de trafic ou d’accessibilité sont bienvenues dans les issues GitHub.',
        },
        {
          title: 'Dépôt du projet',
          body: 'Le code source, les notes de version et les signalements sont publics sur GitHub : Grungyyt/GoodNy-GPS.',
        },
      ],
      links: [
        {
          href: 'https://github.com/Grungyyt/GoodNy-GPS/issues',
          label: 'Issues GitHub',
        },
        { href: '/aide', label: 'Aide' },
        { href: '/a-propos', label: 'À propos' },
      ],
    },
  },
  {
    id: 'security',
    path: '/securite',
    kind: 'info',
    title: 'Sécurité · GoodNy',
    action: 'home',
    aliases: ['/security', '/securite-des-donnees'],
    info: {
      eyebrow: 'Sécurité',
      description:
        'Les clés secrètes restent côté serveur et les échanges avec l’API passent par HTTPS.',
      sections: [
        {
          title: 'Clés côté serveur',
          body: 'Les clés des services externes (Waze, Google, VTH) ne sont jamais envoyées au navigateur. L’API Cloudflare Worker se charge des appels.',
        },
        {
          title: 'Connexions',
          body: 'Le site utilise HTTPS. Les retours de connexion Google et VTH passent par des pages statiques qui relaient aussitôt vers l’API.',
        },
        {
          title: 'Limites de débit',
          body: 'L’API limite les lectures, créations et confirmations par adresse IP pour protéger le service.',
        },
        {
          title: 'Signalement responsable',
          body: 'Pour signaler une faille sans la publier, indiquez-le dans une issue GitHub en évitant les détails exploitables.',
        },
      ],
      links: INFO_LINKS,
    },
  },
  {
    id: 'accessibility',
    path: '/accessibilite',
    kind: 'info',
    title: 'Accessibilité · GoodNy',
    action: 'home',
    aliases: ['/accessibility', '/handicap'],
    info: {
      eyebrow: 'Accessibilité',
      description:
        'GoodNy se pilote au clavier et au lecteur d’écran, avec un thème clair ou sombre et des contrastes lisibles.',
      sections: [
        {
          title: 'Clavier',
          body: 'Les boutons et les champs sont accessibles au clavier, avec un contour de focus visible. La touche / ouvre la recherche et Échap ferme les fenêtres.',
        },
        {
          title: 'Lecteur d’écran',
          body: 'Les panneaux, alertes et messages de statut utilisent des libellés et des rôles ARIA adaptés.',
        },
        {
          title: 'Thème et mouvement',
          body: 'Le thème clair ou sombre se choisit dans le panneau. Les animations restent discrètes et respectent les préférences système.',
        },
        {
          title: 'Améliorer l’accessibilité',
          body: 'Si un écran ou une commande reste difficile à utiliser, signalez-le sur GitHub avec le navigateur et le lecteur d’écran utilisés.',
        },
      ],
      links: [
        { href: '/contact', label: 'Contact' },
        { href: '/aide', label: 'Aide' },
      ],
    },
  },
  {
    id: 'changelog',
    path: '/nouveautes',
    kind: 'info',
    title: 'Nouveautés · GoodNy',
    action: 'home',
    aliases: ['/changelog', '/versions', '/mises-a-jour'],
    info: {
      eyebrow: 'Nouveautés',
      description: 'Les dernières améliorations visibles du site et de l’API.',
      sections: [
        {
          title: 'Itinéraires progressifs',
          body: 'Les propositions d’itinéraires s’affichent dès qu’elles sont prêtes, avec les badges Autoroute et Péage et les filtres de route.',
        },
        {
          title: 'Trafic Waze plus fiable',
          body: 'Le budget Waze est simplifié et un cache persistant dans Neon garde le dernier flux 24 heures. Le trafic reste disponible quand le budget est épuisé.',
        },
        {
          title: 'Navigation vocale',
          body: 'Les voix GoodNy et les packs Waze sont disponibles depuis le panneau de réglages.',
        },
        {
          title: 'Signalements en direct',
          body: 'Les signalements communautaires arrivent par WebSocket et se purgent après 24 heures.',
        },
      ],
      links: [
        { href: '/traffic', label: 'Trafic en direct' },
        { href: '/gps/start', label: 'Démarrer le GPS' },
        { href: '/aide', label: 'Aide' },
      ],
    },
  },
];

const ROUTE_BY_PATH = new Map<string, SiteRoute>();
for (const route of SITE_ROUTES) {
  ROUTE_BY_PATH.set(route.path, route);
  for (const alias of route.aliases) {
    ROUTE_BY_PATH.set(alias, route);
  }
}

export const HOME_ROUTE = SITE_ROUTES[0]!;

export const NOT_FOUND_ROUTE: SiteRoute = {
  id: 'not-found',
  path: '/',
  kind: 'info',
  title: 'Page introuvable · GoodNy',
  action: 'home',
  aliases: [],
  info: {
    eyebrow: 'Page introuvable',
    description: 'Cette adresse ne correspond à aucune page de GoodNy.',
    sections: [
      {
        title: 'Retour à la carte',
        body: 'La page demandée n’existe pas ou a été déplacée. Vous pouvez ouvrir la carte ou choisir une page ci-dessous.',
      },
    ],
    links: [...APP_LINKS, ...INFO_LINKS],
  },
};

function normalizePathname(pathname: string): string {
  let path = pathname.split('?')[0]?.split('#')[0] ?? '/';
  if (!path.startsWith('/')) path = `/${path}`;
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  try {
    path = decodeURI(path);
  } catch {
    // Chemin mal encodé : on garde la valeur brute.
  }
  return path.toLowerCase();
}

function isTripPath(path: string): boolean {
  const rest = path.replace(/^\/+|\/+$/g, '');
  return /^[A-Za-z0-9]{20}$/.test(rest);
}

/** Trouve la route d'un chemin. Un ancien /<id>/ ouvre la carte ; le reste tombe sur « Page introuvable ». */
export function resolveSiteRoute(pathname: string): SiteRoute {
  const path = normalizePathname(pathname);
  const route = ROUTE_BY_PATH.get(path);
  if (route) return route;
  if (isTripPath(path)) return HOME_ROUTE;
  return NOT_FOUND_ROUTE;
}
