'use client';

import type { ReactNode } from 'react';
import type { GuideFacts, GuideObject } from '@/app/guide/facts';
import { getCatalogue } from '@/data/catalogue';
import { formatMoney, type Locale } from '@/i18n';
import { GAME_URL } from '@/site';
import { useEditor } from '@/store/editor';
import FloorPage, { LINK, PRIMARY } from './FloorPage';

/**
 * The layout guide's text in every language. The server renders it in
 * English, which is what search engines index; the browser then shows the
 * reader's language, as on the home page. Every figure comes from `facts`.
 */

type Money = (value: number) => string;
type Group = keyof GuideFacts['objects'];

interface Copy {
  title: string;
  intro: (game: ReactNode) => ReactNode;
  open: string;
  free: string;
  sizes: { title: string; unit: string; main: (f: GuideFacts) => ReactNode; second: (f: GuideFacts, m: Money) => ReactNode };
  expansions: {
    title: string;
    text: (f: GuideFacts, m: Money) => ReactNode;
    caption: string;
    tier: string;
    warehouse: string;
    price: string;
    main: string;
    building: string;
    second: string;
    untick: string;
  };
  prices: {
    title: string;
    text: string;
    captions: Record<Group, string>;
    object: string;
    size: string;
    held: string;
    maxed: string;
    none: string;
  };
  tips: { title: string; items: (f: GuideFacts) => [string, string][] };
  planner: { title: string; text: string; link: string; sandbox: string };
  disclaimer: string;
}

/** Expansion figures shared by the three texts. */
function expansionFigures(f: GuideFacts) {
  const first = f.mainTiers[0]!;
  const last = f.mainTiers[f.mainTiers.length - 1]!;
  return { first, last, step: f.mainTiers[1]!.price - first.price };
}

