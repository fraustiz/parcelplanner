'use client';

import type { ReactNode } from 'react';
import {
  WORKSHOP_DOOR_SLOT,
  WORKSHOP_MAX_IMPORTS,
  WORKSHOP_MAX_SIZE,
  WORKSHOP_MIN_SIZE,
  WORKSHOP_SIZE_STEP,
} from '@/core/workshop';
import { t, type Locale } from '@/i18n';
import { GAME_URL } from '@/site';
import { useEditor } from '@/store/editor';
import FloorPage, { LINK, PRIMARY } from './FloorPage';

/**
 * The sandbox page: how the game's sandbox custom warehouse works and how to
 * lay one out in the editor's workshop. Every figure comes from
 * src/core/workshop.ts, the rules the editor itself applies; the editor's own
 * labels come from the translations, so the steps name what the reader sees.
 */

interface Rules { min: number; max: number; step: number; slot: number; imports: number }

const RULES: Rules = {
  min: WORKSHOP_MIN_SIZE,
  max: WORKSHOP_MAX_SIZE,
  step: WORKSHOP_SIZE_STEP,
  slot: WORKSHOP_DOOR_SLOT,
  imports: WORKSHOP_MAX_IMPORTS,
};

interface Copy {
  title: string;
  intro: (game: ReactNode) => ReactNode;
  open: string;
  free: string;
  rules: { title: string; items: (r: Rules) => string[] };
  steps: { title: string; items: (r: Rules, label: (key: 'warehouse.workshop' | 'workshop.kind') => string) => string[] };
  why: { title: string; items: [string, string][] };
  share: { title: string; text: string; gallery: string; guide: string };
  disclaimer: string;
}

