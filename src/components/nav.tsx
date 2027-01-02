"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const LINKS: { href: string; label: string; icon: IconName; also?: string; desktopOnly?: boolean }[] = [
  { href: "/", label: "Accueil", icon: "home", also: "/a-classer" },
  { href: "/demandes", label: "Demandes", icon: "message" },
  { href: "/immeubles", label: "Immeubles", icon: "building" },
  { href: "/locataires", label: "Locataires", icon: "users" },
  { href: "/recus", label: "Reçus", icon: "receipt" },
  // Sur téléphone, six onglets seraient trop étroits : le lien est sur l'accueil.
  { href: "/compte", label: "Compte", icon: "user", desktopOnly: true },
];

/** Menu en bas de l'écran sur téléphone, à gauche sur ordinateur. */
export function Nav() {
  const pathname = usePathname();
  const within = (path?: string) =>
    path !== undefined && (path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`));

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 gap-0.5 border-t border-line bg-white px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:sticky md:inset-x-auto md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-4"
    >
      <p className="hidden px-3 py-2 text-xl font-extrabold text-primary md:block">AppLocataire</p>
      {LINKS.map(({ href, label, icon, also, desktopOnly }) => {
        const current = within(href) || within(also);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`${desktopOnly ? "hidden md:flex" : "flex"} min-h-13 flex-col items-center justify-center gap-0.5 rounded-lg text-[13px] font-semibold max-[359px]:text-[11px] md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base ${current ? "bg-primary-soft text-primary" : "text-muted hover:bg-primary-soft"}`}
          >
            <Icon name={icon} className="size-6" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
