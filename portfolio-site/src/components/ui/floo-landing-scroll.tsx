"use client";

import React, { useEffect, useRef, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Bot,
  Code2,
  Cpu,
  Database,
  Layers,
  Loader2,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  Terminal,
} from "lucide-react";
import { Navbar } from "@/components/landing-redesign/Navbar";
import { TedoraLogo } from "@/components/landing-redesign/TedoraLogo";
import { openContactModal } from "@/components/ui/contact-modal";
import { useIntake } from "@/context/IntakeContext";

/**
 * Floo-inspired editorial scroll hero & capability showcase reconstructed for
 * Tedora Limited. Plays an opening blur/rise reveal on load, then drives a
 * 4-act scroll story across a scaled 1440×1036 stage on tablet/desktop viewports
 * and a touch-friendly stacked experience on mobile screens (< 768px).
 */
export interface FlooLandingScrollProps {
  className?: string;
  scrollMode?: "window" | "container";
}

const STAGE_W = 1280;
const STAGE_H = 820;
const STORY_DIST = 2600;
const INTRO_DURATION = 2.6;
const SPLIT_POINT = 0.74;

const SKY_IMAGE =
  "https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?auto=format&fit=crop&w=1600&q=85";
const MEADOW_IMAGE =
  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1600&q=85";
const LANDSCAPE_IMAGE =
  "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1400&q=85";
const CLIENT_AVATAR_1 =
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80";
const CLIENT_AVATAR_2 =
  "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=160&q=80";

