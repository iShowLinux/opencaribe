"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { COUNTRY_CODES } from "@opencaribe/configuration";

const pattern = new RegExp(`^/(?:${COUNTRY_CODES.join("|")})(?:/|$)`, "i");

/** Remembers the last market visited so root-level links and the headline ticker follow it. */
export function CountryMemory() {
  const pathname = usePathname();

  useEffect(() => {
    try {
      const match = pathname.match(pattern);
      const code = match?.[0]?.split("/")[1]?.toLowerCase();
      if (code && COUNTRY_CODES.includes(code as (typeof COUNTRY_CODES)[number])) {
        document.cookie = `oc_country=${code};path=/;max-age=31536000;samesite=lax`;
      }
    } catch {
      /* ignore */
    }
  }, [pathname]);

  return null;
}
