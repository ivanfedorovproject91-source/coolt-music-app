"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [["/", "Home"], ["/releases", "Releases"], ["/artists", "Artists"], ["/about", "About"]] as const;

export function BottomNavigation() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink" style={{ paddingBottom: "var(--safe-bottom)" }}>
      <ul className="mx-auto grid max-w-lg grid-cols-4" style={{ height: "var(--nav-h)" }}>
        {ITEMS.map(([href, label]) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={`relative flex h-full items-center justify-center font-display text-[0.9375rem] ${active ? "text-white" : "text-mute"}`}>
                {active && <span className="absolute top-[-1px] h-0.5 w-8 bg-acid" />}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
