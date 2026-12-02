import { describe, expect, it } from 'vitest';

import { extractArticleImage, extractOgImage } from '../../apps/web/src/lib/news-feeds';

describe('headline image extraction', () => {
  it('reads media:content, media:thumbnail and image enclosures', () => {
    expect(extractArticleImage('<item><media:content medium="image" url="https://cdn.example/a.jpg" width="960"></media:content></item>'))
      .toBe('https://cdn.example/a.jpg');
    expect(extractArticleImage('<item><media:thumbnail url="https://cdn.example/t.jpg"></media:thumbnail></item>'))
      .toBe('https://cdn.example/t.jpg');
    expect(extractArticleImage('<item><enclosure url="https://cdn.example/e.jpg" type="image/jpeg"></enclosure></item>'))
      .toBe('https://cdn.example/e.jpg');
  });

  it('falls back to a bare image element and to an img inside the description', () => {
    expect(extractArticleImage('<item><image>https://cdn.example/bare.png</image></item>'))
      .toBe('https://cdn.example/bare.png');
    expect(extractArticleImage('<item><description>&lt;img src="https://cdn.example/desc.webp"&gt; text&lt;/description></item>'))
      .toBe('https://cdn.example/desc.webp');
    expect(extractArticleImage('<item><content:encoded>&lt;img src="https://cdn.example/full.jpg"&gt;</content:encoded></item>'))
      .toBe('https://cdn.example/full.jpg');
  });

  it('skips non-image enclosures and non-http payloads', () => {
    expect(extractArticleImage('<item><enclosure url="https://cdn.example/audio.mp3" type="audio/mpeg"></enclosure></item>'))
      .toBeUndefined();
    expect(extractArticleImage('<item><media:content url="data:image/png;base64,AAAA"></media:content></item>'))
      .toBeUndefined();
    expect(extractArticleImage('<item><title>No imagery</title></item>')).toBeUndefined();
  });
});

describe('open graph image extraction', () => {
  it('reads og:image and twitter:image meta tags in any attribute order', () => {
    expect(extractOgImage('<meta property="og:image" content="https://cdn.example/og.jpg">'))
      .toBe('https://cdn.example/og.jpg');
    expect(extractOgImage('<meta content="https://cdn.example/tw.jpg" name="twitter:image">'))
      .toBe('https://cdn.example/tw.jpg');
  });

  it('ignores og:image size variants and upgrades Google thumbnails', () => {
    expect(extractOgImage('<meta property="og:image:width" content="300">')).toBeUndefined();
    expect(extractOgImage('<meta property="og:image" content="https://lh3.googleusercontent.com/abc=s0-w300">'))
      .toBe('https://lh3.googleusercontent.com/abc=s0');
  });
});
