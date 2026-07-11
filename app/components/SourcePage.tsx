import type { ReactNode } from "react";

interface SourcePageProps {
  children: ReactNode;
  name: string;
  sourceHref: string;
}

export function SourcePage({ children, name, sourceHref }: SourcePageProps) {
  return (
    <main className="source-page">
      <header className="source-header">
        <h1>{name}</h1>
        <a href={sourceHref} rel="noreferrer" target="_blank">
          source
        </a>
      </header>
      {children}
    </main>
  );
}
