import { describe, it, expect } from 'vitest';
import {
  addressInRanges, cleanDescription, cleanTitle, networkOf, parseRange, parseRangeList, pointsOf,
  sortEntries, trendingScore, type GalleryEntry,
} from './gallery';

const entry = (over: Partial<GalleryEntry>): GalleryEntry => ({
  id: 'abcdefghij', linkId: 'AAAAAAAA', title: 't', description: '', warehouse: 'main',
  objects: 1, cost: 1, createdAt: '2026-12-01T00:00:00.000Z', status: 'approved', votes: 0, copies: 0,
  ...over,
});

describe('cleaning what an author writes', () => {
  it('keeps a title as written, on one line', () => {
    expect(cleanTitle('  Tri  <rapide>\nà  deux étages ')).toBe('Tri <rapide> à deux étages');
  });

  it('refuses an empty, overlong or non-string title', () => {
    expect(cleanTitle('   ')).toBeNull();
    expect(cleanTitle('x'.repeat(61))).toBeNull();
    expect(cleanTitle(42)).toBeNull();
  });

  it('keeps paragraphs in a description but not runs of blank lines', () => {
    expect(cleanDescription('a\n\n\n\nb\u0007')).toBe('a\n\nb');
    expect(cleanDescription(undefined)).toBe('');
    expect(cleanDescription('x'.repeat(281))).toBeNull();
  });
});

describe('ranking', () => {
  const now = Date.parse('2026-12-10T00:00:00.000Z');

  it('weighs a copy above a vote', () => {
    expect(pointsOf({ votes: 1, copies: 1 })).toBe(3);
  });

  it('lets a fresh layout outrank an old one with more points when trending', () => {
    const old = entry({ id: 'old0000000', votes: 10, createdAt: '2026-11-01T00:00:00.000Z' });
    const fresh = entry({ id: 'fresh00000', votes: 2, createdAt: '2026-12-09T20:00:00.000Z' });
    expect(trendingScore(fresh, now)).toBeGreaterThan(trendingScore(old, now));
    expect(sortEntries([old, fresh], 'trending', now)[0].id).toBe('fresh00000');
    expect(sortEntries([fresh, old], 'top', now)[0].id).toBe('old0000000');
    expect(sortEntries([old, fresh], 'new', now)[0].id).toBe('fresh00000');
  });
});

describe('address ranges', () => {
  it('matches IPv4 ranges and bare addresses', () => {
    const ranges = parseRangeList('# VPN\n10.0.0.0/8\n\n192.168.1.7 # one host\nnot a range\n');
    expect(ranges).toHaveLength(2);
    expect(addressInRanges('10.20.30.40', ranges)).toBe(true);
    expect(addressInRanges('192.168.1.7', ranges)).toBe(true);
    expect(addressInRanges('192.168.1.8', ranges)).toBe(false);
    expect(addressInRanges('11.0.0.1', ranges)).toBe(false);
  });

  it('matches IPv6 ranges, and IPv4 written as IPv6', () => {
    const ranges = parseRangeList('2001:db8::/32\n203.0.113.0/24');
    expect(addressInRanges('2001:db8:1::5', ranges)).toBe(true);
    expect(addressInRanges('2001:db9::1', ranges)).toBe(false);
    expect(addressInRanges('::ffff:203.0.113.9', ranges)).toBe(true);
  });

  it('refuses malformed ranges and never matches garbage', () => {
    expect(parseRange('300.0.0.0/8')).toBeNull();
    expect(parseRange('10.0.0.0/33')).toBeNull();
    expect(parseRange('1::2::3')).toBeNull();
    expect(addressInRanges('unknown', parseRangeList('0.0.0.0/0'))).toBe(false);
  });
});

describe('the network an address counts for', () => {
  it('is the /64 of an IPv6 address, however it is written', () => {
    const network = networkOf('2001:db8:1:2::1');
    expect(networkOf('2001:0DB8:0001:0002:ffff:0:0:9')).toBe(network);
    expect(networkOf('2001:db8:1:3::1')).not.toBe(network);
  });

  it('is the address itself in IPv4, so votes already counted stay known', () => {
    expect(networkOf('203.0.113.9')).toBe('203.0.113.9');
    expect(networkOf('::ffff:203.0.113.9')).toBe('203.0.113.9');
    // The same address in hexadecimal: every IPv4 visitor would share one /64 otherwise.
    expect(networkOf('::ffff:cb00:7109')).toBe('203.0.113.9');
  });

  it('leaves what is not an address alone', () => {
    expect(networkOf('unknown')).toBe('unknown');
  });
});