const FLOO_CSS = `@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400..500&display=swap');
.fld{--ink:#141414;--btn:#1e1e1e;--olive:#8fa17f;--olive-d:#627e4a;--green:#7d8954;--red:#9b4a4a;--blue:#4b6fd8;--blue-bg:#e7f0fc;--claude:#d97757;--lime:#d0fe16}
.fld *{box-sizing:border-box}
.fld::-webkit-scrollbar{display:none}
.fld-wrap{position:relative;width:100%;background:#fdfdfd}
.fld-container{position:relative;width:100%;height:100vh;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain;background:#fdfdfd}
.fld-sticky{position:sticky;top:0;width:100%;height:100vh;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#fdfdfd}
.fld .stage{position:relative;width:1280px;height:820px;flex:none;overflow:hidden;font-family:Inter,system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;letter-spacing:-.01em;background:#fdfdfd;transform-origin:center center}
.fld svg.i{width:1em;height:1em;display:block;flex-shrink:0}
.fld .serif{font-family:Newsreader,'Times New Roman',serif;font-variation-settings:'opsz' 72;font-weight:450;letter-spacing:-.05em}
.fld .sky{position:absolute;inset:0;width:100%;height:100%;background:url('${SKY_IMAGE}') no-repeat center center/cover,linear-gradient(180deg,#8bb8d9 0%,#c7e0ef 65%,#e4eff5 100%);pointer-events:none}
.fld .msg{position:absolute;background:#f4f4f4;border-radius:10px;padding:10px 12px}
.fld .msg .t{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:#141414}
.fld .msg .t span{font-weight:400;color:#8a8a8a;font-size:10px}
.fld .msg .t svg{margin-left:auto;width:12px;height:12px;color:#7f8899}
.fld .msg p{font-size:12px;margin-top:5px;color:#262626;line-height:1.38}
.fld .msg p b{font-weight:600;color:#3b55f0}
.fld .lookup{position:absolute;display:flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:999px;background:#fbfdfb;color:#5a7536;font-size:10.5px;font-weight:500;box-shadow:0 0 0 1px #e8eee0;white-space:nowrap}
.fld .lookup svg{width:10px;height:10px;color:#7f9a57}
.fld .found{position:absolute;font-size:11.5px;color:#3b3b3b;background:#fff;border-radius:10px;padding:10px 12px;line-height:1.4;box-shadow:0 1px 2px rgba(20,30,40,.04)}
.fld .found p{overflow:hidden;margin:0}
.fld .found p+p{margin-top:10px}
.fld .hero{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:0;overflow:hidden;background:#a7cbe0;z-index:2}
.fld .scene{position:absolute;inset:0;width:100%;height:100%;transform-origin:50% 100%}
.fld .grass{position:absolute;left:0;right:0;bottom:0;top:auto;width:100%;height:44%;background:url('${MEADOW_IMAGE}') no-repeat center bottom/cover,linear-gradient(180deg,rgba(143,168,120,0) 0%,rgba(116,143,88,.72) 45%,rgba(78,104,56,.92) 100%);z-index:3;pointer-events:none;-webkit-mask-image:linear-gradient(to bottom,transparent 0%,rgba(0,0,0,.45) 36%,#000 72%);mask-image:linear-gradient(to bottom,transparent 0%,rgba(0,0,0,.45) 36%,#000 72%)}
.fld .h1{position:absolute;left:0;right:0;top:calc(var(--nav-clear,108px) + 24px);text-align:center;font-size:68px;line-height:72px;color:#111;z-index:4;margin:0}
.fld .h1 span,.fld .h2 span{display:block}
.fld .cta{position:absolute;left:0;right:0;margin:0 auto;top:calc(var(--nav-clear,108px) + 266px);width:max-content;min-width:206px;padding:0 28px;height:54px;border:none;border-radius:10px;background:var(--btn);color:#fff;display:inline-flex;align-items:center;justify-content:center;gap:9px;font-size:14.5px;font-weight:500;z-index:4;cursor:pointer;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.18);transition:transform .12s ease-out,background .15s}
@media (hover:hover) and (pointer:fine){.fld .cta:hover{background:#111}}
.fld .cta:active{transform:scale(.97)}
.fld .cta.closed{background:rgba(30,30,30,.72);color:rgba(255,255,255,.65);cursor:not-allowed}
.fld .h2{position:absolute;left:0;right:0;top:calc(var(--nav-clear,108px) + 16px);text-align:center;font-size:48px;line-height:52px;color:#121212;z-index:4;opacity:0;margin:0}
.fld .crm{position:absolute;left:50%;margin-left:-370px;top:calc(100% - 332px);width:740px;height:344px;border-radius:27px;background:rgba(246,247,247,.97);z-index:2;box-shadow:0 24px 60px -24px rgba(15,25,35,.42)}
.fld .who{position:absolute;left:24px;top:22px;height:42px;border-radius:22px;background:#fff;display:flex;align-items:center;gap:8px;padding:0 16px 0 10px;box-shadow:0 1px 3px rgba(0,0,0,.04)}
.fld .who b{display:block;font-size:12px;font-weight:600;letter-spacing:-.01em;line-height:1.15;color:#141414}
.fld .who small{display:block;font-size:10.5px;color:#8a8a8a;line-height:1.15}
.fld .board{position:absolute;right:28px;top:30px;display:flex;align-items:center;gap:6px;font-size:22px;letter-spacing:-.03em;color:#141414}
.fld .board em{font-style:normal;color:#a0a0a0}
.fld .board svg{width:15px;height:15px;color:#5a7536}
.fld .sc{position:absolute;background:#fdfdfd;border-radius:12px;border:1px solid rgba(0,0,0,.04)}
.fld .s1{left:24px;top:84px;width:246px;height:102px}
.fld .s2{left:24px;top:194px;width:246px;height:128px}
.fld .sc .lb{position:absolute;left:12px;top:11px;font-size:12px;color:#888}
.fld .sc .ct{position:absolute;right:12px;top:11px;font-size:12px;color:#888}
.fld .num{position:absolute;top:44px;font-size:28px;font-weight:500;line-height:1;letter-spacing:-.04em}
.fld .num small{display:block;font-size:10.5px;font-weight:400;letter-spacing:0;margin-top:4px;color:#777}
.fld .n1{left:12px;color:var(--green)}
.fld .n2{left:82px;color:#141414}
.fld .n3{left:178px;color:var(--red)}
.fld .big{position:absolute;left:12px;top:44px;font-size:34px;font-weight:500;color:var(--green);letter-spacing:-.04em}
.fld .bigsub{position:absolute;left:12px;top:90px;font-size:11px;color:#666}
.fld .avs{position:absolute;left:282px;top:84px;width:54px;height:238px;background:#fdfdfd;border-radius:12px;border:1px solid rgba(0,0,0,.04)}
.fld .avs i{position:absolute;left:14px;width:26px;height:26px;border-radius:50%;background:#181a15 center/cover;display:grid;place-items:center;color:#fff;font-style:normal}
.fld .chat{position:absolute;left:348px;top:84px;width:368px;height:238px;background:#fdfdfd;border-radius:12px;border:1px solid rgba(0,0,0,.04)}
.fld .cur{position:absolute;left:0;top:0;z-index:6;pointer-events:none;opacity:0}
.fld .cur svg{width:16px;height:16px;display:block;filter:drop-shadow(0 1px 1px rgba(0,0,0,.18))}
.fld .cur span{position:absolute;left:13px;top:13px;height:21px;padding:0 8px;border-radius:6px;background:#11130e;color:var(--lime);font-size:11px;font-weight:600;display:flex;align-items:center;white-space:nowrap}
.fld .hint{position:absolute;left:0;right:0;margin:0 auto;bottom:28px;top:auto;width:22px;height:34px;border:2px solid rgba(255,255,255,.92);border-radius:12px;z-index:5;opacity:0}
.fld .hint i{position:absolute;left:50%;top:7px;width:3px;height:7px;margin-left:-1.5px;border-radius:2px;background:#fff;animation:floo-wheel 1.6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes floo-wheel{0%{transform:translateY(0);opacity:0}25%{opacity:1}70%{transform:translateY(9px);opacity:0}100%{opacity:0}}
.fld.still .hint i{animation:none;opacity:1}
.fld .panel{position:absolute;left:16px;top:calc(var(--header-h,290px) + 16px);bottom:16px;height:auto;width:calc(50% - 24px);border-radius:30px;background:#fafafa;z-index:1;opacity:0;border:1px solid #ececec}
.fld .tabs{position:absolute;left:0;right:0;top:0;height:86px;border-bottom:1.5px solid #ececec;display:grid;grid-template-columns:repeat(4,1fr);align-items:center;padding:0 24px;gap:12px}
.fld .tab{position:relative;top:auto;left:auto;height:100%;display:flex;flex-direction:column;justify-content:center;cursor:pointer;text-decoration:none;background:transparent;border:none;padding:0;text-align:left}
.fld .tab b{display:block;font-size:13.5px;font-weight:500;color:#1a1a1a;transition:color .25s}
.fld .tab small{display:block;margin-top:4px;font-size:11.5px;color:#787878}
.fld .tab.off b{color:#9c9c9c}
.fld .bar{position:absolute;left:0;right:0;bottom:-1.5px;height:2px;overflow:hidden}
.fld .bar i{position:absolute;inset:0 auto 0 0;width:0;background:var(--olive-d)}
.fld .copy{position:absolute;left:36px;right:36px;bottom:40px;top:auto}
.fld .copy h3{position:relative;top:0;font-size:46px;line-height:1;color:#111;margin:0}
.fld .copy p{margin-top:20px;font-size:16px;line-height:24px;color:#3c3c3c;letter-spacing:-.005em}
.fld .copy .pbtn{position:static;margin-top:26px;height:52px;padding:0 28px;border:none;border-radius:9px;background:var(--btn);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:14.5px;font-weight:500;white-space:nowrap;cursor:pointer;text-decoration:none;transition:transform .12s ease-out,background .15s}
@media (hover:hover) and (pointer:fine){.fld .copy .pbtn:hover{background:#111}}
.fld .copy .pbtn:active{transform:scale(.97)}
.fld .pic{position:absolute;right:16px;left:auto;top:calc(var(--header-h,290px) + 16px);bottom:16px;height:auto;width:calc(50% - 24px);border-radius:30px;overflow:hidden;z-index:1;background:#b8d4e2;opacity:0}
.fld .rock,.fld .rockfg{position:absolute;left:0;width:100%;background-repeat:no-repeat;transform-origin:50% 100%}
.fld .rock{inset:0;height:100%;background-image:url('${LANDSCAPE_IMAGE}');background-size:cover;background-position:center center}
.fld .rockfg{left:0;right:0;bottom:0;top:auto;height:50%;background-image:url('${LANDSCAPE_IMAGE}');background-size:100% 200%;background-position:center bottom;z-index:3;pointer-events:none;-webkit-mask-image:linear-gradient(to bottom,transparent 0%,rgba(0,0,0,.35) 55%,#000 100%);mask-image:linear-gradient(to bottom,transparent 0%,rgba(0,0,0,.35) 55%,#000 100%)}
.fld .glass{position:absolute;left:50%;margin-left:-208px;top:calc(50% - 162px);width:416px;height:324px;border-radius:24px;background:rgba(246,248,248,.9);backdrop-filter:blur(14px);z-index:2;box-shadow:0 20px 50px -30px rgba(30,50,70,.35)}
.fld .ch{position:absolute;left:20px;top:20px;height:40px;padding:0 7px;display:flex;align-items:center;gap:8px;background:#f9f9f9;border-radius:9px;box-shadow:0 0 0 1px #ececec}
.fld .ch span{width:26px;height:26px;border-radius:6px;display:grid;place-items:center;color:#161616}
.fld .ch span.on{background:#1b1b1b;color:var(--lime)}
.fld .gav{position:absolute;left:20px;top:78px;width:32px;height:32px;border-radius:50%;background:#151811 center/cover;box-shadow:0 0 0 2px #fff}
.fld .gav::after{content:"";position:absolute;right:-1px;top:1px;width:7px;height:7px;border-radius:50%;background:#7cc36a;box-shadow:0 0 0 1.5px #fff}
.fld .ints{position:absolute;left:50%;margin-left:-234px;top:calc(50% - 160px);width:468px;display:grid;grid-template-columns:1fr 1fr;gap:8px;z-index:2}
.fld .int{height:70px;border-radius:10px;background:rgba(255,255,255,.95);display:flex;align-items:center;gap:12px;padding:0 14px;box-shadow:0 2px 8px rgba(30,50,80,.08)}
.fld .int .ic{width:40px;height:40px;border-radius:8px;background:var(--blue-bg);color:var(--blue);display:grid;place-items:center;flex-shrink:0}
.fld .int b{display:block;font-size:14px;font-weight:600;letter-spacing:-.02em;color:#141414}
.fld .int small{display:block;font-size:12px;color:#737373;margin-top:2px}
.fld .wire{position:absolute;left:50%;margin-left:0;top:calc(50% + 62px);width:1px;height:26px;background:linear-gradient(#c9d6ef,#d9e4bf);z-index:2;transform-origin:50% 0}
.fld .ai{position:absolute;left:50%;margin-left:-85.5px;top:calc(50% + 88px);width:171px;height:53px;border-radius:11px;padding:2px;background:linear-gradient(90deg,#b9cdf5,#c8df7a);z-index:2}
.fld .ai div{height:100%;border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;gap:16px}
.fld .ai span{width:34px;height:34px;display:grid;place-items:center;color:#151515}
.fld .ai span.cl{color:#4d6b18}`;

