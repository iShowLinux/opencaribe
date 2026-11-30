import { cookies } from "next/headers";
import { COUNTRIES, toCountryCode, type CountryCode } from "@opencaribe/configuration";
import { getHeadlineBoard } from "@/lib/headlines";
import { getT } from "@/lib/t";
import { Marquee } from "@/components/Marquee";

function countryKeywords(code: CountryCode): string[] {
  const name = COUNTRIES[code].displayName.toLowerCase();
  const words = name
    .split(/[^a-z]+/)
    .filter((word) => word.length > 3 && !["and", "the", "isle", "islands"].includes(word));
  return [...new Set([code.toLowerCase(), name, ...words])];
}

const COUNTRY_WORDS: Record<string, string[]> = {
  TT: ["trinidad", "tobago", "port of spain"], VE: ["venezuela", "caracas"], JM: ["jamaica", "kingston"],
  BB: ["barbados", "bridgetown"], DO: ["dominican", "santo domingo"], GY: ["guyana", "georgetown"],
  HT: ["haiti", "port-au-prince"], PR: ["puerto rico", "san juan"], CU: ["cuba", "havana"],
  BZ: ["belize", "belize city"], AG: ["antigua", "barbuda"], LC: ["saint lucia", "castries"],
  GD: ["grenada", "st. george"], DM: ["dominica", "roseau"], VC: ["saint vincent", "kingstown"],
  KN: ["kitts", "nevis", "basseterre"], SR: ["suriname", "paramaribo"], BS: ["bahamas", "nassau"],
  AW: ["aruba", "oranjestad"], CW: ["curaçao", "curacao", "willemstad"], VI: ["virgin islands", "charlotte amalie"],
  VG: ["tortola", "road town"], KY: ["cayman", "george town"], TC: ["turks", "caicos"],
  MS: ["montserrat"], AI: ["anguilla"], SX: ["sint maarten", "philipsburg"], MQ: ["martinique", "fort-de-france"],
  GP: ["guadeloupe", "pointe-à-pitre"], GF: ["french guiana", "cayenne"], BQ: ["bonaire", "kralendijk"],
  CO: ["colombia", "bogotá", "medellín"], PA: ["panama", "panamá", "ciudad de panamá"],
};

function detectCountry(article: { title: string; summary: string; country?: string }): string | undefined {
  if (article.country) return article.country;
  const haystack = `${article.title} ${article.summary}`.toLowerCase();
  for (const [code, words] of Object.entries(COUNTRY_WORDS)) {
    if (words.some((word) => haystack.includes(word))) return code;
  }
  return undefined;
}

/** Round-robin across countries so the ticker never stacks one market. */
function interleaveByCountry<T extends { title: string; summary: string; url: string }>(articles: T[]): T[] {
  const buckets = new Map<string, typeof articles>();
  for (const article of articles) {
    const code = detectCountry(article) ?? "other";
    const bucket = buckets.get(code) ?? [];
    bucket.push(article);
    buckets.set(code, bucket);
  }
  const ordered = [...buckets.values()].sort((a, b) => b.length - a.length);
  const result: T[] = [];
  let added = true;
  while (added) {
    added = false;
    for (const bucket of ordered) {
      const next = bucket.shift();
      if (next) {
        result.push(next);
        added = true;
      }
    }
  }
  return result;
}

/**
 * Headline marquee under the header. Filters to the market remembered in the
 * `oc_country` cookie (set when the visitor picks a location); with no market
 * selected it shows all Caribbean current events.
 */
export async function HeadlineTicker() {
  const t = await getT();
  const board = await getHeadlineBoard();

  let selected: CountryCode | undefined;
  try {
    const store = await cookies();
    selected = toCountryCode(store.get("oc_country")?.value ?? "");
  } catch {
    /* cookies unavailable */
  }

  let items = board;
  let scoped = false;
  if (selected) {
    const keywords = countryKeywords(selected);
    const matches = board.filter(
      (article) =>
        article.country === selected ||
        keywords.some((keyword) => `${article.title} ${article.summary}`.toLowerCase().includes(keyword)),
    );
    if (matches.length > 0) {
      items = matches;
      scoped = true;
    }
  }

  const ordered = scoped ? items : interleaveByCountry(items);
  const links = ordered.slice(0, 15).map((article) => ({
    id: article.url,
    title: article.title,
    outlet: article.outlet,
    url: article.url,
  }));

  if (links.length === 0) return null;

  return (
    <div className="border-b border-slate-200 bg-navy-950 text-navy-50 dark:border-slate-800">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <span className="flex shrink-0 items-center gap-2 text-[11px] font-black uppercase tracking-widest text-teal-300">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
          {t("ticker.label")}
          {scoped && selected ? ` · ${COUNTRIES[selected].displayName}` : ` · ${t("ticker.region")}`}
        </span>
        <Marquee items={links} />
      </div>
    </div>
  );
}
