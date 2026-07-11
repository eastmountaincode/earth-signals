import Link from "next/link";

const sources = [
  { href: "/earthscope", name: "EarthScope", detail: "CO.BIRD · 100 Hz" },
  { href: "/orfeus", name: "ORFEUS", detail: "NL.HGN · 100 Hz" },
  { href: "/ground-motion", name: "Ground motion", detail: "IU.ANMO · 100 Hz" },
  { href: "/hydrophone", name: "Hydrophone", detail: "MBARI · audio" },
  { href: "/infrasound", name: "Infrasound", detail: "endpoint needed" },
  { href: "/das", name: "DAS", detail: "endpoint needed" },
] as const;

export default function Home() {
  return (
    <main className="index-page">
      <h1>Live geophysical signals</h1>
      <div className="source-index">
        {sources.map((source) => (
          <Link href={source.href} key={source.href}>
            <span>{source.name}</span>
            <span>{source.detail}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