const COPY: Record<Locale, Copy> = {
  en: {
    title: 'Parcel Simulator layout guide',
    intro: (game) => (
      <>
        Everything you need to plan a warehouse layout in {game} before you spend money in game: how big each
        warehouse is, what the expansions cost, and the price and size of every conveyor, scanner, diverter and
        storage rack. The figures come from the game&apos;s data files, the same ones the planner uses.
      </>
    ),
    open: 'Open the layout planner',
    free: 'Free, no account, runs in the browser.',
    sizes: {
      title: 'How big are the warehouses?',
      unit: 'Sizes are in cells. One cell is the width of a straight conveyor, so a 1×3 object such as a bridger or a storage rack takes three cells in a row.',
      main: (f) => (
        <>
          <strong>Main warehouse:</strong> an L shape {f.main.w} cells wide and {f.main.h} deep, {f.main.cells} cells
          in all. You start with {f.main.startingCells} of them; the {f.main.tiers} expansions each add
          a {f.main.tierSize} tile.
        </>
      ),
      second: (f, m) => (
        <>
          <strong>Second warehouse (Regional Sorting Centre):</strong> a {f.second.ground.w}×{f.second.ground.h} ground
          floor with a {f.second.upper.w}×{f.second.upper.h} mezzanine above part of it. The building
          costs {m(f.second.price)}; a vertical elevator conveyor carries parcels between the two floors.
        </>
      ),
    },
    expansions: {
      title: 'What do the expansions cost?',
      text: (f, m) => {
        const { first, last, step } = expansionFigures(f);
        return (
          <>
            Main warehouse expansions start at {m(first.price)} and each one costs {m(step)} more than the last, up
            to {m(last.price)} for tier {last.tier}. All {f.mainTiers.length} come to {m(f.mainExpansionTotal)}. In
            the second warehouse, after the building itself, the {f.secondTiers.length} expansions
            total {m(f.secondExpansionTotal)}.
          </>
        );
      },
      caption: 'Expansion prices',
      tier: 'Tier',
      warehouse: 'Warehouse',
      price: 'Price',
      main: 'Main',
      building: 'Second (the building)',
      second: 'Second',
      untick: 'In the planner, untick the tiers you do not own yet: the locked part of the grid greys out, so you only lay out what you can build today.',
    },
    prices: {
      title: 'Conveyor, scanner and storage prices',
      text: 'Upgrades double in price at each level, so the fully upgraded column is the base price plus every upgrade. The planner shows both figures for a whole layout.',
      captions: { conveyor: 'Conveyors', router: 'Joiners, splitters and diverters', scanner: 'Scanners', storage: 'Storage racks' },
      object: 'Object',
      size: 'Size (cells)',
      held: 'Parcels held',
      maxed: 'Fully upgraded',
      none: 'no upgrades',
    },
    tips: {
      title: 'Tips for a good layout',
      items: (f) => [
        ['Plan the whole line before you buy.', `A scanner costs as much as ${f.scannerInBelts} straight conveyors. Laying the line out first shows the total and stops you buying a piece you then have to move.`],
        ['Scan, then divert.', 'Each scanner reads one thing (weight, serial number, country, cargo type, stamp or prohibited contents). Put the scanners before the diverters that act on what they read, and keep the belts between them short.'],
        ['Leave room to grow.', `Expansions arrive one ${f.main.tierSize} tile at a time, in a fixed order. The planner shows which cells each tier unlocks, so you can lay the main line where it will not have to move, with space beside it for the scanners you add later.`],
        ['Cross belts with a bridger', 'instead of routing round. It spans three cells and lets another belt pass under it.'],
        ['Size storage from your deliveries.', 'Bigger racks take the same 1×3 space and hold more, so in a tight warehouse they pay off. The planner\'s storage tool works out how many parcels your delivery schedule needs to hold.'],
        ['Check every exit.', 'A belt that leads nowhere lets parcels fall off. The planner lists every exit leading nowhere so you can find each one.'],
      ],
    },
    planner: {
      title: 'Plan your layout in ParcelPlanner',
      text: 'ParcelPlanner is a free top-down editor for Parcel Simulator warehouses. Place conveyors, scanners, diverters and racks on the real floor plan of both warehouses, see the cost as you build, and share your layout with a link. You can also import the community\'s floor plan spreadsheet.',
      link: 'Start planning your warehouse',
      sandbox: 'Planning a sandbox mode build? Read the sandbox guide',
    },
    disclaimer: 'Community project, not affiliated with the developers of Parcel Simulator. Prices and sizes come from the game\'s files and may change with an update.',
  },
  fr: {
    title: 'Guide des plans pour Parcel Simulator',
    intro: (game) => (
      <>
        Tout ce qu&apos;il faut pour préparer le plan d&apos;un entrepôt dans {game} avant de dépenser en jeu : la
        taille de chaque entrepôt, le prix des extensions, et le prix et la taille de chaque convoyeur, scanner,
        déviateur et étagère. Les chiffres viennent des fichiers du jeu, les mêmes que ceux du planificateur.
      </>
    ),
    open: 'Ouvrir le planificateur',
    free: 'Gratuit, sans compte, dans le navigateur.',
    sizes: {
      title: 'Quelle taille font les entrepôts ?',
      unit: 'Les tailles sont en cases. Une case a la largeur d\'un convoyeur droit : un objet de 1×3, comme un pont ou une étagère, prend trois cases à la suite.',
      main: (f) => (
        <>
          <strong>Entrepôt principal :</strong> un L de {f.main.w} cases de large sur {f.main.h} de
          profondeur, {f.main.cells} cases en tout. Tu commences avec {f.main.startingCells} d&apos;entre elles ;
          chacune des {f.main.tiers} extensions ajoute un bloc de {f.main.tierSize}.
        </>
      ),
      second: (f, m) => (
        <>
          <strong>Second entrepôt (Regional Sorting Centre) :</strong> un rez-de-chaussée
          de {f.second.ground.w}×{f.second.ground.h} avec une mezzanine de {f.second.upper.w}×{f.second.upper.h} au-dessus
          d&apos;une partie. Le bâtiment coûte {m(f.second.price)} ; un convoyeur élévateur vertical monte les colis
          d&apos;un étage à l&apos;autre.
        </>
      ),
    },
    expansions: {
      title: 'Combien coûtent les extensions ?',
      text: (f, m) => {
        const { first, last, step } = expansionFigures(f);
        return (
          <>
            Les extensions de l&apos;entrepôt principal commencent à {m(first.price)} et chacune coûte {m(step)} de
            plus que la précédente, jusqu&apos;à {m(last.price)} pour le niveau {last.tier}. Les {f.mainTiers.length} reviennent
            à {m(f.mainExpansionTotal)}. Dans le second entrepôt, après le bâtiment lui-même,
            les {f.secondTiers.length} extensions font {m(f.secondExpansionTotal)}.
          </>
        );
      },
      caption: 'Prix des extensions',
      tier: 'Niveau',
      warehouse: 'Entrepôt',
      price: 'Prix',
      main: 'Principal',
      building: 'Second (le bâtiment)',
      second: 'Second',
      untick: 'Dans le planificateur, décoche les niveaux que tu ne possèdes pas encore : la partie verrouillée de la grille se grise, et tu ne prévois que ce que tu peux construire aujourd\'hui.',
    },
    prices: {
      title: 'Prix des convoyeurs, scanners et étagères',
      text: 'Le prix des améliorations double à chaque niveau : la colonne « entièrement amélioré » est le prix de base plus toutes les améliorations. Le planificateur montre les deux chiffres pour un plan entier.',
      captions: { conveyor: 'Convoyeurs', router: 'Jonctions, séparateurs et déviateurs', scanner: 'Scanners', storage: 'Étagères' },
      object: 'Objet',
      size: 'Taille (cases)',
      held: 'Colis stockés',
      maxed: 'Entièrement amélioré',
      none: 'pas d\'amélioration',
    },
    tips: {
      title: 'Conseils pour un bon plan',
      items: (f) => [
        ['Prévois toute la ligne avant d\'acheter.', `Un scanner coûte autant que ${f.scannerInBelts} convoyeurs droits. Poser la ligne d'abord montre le total et t'évite d'acheter une pièce qu'il faudra déplacer.`],
        ['Scanne, puis dévie.', 'Chaque scanner lit une seule chose (poids, numéro de série, pays, type de cargo, tampon ou contenu interdit). Place les scanners avant les déviateurs qui agissent sur ce qu\'ils lisent, et garde courts les convoyeurs entre eux.'],
        ['Laisse de la place pour grandir.', `Les extensions arrivent un bloc de ${f.main.tierSize} à la fois, dans un ordre fixe. Le planificateur montre les cases que chaque niveau débloque : tu peux poser la ligne principale là où elle n'aura pas à bouger, avec de la place à côté pour les scanners que tu ajouteras plus tard.`],
        ['Croise les convoyeurs avec un pont', 'plutôt que de faire le tour. Il couvre trois cases et laisse passer un autre convoyeur dessous.'],
        ['Dimensionne le stockage selon tes livraisons.', 'Les grandes étagères prennent la même place de 1×3 et contiennent plus : dans un entrepôt serré, elles sont rentables. L\'outil de stockage du planificateur calcule combien de colis ton planning de livraisons doit pouvoir garder.'],
        ['Vérifie chaque sortie.', 'Un convoyeur qui ne mène nulle part fait tomber les colis. Le planificateur liste chaque sortie qui ne mène nulle part pour que tu les retrouves toutes.'],
      ],
    },
    planner: {
      title: 'Prépare ton plan dans ParcelPlanner',
      text: 'ParcelPlanner est un éditeur gratuit, vu de dessus, pour les entrepôts de Parcel Simulator. Pose convoyeurs, scanners, déviateurs et étagères sur le vrai plan des deux entrepôts, vois le coût pendant que tu construis, et partage ton plan avec un lien. Tu peux aussi importer le tableur de plan de la communauté.',
      link: 'Commencer ton plan',
      sandbox: 'Tu prépares un entrepôt du mode sandbox ? Lis le guide du mode sandbox',
    },
    disclaimer: 'Projet communautaire, sans lien avec les développeurs de Parcel Simulator. Les prix et les tailles viennent des fichiers du jeu et peuvent changer avec une mise à jour.',
  },
  de: {
    title: 'Layout-Guide für Parcel Simulator',
    intro: (game) => (
      <>
        Alles, was du brauchst, um ein Lager-Layout in {game} zu planen, bevor du im Spiel Geld ausgibst: wie groß
        jedes Lager ist, was die Erweiterungen kosten und Preis und Größe jedes Förderbands, Scanners, Diverters und
        Regals. Die Zahlen stammen aus den Spieldateien, denselben, die der Planer nutzt.
      </>
    ),
    open: 'Layout-Planer öffnen',
    free: 'Kostenlos, ohne Konto, im Browser.',
    sizes: {
      title: 'Wie groß sind die Lager?',
      unit: 'Größen sind in Zellen angegeben. Eine Zelle ist so breit wie ein gerades Förderband, ein 1×3-Objekt wie ein Bridger oder ein Regal belegt also drei Zellen in einer Reihe.',
      main: (f) => (
        <>
          <strong>Hauptlager:</strong> eine L-Form, {f.main.w} Zellen breit und {f.main.h} tief,
          insgesamt {f.main.cells} Zellen. Du startest mit {f.main.startingCells} davon; jede der {f.main.tiers} Erweiterungen
          fügt ein Stück von {f.main.tierSize} hinzu.
        </>
      ),
      second: (f, m) => (
        <>
          <strong>Zweites Lager (Regional Sorting Centre):</strong> ein Erdgeschoss
          von {f.second.ground.w}×{f.second.ground.h} mit einem Zwischengeschoss von {f.second.upper.w}×{f.second.upper.h} über
          einem Teil davon. Das Gebäude kostet {m(f.second.price)}; ein Vertical Elevator Conveyor bringt Pakete
          zwischen den beiden Etagen.
        </>
      ),
    },
    expansions: {
      title: 'Was kosten die Erweiterungen?',
      text: (f, m) => {
        const { first, last, step } = expansionFigures(f);
        return (
          <>
            Die Erweiterungen des Hauptlagers beginnen bei {m(first.price)}, und jede kostet {m(step)} mehr als die
            vorige, bis {m(last.price)} für Stufe {last.tier}. Alle {f.mainTiers.length} zusammen
            kosten {m(f.mainExpansionTotal)}. Im zweiten Lager kosten die {f.secondTiers.length} Erweiterungen nach
            dem Gebäude selbst insgesamt {m(f.secondExpansionTotal)}.
          </>
        );
      },
      caption: 'Preise der Erweiterungen',
      tier: 'Stufe',
      warehouse: 'Lager',
      price: 'Preis',
      main: 'Hauptlager',
      building: 'Zweites Lager (das Gebäude)',
      second: 'Zweites Lager',
      untick: 'Im Planer wählst du die Stufen ab, die du noch nicht besitzt: Der gesperrte Teil des Rasters wird grau, und du planst nur, was du heute bauen kannst.',
    },
    prices: {
      title: 'Preise für Förderbänder, Scanner und Regale',
      text: 'Upgrades verdoppeln ihren Preis mit jeder Stufe, die Spalte „Voll ausgebaut“ ist also der Grundpreis plus alle Upgrades. Der Planer zeigt beide Werte für ein ganzes Layout.',
      captions: { conveyor: 'Förderbänder', router: 'Joiner, Splitter und Diverter', scanner: 'Scanner', storage: 'Regale' },
      object: 'Objekt',
      size: 'Größe (Zellen)',
      held: 'Pakete',
      maxed: 'Voll ausgebaut',
      none: 'keine Upgrades',
    },
    tips: {
      title: 'Tipps für ein gutes Layout',
      items: (f) => [
        ['Plane die ganze Linie, bevor du kaufst.', `Ein Scanner kostet so viel wie ${f.scannerInBelts} gerade Förderbänder. Wenn du die Linie zuerst auslegst, siehst du die Gesamtkosten und kaufst kein Teil, das du danach umsetzen musst.`],
        ['Erst scannen, dann umleiten.', 'Jeder Scanner liest genau eine Sache (Gewicht, Seriennummer, Land, Frachttyp, Stempel oder verbotener Inhalt). Setz die Scanner vor die Diverter, die auf ihr Ergebnis reagieren, und halte die Bänder dazwischen kurz.'],
        ['Lass Platz zum Wachsen.', `Erweiterungen kommen Stück für Stück (${f.main.tierSize}) in fester Reihenfolge. Der Planer zeigt, welche Zellen jede Stufe freischaltet, so kannst du die Hauptlinie dort legen, wo sie nicht mehr umziehen muss, mit Platz daneben für die Scanner, die später dazukommen.`],
        ['Kreuze Bänder mit einem Bridger,', 'statt außen herumzuführen. Er überspannt drei Zellen und lässt ein anderes Band darunter durch.'],
        ['Plane das Lager nach deinen Lieferungen.', 'Größere Regale belegen denselben 1×3-Platz und fassen mehr, in einem engen Lager lohnen sie sich also. Das Lager-Tool des Planers berechnet, wie viele Pakete dein Lieferplan aufnehmen muss.'],
        ['Prüfe jeden Ausgang.', 'Ein Band, das nirgendwohin führt, lässt Pakete herunterfallen. Der Planer listet jeden solchen Ausgang auf, damit du alle findest.'],
      ],
    },
    planner: {
      title: 'Plane dein Layout mit ParcelPlanner',
      text: 'ParcelPlanner ist ein kostenloser Editor in Draufsicht für Lager in Parcel Simulator. Setz Förderbänder, Scanner, Diverter und Regale auf den echten Grundriss beider Lager, sieh die Kosten beim Bauen und teile dein Layout per Link. Du kannst auch die Layout-Tabelle der Community importieren.',
      link: 'Plane dein Lager',
      sandbox: 'Du planst einen Bau im Sandbox-Modus? Lies den Sandbox-Guide',
    },
    disclaimer: 'Community-Projekt, nicht verbunden mit den Entwicklern von Parcel Simulator. Preise und Größen stammen aus den Spieldateien und können sich mit einem Update ändern.',
  },
};

