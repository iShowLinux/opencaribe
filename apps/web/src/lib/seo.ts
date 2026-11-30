import type { Metadata } from 'next';

/** Shared per-page metadata builder so titles/descriptions stay consistent. */
export function seo(title: string, description: string): Metadata {
  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { title, description },
  };
}
