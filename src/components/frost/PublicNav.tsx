import Link from "next/link";
import { FxBrand } from "./FxBrand";

type NavLink = { href: string; label: string };

const DEFAULT_LINKS: NavLink[] = [
  { href: "/community", label: "Community" },
  { href: "/class/join", label: "Join a class" },
  { href: "/student", label: "Student" },
];

/** Floating glass navigation shared by the public pages. */
export function PublicNav({ current, leading = [] }: { current?: string; leading?: NavLink[] }) {
  const links = [...leading, ...DEFAULT_LINKS];
  return (
    <nav className="fx-nav" aria-label="Main">
      <FxBrand />
      <div className="fx-nav-links">
        {links.map((link) => (
          <Link key={link.href} href={link.href} aria-current={current === link.href ? "page" : undefined}>{link.label}</Link>
        ))}
        <Link className="fx-btn fx-btn-dark fx-btn-sm" href="/dashboard">Teacher<span className="fx-nav-full"> dashboard</span></Link>
      </div>
    </nav>
  );
}
