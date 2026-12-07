import type { Metadata } from "next";
import { portfolioPageMetadata } from "@/lib/page-metadata";
import { profile, portfolioPublications, siteConfig } from "@/lib/profile";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  ...portfolioPageMetadata(
    "/",
    "Kangbeen Ko (고강빈) | Human–AI Interaction, GIST",
    "Kangbeen Ko (고강빈) is a Ph.D. student at GIST’s HCIS Lab researching human–AI interaction, human agency, and human augmentation.",
  ),
  title: { absolute: "Kangbeen Ko (고강빈) | Human–AI Interaction, GIST" },
};


const profileStructuredData = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: new URL("/", siteConfig.baseUrl).href,
  mainEntity: {
    "@type": "Person",
    "@id": new URL("/#kangbeen-ko", siteConfig.baseUrl).href,
    name: siteConfig.name,
    alternateName: "고강빈",
    url: new URL("/", siteConfig.baseUrl).href,
    affiliation: {
      "@type": "CollegeOrUniversity",
      name: "Gwangju Institute of Science and Technology",
      alternateName: "GIST",
      url: "https://www.gist.ac.kr/",
    },
    sameAs: [siteConfig.links.scholar, siteConfig.links.linkedin, siteConfig.links.github],
  },
};

function IconEmail() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  );
}

function IconGitHub() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function IconLinkedIn() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

function IconScholar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3zM5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z" />
    </svg>
  );
}

function IconInstagram() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export default function HomePage() {
  const recentPublications = portfolioPublications.slice(0, 3);

  return (
    <div className="px-4 py-8 md:px-12 md:py-12 w-full">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(profileStructuredData).replace(/</g, "\\u003c"),
        }}
      />
      {/* Welcome section */}
      <section className="flex flex-col-reverse md:flex-row md:items-start md:justify-between gap-6 md:gap-10 mb-12">
        <div className="flex-1 min-w-0">
          <h1
            className="font-sans font-bold leading-tight mb-3 text-4xl md:text-[50px]"
            style={{ color: "var(--dark)" }}
          >
            Welcome! I&apos;m{" "}
            <span style={{ color: "var(--name)" }}>Kangbeen Ko</span>
          </h1>

          <p className="text-base mb-6" style={{ color: "var(--mid)" }}>
            {siteConfig.title}
          </p>

          <p
            className="text-base leading-relaxed mb-4"
            style={{ color: "var(--dark)" }}
          >
            I&apos;m an <strong>{siteConfig.identity.research}</strong> and{" "}
            <strong>{siteConfig.identity.practice}</strong>. {siteConfig.bio}
          </p>

          <p
            className="text-base leading-relaxed mb-8"
            style={{ color: "var(--dark)" }}
          >
            {siteConfig.bio2
              .split(/(extend human capabilities|preserving people’s agency)/)
              .map((text, index) =>
                index % 2 === 1 ? (
                  <strong key={index}>
                    {text}
                  </strong>
                ) : text
              )}
          </p>

          {/* Social icons */}
          <div
            className="flex items-center gap-4"
            style={{ color: "var(--mid)" }}
          >
            <a
              href={`mailto:${siteConfig.email}`}
              className="transition-opacity hover:opacity-60"
              title="Email"
            >
              <IconEmail />
            </a>
            <a
              href={siteConfig.links.github}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-opacity hover:opacity-60"
              title="GitHub"
            >
              <IconGitHub />
            </a>
            <a
              href={siteConfig.links.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-opacity hover:opacity-60"
              title="LinkedIn"
            >
              <IconLinkedIn />
            </a>
            <a
              href={siteConfig.links.scholar}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-opacity hover:opacity-60"
              title="Google Scholar"
            >
              <IconScholar />
            </a>
            {siteConfig.links.instagram && (
              <a
                href={siteConfig.links.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-opacity hover:opacity-60"
                title="Instagram"
              >
                <IconInstagram />
              </a>
            )}
          </div>
        </div>

        {/* Profile photo */}
        <div className="shrink-0 rounded-full overflow-hidden w-24 h-24 md:w-[220px] md:h-[220px]">
          <Image
            src="/images/profile/avatar.png"
            alt="Kangbeen Ko"
            width={220}
            height={220}
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Divider */}
      <hr
        className="section-divider"
        style={{ marginTop: 0, marginBottom: "2.5rem" }}
      />

      {/* Research Areas */}
      <section className="mb-10">
        <h2
          className="font-sans font-bold text-2xl mb-6"
          style={{ color: "var(--dark)" }}
        >
          Research Areas
        </h2>
        <div className="space-y-3">
          {siteConfig.researchAreas.map((area) => (
            <Card as="article" key={area.title} className="portfolio-area-card">
              <CardHeader title={area.title} className="[&_.ui-crd__title]:text-base [&_.ui-crd__title]:font-semibold" />
              <CardContent className="flex flex-wrap gap-1.5">
                {area.keywords.map((kw) => (
                  <Badge key={kw} size="md" title={kw}>{kw}</Badge>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Divider */}
      <hr className="section-divider" style={{ marginBottom: "2.5rem" }} />

      {/* Recent Publications */}
      <section className="mb-12">
        <h2
          className="font-sans font-bold text-2xl mb-6"
          style={{ color: "var(--dark)" }}
        >
          Recent Publications
        </h2>
        <div className="space-y-6">
          {recentPublications.map((pub) => (
            <div key={pub.title}>
              {pub.link ? (
                <a
                  href={pub.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block"
                >
                  <h3
                    className="font-sans font-semibold text-base leading-snug mb-1 break-words group-hover:opacity-70 transition-opacity"
                    style={{ color: "var(--dark)" }}
                  >
                    {pub.title}
                  </h3>
                </a>
              ) : (
                <h3
                  className="font-sans font-semibold text-base leading-snug mb-1 break-words"
                  style={{ color: "var(--dark)" }}
                >
                  {pub.title}
                </h3>
              )}
              <p className="text-base" style={{ color: "var(--mid)" }}>
                {pub.journal} &bull; {pub.time}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
