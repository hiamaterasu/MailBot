"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/recipients", label: "Recipients" },
  { href: "/campaign", label: "Message Editor" },
  { href: "/results", label: "Results" },
  { href: "/logs", label: "Activity Log" },
  { href: "/settings", label: "SMTP Settings" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="dot" /> MailBot
      </div>
      <nav className="nav">
        {LINKS.map((l) => {
          const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} className={active ? "active" : ""}>
              {l.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
