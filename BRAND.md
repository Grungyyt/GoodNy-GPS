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
5. **Honnête.** On dit quand une donnée est simulée ou estimée (mention « Démo », notice de
   repli, notes de démonstration).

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

### Concepts

| Concept | Dossier | Statut | Idée |
| --- | --- | --- | --- |
| **Smile Pin** | `smile-pin` | **Retenu** | Une épingle de carte qui devient un visage : deux yeux, un sourire, une étincelle de soleil jaune. Bleu → cyan. Lisible à 24 px comme à 200 px, il relie carte, humeur et communauté. |
| **Good Loop** | `good-loop` | Alternative B | Un « G » tracé comme un itinéraire en boucle ; le point de destination jaune s’ajoute à la barre du G. Raconte le trajet du départ à l’arrivée. |
| **Good Flow** | `good-flow` | Alternative C | Un ruban en « N » qui serpente comme une route fluide, du bleu profond au cyan, avec un point d’arrivée jaune. Très lisible en icône d’application. |
| **Signature GoodNy** | `wordmark` | Alternative D | Piste typographique : badge GN bleu-cyan, logotype Outfit ExtraBold vectorisé et sourire soulignant « Good ». Pour les contextes sobres. |

Le logotype est identique sur les quatre pistes : « Good » en Encre Nuit `#0B1B36`,
« Ny » en dégradé Bleu GoodNy → Cyan Élan. Les tracés proviennent d’Outfit ExtraBold
(poids 800, interlettrage −2,2) converti en courbes (`scripts/wordmark-800.json`), et le
monogramme GN de `scripts/monogram.json`.

### Kit livré

```text
brand/logos/
  manifest.json
  smile-pin/
    horizontal/   full-color.svg · mono-dark.svg · mono-light.svg
    vertical/     full-color.svg · mono-dark.svg · mono-light.svg
    icon/         full-color.svg · mono-dark.svg · mono-light.svg
    wordmark/     full-color.svg · mono-dark.svg · mono-light.svg
  good-loop/      même structure
  good-flow/      même structure
  wordmark/       même structure
```

- 4 concepts × 4 mises en page × 3 variantes = **48 fichiers SVG**.
- `full-color` : version principale sur fonds clairs.
- `mono-dark` : une seule encre Encre Nuit sur transparent, pour fonds clairs, presse et
  gravure ; les yeux, le sourire et les réserves sont évidés (transparents).
- `mono-light` : une seule encre blanche sur transparent, pour fonds Encre Nuit ou photos
  sombres.
- `icon` : carré 128 × 128, favicon / PWA / avatar. Le favicon de l’app est
  `public/favicon.svg` (Smile Pin).
- `horizontal` : en-têtes, navigation, partenariats. `vertical` : réseaux sociaux, affiches.
  `wordmark` : signature seule (avec sourire pour le concept Signature).

Régénération : `npm run brand:logos` (script `scripts/generate-logos.mjs`). Le brand board
`brand/index.html` présente tous les concepts et déclinaisons.

### Règles d’usage

**Zone de respiration.** Autour du logo, ménager au moins la hauteur de l’épingle (ou du
« G ») en marge minimale. Aucun texte, cadre, bord de page ou autre logo dans cette zone.

**Tailles minimales.**

| Support | Minimum |
| --- | --- |
| Icône numérique | 24 px de côté |
| Horizontal numérique | 120 px de large |
| Logotype seul | 90 px de large |
| Impression | 15 mm de large (horizontal) |

En dessous, utiliser l’icône seule.

**Fonds autorisés.** `full-color` sur blanc et fonds très clairs (`#F5F8FE`). `mono-light`
sur Encre Nuit, bleus foncés et photos sombres. `mono-dark` sur fonds clairs et documents
à une encre. Ne pas poser la version couleur sur fond sombre ou sur une photo chargée sans
zone calme.

**À ne pas faire.**

- Déformer, étirer, incliner ou faire pivoter le logo.
- Modifier les couleurs, le dégradé ou la police du logotype.
- Ajouter une ombre portée, un contour ou un effet 3D au logo.
- Reconstruire le logotype avec une autre fonte, ou remplacer « Ny » par une autre casse.
- Utiliser le visage souriant sans l’épingle, ou l’épingle sans son sourire.
- Placer le logo dans une zone trop petite ou sur un fond à faible contraste.

## 4. Palette

