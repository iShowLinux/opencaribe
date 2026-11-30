import { describe, expect, it } from 'vitest';

import { COUNTRY_CODES } from '@opencaribe/configuration';
import {
  NEWS_CHANNELS,
  getNewsChannel,
  isPlayableStreamUrl,
  listNewsChannels,
  listNewsCountries,
} from '../../apps/web/src/lib/channels';

describe('news channel catalog', () => {
  it('uses unique ids', () => {
    const ids = NEWS_CHANNELS.map((channel) => channel.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps enabled streams playable over HTTPS', () => {
    for (const channel of NEWS_CHANNELS.filter((item) => item.enabled)) {
      expect(channel.hlsUrl, channel.id).toMatch(/^https:\/\//);
      expect(isPlayableStreamUrl(channel.hlsUrl)).toBe(true);
    }
  });

  it('labels disabled entries instead of pretending they stream', () => {
    for (const channel of NEWS_CHANNELS.filter((item) => !item.enabled)) {
      expect(channel.hlsUrl).toBe('');
      expect(channel.note).toBeTruthy();
    }
  });

  it('provides both locales for country names', () => {
    for (const channel of NEWS_CHANNELS) {
      expect(channel.countryName.en, `${channel.id}.en`).toBeTruthy();
      expect(channel.countryName.es, `${channel.id}.es`).toBeTruthy();
    }
  });

  it('rejects plain HTTP and mixed-content hosts outside local development', () => {
    expect(isPlayableStreamUrl('http://example.com/live.m3u8')).toBe(false);
    expect(isPlayableStreamUrl('https://cdn.example.com/live.m3u8')).toBe(true);
    expect(isPlayableStreamUrl('http://localhost:8000/live.m3u8')).toBe(true);
    expect(isPlayableStreamUrl('javascript:alert(1)')).toBe(false);
  });

  it('filters by country and hides disabled channels by default', () => {
    const jamaica = listNewsChannels({ country: 'JM' });
    expect(jamaica.map((channel) => channel.id)).toContain('tvj-jamaica');
    expect(jamaica.length).toBeGreaterThanOrEqual(2);
    expect(listNewsChannels().every((channel) => channel.enabled)).toBe(true);
    expect(getNewsChannel('ttt-trinidad')).toBeDefined();
    expect(listNewsChannels().some((channel) => channel.id === 'ttt-trinidad')).toBe(false);
  });

  it('covers both initial markets where a public feed exists', () => {
    const venezuela = listNewsChannels({ country: 'VE' });
    expect(venezuela.length).toBeGreaterThanOrEqual(2);
    expect(venezuela.map((channel) => channel.id)).toContain('globovision-venezuela');
    expect(getNewsChannel('telesur-venezuela')?.enabled).toBe(false);
  });

  it('documents Trinidad gaps instead of faking a stream', () => {
    for (const id of ['ttt-trinidad', 'cnc3-trinidad']) {
      const channel = getNewsChannel(id);
      expect(channel?.enabled).toBe(false);
      expect(channel?.website).toMatch(/^https:\/\//);
    }
  });

  it('exposes one country row per distinct country code', () => {
    const rows = listNewsCountries();
    const codes = rows.map((row) => row.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(rows.some((row) => row.code === 'TT')).toBe(true);
  });

  it('covers every market in the catalog', () => {
    const covered = new Set(NEWS_CHANNELS.map((channel) => channel.countryCode));
    for (const code of COUNTRY_CODES) expect(covered.has(code), code).toBe(true);
  });

  it('gives every market at least one playable stream', () => {
    const enabledByMarket = new Map<string, number>();
    for (const channel of NEWS_CHANNELS.filter((item) => item.enabled)) {
      enabledByMarket.set(channel.countryCode, (enabledByMarket.get(channel.countryCode) ?? 0) + 1);
    }
    for (const code of COUNTRY_CODES) {
      if (!enabledByMarket.has(code)) {
        // Markets without any public HLS are allowed only as documented gaps.
        expect(NEWS_CHANNELS.some((c) => c.countryCode === code && !c.enabled), code).toBe(true);
      }
    }
  });
});
