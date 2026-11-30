"use client";

import { useEffect, useRef, useState } from "react";

interface Item {
  id: string;
  title: string;
  outlet: string;
  url: string;
}

export function Marquee({ items }: { items: Item[] }) {
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const update = () => {
      const half = track.scrollWidth / 2;
      track.style.setProperty("--marquee-distance", `${half}px`);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // Duplicate items for a seamless loop.
  const loop = [...items, ...items];

  return (
    <div
      className="relative min-w-0 flex-1 overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        ref={trackRef}
        className="marquee-track flex w-max items-center gap-8 whitespace-nowrap text-xs"
        style={{ animationPlayState: paused ? "paused" : "running" }}
      >
        {loop.map((item, index) => (
          <a
            key={`${item.id}-${index}`}
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="text-navy-100 transition-colors hover:text-teal-300"
          >
            <span className="font-semibold text-teal-300">{item.outlet}:</span> {item.title}
          </a>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-navy-950 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-navy-950 to-transparent" />
    </div>
  );
}
