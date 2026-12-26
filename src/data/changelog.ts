import type { Locale } from '@/i18n';

/**
 * What changed for players, newest first, written by hand in every language.
 * Only what a visitor of the live site can see: a feature hidden by a
 * deployment setting (the live parcel preview) stays out until it is shown.
 *
 * Add an entry on top when a change is merged, dated the day it goes live.
 */
export interface Release {
  /** The day it went live, YYYY-MM-DD. */
  date: string;
  /** Game objects this release added to the catalogue, shown beside the text. */
  objects?: string[];
  /** Game objects whose behaviour or settings this release changed, shown beside the text too. */
  changed?: string[];
  /** Doors of the building this release changed, to try beside the text with the changed objects. */
  doors?: 'country'[];
  /** A line shown as it would be typed in a terminal, under the title. */
  code?: string;
  text: Record<Locale, { title: string; items: string[] }>;
}

export const RELEASES: Release[] = [
  {
    date: '2026-12-26',
    objects: ['test-sink'],
    text: {
      fr: {
        title: 'Une case pour tester un début de ligne',
        items: [
          'Le Destructeur de colis, dans la section Test de la palette, fait disparaître chaque colis qui l\'atteint dans l\'aperçu, de tous les côtés. Tu peux essayer un tri sans construire la suite jusqu\'aux portes.',
          'Il n\'existe pas dans le jeu et ne coûte rien. Ses colis sont comptés à part, ni livrés ni tombés.',
        ],
      },
      en: {
        title: 'A tile to test the start of a line',
        items: [
          'The Parcel Remover, in the Testing section of the palette, makes every parcel that reaches it in the preview disappear, from any side. You can try out your sorting without building the rest of the way to the doors.',
          'It does not exist in the game and costs nothing. Its parcels are counted apart, neither delivered nor fallen.',
        ],
      },
      de: {
        title: 'Ein Feld, um den Anfang einer Linie zu testen',
        items: [
          'Der Paketvernichter im Bereich Test der Palette lässt in der Vorschau jedes Paket verschwinden, das ihn erreicht, von jeder Seite. So probierst du eine Sortierung aus, ohne den Rest bis zu den Toren zu bauen.',
          'Im Spiel gibt es ihn nicht, und er kostet nichts. Seine Pakete werden extra gezählt, weder geliefert noch runtergefallen.',
        ],
      },
    },
  },
  {
    date: '2026-12-22',
    text: {
      fr: {
        title: 'Des convoyeurs et un logo redessinés',
        items: [
          'Les bords des convoyeurs se suivent maintenant sans coupure, sauf au contact des scanners, qui n\'ont pas changé. Les virages sont arrondis, et les flèches des jonctions montrent les lignes qui se rejoignent.',
          'Le logo garde son P en convoyeur, net à toutes les tailles.',
          'Le colis de l\'accueil est redessiné lui aussi.',
          'Option expérimentale, dans la colonne de gauche de l\'éditeur : les portes prennent la forme de camions à quai.',
        ],
      },
      en: {
        title: 'Redrawn conveyors and logo',
        items: [
          'Conveyor edges now run on without a break, except where they meet a scanner: those have not changed. Corners are rounded, and the arrows on joiners show the lines merging.',
          'The logo is still a P made of conveyors, now sharp at every size.',
          'The parcel on the home page is redrawn too.',
          'Experimental option, in the editor\'s left column: doors look like trucks backed up to the wall.',
        ],
      },
      de: {
        title: 'Förderbänder und Logo neu gezeichnet',
        items: [
          'Die Ränder der Förderbänder laufen jetzt ohne Lücke weiter, außer an den Scannern: Die sind unverändert. Kurven sind abgerundet, und die Pfeile der Joiner zeigen, wie die Linien zusammenlaufen.',
          'Das Logo bleibt ein P aus Förderbändern, jetzt scharf in jeder Größe.',
          'Auch das Paket auf der Startseite ist neu gezeichnet.',
          'Experimentelle Option in der linken Spalte des Editors: Tore sehen aus wie angedockte Lkws.',
        ],
      },
    },
  },
  {
    date: '2026-12-21',
    text: {
      fr: {
        title: 'Les plans les mieux notés, dans le bon ordre',
        items: [
          'Sur l\'accueil, ces plans suivent maintenant le tri « Tous les temps » de la galerie : un plan tout juste publié ne passe plus devant les plus populaires.',
        ],
      },
      en: {
        title: 'Top-rated layouts in the right order',
        items: [
          'On the home page, these layouts now follow the gallery\'s All time sort: a layout just published no longer jumps ahead of the most popular ones.',
        ],
      },
      de: {
        title: 'Bestbewertete Layouts in der richtigen Reihenfolge',
        items: [
          'Auf der Startseite sind diese Layouts jetzt wie in der Galerie unter Allzeit sortiert: Ein gerade veröffentlichtes Layout steht nicht mehr vor den beliebtesten.',
        ],
      },
    },
  },
  {
    date: '2026-12-16',
    text: {
      fr: {
        title: 'Construire sur téléphone, et des plannings aléatoires',
        items: [
          'En paysage, un téléphone affiche maintenant la mise en page téléphone, comme en portrait, au lieu de celle d\'ordinateur.',
          'Sur téléphone, la barre du haut tient sur une ligne : le reste passe dans un menu, la palette et l\'inspecteur s\'ouvrent depuis les bords, et le coût passe dans l\'inspecteur.',
          'Sur téléphone, tu construis comme sur PC : un tap pose ou sélectionne, un doigt qui glisse déplace le plan, un appui long puis glisser trace une ligne ou un cadre, un appui long ouvre le menu. Une barre remplace le clavier. Les PC à écran tactile suivent les mêmes gestes.',
          'Sur téléphone, un bouton en haut passe l\'éditeur en plein écran. Sur iPhone, les navigateurs ne le permettent pas : ajoute le site à l\'écran d\'accueil, il s\'ouvrira sans barres. Ton plan ne suit pas : exporte-le dans le navigateur, puis importe-le dans l\'app.',
          'Avec un planning aléatoire, indique combien de fois par semaine chaque pays ou type de fret revient au lieu de cocher des jours.',
          'Seules les portes de livraison des extensions cochées comptent : 1, 3, 5 puis 6 dans le second entrepôt.',
          'Merci à Leonardo D. pour ces deux idées du planificateur de stockage, envoyées par la boîte à suggestions.',
        ],
      },
      en: {
        title: 'Build on your phone, and random schedules',
        items: [
          'In landscape, a phone now gets the phone layout, as in portrait, instead of the desktop one.',
          'On phones, the top bar fits on one line: everything else moves into a menu, the palette and inspector open from the edges, and the cost moves into the inspector.',
          'On a phone you build as on a PC: a tap places or selects, one finger moves the plan, hold then drag lays a line or draws a box, a long press opens the menu. A bar replaces the keyboard. Touch-screen PCs follow the same gestures.',
          'On a phone, a button at the top puts the editor in full screen. Browsers on iPhone do not allow it: add the site to your home screen and it opens without their bars. Your plan does not follow: export it in the browser, then import it in the app.',
          'With a random schedule, give how many times a week each country or cargo type comes up instead of ticking days.',
          'Only the delivery doors of the expansions you ticked count: 1, 3, 5 then 6 in the second warehouse.',
          'Thanks to Leonardo D. for these two storage planner ideas, sent through the suggestion box.',
        ],
      },
      de: {
        title: 'Bauen auf dem Handy, und zufällige Zeitpläne',
        items: [
          'Im Querformat bekommt ein Handy jetzt das Handy-Layout wie im Hochformat, statt des Desktop-Layouts.',
          'Auf dem Handy passt die obere Leiste in eine Zeile: der Rest wandert in ein Menü, Palette und Inspektor öffnen sich vom Rand, und die Kosten stehen im Inspektor.',
          'Auf dem Handy baust du wie am PC: Tippen platziert oder wählt aus, ein Finger verschiebt den Plan, Halten und Ziehen legt eine Linie oder zieht einen Rahmen, langes Drücken öffnet das Menü. Eine Leiste ersetzt die Tastatur. PCs mit Touchscreen folgen denselben Gesten.',
          'Auf dem Handy schaltet ein Knopf oben den Editor in den Vollbildmodus. Auf dem iPhone erlauben die Browser das nicht: Füge die Seite zum Home-Bildschirm hinzu, dann öffnet sie sich ohne Leisten. Dein Plan kommt nicht mit: Exportiere ihn im Browser und importiere ihn dann in der App.',
          'Bei einem zufälligen Zeitplan gibst du an, wie oft pro Woche jedes Land oder jede Frachtart drankommt, statt Tage anzuhaken.',
          'Es zählen nur die Liefertore der angehakten Erweiterungen: 1, 3, 5 und dann 6 im zweiten Lager.',
          'Danke an Leonardo D. für diese beiden Ideen zum Lagerplaner, eingereicht über den Vorschlagskasten.',
        ],
      },
    },
  },
  {
    date: '2026-12-14',
    text: {
      fr: {
        title: 'Un guide pour le mode sandbox',
        items: [
          'Une nouvelle page explique l\'entrepôt personnalisé du mode sandbox (taille, emplacements des portes, limite d\'imports) et comment le préparer dans l\'atelier.',
        ],
      },
      en: {
        title: 'A guide to the sandbox mode',
        items: [
          'A new page explains the sandbox custom warehouse (size, door slots, import limit) and how to lay one out in the workshop.',
        ],
      },
      de: {
        title: 'Ein Guide zum Sandbox-Modus',
        items: [
          'Eine neue Seite erklärt das eigene Lager aus dem Sandbox-Modus (Größe, Torplätze, Importlimit) und wie du es in der Werkstatt planst.',
        ],
      },
    },
  },
  {
    date: '2026-12-11',
    text: {
      fr: {
        title: 'Traduire un plan de la galerie',
        items: [
          'Un bouton « Traduire » sous chaque plan de la galerie remplace son titre et sa description par leur traduction dans ta langue, seulement si tu le demandes.',
          '« Voir l\'original » remet le texte tel que son auteur l\'a écrit.',
        ],
      },
      en: {
        title: 'Translate a gallery layout',
        items: [
          'A Translate button under each gallery layout replaces its title and description with a translation in your language, only when you ask.',
          'Show the original puts back the text as its author wrote it.',
        ],
      },
      de: {
        title: 'Einen Plan der Galerie übersetzen',
        items: [
          'Ein Übersetzen-Knopf unter jedem Plan der Galerie ersetzt Titel und Beschreibung durch eine Übersetzung in deine Sprache, nur wenn du es willst.',
          'Original anzeigen bringt den Text zurück, wie sein Autor ihn geschrieben hat.',
        ],
      },
    },
  },
  {
    date: '2026-12-09',
    text: {
      fr: {
        title: 'L\'entrepôt personnalisé du mode sandbox',
        items: [
          'L\'atelier devient l\'entrepôt personnalisé du mode sandbox : choisis sa taille, de 10 à 80 cases de chaque côté par pas de 5, comme dans le jeu.',
          'Place des portes d\'import, de sortie et de rebut dans les emplacements de ses murs, un toutes les 5 cases. Les sorties trient les colis par pays, et le jeu limite les imports à 10.',
        ],
      },
      en: {
        title: 'The sandbox custom warehouse',
        items: [
          'The workshop becomes the sandbox custom warehouse: pick its size, from 10 to 80 cells each way in steps of 5, as in the game.',
          'Put import, export and reject doors in its wall slots, one every 5 cells. Exports sort parcels by country, and the game allows 10 imports at most.',
        ],
      },
      de: {
        title: 'Das eigene Lager aus dem Sandbox-Modus',
        items: [
          'Die Werkstatt wird zum eigenen Lager aus dem Sandbox-Modus: Wähle seine Größe, von 10 bis 80 Zellen in jede Richtung in 5er-Schritten, wie im Spiel.',
          'Setze Import-, Export- und Ausschusstore in die Torplätze seiner Wände, alle 5 Zellen einer. Exporte sortieren Pakete nach Land, und das Spiel erlaubt höchstens 10 Importe.',
        ],
      },
    },
  },
  {
    date: '2026-12-08',
    text: {
      fr: {
        title: 'Une galerie de plans et une page d\'accueil',
        items: [
          'La galerie : publie ton plan depuis le menu Partager, vote pour ceux des autres et ouvre-les dans l\'éditeur.',
          'Une page d\'accueil avec les plans les mieux notés. L\'éditeur est maintenant sur /editor, et les anciens liens de partage s\'ouvrent toujours.',
          'Le site est maintenant aussi en allemand, et le guide des plans en français et en allemand : choisis la langue depuis le drapeau.',
          'Les pages s\'affichent directement dans ta langue, sans montrer l\'anglais une fraction de seconde.',
          'Le texte des boutons est centré.',
          'Sur l\'accueil, une pièce de convoyeur posée dans le trou d\'une autre ligne y transporte les colis.',
        ],
      },
      en: {
        title: 'A layout gallery and a home page',
        items: [
          'The gallery: publish your plan from the Share menu, vote for other players\' plans and open them in the editor.',
          'A home page with the best-rated plans. The editor now lives at /editor, and old share links still open.',
          'The site now speaks German too, and the layout guide is in French and German as well: pick the language from the flag.',
          'Pages open straight in your language, without flashing English first.',
          'Button labels are centred.',
          'On the home page, a belt piece dropped into a gap in another belt carries its parcels.',
        ],
      },
      de: {
        title: 'Eine Layout-Galerie und eine Startseite',
        items: [
          'Die Galerie: Veröffentliche deinen Plan über das Teilen-Menü, stimme für die Pläne anderer Spieler ab und öffne sie im Editor.',
          'Eine Startseite mit den bestbewerteten Plänen. Der Editor liegt jetzt unter /editor, und alte Teilen-Links funktionieren weiterhin.',
          'Die Seite gibt es jetzt auch auf Deutsch, den Layout-Guide auch auf Französisch und Deutsch: Wähle die Sprache über die Flagge.',
          'Die Seiten öffnen sich direkt in deiner Sprache, ohne kurz Englisch zu zeigen.',
          'Die Beschriftungen der Buttons sind zentriert.',
          'Auf der Startseite transportiert ein Bandstück, das in die Lücke eines anderen Bands gesetzt wird, dessen Pakete.',
        ],
      },
    },
  },
  {
    date: '2026-12-07',
    text: {
      fr: {
        title: 'Le guide des plans',
        items: [
          'Une page guide, en anglais : la taille des deux entrepôts, le prix de chaque extension et celui de chaque objet.',
          'Un convoyeur tracé en glissant ne change plus en coin l\'objet sur lequel il tourne, seulement son propre convoyeur.',
          'Sur un plan partagé, les modifications faites pendant son chargement sont gardées.',
        ],
      },
      en: {
        title: 'The layout guide',
        items: [
          'A guide page: the size of both warehouses, the price of every expansion and of every object.',
          'A run of belts drawn by dragging no longer turns the object it corners on into a corner, only its own belt.',
          'On a shared plan, edits made while it loads are kept.',
        ],
      },
      de: {
        title: 'Der Layout-Guide',
        items: [
          'Eine Guide-Seite auf Englisch: die Größe beider Lagerhallen, der Preis jeder Erweiterung und der jedes Objekts.',
          'Ein durch Ziehen gezeichnetes Förderband macht das Objekt, an dem es abbiegt, nicht mehr zur Kurve, nur sein eigenes Band.',
          'Bei einem geteilten Plan bleiben Änderungen erhalten, die du während des Ladens machst.',
        ],
      },
    },
  },
  {
    date: '2026-11-23',
    changed: ['BP_ConveyorBelt_Diverter', 'BP_ConveyorBelt_CountryDiverter2'],
    text: {
      fr: {
        title: 'Les écrans des déviateurs sur le plan',
        items: [
          'Clique sur l\'écran d\'un déviateur, directement sur le plan, pour choisir ce qu\'il laisse passer.',
          'Les types de cargo d\'une porte d\'export se choisissent aussi sur le plan.',
        ],
      },
      en: {
        title: 'Diverter screens on the plan',
        items: [
          'Click a diverter\'s screen, right on the plan, to choose what it lets through.',
          'An export door\'s cargo types are set on the plan too.',
        ],
      },
      de: {
        title: 'Die Bildschirme der Diverter im Plan',
        items: [
          'Klicke direkt im Plan auf den Bildschirm eines Diverters, um festzulegen, was er durchlässt.',
          'Die Frachttypen eines Exporttors legst du ebenfalls im Plan fest.',
        ],
      },
    },
  },
  {
    date: '2026-11-21',
    changed: ['BP_ConveyorBelt_CountryDiverter2', 'BP_ConveyorBelt_Bridger', 'BP_ConveyorBelt_Loader'],
    doors: ['country'],
    text: {
      fr: {
        title: 'Importer une sauvegarde du jeu',
        items: [
          'Le bouton Importer ouvre une sauvegarde du jeu (.sav) : objets, écrans des déviateurs, pays des portes, extensions et couleurs.',
          'Le plan signale les sorties d\'où un colis tomberait, et la barre d\'état montre où se trouve chaque problème.',
          'Le pays d\'une porte se choisit en cliquant sur la porte, et un déviateur pays montre le drapeau sur chaque écran.',
          'La liste des objets et le panneau de droite se ferment et se rouvrent.',
          'Comme dans le jeu, un convoyeur peut passer sous n\'importe quelle case d\'un pont, et un chargeur peut alimenter le côté long d\'une étagère.',
        ],
      },
      en: {
        title: 'Import a game save',
        items: [
          'The Import button opens a game save (.sav): objects, diverter screens, door countries, expansions and colours.',
          'The plan warns of exits a parcel would fall from, and the status bar shows where each problem is.',
          'A door\'s country is picked by clicking the door, and a country diverter shows the flag on each screen.',
          'The object list and the side panel can be closed and opened again.',
          'As in the game, a belt can cross under any cell of a bridge, and a loader can feed the long side of a rack.',
        ],
      },
      de: {
        title: 'Einen Spielstand importieren',
        items: [
          'Die Schaltfläche Importieren öffnet einen Spielstand (.sav): Objekte, Diverter-Bildschirme, Länder der Tore, Erweiterungen und Farben.',
          'Der Plan warnt vor Ausgängen, an denen ein Paket herunterfallen würde, und die Statusleiste zeigt, wo jedes Problem liegt.',
          'Das Land eines Tors wählst du per Klick auf das Tor, und ein Country Diverter zeigt auf jedem Bildschirm die Flagge.',
          'Die Objektliste und die Seitenleiste lassen sich schließen und wieder öffnen.',
          'Wie im Spiel kann ein Förderband unter jedem Feld einer Brücke hindurchlaufen, und ein Loader kann die lange Seite eines Regals beliefern.',
        ],
      },
    },
  },
  {
    date: '2026-10-24',
    text: {
      fr: {
        title: 'L\'atelier, les zones réservées et l\'export en image',
        items: [
          'L\'atelier : un sol vide pour préparer des modules avant de les poser dans un entrepôt.',
          'Réserve une zone en traçant un cadre sur le sol vide : elle reste libre dans le plan.',
          'Exporte l\'étage affiché en image, avec sa légende.',
          'La molette zoome vers le pointeur.',
        ],
      },
      en: {
        title: 'The workshop, reserved areas and image export',
        items: [
          'The workshop: an empty floor to lay modules out before placing them in a warehouse.',
          'Reserve an area by drawing a box over empty floor: the plan keeps it clear.',
          'Export the floor you are viewing as an image, with its legend.',
          'The wheel zooms toward the pointer.',
        ],
      },
      de: {
        title: 'Die Werkstatt, reservierte Bereiche und Bildexport',
        items: [
          'Die Werkstatt: eine leere Fläche, um Module vorzubereiten, bevor du sie in eine Lagerhalle setzt.',
          'Reserviere einen Bereich, indem du einen Rahmen über leeren Boden ziehst: Der Plan hält ihn frei.',
          'Exportiere die angezeigte Etage als Bild, mit Legende.',
          'Das Mausrad zoomt zum Mauszeiger hin.',
        ],
      },
    },
  },
  {
    date: '2026-09-28',
    objects: ['BP_ConveyorBelt_Joiner_2WayT'],
    text: {
      fr: {
        title: 'Le convoyeur T-Joiner',
        items: [
          'Le T-Joiner, arrivé dans la mise à jour du jeu du 25 septembre.',
          'Le planificateur de stockage compte par pays dans le second entrepôt et par type de cargo dans le premier.',
        ],
      },
      en: {
        title: 'The T-Joiner belt',
        items: [
          'The T-Joiner, added in the game\'s 25 September update.',
          'The storage planner counts by country in the second warehouse and by cargo type in the first.',
        ],
      },
      de: {
        title: 'Das Förderband T-Joiner',
        items: [
          'Der T-Joiner aus dem Spiel-Update vom 25. September.',
          'Der Lagerplaner zählt in der zweiten Lagerhalle nach Land und in der ersten nach Frachttyp.',
        ],
      },
    },
  },
  {
    date: '2026-09-20',
    text: {
      fr: {
        title: 'Le niveau des objets',
        items: [
          'L\'inspecteur règle le niveau d\'amélioration des objets sélectionnés.',
          'Il sélectionne aussi d\'un clic tous les objets d\'un même type.',
        ],
      },
      en: {
        title: 'Object tiers',
        items: [
          'The inspector sets the upgrade tier of the selected objects.',
          'It also selects every object of one type in a click.',
        ],
      },
      de: {
        title: 'Die Stufe der Objekte',
        items: [
          'Der Inspektor stellt die Ausbaustufe der ausgewählten Objekte ein.',
          'Er wählt auch mit einem Klick alle Objekte desselben Typs aus.',
        ],
      },
    },
  },
  {
    date: '2026-08-09',
    text: {
      fr: {
        title: 'Des notes sur le plan',
        items: [
          'Laisse une note sur une case depuis le clic droit. Elle se lit au survol et voyage avec le plan partagé.',
        ],
      },
      en: {
        title: 'Notes on the plan',
        items: [
          'Leave a note on a cell from the right-click menu. It reads on hover and travels with a shared plan.',
        ],
      },
      de: {
        title: 'Notizen im Plan',
        items: [
          'Hinterlasse über das Rechtsklickmenü eine Notiz auf einem Feld. Sie erscheint beim Darüberfahren und reist mit einem geteilten Plan mit.',
        ],
      },
    },
  },
  {
    date: '2026-07-28',
    text: {
      fr: {
        title: 'Thème clair et import du tableur',
        items: [
          'Un thème clair, à changer depuis la barre du haut.',
          'Importe le tableur de plan de la communauté (.xlsx).',
          'Vise un collage avant de le poser, et tourne-le avec R. V et H retournent la sélection, D supprime ce qui est sous le pointeur.',
          'Les plans partagés s\'ouvrent sur un téléphone.',
        ],
      },
      en: {
        title: 'Light theme and spreadsheet import',
        items: [
          'A light theme, switched from the top bar.',
          'Import the community\'s layout spreadsheet (.xlsx).',
          'Aim a paste before dropping it, and turn it with R. V and H flip the selection, D removes what the pointer is over.',
          'Shared plans open on a phone.',
        ],
      },
      de: {
        title: 'Helles Design und Tabellen-Import',
        items: [
          'Ein helles Design, umschaltbar in der oberen Leiste.',
          'Importiere die Layout-Tabelle der Community (.xlsx).',
          'Richte eine Einfügung aus, bevor du sie ablegst, und drehe sie mit R. V und H spiegeln die Auswahl, D löscht, was unter dem Mauszeiger liegt.',
          'Geteilte Pläne lassen sich auf dem Handy öffnen.',
        ],
      },
    },
  },
  {
    date: '2026-07-27',
    text: {
      fr: {
        title: 'Les bases de l\'éditeur',
        items: [
          'Les deux entrepôts du jeu, avec leurs portes, leurs escaliers et les extensions que tu possèdes.',
          'Le coût du plan, au niveau 1 et entièrement amélioré.',
          'Des liens de partage courts, avec un aperçu du plan.',
          'Une palette de couleurs pour peindre les convoyeurs et les étagères.',
        ],
      },
      en: {
        title: 'The editor\'s basics',
        items: [
          'Both of the game\'s warehouses, with their doors, staircases and the expansions you own.',
          'What the plan costs, at tier 1 and fully upgraded.',
          'Short share links, with a preview of the plan.',
          'A palette of colours to paint belts and racks.',
        ],
      },
      de: {
        title: 'Die Grundlagen des Editors',
        items: [
          'Die beiden Lagerhallen des Spiels, mit ihren Toren, Treppen und den Erweiterungen, die du besitzt.',
          'Was der Plan kostet, auf Stufe 1 und voll ausgebaut.',
          'Kurze Teilen-Links mit einer Vorschau des Plans.',
          'Eine Farbpalette, um Förderbänder und Regale einzufärben.',
        ],
      },
    },
  },
  {
    // The repository's first commit, for the fun of it.
    date: '2026-07-25',
    code: 'git commit -m "first commit"',
    text: {
      fr: { title: 'Au commencement', items: [] },
      en: { title: 'In the beginning', items: [] },
      de: { title: 'Am Anfang', items: [] },
    },
  },
];

const MONTHS: Record<Locale, string[]> = {
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

/**
 * "8 décembre 2026", "December 8, 2026" or "8. Dezember 2026". Written out rather than through
 * Intl, whose output differs between server and browser (see formatMoney).
 */
export function formatDay(date: string, locale: Locale): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const name = MONTHS[locale][month - 1];
  if (locale === 'fr') return `${day} ${name} ${year}`;
  if (locale === 'de') return `${day}. ${name} ${year}`;
  return `${name} ${day}, ${year}`;
}
