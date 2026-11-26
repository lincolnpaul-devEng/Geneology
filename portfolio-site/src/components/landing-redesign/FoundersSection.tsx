import { Link } from "react-router-dom";
import { ArrowUpRight, User } from "lucide-react";

interface FounderProfile {
  name: string;
  monogram: string;
  role: string;
  pillar: string;
  bio: string;
  tags: string[];
  hasPhoto: boolean;
}

const FOUNDERS: FounderProfile[] = [
  {
    name: "Lincoln Paul",
    monogram: "LP",
    role: "Co-Founder · Principal Software Engineer",
    pillar: "Tech",
    bio: "I lead software architecture, distributed backend engineering, and end-to-end production delivery at Tedora Limited. I focus on high-concurrency web and mobile platforms, data-intensive PostgreSQL cores, and resilient systems shipped without agency bloat.",
    tags: ["System Architecture", "Web & Mobile Platforms", "FinTech & AI Systems"],
    hasPhoto: true,
  },
  {
    name: "Benedict Mbuvi",
    monogram: "BM",
    role: "Co-Founder · Research Consultant & Product Growth",
    pillar: "Research & Growth",
    bio: "Research consultant guiding technical research, market validation, and product positioning at Tedora Limited. Leads product marketing and strategic outreach to investors, venture capital firms, and institutional partners.",
    tags: ["Research Consulting", "Product Marketing", "Investor & VC Outreach"],
    hasPhoto: false,
  },
];

export interface FoundersSectionProps {
  variant?: "home" | "story";
}

export function FoundersSection({ variant = "home" }: FoundersSectionProps) {
  return (
    <section
      id="founders"
      className={`w-full px-4 sm:px-8 bg-[#fdfdfd] ${
        variant === "home" ? "py-14 sm:py-20" : "pt-10 pb-4 sm:pt-12 sm:pb-6"
      }`}
    >
      <div className="max-w-[1200px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div className="max-w-[700px]">
            <span className="font-mono-editorial text-[11px] font-medium uppercase tracking-[0.12em] text-[#627e4a]">
              Founding Leadership
            </span>
            <h2 className="font-serif-editorial mt-2.5 text-[32px] sm:text-[44px] leading-[1.08] font-[450] text-[#111111] m-0">
              Founded by Lincoln Paul &amp; Benedict Mbuvi
            </h2>
            <p className="mt-3 text-[15px] sm:text-[16.5px] leading-[1.6] text-[#454545] m-0">
              Tedora Limited unites principal software engineering with research consulting and investor-focused product growth — bringing Tech, Research, and Growth together under founder-led ownership.
            </p>
          </div>

          {variant === "home" && (
            <Link
              to="/story"
              className="inline-flex items-center min-h-[40px] py-1.5 gap-1.5 text-[13.5px] font-medium text-[#1b1b1b] hover:text-[#4d6b28] no-underline shrink-0 transition-colors"
            >
              <span>Read our founding story</span>
              <ArrowUpRight size={15} />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7">
          {FOUNDERS.map((founder) => (
            <article
              key={founder.name}
              className="rounded-[24px] bg-[#fafafa] border border-[#e6e8e2] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_12px_36px_-26px_rgba(20,30,40,0.14)]"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    {founder.hasPhoto ? (
                      <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[#e2e5dc] bg-white shadow-xs shrink-0">
                        <img
                          src="/myprofile1.png"
                          alt={`${founder.name} — ${founder.role}`}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    ) : (
                      <div
                        className="w-16 h-16 rounded-2xl border border-[#dce4d0] bg-gradient-to-br from-[#f4f7ef] via-[#eef3e6] to-[#e4ecda] flex items-center justify-center shadow-xs shrink-0"
                        aria-label={`${founder.name} placeholder avatar`}
                      >
                        <User
                          size={26}
                          strokeWidth={1.75}
                          className="text-[#4d6b28]"
                          aria-hidden="true"
                        />
                      </div>
                    )}

                    <div className="min-w-0">
                      <span className="font-mono-editorial inline-block text-[10px] font-semibold uppercase tracking-[0.08em] px-2.5 py-0.5 rounded-full bg-[#eef3e6] text-[#4d6b28] border border-[#dce6cd]">
                        {founder.pillar}
                      </span>
                      <h3 className="font-serif-editorial mt-1.5 text-[26px] sm:text-[28px] leading-[1.1] font-[450] text-[#111111] m-0">
                        {founder.name}
                      </h3>
                      <p className="mt-1 text-[13px] font-medium text-[#5c6454] m-0">
                        {founder.role}
                      </p>
                    </div>
                  </div>

                  {/* Editorial monogram card stamp */}
                  <div
                    aria-hidden="true"
                    className={`w-11 h-11 rounded-xl flex items-center justify-center font-serif-editorial text-[18px] leading-none tracking-[-0.03em] shrink-0 select-none ${
                      founder.hasPhoto
                        ? "border border-[#e6e8e2] bg-white text-[#52574d]"
                        : "border border-[#dce4d0] bg-[#f4f7ef] text-[#4d6b28]"
                    }`}
                  >
                    {founder.monogram}
                  </div>
                </div>

                <p className="mt-5 text-[14.5px] sm:text-[15px] leading-[1.68] text-[#404040] m-0">
                  {founder.bio}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-4 border-t border-[#eaece6]">
                {founder.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-mono-editorial text-[10.5px] font-medium px-2.5 py-1 rounded-full bg-white border border-[#e6e8e2] text-[#3c3c3c]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
