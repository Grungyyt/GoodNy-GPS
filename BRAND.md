# GoodNy — BRAND.md

Contrat de marque de GoodNy : essence, voix, identité visuelle, kit de logos, couleurs et
typographie. Toute création (produit, communication, réseau social) s’y réfère.

## 1. Essence

- **Nom** : GoodNy (contraction de « Good » et « Ny », prononcé « goud-ni »).
- **Promesse** : *Votre GPS qui a le sourire.*
- **Mission** : rendre les trajets urbains plus clairs, plus fluides et plus sympathiques,
  en donnant à chaque conducteur le sentiment de savoir où il va et de ne pas y aller seul.
- **Positionnement** : un GPS moderne et communautaire qui emprunte à Waze sa carte vivante
  et ses signalements, mais sans son agitation visuelle ni son ton anxiogène. GoodNy est
  plus calme, plus lisible et plus chaleureux.
- **Public** : conducteurs urbains du quotidien (domicile-travail, courses, dépose), jeunes
  actifs, voyageurs occasionnels, contributeurs qui aiment aider les autres.
- **Personnalité** : souriant · clair · fiable · solidaire · énergique sans stress.

### Ce que GoodNy n’est pas

- Pas un clone de Waze : pas de mascotte voiture, pas de vocabulaire « police » mis en
  avant, pas de surcharge publicitaire.
- Pas un outil de navigation anxiogène : les alertes informent, elles ne crient pas.
- Pas une marque enfantine : le sourire est un signe de bienveillance, pas une grimace.

## 2. Voix de marque

### Principes

1. **Vous, toujours.** On vouvoie l’utilisateur, sans distance : « Où allez-vous ? »,
   « Votre trajet », « Vous êtes arrivé ! ».
2. **Court et concret.** Une idée par phrase. Les consignes sont comprises en une lecture,
   sans quitter la route des yeux.
3. **Chaleureux, pas bavard.** On remercie, on encourage, on ne félicite pas à outrance.
4. **Français naturel.** Typographie française (espaces insécables, apostrophes courbes,
   guillemets français), chiffres formatés localement (`4,5 km`, `12 min`).
5. **Honnête.** On dit quand une donnée est estimée ou absente (notice de repli OSRM,
   trafic estimé, position indisponible).

### Lexique

| On dit | On évite |
| --- | --- |
| Prendre la route, lancer la navigation | Démarrer le moteur, partir en guerre |
| Signalement, alerte communauté | Incident, danger imminent |
| Recentrer sur ma position | Recadrer le véhicule |
| Trafic dense / fluide / ralenti | Embouteillage monstre, chaos |
| Humeur, profil | Niveau, rang, score |
| Merci de faire rouler la communauté ! | +1 point, récompense |

### Messages types

- Accueil : « Bonjour », « Prêt à prendre la route ? »
- CTA principal : « Lancer la navigation »
- Chargement : « On prépare la route… » / squelettes animés
- Repli : « Le service d’itinéraire ne répond pas : voici une estimation directe. »
- Signalement : « Contrôle de police signalé. Merci de faire rouler la communauté ! »
- Confirmation : « Merci ! Votre confirmation aide les autres conducteurs. »
- Humeur : « Humeur “Pressé” sélectionnée. »
- Arrivée : « Vous êtes arrivé ! », « Merci d’avoir roulé avec GoodNy. À bientôt sur la route ! »
- Erreur de recherche : « Aucun lieu trouvé », « Rien pour “…” Essayez une autre orthographe
  ou une ville proche. »

## 3. Logo

### Logo retenu — « N-itinéraire »

Un carré bleu électrique `#2456F5` aux coins arrondis (rayon 28 sur 120) porte un « N »
blanc tracé d’un seul trait arrondi, terminé par une pointe de flèche : un itinéraire qui
monte. Un point jaune soleil `#FFB020` marque le départ. Une **version ronde** (disque
`#2456F5` de rayon 60 sur 120, même « N » et même point) sert aux avatars, aux réseaux
sociaux et aux autocollants. Le mot-symbole linéaire
« GoodNy » est composé des mêmes traits arrondis : « Good » reprend la couleur du texte
(`--ink`) et « Ny » la couleur de marque (`--brand`, violet `#6C4DFF` en clair,
`#A994FF` en nuit).

