import { describe, expect, it } from 'vitest';
import { structuredData, structuredDataScript } from './structured-data';

type Node = Record<string, unknown>;

function graph(): Node[] {
  return (structuredData() as { '@graph': Node[] })['@graph'];
}

describe('structuredData', () => {
  it('describes the site and the app at the canonical address', () => {
    const [site, app] = graph();
    expect(site['@type']).toBe('WebSite');
    expect(site.url).toBe('https://parcelplanner.app/');
    expect(app['@type']).toBe('WebApplication');
    expect(app.url).toBe('https://parcelplanner.app/editor');
    expect(app.isPartOf).toEqual({ '@id': site['@id'] });
  });

  it('says it is free and names the game it is for', () => {
    const app = graph()[1];
    expect(app.offers).toEqual({ '@type': 'Offer', price: '0', priceCurrency: 'USD' });
    expect(app.about).toMatchObject({ '@type': 'VideoGame', name: 'Parcel Simulator' });
  });

  it('claims no ratings or reviews', () => {
    const text = JSON.stringify(structuredData());
    expect(text).not.toMatch(/"(aggregateRating|review|ratingValue)"/);
  });

  it('cannot close the script element it sits in', () => {
    expect(structuredDataScript()).not.toContain('<');
    expect(JSON.parse(structuredDataScript())).toEqual(structuredData());
  });
});
