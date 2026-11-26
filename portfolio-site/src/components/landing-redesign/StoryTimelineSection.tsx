import { TedoraLogo } from "./TedoraLogo";

const STORY_CHAPTERS = [
  {
    step: "01",
    title: "It All Started In High School: Writing Code In Notepad On A Low-Spec PC",
    image: "/highschool.png",
    imageAlt: "High school coding beginnings",
    paragraphs: [
      "I started writing code back in high school. I still remember the exact moment I wrote my first HTML file and saw my name render onto a webpage for the very first time. My PC was strictly performance-limited, so I had to hand-craft HTML, JavaScript, and CSS directly in Notepad. That constraint forced me to understand the fundamentals deeply.",
    ],
  },
  {
    step: "02",
    title: "Mastering Modern JavaScript, React & Landing My First University Client",
    image: "/univertate.png",
    imageAlt: "University client platform engineering",
    badgeImage: "/myprofile1.png",
    paragraphs: [
      "After finishing high school, I dove deep into JavaScript, exploring how modern web technologies like React and TypeScript were transforming application development.",
      "Immediately after joining university, I attended an interview for a real-world web application. Impressed by my technical depth, they hired me to develop their entire web platform—turning my passion into a launchpad for enterprise engineering.",
    ],
  },
  {
    step: "03",
    title: "My Days In The Library: Graphics Programming & Data-Intensive Systems",
    image: "/dev2.png",
    imageAlt: "Graphics programming and data-intensive architecture study",
    paragraphs: [
      "While at university, I spent long hours in the school library immersing myself in graphics programming, systems internals, and Martin Kleppmann's Designing Data-Intensive Applications.",
    ],
  },
  {
    step: "04",
    title: "Partnering With Fovet.co & Scaling Production Client Systems",
    image: "/fovet.png",
    imageAlt: "Partnering with Fovet.co on scalable production systems",
    paragraphs: [
      "I teamed up with high-growth organizations like Fovet.co to engineer scalable backends, automated data pipelines, and responsive client applications that handled real customer transactions and high daily volume.",
    ],
  },
  {
    step: "05",
    title: "Co-Founding Tedora Limited With Benedict Mbuvi",
    image: "/myprofile1.png",
    imageAlt: "Lincoln Paul — Co-Founder & Principal Engineer at Tedora Limited",
    objectTop: true,
    paragraphs: [
      "Together with co-founder Benedict Mbuvi—a research consultant leading Tedora's product marketing and investor & VC outreach—we built Tedora Limited around three pillars: Tech, Research, and Growth. While I lead software architecture and production engineering, Benedict drives research strategy, market positioning, and venture partnerships.",
      "Together, we eliminate the layers of communication breakdown typical of large agencies, delivering enterprise-grade products that are both engineered to scale and positioned for real growth.",
    ],
  },
  {
    step: "06",
    title: "Mentoring Young Engineers & Building Software That Ships in the AI Era",
    image: "/myprofile1.png",
    imageAlt: "Lincoln — Mentoring engineers and building software that ships",
    objectTop: true,
    paragraphs: [
      "Even in the era of AI and automated code generators, building truly resilient software requires human engineering intuition to resolve complex concurrency bugs, design schemas, and harden security. I am dedicated to mentoring young developers to build software that ships and solves real problems.",
    ],
  },
] as const;

export function StoryTimelineSection() {
  return (
    <section className="w-full px-4 sm:px-8 py-12 sm:py-16 bg-[#fdfdfd]">
      <div className="max-w-[1160px] mx-auto relative">
        {/* Vertical center rail on desktop */}
        <div
          className="hidden md:block absolute left-1/2 top-6 bottom-6 w-[2px] -translate-x-1/2 bg-[#e4e8de]"
          aria-hidden="true"
        />

        <div className="space-y-12 sm:space-y-16">
          {STORY_CHAPTERS.map((chapter, index) => {
            const imageFirst = index % 2 === 0;
            const imageBlock = (
              <div className="relative rounded-[22px] overflow-hidden border border-[#ececec] bg-[#f4f5f2] aspect-[1.35/1] shadow-[0_10px_30px_-20px_rgba(20,30,40,0.18)]">
                <img
                  decoding="auto"
                  loading="lazy"
                  src={chapter.image}
                  alt={chapter.imageAlt}
                  className={`w-full h-full object-cover ${"objectTop" in chapter && chapter.objectTop ? "object-top" : "object-center"}`}
                />
                {"badgeImage" in chapter && chapter.badgeImage && (
                  <div className="absolute bottom-3 right-3 w-14 h-14 rounded-full overflow-hidden border-2 border-white shadow-md bg-[#0b0b0f]">
                    <img
                      src={chapter.badgeImage}
                      alt="Lincoln — Early Coding Journey"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}
              </div>
            );

            const copyBlock = (
              <div className="rounded-[22px] bg-[#fafafa] border border-[#ececec] p-6 sm:p-8 flex flex-col justify-center gap-3.5">
                <span className="font-mono-editorial text-[11px] font-medium uppercase tracking-[0.08em] text-[#627e4a]">
                  Chapter {chapter.step}
                </span>
                <h2 className="font-serif-editorial text-[26px] sm:text-[30px] leading-[1.12] font-[450] text-[#111111] m-0">
                  {chapter.title}
                </h2>
                <div className="space-y-3">
                  {chapter.paragraphs.map((p) => (
                    <p key={p} className="text-[14.5px] leading-[1.65] text-[#454545] m-0">
                      {p}
                    </p>
                  ))}
                </div>
              </div>
            );

            return (
              <div
                key={chapter.step}
                className="relative grid grid-cols-1 md:grid-cols-[1fr_56px_1fr] gap-5 sm:gap-6 items-center"
              >
                <div className={imageFirst ? "order-1" : "order-2 md:order-1"}>
                  {imageFirst ? imageBlock : copyBlock}
                </div>

                {/* Milestone node */}
                <div className="hidden md:flex order-2 items-center justify-center z-10">
                  <div className="p-1 bg-[#fdfdfd] flex items-center justify-center">
                    <TedoraLogo width={34} height={34} color="#121212" />
                  </div>
                </div>

                <div className={imageFirst ? "order-2 md:order-3" : "order-1 md:order-3"}>
                  {imageFirst ? copyBlock : imageBlock}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
