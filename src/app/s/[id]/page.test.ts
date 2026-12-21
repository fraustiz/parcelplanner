import { describe, it, expect, vi } from 'vitest';
import type { Plan } from '@/core/types';
import config from '../../../../next.config';
import { generateMetadata } from './page';

// One belt: enough for the page to describe a real plan, as the links from the
// home page and the gallery do.
const plan: Plan = {
  gameVersion: 'test',
  warehouse: 'main',
  placements: [{
    id: 'a', objectId: 'BP_ConveyorBelt_Straight_Tier1', warehouse: 'main',
    floor: 0, cell: { x: 0, y: 0 }, rotation: 0, tier: 1,
  }],
};

vi.mock('@/server/plan-summary', async (original) => ({
  ...(await original<typeof import('@/server/plan-summary')>()),
  planForShortLink: async (id: string) => (id === 'abcdefgh' ? plan : null),
}));

const metadataFor = (id: string) => generateMetadata({ params: Promise.resolve({ id }) });

describe('a shared plan page', () => {
  it('stays out of search results', async () => {
    // Google indexed some despite their canonical: their metadata streams into
    // <body> for Googlebot, so the noindex is a response header.
    const groups = await config.headers!();
    const shared = groups.find((group) => group.source === '/s/:path*');

    expect(shared?.headers).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex' });
  });

  it('names no canonical page, not even the layout\'s home page', async () => {
    // A canonical beside the noindex could pass the noindex on to that page.
    expect((await metadataFor('not-an-id')).alternates).toEqual({ canonical: null });

    const shared = await metadataFor('abcdefgh');
    expect(shared.alternates).toEqual({ canonical: null });
    // The link preview still describes the plan.
    expect(shared.openGraph?.url).toBe('/s/abcdefgh');
  });
});