Le logo est vectoriel de bout en bout (`src/components/Logo.tsx`, viewBox icône 120 × 120,
mot-symbole viewBox `-8 10 456 124`). Aucune police live n’est utilisée pour le
mot-symbole.

### Kit livré

```text
brand/logos/
  manifest.json
  goodny/
    horizontal/   full-color.svg · mono-dark.svg · mono-light.svg
    vertical/     full-color.svg · mono-dark.svg · mono-light.svg
    icon/         full-color.svg · mono-dark.svg · mono-light.svg
    round/        full-color.svg · mono-dark.svg · mono-light.svg
    wordmark/     full-color.svg · mono-dark.svg · mono-light.svg
```

- 1 concept × 5 mises en page × 3 variantes = **15 fichiers SVG**.
- `full-color` : version principale (carré `#2456F5`, point `#FFB020`, « Ny » violet).
- `mono-dark` : une seule encre Encre Nuit `#171433` sur transparent, pour fonds clairs,
  presse et gravure.
- `mono-light` : une seule encre blanche sur transparent, pour fonds sombres ou photos.
- `icon` : carré 120 × 120, favicon / PWA / avatar. Le favicon de l’app est
  `public/favicon.svg` (même icône).
- `round` : icône ronde 120 × 120 (disque bleu, « N » blanc, point soleil), pour les
  avatars, réseaux sociaux et autocollants.
- `horizontal` : en-têtes, navigation, partenariats. `vertical` : réseaux sociaux, affiches.
  `wordmark` : mot-symbole linéaire seul.

Régénération : `npm run brand:logos` (script `scripts/generate-logos.mjs`). Le brand board
`brand/index.html` présente le logo, ses déclinaisons, les palettes claire et nuit et les
règles d’usage.

### Règles d’usage

**Zone de respiration.** Autour du logo, ménager au moins la hauteur du carré de l’icône
en marge minimale. Aucun texte, cadre, bord de page ou autre logo dans cette zone.

**Tailles minimales.**

| Support | Minimum |
| --- | --- |
| Icône numérique | 24 px de côté |
| Horizontal numérique | 120 px de large |
| Logotype seul | 90 px de large |
| Impression | 15 mm de large (horizontal) |

En dessous, utiliser l’icône seule.

**Fonds autorisés.** `full-color` sur blanc, lilas clair (`#F1EEFC`) et fonds très clairs.
`mono-light` sur fond encre nuit (`#0C0A1F`), indigo (`#201D45`) et photos sombres.
`mono-dark` sur fonds clairs et documents à une encre. Ne pas poser la version couleur sur
une photo chargée sans zone calme.

**À ne pas faire.**

- Déformer, étirer, incliner ou faire pivoter le logo.
- Modifier les couleurs, le tracé du « N », la pointe de flèche ou le point de départ.
- Ajouter une ombre portée, un contour ou un effet 3D au logo.
- Reconstruire le mot-symbole avec une autre fonte ou remplacer « GoodNy » par un autre texte.
- Placer le logo dans une zone trop petite ou sur un fond à faible contraste.

## 4. Palette

| Rôle | Nom | Hex | Usage |
| --- | --- | --- | --- |
| Logo | **Bleu GoodNy** | `#2456F5` | Carré du logo et favicon. |
| Logo | **Soleil départ** | `#FFB020` | Point jaune du logo. |
| Marque (clair) | **Violet GoodNy** | `#6C4DFF` | Boutons, liens, itinéraire, « Ny ». |
| Marque (clair) | **Violet profond** | `#5130E8` | Dégradé des boutons, survols. |
| Marque (nuit) | **Violet clair** | `#A994FF` | Texte et icônes de marque sur fond sombre. |
| Marque (nuit) | **Dégradé logo** | `#8B6BFF` → `#4B2AE0` | Variante du carré sur fond sombre. |
| Accent | **Cyan Élan** | `#22C7E8` | Tuile Travail, progression, énergie. |
| Accent | **Menthe Fluide** | `#12C98A` | Trafic fluide, confirmations, succès. |
| Accent | **Soleil** | `#FFC83D` | Étincelle, favoris, trafic dense, arrivée. |
| Accent | **Orange Signal** | `#FF8A34` | Destination, bouton « Signaler », danger. |
| Accent | **Rouge Alerte** | `#FF4D67` | Trafic saturé, erreurs, arrêt. |
| Neutre (clair) | **Encre Nuit** | `#171433` | Texte principal, fonds sombres. |
| Neutre (clair) | **Ardoise** | `#76738F` | Texte tertiaire, légendes. |
| Neutre (clair) | **Lilas Brume** | `#F1EEFC` | Fond général clair. |
| Neutre (clair) | **Filet** | `#E6E1F6` | Bordures, séparateurs. |
| Neutre (nuit) | **Nuit Étoilée** | `#0C0A1F` | Fond général nuit. |
| Neutre (nuit) | **Indigo Carte** | `#201D45` | Cartes et panneaux nuit. |
| Neutre (nuit) | **Indigo Doux** | `#2B2759` | Surfaces et lignes nuit. |
| Neutre (nuit) | **Brume Nuit** | `#F4F2FF` | Texte principal nuit. |
| Neutre (nuit) | **Lavande** | `#A5A1CC` | Texte secondaire nuit. |

