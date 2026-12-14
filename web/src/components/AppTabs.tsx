"use client";

import { usePathname } from "next/navigation";

const TABS = [
  { href: "/app", label: "Games", on: (path: string) => path === "/app" || path.startsWith("/app/games") },
  { href: "/app/clips", label: "Clips", on: (path: string) => path.startsWith("/app/clips") },
  { href: "/app/post", label: "Post", on: (path: string) => path.startsWith("/app/post") },
  { href: "/app/profile", label: "Profile", on: (path: string) => path.startsWith("/app/profile") || path.startsWith("/app/players") || path.startsWith("/app/socials") || path.startsWith("/app/family") || path.startsWith("/app/help") },
];

export function AppTabs() {
  const path = usePathname();
  return (
    <nav className="tabbar">
      {TABS.map((tab) => (
        <a key={tab.href} href={tab.href} className={tab.on(path) ? "active" : ""}>{tab.label}</a>
      ))}
    </nav>
  );
}
