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
    const matches = board.filter((article) =>
      keywords.some((keyword) => `${article.title} ${article.summary}`.toLowerCase().includes(keyword)),
    );
    if (matches.length > 0) {
      items = matches;
      scoped = true;
    }
  }

  const links = items.slice(0, 12).map((article) => ({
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
          {scoped && selected ? ` · ${COUNTRIES[selected].displayName}` : ""}
        </span>
        <Marquee items={links} />
      </div>
    </div>
  );
}