**Règles.** Les accents (soleil, orange, menthe, rouge, cyan) servent aux aplats, icônes,
jauges et pastilles ; pour du texte fin, utiliser les encres foncées ou claires prévues.
Le bouton « Signaler » garde un texte blanc sur un dégradé orange foncé.

**Contrastes indicatifs.**

- Blanc sur `#6C4DFF` : **5,4:1** ; blanc sur `#5130E8` : **7,1:1** ; texte Encre Nuit
  `#171433` sur Lilas Brume `#F1EEFC` : **15,7:1**.
- Texte Brume Nuit `#F4F2FF` sur Nuit Étoilée `#0C0A1F` : **17,9:1** ; Lavande `#A5A1CC` sur
  Indigo Carte `#201D45` : **6,4:1** ; Violet clair `#A994FF` sur Indigo Carte : **5,5:1**.
- Le Soleil, l’Orange et le Cyan sont décoratifs ou utilisés en aplats/icônes, jamais pour
  du texte fin sur fond clair.

## 5. Typographie

| Usage | Police | Poids | Détails |
| --- | --- | --- | --- |
| Titres, textes d’interface, boutons, chiffres clés | **Nunito** (variable) | 400 → 900 | Arrondie, chaleureuse et très lisible. Poids 800/900 pour les titres et chiffres clés. |
| Chiffres dynamiques | Chasse tabulaire | 600/700 | ETA, distance, vitesse, compteurs : `font-variant-numeric: tabular-nums`. |

Nunito est embarquée localement via `@fontsource-variable/nunito` (SIL OFL 1.1).
Pile de repli : `'Nunito', 'SF Pro Rounded', 'Inter', 'Segoe UI', Arial, sans-serif`. Le logo
et le mot-symbole ne sont jamais composés en police live : ce sont des tracés vectorisés.

## 6. Humeurs

L’humeur est un signe d’identité personnel, visible sur le marqueur de l’utilisateur.

| Humeur | Libellé | Accroche | Couleur | Signe |
| --- | --- | --- | --- | --- |
| `happy` | Souriant | Toujours de bonne humeur | `#6C4DFF` | Sourire, joues soleil. |
| `chill` | Détendu | Zen au volant | `#12C98A` | Lunettes de soleil. |
| `speedy` | Pressé | Fonce, mais en douceur | `#FF8A34` | Sourcils volontaires. |
| `star` | Super star | Vous brillez sur la route | `#8B6BFF` | Yeux en étoile. |

L’humeur par défaut est « Souriant ». Le choix est mémorisé (`goodny.mood.v1`) et
s’applique immédiatement au marqueur et au bouton de profil.

## 7. Iconographie

- **Icônes d’interface** : Lucide, trait fin (1,8 à 2 px), coins arrondis, couleur héritée du
  texte.
- **Signalements** : huit pastilles colorées portées par une épingle blanche à bord coloré,
  avec le nombre de confirmations. Un type = une couleur = un pictogramme.
- **Carte** : marqueur utilisateur = avatar d’humeur dans un anneau blanc ; destination =
  épingle orange avec étiquette Encre Nuit ; navigation = flèche blanche sur disque violet.

## 8. Gouvernance

- Toute modification du logo passe par `scripts/generate-logos.mjs`, jamais par une
  retouche manuelle des SVG.
- Les couleurs et tailles de l’interface sont pilotées par `src/styles/tokens.css` ; la
  marque fait foi dans ce document, le code dans `DESIGN.md`.
- Les sources de polices et les données cartographiques doivent conserver leurs mentions
  de licence et d’attribution.