| Rôle | Nom | Hex | Usage |
| --- | --- | --- | --- |
| Primaire | **Bleu GoodNy** | `#1E63F5` | Boutons principaux, itinéraire, liens, focus. |
| Primaire | **Bleu profond** | `#0C70E4` | Extrémité des dégradés, boutons. |
| Primaire | **Cyan Élan** | `#12BDF4` | Dégradé « Ny », tracé, progression, énergie. |
| Primaire | **Bleu clair** | `#2F7BFF` | Haut des dégradés de marque. |
| Neutre | **Encre Nuit** | `#0B1B36` | Texte principal, fonds sombres, toasts. |
| Neutre | **Encre douce** | `#293A56` | Texte secondaire. |
| Neutre | **Ardoise** | `#5E6F8B` | Texte tertiaire, légendes. |
| Neutre | **Ardoise 2** | `#60708A` | Notes, attributions, placeholders (AA sur blanc). |
| Fond | **Brume** | `#F5F8FE` | Fond général, cartes secondaires. |
| Ligne | **Filet** | `#E5ECF8` | Bordures, séparateurs. |
| Action | **Corail Signal** | `#FF6B3D` | Épingle de destination, bouton « Signaler » (dégradé foncé pour le texte). |
| Action | **Corail profond** | `#CC4614` → `#C2410C` | Dégradé du bouton « Signaler » (texte blanc lisible). |
| Éclat | **Soleil** | `#FFC93D` | Étincelle du logo, point de destination, arrivée. |
| Succès | **Menthe Fluide** | `#16B588` | Trafic fluide, confirmations, validation. |
| Humeur | **Violet Super star** | `#7B5CFF` | Avatar « Super star ». |
| Alerte | **Rouge** | `#EF4444` | Trafic saturé, erreurs. |
| Alerte | **Ambre** | `#F59E0B` | Trafic dense, avertissements. |

**Règles.** Le Corail Signal et le Soleil sont des couleurs d’accent : jamais de texte courant
sur ces fonds sans contraste vérifié (le bouton « Signaler » utilise volontairement un corail
foncé). Les dégradés de marque vont de `#2F7BFF` à `#12BDF4` (symbole) et de `#1E63F5` à
`#12BDF4` (texte « Ny »).

**Contrastes vérifiés.**

- Blanc sur `#1E63F5` : **5,05:1** ; blanc sur `#0C70E4` : **4,72:1** ; blanc sur le dégradé
  du bouton Signaler (`#CC4614` → `#C2410C`) : **4,72:1** à **5,18:1**.
- Encre `#0B1B36` sur blanc : **15,8:1** ; Ardoise `#5E6F8B` sur blanc : **5,1:1** ; sur
  Brume `#F5F8FE` : **4,8:1** ; Ardoise 2 `#60708A` sur blanc : **5,0:1**.
- Le Soleil et le Corail clair sont décoratifs ou utilisés en aplats/icônes, jamais pour du
  texte fin sur blanc.

## 5. Typographie

| Usage | Police | Poids | Détails |
| --- | --- | --- | --- |
| Titres, chiffres clés, boutons, logotype | **Outfit** (variable) | 500 → 800 | Géométrique, ronde, optimiste. Interlettrage serré sur les grands titres (`-0.02em` à `-0.045em`). |
| Textes d’interface, adresses, consignes | **Plus Jakarta Sans** (variable) | 400 → 700 | Très lisible en petit corps. |
| Chiffres dynamiques | Chasse tabulaire | 600/700 | ETA, distance, vitesse, compteurs : `font-variant-numeric: tabular-nums`. |

Les deux familles sont embarquées localement via `@fontsource-variable` (SIL OFL 1.1).
Pile de repli : `'Avenir Next', 'Segoe UI', sans-serif`. Le logotype et le monogramme ne
sont jamais composés en police live : ce sont des tracés vectorisés.

## 6. Humeurs

L’humeur est un signe d’identité personnel, visible sur le marqueur de l’utilisateur.

| Humeur | Libellé | Accroche | Couleur | Signe |
| --- | --- | --- | --- | --- |
| `happy` | Souriant | Toujours de bonne humeur | `#1E63F5` | Sourire, joues soleil. |
| `chill` | Détendu | Zen au volant | `#16B588` | Lunettes de soleil. |
| `speedy` | Pressé | Fonce, mais en douceur | `#FF6B3D` | Sourcils volontaires. |
| `star` | Super star | Vous brillez sur la route | `#7B5CFF` | Yeux en étoile. |

L’humeur par défaut est « Souriant ». Le choix est mémorisé (`goodny.mood.v1`) et
s’applique immédiatement au marqueur et au bouton de profil.

## 7. Iconographie

- **Icônes d’interface** : Lucide, trait fin (1,8 à 2 px), coins arrondis, couleur héritée du
  texte.
- **Signalements** : huit pastilles colorées portées par une épingle blanche à bord coloré,
  avec le nombre de confirmations. Un type = une couleur = un pictogramme.
- **Carte** : marqueur utilisateur = avatar d’humeur dans un anneau blanc ; destination =
  épingle corail avec étiquette Encre Nuit ; navigation = flèche blanche sur disque bleu.

## 8. Gouvernance

- Toute modification du logo passe par `scripts/generate-logos.mjs`, jamais par une
  retouche manuelle des SVG.
- Les couleurs et tailles de l’interface sont pilotées par `src/styles/tokens.css` ; la
  marque fait foi dans ce document, le code dans `DESIGN.md`.
- Les sources de polices et les données cartographiques doivent conserver leurs mentions
  de licence et d’attribution.
