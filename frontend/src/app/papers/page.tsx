import type { Metadata } from "next";
import { portfolioPageMetadata } from "@/lib/page-metadata";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { portfolioPublications } from "@/lib/profile";
import PublicationMedia from "@/components/PublicationMedia";

export const metadata: Metadata = {
  ...portfolioPageMetadata(
    "/papers",
    "HCI Publications · Kangbeen Ko",
    "Published HCI papers by Kangbeen Ko, including LEGOLAS (CHI 2025 Extended Abstracts), an LLM-augmented system for learning golf skills.",
  ),
  title: { absolute: "HCI Publications · Kangbeen Ko" },
};

function getAuthorPosition(authors: string): number | null {
  const SELF = "Ko, K.";
  const normalized = authors.replace(/\s*&\s*/g, ", ");
  const selfIdx = normalized.indexOf(SELF);
  if (selfIdx === -1) return null;
  const before = normalized.slice(0, selfIdx);
  const matches = before.match(/[A-Z][*]?\.[*]?,\s+/g) || [];
  return matches.length + 1;
}

function ordinal(n: number): string {
  if (n === 1) return "1st";
  if (n === 2) return "2nd";
  if (n === 3) return "3rd";
  return `${n}th`;
}

function AuthorList({ authors }: { authors: string }) {
  const SELF = "Ko, K.";
  const parts = authors.split(SELF);
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && (
            <strong style={{ color: "var(--dark)" }}>{SELF}</strong>
          )}
        </span>
      ))}
    </>
  );
}

function PaperSurface({ featured, hasMedia, children }: { featured: boolean; hasMedia: boolean; children: ReactNode }) {
  const layout = hasMedia
    ? "xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] xl:grid-rows-[auto_1fr] xl:gap-x-8"
    : "";
  if (featured) {
    return (
      <Card as="article" className="portfolio-publication-card">
        <CardContent className={layout}>{children}</CardContent>
      </Card>
    );
  }
  return (
    <article className="min-w-0 rounded-xl p-4 md:p-6 border" style={{ borderColor: "var(--border)" }}>
      {children}
    </article>
  );
}

export default function PapersPage() {
  const total = portfolioPublications.length;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 py-8 md:px-8 md:py-12 xl:px-12 xl:py-16 animate-fade-up">
      {/* Page Header */}
      <header className="mb-8 md:mb-10">
        <p
          className="text-base font-mono tracking-widest uppercase mb-3"
          style={{ color: "var(--warm)" }}
        >
          Research
        </p>
        <div className="flex items-baseline gap-3 mb-3">
          <h1
            className="font-sans font-bold text-4xl md:text-[50px]"
            style={{ color: "var(--dark)" }}
          >
            Publications
          </h1>
          <Badge count={total} tone="info" aria-label={`${total} published papers`} />
        </div>
        <p className="text-base" style={{ color: "var(--mid)" }}>
          Published papers and conference proceedings.
        </p>
      </header>

      {/* Publication List */}
      <div className="space-y-6">
        {portfolioPublications.map((pub, i) => {
          const isHighlight = pub.highlight === true;
          const authorPos = getAuthorPosition(pub.authors);
          const hasMedia = isHighlight && Boolean(
            pub.thumbnail && pub.thumbnailWidth && pub.thumbnailHeight && pub.thumbnailAlt
          );

          return (
            <PaperSurface key={i} featured={isHighlight} hasMedia={hasMedia}>
              <div className="min-w-0 xl:col-start-1 xl:row-start-1">
                {/* Top row: year + featured badge */}
                <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                  <span
                    className="text-xs font-mono"
                    style={{ color: "var(--warm)" }}
                  >
                    {pub.time}
                  </span>
                  <div className="flex items-center gap-2">
                    {isHighlight && <Badge tone="info" size="md">Featured</Badge>}
                    {authorPos !== null && authorPos <= 2 && (
                      <Badge size="md">{ordinal(authorPos)} Author</Badge>
                    )}
                  </div>
                </div>

                {/* Title */}
                <h2
                  className="font-sans font-semibold text-base md:text-lg leading-snug mb-2"
                  style={{ color: "var(--dark)" }}
                >
                  {pub.title}
                </h2>

                {/* Authors */}
                <p className="text-base mb-1" style={{ color: "var(--mid)" }}>
                  <AuthorList authors={pub.authors} />
                </p>

                {/* Journal */}
                <p
                  className="text-base italic mb-4"
                  style={{ color: "var(--mid)" }}
                >
                  {pub.journal}
                </p>

              </div>

              {isHighlight && pub.thumbnail &&
                pub.thumbnailWidth &&
                pub.thumbnailHeight &&
                pub.thumbnailAlt && (
                  <div className="min-w-0 xl:col-start-2 xl:row-start-1 xl:row-span-2">
                  <PublicationMedia
                    src={pub.thumbnail}
                    width={pub.thumbnailWidth}
                    height={pub.thumbnailHeight}
                    alt={pub.thumbnailAlt}
                    title={pub.title}
                    poster={pub.thumbnailPoster}
                  />
                  </div>
                )}

              <div className="min-w-0 xl:col-start-1 xl:row-start-2">
                {/* Summary (collapsible) */}
                {pub.summary && (
                  <details className="mb-4 group">
                    <summary
                      className="text-base font-medium cursor-pointer select-none list-none flex items-center gap-1.5 w-fit"
                      style={{ color: "var(--accent)" }}
                    >
                      <svg
                        className="transition-transform group-open:rotate-90"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M9 18l6-6-6-6" />
                      </svg>
                      Summary
                    </summary>
                    <p
                      className="mt-3 text-base leading-relaxed pl-5 border-l-2"
                      style={{
                        color: "var(--mid)",
                        borderColor: "var(--border)",
                      }}
                    >
                      {pub.summary}
                    </p>
                  </details>
                )}

                {/* Read Paper button */}
                {pub.link && (
                  <a
                    href={pub.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-ghost text-xs"
                  >
                    Read Paper
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M7 17L17 7M17 7H7M17 7v10" />
                    </svg>
                  </a>
                )}
              </div>
            </PaperSurface>
          );
        })}
      </div>
    </div>
  );
}