const COPY: Record<Locale, Copy> = {
  en: {
    title: 'Parcel Simulator sandbox layout planner',
    intro: (game) => (
      <>
        The December 2026 update gave {game} on PC a sandbox mode: no money limit, and a custom warehouse whose size
        and doors you choose. ParcelPlanner&apos;s workshop is that custom warehouse, with the same rules as the game,
        so you can lay out a sandbox build before you place a single belt.
      </>
    ),
    open: 'Plan a sandbox warehouse',
    free: 'Free, no account, runs in the browser.',
    rules: {
      title: 'How the sandbox warehouse works',
      items: (r) => [
        `Its size goes from ${r.min} to ${r.max} cells each way, in steps of ${r.step}. It has one floor.`,
        `Doors only go into the wall slots, one slot every ${r.slot} cells, one door per slot.`,
        `There are three kinds of door: import, export and reject bin. The game allows ${r.imports} import doors at most, express ones included, and any number of exports.`,
        'Exports sort parcels by country, as in the Regional Sorting Centre, and the reject bin takes the parcels a scanner turns away.',
      ],
    },
    steps: {
      title: 'Lay out a sandbox warehouse step by step',
      items: (r, label) => [
        'Open the editor.',
        `Pick “${label('warehouse.workshop')}” in the warehouse list.`,
        `Set the width and length you will pick in game, from ${r.min} to ${r.max}.`,
        `Choose a ${label('workshop.kind').toLowerCase()}, then click a free slot on the wall to put the door there. Click a door again to take it away.`,
        'Place conveyors, scanners, diverters and storage racks between the doors. The planner lists every exit that leads nowhere, so no parcel falls off the end of a belt.',
      ],
    },
    why: {
      title: 'Why plan it when money is unlimited?',
      items: [
        ['Moving a line by hand is slow.', 'In the planner you redraw a whole line in seconds, then build it once.'],
        ['The sandbox is a test bench.', 'Try a sorting module in a small custom warehouse, then copy it into your main or second warehouse, which the planner has too, with their real floor plans and prices.'],
        ['Doors decide the layout.', 'Where the imports and exports go shapes every belt. Placing them on the plan first shows which walls to use before you commit.'],
      ],
    },
    share: {
      title: 'Share your sandbox build',
      text: 'Copy a link to your layout, or publish it in the gallery for other players to copy.',
      gallery: 'See the community gallery',
      guide: 'Sizes and prices of the main and second warehouses',
    },
    disclaimer: 'Community project, not affiliated with the developers of Parcel Simulator. The sandbox rules come from the game\'s files and may change with an update.',
  },
  fr: {
    title: 'Planificateur de plans pour le mode sandbox de Parcel Simulator',
    intro: (game) => (
      <>
        La mise à jour de décembre 2026 a ajouté à {game} sur PC un mode sandbox : pas de limite d&apos;argent, et un
        entrepôt personnalisé dont tu choisis la taille et les portes. L&apos;atelier de ParcelPlanner est cet entrepôt
        personnalisé, avec les mêmes règles que le jeu : tu peux préparer ton plan avant de poser le moindre convoyeur.
      </>
    ),
    open: 'Préparer un entrepôt sandbox',
    free: 'Gratuit, sans compte, dans le navigateur.',
    rules: {
      title: 'Comment marche l\'entrepôt du mode sandbox',
      items: (r) => [
        `Sa taille va de ${r.min} à ${r.max} cases de chaque côté, par pas de ${r.step}. Il a un seul étage.`,
        `Les portes ne vont que dans les emplacements des murs, un toutes les ${r.slot} cases, une porte par emplacement.`,
        `Il y a trois sortes de portes : import, sortie et rebut. Le jeu limite les portes d'import à ${r.imports}, express comprises, et ne limite pas les sorties.`,
        'Les sorties trient les colis par pays, comme dans le Regional Sorting Centre, et le rebut reçoit les colis refusés par un scanner.',
      ],
    },
    steps: {
      title: 'Préparer un entrepôt sandbox, étape par étape',
      items: (r, label) => [
        'Ouvre l\'éditeur.',
        `Choisis « ${label('warehouse.workshop')} » dans la liste des entrepôts.`,
        `Règle la largeur et la longueur que tu choisiras en jeu, de ${r.min} à ${r.max}.`,
        `Choisis un ${label('workshop.kind').toLowerCase()}, puis clique un emplacement libre du mur pour y mettre la porte. Un nouveau clic sur la porte l'enlève.`,
        'Pose les convoyeurs, scanners, déviateurs et étagères entre les portes. Le planificateur liste chaque sortie qui ne mène nulle part, pour qu\'aucun colis ne tombe au bout d\'un convoyeur.',
      ],
    },
    why: {
      title: 'Pourquoi préparer un plan quand l\'argent est illimité ?',
      items: [
        ['Déplacer une ligne à la main prend du temps.', 'Dans le planificateur, tu redessines une ligne entière en quelques secondes, puis tu la construis une seule fois.'],
        ['Le mode sandbox sert de banc d\'essai.', 'Essaie un module de tri dans un petit entrepôt personnalisé, puis recopie-le dans ton entrepôt principal ou ton second entrepôt, que le planificateur a aussi, avec leurs vrais plans et leurs prix.'],
        ['Les portes décident du plan.', 'L\'emplacement des imports et des sorties guide chaque convoyeur. Les placer d\'abord sur le plan montre quels murs utiliser avant de te lancer.'],
      ],
    },
    share: {
      title: 'Partager ton entrepôt sandbox',
      text: 'Copie un lien vers ton plan, ou publie-le dans la galerie pour que d\'autres joueurs puissent le reprendre.',
      gallery: 'Voir la galerie de la communauté',
      guide: 'Tailles et prix de l\'entrepôt principal et du second',
    },
    disclaimer: 'Projet communautaire, sans lien avec les développeurs de Parcel Simulator. Les règles du mode sandbox viennent des fichiers du jeu et peuvent changer avec une mise à jour.',
  },
  de: {
    title: 'Layout-Planer für den Sandbox-Modus von Parcel Simulator',
    intro: (game) => (
      <>
        Das Update vom Dezember 2026 hat {game} auf dem PC einen Sandbox-Modus gebracht: kein Geldlimit und ein eigenes
        Lager, dessen Größe und Tore du wählst. Die Werkstatt von ParcelPlanner ist dieses eigene Lager, mit denselben
        Regeln wie im Spiel, so kannst du deinen Sandbox-Bau planen, bevor du das erste Band setzt.
      </>
    ),
    open: 'Ein Sandbox-Lager planen',
    free: 'Kostenlos, ohne Konto, im Browser.',
    rules: {
      title: 'So funktioniert das Sandbox-Lager',
      items: (r) => [
        `Seine Größe reicht von ${r.min} bis ${r.max} Zellen in jede Richtung, in ${r.step}er-Schritten. Es hat ein Stockwerk.`,
        `Tore passen nur in die Torplätze der Wände, alle ${r.slot} Zellen einer, ein Tor pro Platz.`,
        `Es gibt drei Arten von Toren: Import, Export und Ausschuss. Das Spiel erlaubt höchstens ${r.imports} Importtore, Express mitgezählt, und beliebig viele Exporte.`,
        'Exporte sortieren Pakete nach Land, wie im Regional Sorting Centre, und der Ausschuss nimmt die Pakete, die ein Scanner ablehnt.',
      ],
    },
    steps: {
      title: 'Ein Sandbox-Lager Schritt für Schritt planen',
      items: (r, label) => [
        'Öffne den Editor.',
        `Wähle „${label('warehouse.workshop')}“ in der Lagerliste.`,
        `Stell die Breite und Länge ein, die du im Spiel wählen wirst, von ${r.min} bis ${r.max}.`,
        `Wähle einen ${label('workshop.kind')} und klick dann einen freien Platz an der Wand, um das Tor dort hinzusetzen. Ein weiterer Klick auf das Tor entfernt es.`,
        'Setz Förderbänder, Scanner, Diverter und Regale zwischen die Tore. Der Planer listet jeden Ausgang auf, der nirgendwohin führt, damit kein Paket vom Ende eines Bands fällt.',
      ],
    },
    why: {
      title: 'Warum planen, wenn Geld keine Rolle spielt?',
      items: [
        ['Eine Linie von Hand umzubauen dauert.', 'Im Planer zeichnest du eine ganze Linie in Sekunden neu und baust sie dann einmal.'],
        ['Die Sandbox ist ein Prüfstand.', 'Probiere ein Sortiermodul in einem kleinen eigenen Lager aus und übertrage es dann in dein Haupt- oder zweites Lager, die der Planer auch hat, mit ihren echten Grundrissen und Preisen.'],
        ['Die Tore bestimmen das Layout.', 'Wo Importe und Exporte liegen, prägt jedes Band. Setzt du sie zuerst auf den Plan, siehst du, welche Wände du nutzen solltest, bevor du loslegst.'],
      ],
    },
    share: {
      title: 'Teile deinen Sandbox-Bau',
      text: 'Kopiere einen Link zu deinem Layout oder veröffentliche es in der Galerie, damit andere Spieler es übernehmen können.',
      gallery: 'Zur Galerie der Community',
      guide: 'Größen und Preise des Haupt- und des zweiten Lagers',
    },
    disclaimer: 'Community-Projekt, nicht verbunden mit den Entwicklern von Parcel Simulator. Die Sandbox-Regeln stammen aus den Spieldateien und können sich mit einem Update ändern.',
  },
};

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} data-snap="h" className="mt-16">
      <h2 id={id} className="mb-4 text-2xl font-semibold text-[var(--text-strong)]">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export default function SandboxGuide() {
  const locale = useEditor((s) => s.locale);
  const c = COPY[locale];
  const game = <a href={GAME_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Parcel Simulator</a>;
  const label = (key: 'warehouse.workshop' | 'workshop.kind') => t(locale, key);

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

          <Section id="rules" title={c.rules.title}>
            <ul className="list-disc space-y-1 pl-6">
              {c.rules.items(RULES).map((item) => <li key={item}>{item}</li>)}
            </ul>
          </Section>

          <Section id="steps" title={c.steps.title}>
            <ol className="list-decimal space-y-1 pl-6">
              {c.steps.items(RULES, label).map((item) => <li key={item}>{item}</li>)}
            </ol>
          </Section>

          <Section id="why" title={c.why.title}>
            <ul className="list-disc space-y-2 pl-6">
              {c.why.items.map(([lead, rest]) => <li key={lead}><strong>{lead}</strong> {rest}</li>)}
            </ul>
          </Section>

          <Section id="share" title={c.share.title}>
            <p>{c.share.text}</p>
            <ul className="list-disc space-y-1 pl-6">
              <li><a href="/gallery" className={LINK}>{c.share.gallery}</a></li>
              <li><a href="/guide" className={LINK}>{c.share.guide}</a></li>
            </ul>
          </Section>

          <p data-snap="h" className="mt-16 text-xs text-[var(--text-faint)]">{c.disclaimer}</p>
        </div>
      </main>
    </FloorPage>
  );
}