// Rows two cells tall, each rule on a grid line.
const CELL_STYLE = 'h-8 border-b border-[var(--line-strong)] px-2 py-0 text-left';

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} data-snap="h" className="mt-16">
      <h2 id={id} className="mb-4 text-2xl font-semibold text-[var(--text-strong)]">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function ObjectTable({ caption, rows, copy, money, locale }: {
  caption: string; rows: GuideObject[]; copy: Copy['prices']; money: Money; locale: Locale;
}) {
  const racks = rows.some((r) => r.capacity !== null);
  const catalogue = getCatalogue();
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="mb-1 text-left font-semibold text-[var(--text-strong)]">{caption}</caption>
        <thead>
          <tr className="text-[var(--text-faint)]">
            <th scope="col" className={CELL_STYLE}>{copy.object}</th>
            <th scope="col" className={CELL_STYLE}>{copy.size}</th>
            <th scope="col" className={`${CELL_STYLE} text-right`}>{COPY[locale].expansions.price}</th>
            <th scope="col" className={`${CELL_STYLE} text-right`}>{racks ? copy.held : copy.maxed}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row" className={`${CELL_STYLE} font-normal`}>{catalogue.get(row.id)?.displayName[locale] ?? row.name}</th>
              <td className={CELL_STYLE}>{row.footprint}</td>
              <td className={`${CELL_STYLE} text-right font-mono tabular-nums`}>{money(row.price)}</td>
              <td className={`${CELL_STYLE} text-right font-mono tabular-nums`}>
                {racks ? row.capacity : row.maxed === null ? copy.none : money(row.maxed)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Guide({ facts: f }: { facts: GuideFacts }) {
  const locale = useEditor((s) => s.locale);
  const c = COPY[locale];
  const money: Money = (value) => `$${formatMoney(value, locale)}`;
  const game = <a href={GAME_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Parcel Simulator</a>;

  return (
    <FloorPage>
      <main className="floor-column px-4 pb-16 leading-relaxed md:px-8">
        <div className="max-w-3xl">
          <h1 data-snap="h" className="pt-16 text-4xl font-semibold leading-tight text-[var(--text-strong)]">{c.title}</h1>
          <p data-snap="h" className="mt-8 text-[var(--text-muted)]">{c.intro(game)}</p>
          <p data-snap="h" className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
            <a href="/editor" data-snap="w" className={PRIMARY}>{c.open}</a>
            <span className="text-sm text-[var(--text-faint)]">{c.free}</span>
          </p>

          <Section id="sizes" title={c.sizes.title}>
            <p>{c.sizes.unit}</p>
            <ul className="list-disc space-y-1 pl-6">
              <li>{c.sizes.main(f)}</li>
              <li>{c.sizes.second(f, money)}</li>
            </ul>
          </Section>

          <Section id="expansions" title={c.expansions.title}>
            <p>{c.expansions.text(f, money)}</p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <caption className="mb-1 text-left font-semibold text-[var(--text-strong)]">{c.expansions.caption}</caption>
                <thead>
                  <tr className="text-[var(--text-faint)]">
                    <th scope="col" className={CELL_STYLE}>{c.expansions.tier}</th>
                    <th scope="col" className={CELL_STYLE}>{c.expansions.warehouse}</th>
                    <th scope="col" className={`${CELL_STYLE} text-right`}>{c.expansions.price}</th>
                  </tr>
                </thead>
                <tbody>
                  {f.mainTiers.map((t) => (
                    <tr key={t.tier}>
                      <th scope="row" className={`${CELL_STYLE} font-normal`}>{t.tier}</th>
                      <td className={CELL_STYLE}>{c.expansions.main}</td>
                      <td className={`${CELL_STYLE} text-right font-mono tabular-nums`}>{money(t.price)}</td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className={`${CELL_STYLE} font-normal`}>{f.second.tier}</th>
                    <td className={CELL_STYLE}>{c.expansions.building}</td>
                    <td className={`${CELL_STYLE} text-right font-mono tabular-nums`}>{money(f.second.price)}</td>
                  </tr>
                  {f.secondTiers.map((t) => (
                    <tr key={t.tier}>
                      <th scope="row" className={`${CELL_STYLE} font-normal`}>{t.tier}</th>
                      <td className={CELL_STYLE}>{c.expansions.second}</td>
                      <td className={`${CELL_STYLE} text-right font-mono tabular-nums`}>{money(t.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{c.expansions.untick}</p>
          </Section>

          <Section id="prices" title={c.prices.title}>
            <p>{c.prices.text}</p>
            {(['conveyor', 'router', 'scanner', 'storage'] as const).map((group) => (
              <ObjectTable key={group} caption={c.prices.captions[group]} rows={f.objects[group]} copy={c.prices} money={money} locale={locale} />
            ))}
          </Section>

          <Section id="tips" title={c.tips.title}>
            <ul className="list-disc space-y-2 pl-6">
              {c.tips.items(f).map(([lead, rest]) => (
                <li key={lead}><strong>{lead}</strong> {rest}</li>
              ))}
            </ul>
          </Section>

          <Section id="planner" title={c.planner.title}>
            <p>{c.planner.text}</p>
            <p><a href="/editor" className={LINK}>{c.planner.link}</a></p>
            <p><a href="/sandbox" className={LINK}>{c.planner.sandbox}</a></p>
          </Section>

          <p data-snap="h" className="mt-16 text-xs text-[var(--text-faint)]">{c.disclaimer}</p>
        </div>
      </main>
    </FloorPage>
  );
}