const STACK_CARDS = [
  { title: "Web & SaaS", sub: "React, Next.js, TS", Icon: Code2 },
  { title: "Mobile Apps", sub: "Flutter, Expo, Kotlin", Icon: Smartphone },
  { title: "Data Cores", sub: "Postgres & Supabase", Icon: Database },
  { title: "AI & WhatsApp", sub: "Official Business API", Icon: Bot },
  { title: "FinTech & SACCO", sub: "Ledgers & Compliance", Icon: ShieldCheck },
  { title: "Production SLA", sub: "Audits & 99.9% Uptime", Icon: Activity },
] as const;

interface NavLinkProps {
  to: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

function RouterNavLink({ to, className, style, children }: NavLinkProps) {
  return (
    <Link to={to} className={className} style={style}>
      {children}
    </Link>
  );
}

function NavLink({ to, className, style, children }: NavLinkProps) {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return (
      <RouterNavLink to={to} className={className} style={style}>
        {children}
      </RouterNavLink>
    );
  }
  return (
    <a href={to} className={className} style={style}>
      {children}
    </a>
  );
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function progress(t: number, a: number, b: number): number {
  return clamp01((t - a) / (b - a));
}

function easeOutCubic(x: number): number {
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function applyBlur(
  el: HTMLElement | null,
  k: number,
  amt = 14,
  dy = 0,
  opacityOverride?: number,
) {
  if (!el) return;
  const op = opacityOverride == null ? k : k * opacityOverride;
  el.style.opacity = op.toFixed(3);
  el.style.filter = `blur(${((1 - k) * amt).toFixed(2)}px)`;
  el.style.transform = `translateY(${((1 - k) * 10 + dy).toFixed(2)}px)`;
}

function applyReveal(el: Element | null, k: number) {
  const h = el as HTMLElement | null;
  if (!h) return;
  h.style.opacity = k.toFixed(3);
  h.style.maxHeight = `${(k * 56).toFixed(1)}px`;
  h.style.marginTop = h.previousElementSibling ? `${(k * 10).toFixed(1)}px` : "0";
  h.style.filter = `blur(${((1 - k) * 4).toFixed(2)}px)`;
}

export function FlooLandingScroll({
  className = "",
  scrollMode = "window",
}: FlooLandingScrollProps) {
  const { isClosed } = useIntake();
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false,
  );
  const [mobileTab, setMobileTab] = useState<"engineering" | "stack">("engineering");

  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerBodyRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const navWrapRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const crmRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<SVGSVGElement>(null);
  const foundRef = useRef<HTMLDivElement>(null);
  const h2Ref = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const tab0Ref = useRef<HTMLButtonElement>(null);
  const tab1Ref = useRef<HTMLButtonElement>(null);
  const bar0Ref = useRef<HTMLElement>(null);
  const bar1Ref = useRef<HTMLElement>(null);
  const copyARef = useRef<HTMLDivElement>(null);
  const copyBRef = useRef<HTMLDivElement>(null);
  const picRef = useRef<HTMLElement>(null);
  const rockRef = useRef<HTMLDivElement>(null);
  const rockfgRef = useRef<HTMLDivElement>(null);
  const glassRef = useRef<HTMLDivElement>(null);
  const gmsgRef = useRef<HTMLDivElement>(null);
  const glookRef = useRef<HTMLDivElement>(null);
  const spin2Ref = useRef<SVGSVGElement>(null);
  const gfoundRef = useRef<HTMLDivElement>(null);
  const intsRef = useRef<HTMLDivElement>(null);
  const wireRef = useRef<HTMLDivElement>(null);
  const aiRef = useRef<HTMLDivElement>(null);

  const scaleRef = useRef(1);
  const stageHRef = useRef(STAGE_H);
  const headerHRef = useRef(290);
  const goToStoryRef = useRef<(targetS: number) => void>(() => {});

  useEffect(() => {
    const updateMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    updateMobile();
    window.addEventListener("resize", updateMobile);
    return () => window.removeEventListener("resize", updateMobile);
  }, []);

  useEffect(() => {
    if (isMobile) return;

    const wrapper = wrapperRef.current;
    const sticky = stickyRef.current;
    const stage = stageRef.current;
    if (!wrapper || !sticky || !stage) return;

    const fit = () => {
      const vw = sticky.clientWidth || window.innerWidth;
      const vh = sticky.clientHeight || window.innerHeight;
      const z = Math.min(1, vw / STAGE_W, vh / STAGE_H) || 1;
      const stageW = vw / z;
      const stageH = vh / z;
      const navH = navWrapRef.current?.offsetHeight || 86;
      const navClear = Math.max(106, Math.ceil((navH + 14) / z));
      const headerH = Math.max(290, navClear + 174);
      scaleRef.current = z;
      stageHRef.current = stageH;
      headerHRef.current = headerH;
      stage.style.width = `${stageW.toFixed(2)}px`;
      stage.style.height = `${stageH.toFixed(2)}px`;
      stage.style.transform = `scale(${z.toFixed(5)})`;
      stage.style.setProperty("--nav-clear", `${navClear}px`);
      stage.style.setProperty("--header-h", `${headerH}px`);

      if (containerBodyRef.current) {
        containerBodyRef.current.style.height = `${Math.round(STORY_DIST * z) + vh}px`;
      }
      if (scrollMode === "window") {
        wrapper.style.height = `${Math.round(STORY_DIST * z) + vh}px`;
      }
    };

    const ro = new ResizeObserver(fit);
    ro.observe(sticky);
    if (navWrapRef.current) ro.observe(navWrapRef.current);
    fit();

    const h1Lines = h1Ref.current ? Array.from(h1Ref.current.children) as HTMLElement[] : [];
    const h2Lines = h2Ref.current ? Array.from(h2Ref.current.children) as HTMLElement[] : [];
    const foundLines = foundRef.current ? Array.from(foundRef.current.children) : [];
    const gfoundLines = gfoundRef.current ? Array.from(gfoundRef.current.children) : [];
    const intCards = intsRef.current ? (Array.from(intsRef.current.children) as HTMLElement[]) : [];

    const renderFrame = (t: number, s: number) => {
      const hero = heroRef.current;
      const navWrap = navWrapRef.current;
      const crm = crmRef.current;
      const scene = sceneRef.current;
      const cur = curRef.current;
      const hint = hintRef.current;
      const h2 = h2Ref.current;
      const pic = picRef.current;
      const panel = panelRef.current;
      const tabs = tabsRef.current;
      const copyA = copyARef.current;
      const copyB = copyBRef.current;
      const tab0 = tab0Ref.current;
      const tab1 = tab1Ref.current;
      const glass = glassRef.current;
      const gfound = gfoundRef.current;
      const wire = wireRef.current;
      const ai = aiRef.current;
      const bar0 = bar0Ref.current;
      const bar1 = bar1Ref.current;
      const rock = rockRef.current;
      const rockfg = rockfgRef.current;

      const stageH = stageHRef.current;
      const headerH = headerHRef.current;
      const grow = easeOutCubic(progress(t, 0.1, 0.9));
      const collapse = easeInOutCubic(progress(s, 0.2, 0.32));
      if (hero) {
        hero.style.height = `${(stageH * grow - (stageH - headerH) * collapse).toFixed(1)}px`;
        hero.style.borderRadius = `0 0 ${(collapse * 28).toFixed(1)}px ${(collapse * 28).toFixed(1)}px`;
      }
      if (navWrap) {
        navWrap.style.opacity = easeOutCubic(progress(t, 0.72, 1)).toFixed(3);
      }

      const out = 1 - easeInOutCubic(progress(s, 0.015, 0.1));
      const lift = -110 * easeInOutCubic(progress(s, 0, 0.12));
      applyBlur(h1Lines[0] ?? null, easeOutCubic(progress(t, 1.1, 1.65)), 14, lift, out);
      applyBlur(h1Lines[1] ?? null, easeOutCubic(progress(t, 1.32, 1.87)), 14, lift * 0.9, out);
      applyBlur(h1Lines[2] ?? null, easeOutCubic(progress(t, 1.55, 2.1)), 14, lift * 0.8, out);
      applyBlur(ctaRef.current, easeOutCubic(progress(t, 1.85, 2.25)), 14, lift * 0.7, out);

      const up = easeOutCubic(progress(t, 1.3, 2.05));
      const climb = easeInOutCubic(progress(s, 0.02, 0.13));
      const sink = easeInOutCubic(progress(s, 0.17, 0.24));
      if (crm) {
        crm.style.transform = `translateY(${(150 * (1 - up) - 195 * climb + 330 * sink).toFixed(1)}px) scale(${(1 + climb * 0.04).toFixed(4)})`;
        crm.style.opacity = (up * (1 - progress(s, 0.2, 0.25))).toFixed(3);
      }
      if (scene) {
        scene.style.transform = `scale(${(1 + 0.045 * climb * (1 - collapse)).toFixed(4)})`;
      }
      applyReveal(foundLines[1] ?? null, easeOutCubic(progress(s, 0.07, 0.1)));
      applyReveal(foundLines[2] ?? null, easeOutCubic(progress(s, 0.1, 0.13)));
      if (spinRef.current) {
        spinRef.current.style.transform = `rotate(${(s * 2400).toFixed(0)}deg)`;
      }

      const ck = easeInOutCubic(progress(s, 0.05, 0.16));
      if (cur) {
        cur.style.opacity = (easeOutCubic(progress(s, 0.04, 0.07)) * (1 - progress(s, 0.17, 0.2))).toFixed(3);
        cur.style.transform = `translate(${(612 - 92 * ck).toFixed(1)}px,${(40 + 266 * ck).toFixed(1)}px)`;
      }
      if (hint) {
        hint.style.opacity = (progress(t, 2.2, 2.6) * (1 - progress(s, 0, 0.015))).toFixed(3);
      }

      if (h2) {
        h2.style.opacity = s > 0.27 ? "1" : "0";
      }
      applyBlur(h2Lines[0] ?? null, easeOutCubic(progress(s, 0.28, 0.33)));
      applyBlur(h2Lines[1] ?? null, easeOutCubic(progress(s, 0.3, 0.35)));
      const pk = easeOutCubic(progress(s, 0.32, 0.4));
      if (pic) {
        pic.style.opacity = pk.toFixed(3);
        pic.style.filter = `blur(${((1 - pk) * 10).toFixed(2)}px) brightness(${(1 + (1 - pk) * 0.25).toFixed(3)})`;
      }
      if (panel) {
        panel.style.opacity = easeOutCubic(progress(s, 0.34, 0.4)).toFixed(3);
      }
      if (tabs) {
        tabs.style.opacity = easeOutCubic(progress(s, 0.36, 0.42)).toFixed(3);
      }

      const sw = easeInOutCubic(progress(s, SPLIT_POINT - 0.035, SPLIT_POINT + 0.035));
      const ak = easeOutCubic(progress(s, 0.38, 0.44));
      if (copyA) {
        copyA.style.opacity = (ak * (1 - sw)).toFixed(3);
        copyA.style.transform = `translateY(${((1 - ak) * 10 - sw * 14).toFixed(1)}px)`;
        copyA.style.filter = `blur(${((1 - ak) * 6 + sw * 8).toFixed(2)}px)`;
        copyA.style.pointerEvents = sw > 0.5 ? "none" : "auto";
      }
      if (copyB) {
        copyB.style.opacity = sw.toFixed(3);
        copyB.style.transform = `translateY(${((1 - sw) * 14).toFixed(1)}px)`;
        copyB.style.filter = `blur(${((1 - sw) * 8).toFixed(2)}px)`;
        copyB.style.pointerEvents = sw > 0.5 ? "auto" : "none";
      }
      tab0?.classList.toggle("off", sw > 0.5);
      tab1?.classList.toggle("off", sw <= 0.5);

      const gk = easeOutCubic(progress(s, 0.4, 0.47));
      const go = 1 - sw;
      if (glass) {
        glass.style.opacity = (gk * go).toFixed(3);
        glass.style.transform = `translateY(${((1 - gk) * 16).toFixed(1)}px) scale(${(0.97 + gk * 0.03 - sw * 0.03).toFixed(4)})`;
        glass.style.filter = `blur(${((1 - gk) * 8 + sw * 8).toFixed(2)}px)`;
      }
      applyBlur(gmsgRef.current, easeOutCubic(progress(s, 0.45, 0.49)), 6, -2);
      applyBlur(glookRef.current, easeOutCubic(progress(s, 0.5, 0.53)), 6, -4);
      const fk = easeOutCubic(progress(s, 0.54, 0.58));
      if (gfound) {
        gfound.style.opacity = fk.toFixed(3);
        gfound.style.transform = `translateY(${((1 - fk) * 8).toFixed(1)}px)`;
      }
      applyReveal(gfoundLines[1] ?? null, easeOutCubic(progress(s, 0.59, 0.63)));
      applyReveal(gfoundLines[2] ?? null, easeOutCubic(progress(s, 0.64, 0.68)));
      if (spin2Ref.current) {
        spin2Ref.current.style.transform = `rotate(${(s * 2400).toFixed(0)}deg)`;
      }

      intCards.forEach((el, idx) => {
        const k = easeOutCubic(progress(s, SPLIT_POINT + 0.02 + idx * 0.022, SPLIT_POINT + 0.09 + idx * 0.022));
        el.style.opacity = k.toFixed(3);
        el.style.transform = `translateY(${((1 - k) * 14).toFixed(1)}px) scale(${(0.96 + k * 0.04).toFixed(4)})`;
        el.style.filter = `blur(${((1 - k) * 6).toFixed(2)}px)`;
      });

      const wk = easeOutCubic(progress(s, 0.9, 0.94));
      if (wire) {
        wire.style.opacity = wk.toFixed(3);
        wire.style.transform = `scaleY(${wk.toFixed(3)})`;
      }
      const mk = easeOutCubic(progress(s, 0.92, 0.98));
      if (ai) {
        ai.style.opacity = mk.toFixed(3);
        ai.style.transform = `translateY(${((1 - mk) * 10).toFixed(1)}px)`;
        ai.style.filter = `blur(${((1 - mk) * 6).toFixed(2)}px)`;
      }

      if (bar0) {
        bar0.style.width = `${(progress(s, 0.4, SPLIT_POINT) * 100).toFixed(2)}%`;
        bar0.style.background = sw > 0.5 ? "var(--olive)" : "var(--olive-d)";
      }
      if (bar1) {
        bar1.style.width = `${(progress(s, SPLIT_POINT, 1) * 100).toFixed(2)}%`;
      }
      const rz = `scale(${(1 + 0.04 * progress(s, 0.4, 1)).toFixed(4)})`;
      if (rock) rock.style.transform = rz;
      if (rockfg) rockfg.style.transform = rz;
    };

    const computeTargetScroll = (): number => {
      if (scrollMode === "window") {
        const rect = wrapper.getBoundingClientRect();
        const scrollable = Math.max(1, wrapper.offsetHeight - window.innerHeight);
        return clamp01(-rect.top / scrollable);
      }
      const scrollable = Math.max(1, wrapper.scrollHeight - wrapper.clientHeight);
      return clamp01(wrapper.scrollTop / scrollable);
    };

    goToStoryRef.current = (targetS: number) => {
      const clamped = clamp01(targetS);
      if (scrollMode === "window") {
        const wrapperTop = window.scrollY + wrapper.getBoundingClientRect().top;
        const scrollable = Math.max(1, wrapper.offsetHeight - window.innerHeight);
        window.scrollTo({ top: wrapperTop + clamped * scrollable, behavior: "smooth" });
      } else {
        const scrollable = Math.max(1, wrapper.scrollHeight - wrapper.clientHeight);
        wrapper.scrollTo({ top: clamped * scrollable, behavior: "smooth" });
      }
    };

    const isWebDriver = typeof navigator !== "undefined" && navigator.webdriver;
    if (isWebDriver) {
      wrapper.classList.add("still");
    }

    const t0 = performance.now() - (isWebDriver ? (INTRO_DURATION + 1) * 1000 : 0);
    let sT = 0;
    let sC = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      sT = computeTargetScroll();
      if (isWebDriver) {
        sC = sT;
      } else {
        sC += (sT - sC) * 0.12;
        if (Math.abs(sT - sC) < 0.0003) sC = sT;
      }
      renderFrame(t, sC);
      rafId = t < INTRO_DURATION || sC !== sT ? requestAnimationFrame(tick) : 0;
    };

    const wake = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const scrollTarget: Window | HTMLElement = scrollMode === "window" ? window : wrapper;
    scrollTarget.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      scrollTarget.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      ro.disconnect();
    };
  }, [isMobile, scrollMode]);

  if (isMobile) {
    return (
      <section
        className={`w-full bg-[#fdfdfd] text-[#141414] overflow-hidden ${className}`}
        style={{ fontFamily: "Inter, system-ui, sans-serif" }}
      >
        <style>{FLOO_CSS}</style>
        <div
          className="relative pb-8"
          style={{
            background: `linear-gradient(180deg, rgba(167,203,224,0.35) 0%, #fdfdfd 75%), url('${SKY_IMAGE}') center top/cover no-repeat`,
          }}
        >
          <Navbar overlay />

          <div className="max-w-[720px] mx-auto px-4 sm:px-8">
          {/* Responsive editorial hero (< 1024px) */}
          <div className="mt-7 sm:mt-10 flex flex-col items-center text-center">
            <h1
              className="text-[36px] sm:text-[50px] leading-[1.06] tracking-[-0.045em] text-[#111]"
              style={{ fontFamily: "Newsreader, 'Times New Roman', serif", fontWeight: 450 }}
            >
              Software engineered for real users and scale. Shipped without bloat
            </h1>

            <button
              type="button"
              onClick={() => openContactModal()}
              className={`mt-6 min-h-[48px] px-6 py-3.5 rounded-[10px] text-[15px] font-medium inline-flex items-center gap-2 shadow-md cursor-pointer transition-transform duration-150 active:scale-[0.98] ${
                isClosed ? "bg-[#1e1e1e]/75 text-white/70" : "bg-[#1e1e1e] text-white"
              }`}
            >
              <TedoraLogo width={16} height={16} color="#d0fe16" />
              <span>{isClosed ? "Registrations Closed" : "Request Project Intake"}</span>
            </button>
          </div>

          {/* Mobile sprint console card */}
          <div className="mt-7 rounded-2xl bg-white/95 p-4 shadow-lg border border-black/5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/5">
              <div className="flex items-center gap-2">
                <TedoraLogo width={32} height={32} color="#121212" />
                <div>
                  <div className="text-[13px] font-semibold text-[#141414]">Tedora Limited</div>
                  <div className="text-[11px] text-[#777]">Nairobi &amp; Global</div>
                </div>
              </div>
              <div className="flex items-center gap-1 text-sm font-medium text-[#141414]">
                <span className="text-[#999]">Sprint:</span>
                <span>Production</span>
                <ArrowUpRight size={14} className="text-[#5a7536]" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-3">
              <div className="rounded-xl bg-[#f7f8f6] p-2.5">
                <div className="text-[11px] text-[#777]">Phases</div>
                <div className="text-xl font-semibold text-[#627e4a]">04</div>
              </div>
              <div className="rounded-xl bg-[#f7f8f6] p-2.5">
                <div className="text-[11px] text-[#777]">Cycles</div>
                <div className="text-xl font-semibold text-[#141414]">2–4w</div>
              </div>
              <div className="rounded-xl bg-[#f7f8f6] p-2.5">
                <div className="text-[11px] text-[#777]">Uptime SLA</div>
                <div className="text-xl font-semibold text-[#627e4a]">99.9%</div>
              </div>
            </div>

            <div className="mt-3 rounded-xl bg-[#f6f6f4] p-3.5 text-[13px] space-y-2">
              <div className="flex items-center justify-between text-[12px] font-semibold">
                <span>Client · #fintech-core</span>
                <MessageSquare size={12} className="text-[#7f8899]" />
              </div>
              <p className="text-[#262626] m-0">
                <strong className="text-[#3b55f0]">@tedora</strong> can we harden our AI prototype for 100k+ users?
              </p>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-[#5a7536] text-[11px] font-medium">
                <Loader2 size={10} />
                <span>Principal architect auditing</span>
              </div>
              <div className="rounded-lg bg-white p-3 text-[13px] leading-snug text-[#333] space-y-1.5">
                <p className="m-0">Done ✅</p>
                <p className="m-0">Schema indexed, M-Pesa ledger &amp; auth locked down.</p>
                <p className="m-0">Zero agency handoffs. Production-ready from day one.</p>
              </div>
            </div>
          </div>

          {/* Mobile second story panel */}
          <div className="mt-8">
            <h2
              className="text-[32px] leading-[1.1] tracking-[-0.04em] text-center text-[#121212]"
              style={{ fontFamily: "Newsreader, 'Times New Roman', serif", fontWeight: 450 }}
            >
              From brittle prototypes to mission-critical software.
            </h2>

            <div className="mt-4 flex rounded-xl bg-[#f1f2ee] p-1">
              <button
                type="button"
                onClick={() => setMobileTab("engineering")}
                className={`flex-1 py-2.5 px-3 rounded-lg text-[14px] font-medium cursor-pointer ${
                  mobileTab === "engineering" ? "bg-white text-[#141414] shadow-sm" : "text-[#666]"
                }`}
              >
                Engineering
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("stack")}
                className={`flex-1 py-2.5 px-3 rounded-lg text-[14px] font-medium cursor-pointer ${
                  mobileTab === "stack" ? "bg-white text-[#141414] shadow-sm" : "text-[#666]"
                }`}
              >
                Stack &amp; Systems
              </button>
            </div>

            {mobileTab === "engineering" ? (
              <div className="mt-4 rounded-2xl bg-[#fafafa] border border-[#ececec] p-4 space-y-4">
                <div className="flex items-start gap-3">
                  <img
                    src="/myprofile1.png"
                    alt="Lincoln — Principal Engineer"
                    className="w-9 h-9 rounded-full object-cover border border-black/10 shrink-0"
                  />
                  <div className="text-[13px] text-[#333] space-y-1">
                    <div className="font-semibold text-[#141414]">Founder · #sacco-ledger</div>
                    <p className="m-0">
                      <strong className="text-[#3b55f0]">@tedora</strong> we need a compliant SACCO core + WhatsApp onboarding.
                    </p>
                    <p className="m-0 text-[#5a7536] font-medium">
                      Shipped ✅ Transactional ledger, React web portal, and automated WhatsApp flow.
                    </p>
                  </div>
                </div>
                <p className="text-[15px] text-[#444] leading-relaxed m-0">
                  One principal engineer from architecture through deploy. Custom web, mobile, and SACCO &amp; FinTech cores built for real revenue.
                </p>
                <button
                  type="button"
                  onClick={() => openContactModal()}
                  className="w-full py-3 rounded-lg bg-[#1e1e1e] text-white text-[15px] font-medium cursor-pointer"
                >
                  Start your project
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {STACK_CARDS.map(({ title, sub, Icon }) => (
                    <div
                      key={title}
                      className="rounded-xl bg-white border border-black/5 p-3 flex items-center gap-2.5 shadow-sm"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#e7f0fc] text-[#4b6fd8] flex items-center justify-center shrink-0">
                        <Icon size={16} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#141414] truncate">{title}</div>
                        <div className="text-[11px] text-[#737373] truncate">{sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <NavLink
                  to="/capabilities"
                  className="w-full py-3 rounded-lg bg-[#1e1e1e] text-white text-[15px] font-medium flex items-center justify-center no-underline"
                >
                  Explore capabilities
                </NavLink>
              </div>
            )}
          </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={`fld ${scrollMode === "container" ? "fld-container" : "fld-wrap"} ${className}`}
      {...(scrollMode === "container" ? { "data-lenis-prevent": "true" } : {})}
    >
      <style>{FLOO_CSS}</style>
      <div ref={containerBodyRef} className="relative w-full">
        <div ref={stickyRef} className="fld-sticky">
          <div ref={navWrapRef} className="absolute inset-x-0 top-0 z-20">
            <Navbar overlay />
          </div>
          <div ref={stageRef} className="stage">
            <section ref={heroRef} className="hero">
              <div ref={sceneRef} className="scene">
                <div className="sky" />
                <div ref={crmRef} className="crm">
                  <div className="who">
                    <TedoraLogo width={30} height={30} color="#121212" />
                    <div>
                      <b>Tedora Limited</b>
                      <small>Nairobi &amp; Global</small>
                    </div>
                  </div>
                  <div className="board">
                    <em>Sprint:</em>Production
                    <ArrowUpRight className="i" size={16} />
                  </div>
                  <div className="sc s1">
                    <span className="lb">Delivery</span>
                    <span className="ct">4 phases</span>
                    <div className="num n1">
                      04<small>phases</small>
                    </div>
                    <div className="num n2">
                      2–4w<small>cycles</small>
                    </div>
                    <div className="num n3">
                      1d<small>reply</small>
                    </div>
                  </div>
                  <div className="sc s2">
                    <span className="lb">Production SLA</span>
                    <span className="ct">uptime</span>
                    <div className="big">99.9%</div>
                    <div className="bigsub">Zero agency bloat · Principal-led</div>
                  </div>
                  <div className="avs">
                    <i
                      style={{
                        top: 15,
                        backgroundImage: `url('${CLIENT_AVATAR_1}')`,
                      }}
                    />
                    <i style={{ top: 53, background: "#11130e" }}>
                      <TedoraLogo width={15} height={15} color="#d0fe16" />
                    </i>
                    <i style={{ top: 91, background: "#1b1b1b" }}>
                      <Terminal size={12} />
                    </i>
                    <i
                      style={{
                        top: 129,
                        backgroundImage: `url('${CLIENT_AVATAR_2}')`,
                      }}
                    />
                  </div>
                  <div className="chat">
                    <div className="msg" style={{ left: 16, top: 14, width: 336 }}>
                      <div className="t">
                        Client <span>#fintech-core</span>
                        <MessageSquare className="i" size={12} />
                      </div>
                      <p>
                        <b>@tedora</b> can we harden our AI prototype for 100k+ users?
                      </p>
                    </div>
                    <div className="lookup" style={{ right: 16, top: 76 }}>
                      <Loader2 ref={spinRef} className="i" size={10} />
                      Principal architect auditing
                    </div>
                    <div ref={foundRef} className="found" style={{ left: 20, top: 106, width: 328 }}>
                      <p>Done ✅</p>
                      <p>Schema indexed, M-Pesa ledger &amp; auth locked down.</p>
                      <p>Zero agency handoffs. Production-ready from day one.</p>
                    </div>
                  </div>
                  <div ref={curRef} className="cur">
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path
                        d="M2 1.5l11.5 6.2-5.2 1.3-2.4 4.9z"
                        fill="#11130e"
                        stroke="#d0fe16"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Tedora Principal</span>
                  </div>
                </div>
                <div className="grass" />
              </div>

              <h1 ref={h1Ref} className="h1 serif">
                <span>Software engineered</span>
                <span>for real users and scale.</span>
                <span>Shipped without bloat</span>
              </h1>

              <button
                ref={ctaRef}
                type="button"
                onClick={() => openContactModal()}
                className={`cta ${isClosed ? "closed" : ""}`}
              >
                <TedoraLogo width={18} height={18} color={isClosed ? "rgba(255,255,255,0.65)" : "#d0fe16"} />
                <span>{isClosed ? "Registrations Closed" : "Request Project Intake"}</span>
              </button>

              <div ref={hintRef} className="hint" aria-hidden="true">
                <i />
              </div>

              <h2 ref={h2Ref} className="h2 serif">
                <span>From brittle prototypes</span>
                <span>to mission-critical software.</span>
              </h2>
            </section>

            <section ref={panelRef} className="panel">
              <div ref={tabsRef} className="tabs">
                <button
                  ref={tab0Ref}
                  type="button"
                  onClick={() => goToStoryRef.current(0.66)}
                  className="tab"
                >
                  <b>Engineering</b>
                  <small>Web, Mobile &amp; FinTech</small>
                  <div className="bar">
                    <i ref={bar0Ref} />
                  </div>
                </button>
                <button
                  ref={tab1Ref}
                  type="button"
                  onClick={() => goToStoryRef.current(1)}
                  className="tab off"
                >
                  <b>Stack &amp; Systems</b>
                  <small>React, Flutter, AI, APIs</small>
                  <div className="bar">
                    <i ref={bar1Ref} />
                  </div>
                </button>
                <NavLink to="/blueprint" className="tab off">
                  <b>Blueprint</b>
                  <small>4-phase delivery</small>
                  <div className="bar">
                    <i />
                  </div>
                </NavLink>
                <NavLink to="/packages" className="tab off">
                  <b>Packages</b>
                  <small>Transparent pricing</small>
                  <div className="bar">
                    <i />
                  </div>
                </NavLink>
              </div>

              <div ref={copyARef} className="copy">
                <h3 className="serif">Engineering</h3>
                <p>
                  One principal engineer from architecture through
                  <br />
                  deploy. Custom web, mobile, and SACCO &amp; FinTech
                  <br />
                  cores built for real revenue.
                </p>
                <button type="button" onClick={() => openContactModal()} className="pbtn">
                  Start your project
                </button>
              </div>

              <div ref={copyBRef} className="copy">
                <h3 className="serif">Stack &amp; Systems</h3>
                <p>
                  Data-intensive PostgreSQL backends, React &amp;
                  <br />
                  Flutter apps, and 24/7 WhatsApp Business AI
                  <br />
                  agents synced directly to production.
                </p>
                <NavLink to="/capabilities" className="pbtn" style={{ padding: "0 34px" }}>
                  Explore capabilities
                </NavLink>
              </div>
            </section>

            <section ref={picRef} className="pic">
              <div ref={rockRef} className="rock" />
              <div ref={glassRef} className="glass">
                <div className="ch">
                  <span className="on">
                    <Code2 size={13} />
                  </span>
                  <span>
                    <Smartphone size={13} />
                  </span>
                  <span>
                    <Database size={13} />
                  </span>
                  <span>
                    <Bot size={13} />
                  </span>
                  <span>
                    <ShieldCheck size={13} />
                  </span>
                </div>
                <span
                  className="gav"
                  style={{ backgroundImage: "url('/myprofile1.png')" }}
                  aria-label="Lincoln — Principal Engineer"
                />
                <div ref={gmsgRef} className="msg" style={{ left: 60, top: 78, width: 324, background: "#fff" }}>
                  <div className="t">
                    Founder <span>#sacco-ledger</span>
                    <MessageSquare className="i" size={12} />
                  </div>
                  <p>
                    <b>@tedora</b> we need a compliant SACCO core + WhatsApp onboarding.
                  </p>
                </div>
                <div ref={glookRef} className="lookup" style={{ right: 28, top: 142 }}>
                  <Loader2 ref={spin2Ref} className="i" size={10} />
                  Modeling ledger &amp; API
                </div>
                <div ref={gfoundRef} className="found" style={{ left: 68, top: 172, width: 316 }}>
                  <p>Shipped ✅</p>
                  <p>Transactional ledger, React web portal, and automated WhatsApp flow.</p>
                  <p>Kenya DPA compliant with 99.9% uptime SLA.</p>
                </div>
              </div>
              <div>
                <div ref={intsRef} className="ints">
                  {STACK_CARDS.map(({ title, sub, Icon }) => (
                    <div key={title} className="int">
                      <span className="ic">
                        <Icon size={18} />
                      </span>
                      <div>
                        <b>{title}</b>
                        <small>{sub}</small>
                      </div>
                    </div>
                  ))}
                </div>
                <div ref={wireRef} className="wire" />
                <div ref={aiRef} className="ai">
                  <div>
                    <span className="cl">
                      <Terminal size={20} />
                    </span>
                    <span>
                      <Layers size={20} />
                    </span>
                    <span>
                      <Cpu size={20} />
                    </span>
                  </div>
                </div>
              </div>
              <div ref={rockfgRef} className="rockfg" />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FlooLandingScroll;
