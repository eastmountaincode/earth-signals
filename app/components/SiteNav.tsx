import Link from "next/link";

const links = [
  ["/earthscope", "EarthScope"],
  ["/orfeus", "ORFEUS"],
  ["/ground-motion", "Ground motion"],
  ["/hydrophone", "Hydrophone"],
  ["/infrasound", "Infrasound"],
  ["/das", "DAS"],
] as const;

export function SiteNav() {
  return (
    <nav className="site-nav" aria-label="Signal sources">
      <Link href="/">earth signals</Link>
      {links.map(([href, label]) => (
        <Link href={href} key={href}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
