"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import "./tedora-liquid-glass-promo.css";

export function PromoFilm() {
  const filmRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bgcRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const hdRef = useRef<HTMLDivElement>(null);
  const capRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const swapRef = useRef<HTMLDivElement>(null);
  const cRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const film = filmRef.current;
    const stage = stageRef.current;
    const bgc = bgcRef.current;
    const canvas = canvasRef.current;
    const card = cardRef.current;
    const hd = hdRef.current;
    const cap = capRef.current;
    const cta = ctaRef.current;
    const swap = swapRef.current;
    const cts = cRefs.current;

    if (!film || !stage || !bgc || !canvas || !card || !hd || !cap || !cta || !swap) {
      return;
    }

    const cardEl = card;
    const hdEl = hd;
    const capEl = cap;
    const ctaEl = cta;
    const swapEl = swap;
    const bgcEl = bgc;

    const END = 25.6;
    const ST = [0, 3.6, 7.1, 10.6, 14.3, 18.0, 21.0];
    const RECT = [
      [180, 84, 376, 242],
      [150, 126, 436, 176],
      [262, 104, 212, 206],
      [188, 84, 360, 262],
      [186, 90, 364, 240],
      [160, 152, 416, 104],
      [232, 60, 272, 270],
    ];
    const TITLE = [
      "Web Applications",
      "Mobile Apps",
      "Flutter",
      "React Native",
      "Kotlin",
      "",
      "What we build",
    ];
    const CAP = [
      "Web application development",
      "Mobile app development",
      "Flutter · one codebase, two platforms",
      "React Native · shared logic, native feel",
      "Kotlin · native Android apps",
      "Web and mobile, built by one team",
      "",
    ];
    const BG = [
      "radial-gradient(ellipse at 50% 40%,#8c8c90,#6d6d71 70%,#58585c)",
      "radial-gradient(ellipse at 50% 45%,#9a9a9c,#7d7d80 70%,#5e5e61)",
      "radial-gradient(ellipse at 50% 40%,#e2a9c8,#c07ba5 60%,#a5658f)",
      "radial-gradient(ellipse at 50% 45%,#aab1c2,#8991a4 70%,#6f778a)",
      "radial-gradient(ellipse at 50% 40%,#999a9e,#7a7b80 70%,#5f6065)",
      "radial-gradient(ellipse at 50% 40%,#92a0bf,#7482a4 65%,#5d6a8a)",
      "radial-gradient(ellipse at 50% 0%,#0f4166 0%,#08192c 45%,#02050b 85%)",
    ];

    const clamp = (x: number) => Math.min(1, Math.max(0, x));
    const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
    const eo = (u: number) => 1 - Math.pow(1 - u, 3);
    const eio = (u: number) =>
      u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const bk = (u: number) => {
      const c = 1.3;
      return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
    };
    const pr = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

    const NS = "http://www.w3.org/2000/svg";
    function sv(tag: string, a: Record<string, string | number>, p?: Element | null) {
      const e = document.createElementNS(NS, tag);
      for (const k in a) e.setAttribute(k, String(a[k]));
      if (p) p.appendChild(e);
      return e;
    }
    function el(tag: string, cls?: string, html?: string, p?: Element | null) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html) e.innerHTML = html;
      if (p) p.appendChild(e);
      return e;
    }
    function smooth(P: number[][]) {
      let d = "M" + P[0][0] + "," + P[0][1];
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[Math.max(0, i - 1)],
          b = P[i],
          c = P[i + 1],
          e = P[Math.min(P.length - 1, i + 2)];
        d +=
          " C" +
          (b[0] + (c[0] - a[0]) / 6) +
          "," +
          (b[1] + (c[1] - a[1]) / 6) +
          " " +
          (c[0] - (e[0] - b[0]) / 6) +
          "," +
          (c[1] - (e[1] - b[1]) / 6) +
          " " +
          c[0] +
          "," +
          c[1];
      }
      return d;
    }

    /* ================= card contents ================= */
    const UP: ((ls: number) => void)[] = [];

    // Clear any previous children in cts
    cts.forEach((c) => {
      if (c) c.innerHTML = "";
    });

    function lineChart(host: HTMLElement, w: number, h: number, pts: number[]) {
      const cw = w - 44,
        ch = h - 96,
        x0 = 22,
        y0 = 58;
      const P = pts.map((v, i) => [
        x0 + (cw * i) / (pts.length - 1),
        y0 + ch * (1 - v),
      ]);
      const s = sv("svg", { width: w, height: h }, host) as SVGSVGElement;
      s.style.left = "0";
      s.style.top = "0";
      const d = smooth(P);
      const glPath = sv(
        "path",
        {
          d,
          pathLength: 1,
          fill: "none",
          stroke: "#fff",
          "stroke-width": 7,
          "stroke-linecap": "round",
          opacity: 0.22,
        },
        s
      ) as SVGPathElement;
      glPath.style.filter = "blur(4px)";
      const ln = sv(
        "path",
        {
          d,
          pathLength: 1,
          fill: "none",
          stroke: "#fff",
          "stroke-width": 3,
          "stroke-linecap": "round",
        },
        s
      ) as SVGPathElement;
      glPath.style.strokeDasharray = ln.style.strokeDasharray = "1 1.02";

      ["Jan.", "Feb.", "Mar.", "Apr.", "May.", "Jun.", "Jul."].forEach(
        (m, i) => {
          const o = el("div", "mo", m, host) as HTMLElement;
          o.style.left = x0 + (cw * i) / 6 + "px";
          o.style.top = h - 22 + "px";
        }
      );
      return function (ls: number) {
        const p = eio(clamp((ls - 0.35) / 1.5));
        glPath.style.strokeDashoffset = ln.style.strokeDashoffset = (
          1 - p
        ).toFixed(4);
      };
    }

    // C1
    const c1 = cts[0];
    if (c1) {
      const r = RECT[0];
      UP[0] = lineChart(c1, r[2], r[3], [0.2, 0.5, 0.6, 0.42, 0.5, 0.72, 0.95]);
    }

    // C2
    const c2 = cts[1];
    if (c2) {
      const r = RECT[1],
        w = r[2];
      const v = el("div", "big", "+0", c2) as HTMLElement;
      v.style.cssText += "left:24px;top:48px;font-size:52px";
      const sm = el("div", "sm", "Platforms · iOS and Android", c2) as HTMLElement;
      sm.style.cssText += "left:26px;top:116px";
      const H = [16, 16, 38, 58, 24];
      const bars = H.map((_, i) => {
        const b = el("div", "", "", c2) as HTMLElement;
        b.style.cssText =
          "position:absolute;width:15px;border-radius:8px;background:#fff;bottom:42px;left:" +
          (w - 150 + i * 22) +
          "px;box-shadow:0 0 10px rgba(255,255,255,.35)";
        return b;
      });
      UP[1] = function (ls: number) {
        v.textContent = "+" + Math.round(eo(clamp((ls - 0.35) / 1.2)) * 2);
        bars.forEach((b, i) => {
          const p = bk(clamp((ls - 0.5 - i * 0.1) / 0.7));
          b.style.height = Math.max(0, H[i] * p) + "px";
          b.style.opacity = String(clamp((ls - 0.45 - i * 0.1) / 0.2));
        });
      };
    }

    // C3
    const c3 = cts[2];
    if (c3) {
      const r = RECT[2],
        w = r[2],
        h = r[3],
        R = 46,
        C = 2 * Math.PI * R;
      const s = sv("svg", { width: w, height: h }, c3) as SVGSVGElement;
      s.style.left = "0";
      s.style.top = "0";
      sv(
        "circle",
        {
          cx: w / 2,
          cy: h / 2 + 12,
          r: R,
          fill: "none",
          stroke: "rgba(255,255,255,.2)",
          "stroke-width": 8,
        },
        s
      );
      const arc = sv(
        "circle",
        {
          cx: w / 2,
          cy: h / 2 + 12,
          r: R,
          fill: "none",
          stroke: "#fff",
          "stroke-width": 8,
          "stroke-linecap": "round",
          transform: "rotate(-90 " + w / 2 + " " + (h / 2 + 12) + ")",
        },
        s
      ) as SVGCircleElement;
      arc.style.strokeDasharray = String(C);
      const t = el("div", "big", "0%", c3) as HTMLElement;
      t.style.cssText +=
        "left:0;width:" +
        w +
        "px;text-align:center;top:" +
        (h / 2 + 2) +
        "px;font-size:23px";
      UP[2] = function (ls: number) {
        const p = eio(clamp((ls - 0.3) / 1.7));
        arc.style.strokeDashoffset = String(C * (1 - p * 0.999));
        t.textContent = Math.round(p * 100) + "%";
      };
    }

    // C4
    const c4 = cts[3];
    if (c4) {
      const r = RECT[3],
        w = r[2],
        h = r[3],
        n = 7,
        bw = 13,
        gap = (w - 56 - n * bw) / (n - 1),
        base = h - 36,
        mh = h - 108;
      const F = [0.9, 0.62, 0.95, 0.66, 0.45, 0.75, 1];
      const bars: HTMLElement[] = [];
      for (let i = 0; i < n; i++) {
        const b = el("div", "", "", c4) as HTMLElement;
        b.style.cssText =
          "position:absolute;width:" +
          bw +
          "px;border-radius:7px;background:#fff;bottom:" +
          (h - base) +
          "px;left:" +
          (28 + i * (bw + gap)) +
          "px;box-shadow:0 0 12px rgba(255,255,255,.35)";
        bars.push(b);
        const l = el("div", "mo", "S" + (i + 1), c4) as HTMLElement;
        l.style.left = 28 + i * (bw + gap) + bw / 2 + "px";
        l.style.top = h - 28 + "px";
      }
      UP[3] = function (ls: number) {
        bars.forEach((b, i) => {
          const p = bk(clamp((ls - 0.3 - i * 0.09) / 0.8));
          b.style.height = Math.max(0, mh * F[i] * p) + "px";
        });
      };
    }

    // C5
    const c5 = cts[4];
    if (c5) {
      const r = RECT[4];
      UP[4] = lineChart(c5, r[2], r[3], [0.12, 0.3, 0.48, 0.4, 0.62, 0.56, 0.9]);
    }

    // C6
    const c6 = cts[5];
    if (c6) {
      const w = RECT[5][2];
      const t = el("div", "big", "Web + Mobile", c6) as HTMLElement;
      t.style.cssText +=
        "left:24px;top:26px;font-size:27px;letter-spacing:-.03em";
      const sm = el("div", "sm", "Under one roof", c6) as HTMLElement;
      sm.style.cssText += "left:26px;top:64px";
      const g = el(
        "div",
        "",
        '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
        c6
      ) as HTMLElement;
      const m = el(
        "div",
        "",
        '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="2.4"/><path d="M11 18h2"/></svg>',
        c6
      ) as HTMLElement;
      [g, m].forEach((b, i) => {
        b.style.cssText =
          "position:absolute;top:34px;left:" +
          (w - 98 + i * 44) +
          "px;width:36px;height:36px;border-radius:11px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);display:grid;place-items:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.4)";
      });
      UP[5] = function (ls: number) {
        const a = eo(clamp((ls - 0.3) / 0.6));
        t.style.opacity = String(a);
        t.style.transform = "translateY(" + (1 - a) * 8 + "px)";
        [g, m].forEach((b, i) => {
          const p = eo(clamp((ls - 0.6 - i * 0.15) / 0.5));
          b.style.opacity = String(p);
          b.style.transform = "scale(" + lerp(0.6, 1, p) + ")";
        });
      };
    }

    // C7
    const c7 = cts[6];
    if (c7) {
      const rows = [
        ["Web", "Application development"],
        ["Flutter", "iOS and Android apps"],
        ["React Native", "iOS and Android apps"],
        ["Kotlin", "Native Android apps"],
      ];
      const els: HTMLElement[] = [];
      rows.forEach((r, i) => {
        const d = el(
          "div",
          "row",
          "<b>" + r[0] + '</b><span style="left:128px">' + r[1] + "</span>",
          c7
        ) as HTMLElement;
        d.style.top = 42 + i * 54 + "px";
        els.push(d);
      });
      UP[6] = function (ls: number) {
        els.forEach((d, i) => {
          const p = eo(clamp((ls - 0.35 - i * 0.18) / 0.6));
          d.style.opacity = String(p);
          d.style.transform = "translateY(" + (1 - p) * 12 + "px)";
          d.style.filter = "blur(" + (1 - p) * 5 + "px)";
        });
      };
    }

    /* ================= WebGL scenes ================= */
    interface SceneItem {
      g: THREE.Group;
      tick: (t: number) => void;
    }

    const SC: SceneItem[] = [];
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let glReady = false;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
      });
      renderer.setPixelRatio(1);
      renderer.setSize(1472, 828, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.82;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(35, 736 / 414, 0.1, 100);
      camera.position.set(0, 0, 10);

      const envS = new THREE.Scene();
      const sg = new THREE.SphereGeometry(40, 32, 16);
      const cols: number[] = [];
      const pos = sg.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) / 40;
        const c = new THREE.Color().setHSL(
          0.62,
          0.3,
          0.05 + 0.38 * Math.pow(Math.max(0, y * 0.5 + 0.5), 1.6)
        );
        cols.push(c.r, c.g, c.b);
      }
      sg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
      envS.add(
        new THREE.Mesh(
          sg,
          new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })
        )
      );

      const lights = [
        [0xffffff, 12, 14, 18, 14, 8],
        [0xffd2e8, -22, 6, 10, 8, 14],
        [0xbfe8ff, 20, -2, -8, 6, 14],
        [0xffe6c0, 0, 22, -6, 20, 6],
      ];
      lights.forEach((L) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(L[4], L[5]),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(L[0]).multiplyScalar(0.8),
            side: THREE.DoubleSide,
          })
        );
        m.position.set(L[1], L[2], L[3]);
        m.lookAt(0, 0, 0);
        envS.add(m);
      });

      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(envS, 0.03).texture;
      scene.add(new THREE.AmbientLight(0xffffff, 0.18));

      const dl = new THREE.DirectionalLight(0xffffff, 1.2);
      dl.position.set(4, 6, 8);
      scene.add(dl);

      const M = (c: THREE.ColorRepresentation, m: number, r: number, o?: THREE.MeshStandardMaterialParameters) =>
        new THREE.MeshStandardMaterial(
          Object.assign(
            { color: c, metalness: m, roughness: r, envMapIntensity: 0.75 },
            o || {}
          )
        );

      let sRnd = 7;
      const rnd = () => {
        sRnd = (sRnd * 16807) % 2147483647;
        return (sRnd - 1) / 2147483646;
      };

      const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, x?: number, y?: number, z?: number) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x || 0, y || 0, z || 0);
        return m;
      };

      const ribbon = (R: number, ph: number, rad: number, mat: THREE.Material) => {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          pts.push(
            new THREE.Vector3(
              Math.cos(a) * R * (1 + 0.2 * Math.sin(3 * a + ph)),
              Math.sin(a) * R * 0.8,
              Math.sin(2 * a + ph) * 1.1
            )
          );
        }
        const m = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 220, rad, 8, true),
          mat
        );
        m.scale.set(1, 1, 0.3);
        return m;
      };

      // S1 ribbons over a red base
      (() => {
        const g = new THREE.Group();
        const r = [
          ribbon(2.7, 0, 0.2, M(0x6a30c8, 0.75, 0.2)),
          ribbon(2.4, 1.7, 0.16, M(0xa83a98, 0.65, 0.24)),
          ribbon(2.9, 3.1, 0.18, M(0xd9602c, 0.6, 0.3)),
          ribbon(2.2, 4.4, 0.12, M(0x3f4ad0, 0.75, 0.18)),
        ];
        r.forEach((m, i) => {
          m.position.set(-0.7 + i * 0.12, 0.4, -0.5);
          g.add(m);
        });
        g.add(mk(new THREE.SphereGeometry(1.7, 48, 32), M(0x7d1118, 0.2, 0.28), 0.5, -3.5, -1.2));
        SC[0] = {
          g,
          tick: (t: number) => {
            r.forEach((m, i) => {
              m.rotation.y = t * (0.35 + i * 0.08) + i;
              m.rotation.x = Math.sin(t * 0.6 + i) * 0.35;
              m.rotation.z = t * 0.18 * (i % 2 ? -1 : 1);
            });
          },
        };
      })();

      // S2 pebbles
      (() => {
        const g = new THREE.Group();
        const pal = [0x8d9c3a, 0x2c4fb0, 0xe5773a, 0x4f9d7c, 0x2b2b3d, 0xa08c5a, 0x6e86c8];
        const geos = [
          new THREE.IcosahedronGeometry(0.17, 0),
          new THREE.BoxGeometry(0.28, 0.28, 0.28),
          new THREE.SphereGeometry(0.17, 12, 8),
        ];
        const ps: THREE.Mesh[] = [];
        const cells: [number, number][] = [];
        for (let cx = -5; cx <= 5; cx += 2.5) {
          for (let cy = -2.6; cy <= 2.6; cy += 2.2) {
            if (Math.abs(cx) < 2.4 && Math.abs(cy) < 1.4) continue;
            cells.push([cx, cy]);
          }
        }
        cells.forEach((c, k) => {
          const baseColor = pal[k % pal.length];
          const numPebbles = 16;
          for (let i = 0; i < numPebbles; i++) {
            const m = mk(
              geos[Math.floor(rnd() * 3)],
              M(
                new THREE.Color(baseColor).offsetHSL(
                  (rnd() - 0.5) * 0.06,
                  0,
                  (rnd() - 0.5) * 0.12
                ),
                0.1,
                0.55
              ),
              c[0] + (rnd() - 0.5) * 1.8,
              c[1] + (rnd() - 0.5) * 1.6,
              (rnd() - 0.5) * 1.2
            );
            m.userData = { s: rnd() * 6 };
            ps.push(m);
            g.add(m);
          }
        });
        (
          [
            [0xe5773a, -1.6, 0.5],
            [0x2c4fb0, 1.5, -0.5],
            [0x4f9d7c, 0.4, 1.2],
          ] as [number, number, number][]
        ).forEach((b) => {
          const m = mk(
            new THREE.SphereGeometry(1.1, 40, 28),
            M(b[0], 0.3, 0.2),
            b[1],
            b[2],
            -1.2
          );
          m.scale.set(1.4, 0.9, 0.8);
          g.add(m);
          ps.push(m);
          m.userData = { s: b[1], big: 1 };
        });
        SC[1] = {
          g,
          tick: (t: number) => {
            ps.forEach((m) => {
              m.rotation.x = t * 0.5 + m.userData.s;
              m.rotation.y = t * 0.4 + m.userData.s;
              if (m.userData.big) {
                m.position.y += Math.sin(t * 1.2 + m.userData.s) * 0.0025;
              }
            });
            g.position.x = Math.sin(t * 0.3) * 0.25;
          },
        };
      })();

      // S3 dust cloud
      (() => {
        const g = new THREE.Group();
        const nParticles = 7000;
        const p = new Float32Array(nParticles * 3);
        const c = new Float32Array(nParticles * 3);
        for (let i = 0; i < nParticles; i++) {
          const k = new THREE.Color().setHSL(
            0.9 + rnd() * 0.06,
            0.45 + rnd() * 0.3,
            0.62 + rnd() * 0.33
          );
          p[i * 3] = (rnd() + rnd() + rnd() - 1.5) * 4.2;
          p[i * 3 + 1] = (rnd() + rnd() - 1) * 3.6;
          p[i * 3 + 2] = -3 + rnd() * 4.5;
          c[i * 3] = k.r;
          c[i * 3 + 1] = k.g;
          c[i * 3 + 2] = k.b;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
        geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
        const pts = new THREE.Points(
          geo,
          new THREE.PointsMaterial({
            size: 0.07,
            vertexColors: true,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
          })
        );
        g.add(pts);
        const dome = mk(
          new THREE.SphereGeometry(1.5, 48, 32),
          M(0xa994e6, 0.1, 0.35),
          -0.4,
          1.5,
          -2
        );
        const blob = mk(
          new THREE.SphereGeometry(2.1, 48, 32),
          M(0xc274a8, 0, 0.6),
          0,
          -0.2,
          -2.4
        );
        blob.scale.set(1.4, 1, 0.8);
        g.add(dome, blob);
        SC[2] = {
          g,
          tick: (t: number) => {
            pts.rotation.y = t * 0.12;
            pts.rotation.z = Math.sin(t * 0.3) * 0.08;
            dome.position.y = 1.5 + Math.sin(t * 0.8) * 0.12;
          },
        };
      })();

      // S4 city blocks
      (() => {
        const g = new THREE.Group();
        const box = (
          w: number,
          h: number,
          d: number,
          c: THREE.ColorRepresentation,
          x: number,
          y: number,
          z: number,
          mVal?: number
        ) => {
          const b = mk(new THREE.BoxGeometry(w, h, d), M(c, 0.05, mVal ?? 0.5), x, y, z);
          g.add(b);
          return b;
        };
        for (let i = 0; i < 9; i++) box(1.1, 0.16, 1.1, 0xeceef0, 4.1, -2 + i * 0.24, -0.5);
        for (let i = 0; i < 7; i++)
          box(1.0, 0.17, 1.0, i % 2 ? 0xe8473b : 0xf26a5a, 3.3, -2.3 + i * 0.22, 0.6);
        for (let i = 0; i < 8; i++)
          box(1.5 - i * 0.05, 0.14, 1.3, 0x4cc24a, -3.2 + i * 0.06, -1 + i * 0.2, -0.4).rotation.y = 0.25;
        for (let i = 0; i < 5; i++)
          box(1.5, 0.2, 0.9, 0xe8c63a, -4.2 + i * 0.12, -2.2 + i * 0.25, 0.8);
        box(1.8, 0.7, 1.2, 0xe8c63a, -2.4, -2.4, 1);
        box(1.3, 0.9, 1.1, 0x3b4ca0, -4.6, 0.9, -1);
        box(0.9, 0.9, 0.9, 0x2f6b5a, -3.8, 2.4, -1.5);
        for (let i = 0; i < 12; i++)
          box(
            0.4 + rnd() * 0.5,
            0.06,
            0.4 + rnd() * 0.4,
            [0xe8c63a, 0x3a8a6a, 0xd24a3a, 0x4a5ac0][i % 4],
            -5 + rnd() * 10,
            -2.8 + rnd() * 5.6,
            -2 + rnd()
          );
        SC[3] = {
          g,
          tick: (t: number) => {
            g.rotation.y = Math.sin(t * 0.35) * 0.22;
            g.rotation.x = Math.sin(t * 0.27) * 0.06;
          },
        };
      })();

      // S5 pink cube, liquid and droplets
      (() => {
        const g = new THREE.Group();
        const cube = mk(new THREE.BoxGeometry(3.4, 3.4, 3.4), M(0xb3407d, 0.35, 0.38), 3.2, -1.2, -1);
        cube.rotation.set(0.5, 0.6, 0.15);
        g.add(cube);
        const liq = new THREE.Mesh(new THREE.SphereGeometry(1.5, 72, 52), M(0xc81414, 0.3, 0.16));
        liq.position.set(2.4, -1.6, 0);
        g.add(liq);
        const base = (liq.geometry.attributes.position.array as Float32Array).slice();
        const drops: THREE.Mesh[] = [];
        [
          [-3.8, 0.6, 0.6],
          [-2.6, -1.6, 0.8],
          [1.2, 2.6, 0.7],
          [3.9, 1.9, 0.55],
          [-1.2, 2.3, 0.5],
        ].forEach((d, i) => {
          const m = mk(
            new THREE.SphereGeometry(d[2] * 0.55, 28, 20),
            M(0x1a2de0, 0.2, 0.1),
            d[0],
            d[1],
            0
          );
          m.scale.set(1, 1.25, 0.9);
          m.userData = { i, x: d[0], y: d[1] };
          g.add(m);
          drops.push(m);
        });
        SC[4] = {
          g,
          tick: (t: number) => {
            const a = liq.geometry.attributes.position;
            const v = new THREE.Vector3();
            for (let i = 0; i < a.count; i++) {
              v.set(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
              const n =
                Math.sin(v.x * 2.2 + t * 1.6) *
                Math.cos(v.y * 2.1 + t * 1.3) *
                Math.sin(v.z * 2 + t);
              v.multiplyScalar(1 + n * 0.13);
              a.setXYZ(i, v.x, v.y, v.z);
            }
            a.needsUpdate = true;
            liq.geometry.computeVertexNormals();
            cube.rotation.y = 0.6 + Math.sin(t * 0.5) * 0.2;
            drops.forEach((d) => {
              d.position.y = d.userData.y + Math.sin(t * 1.1 + d.userData.i) * 0.25;
              d.rotation.z = t * 0.6;
            });
          },
        };
      })();

      // S6 geometry still life
      (() => {
        const g = new THREE.Group();
        const ico = mk(new THREE.IcosahedronGeometry(0.9, 0), M(0xe6e7ea, 0, 0.85), 3.6, 2.3, -1);
        g.add(ico);
        const cube = mk(new THREE.BoxGeometry(1.7, 1.7, 1.7), M(0x9aa9c9, 0, 0.8), 3.7, -0.5, -0.5);
        cube.rotation.set(0.3, 0.7, 0);
        g.add(cube);
        const cone = mk(new THREE.ConeGeometry(0.75, 1.5, 4), M(0x3a477a, 0.1, 0.5), -0.9, -2.3, 0.5);
        cone.rotation.set(0.3, 0.4, 2.6);
        g.add(cone);
        const ring = mk(new THREE.TorusGeometry(0.7, 0.42, 24, 40), M(0xc9d43a, 0, 0.4), -3.9, -2.2, 0.5);
        ring.rotation.x = 1.0;
        g.add(ring);
        const orb = mk(new THREE.SphereGeometry(0.55, 32, 24), M(0x8a79c8, 0.3, 0.2), -0.6, 2.3, -1.4);
        g.add(orb);
        const knot = mk(new THREE.TorusKnotGeometry(0.7, 0.22, 160, 18), M(0xdfe6f0, 1, 0.1), 0.4, 0.2, -0.6);
        g.add(knot);
        const arc = mk(
          new THREE.RingGeometry(1.6, 1.8, 48, 1, 0, Math.PI),
          new THREE.MeshStandardMaterial({
            color: 0xcfd8ea,
            transparent: true,
            opacity: 0.35,
            side: THREE.DoubleSide,
          }),
          -4.2,
          1.7,
          -1
        );
        g.add(arc);
        SC[5] = {
          g,
          tick: (t: number) => {
            ico.rotation.set(t * 0.4, t * 0.3, 0);
            cube.rotation.y = 0.7 + t * 0.25;
            cone.rotation.y = t * 0.4;
            ring.rotation.z = t * 0.5;
            knot.rotation.set(t * 0.4, t * 0.35, 0);
            orb.position.y = 2.3 + Math.sin(t) * 0.15;
          },
        };
      })();

      // S7 dark glossy still life
      (() => {
        const g = new THREE.Group();
        const tor = mk(new THREE.TorusGeometry(1.05, 0.38, 20, 64), M(0x4a4ee8, 0.6, 0.18), -2.9, 0.9, -0.4);
        tor.rotation.x = 1.1;
        g.add(tor);
        const tg = new THREE.TorusGeometry(1.05, 0.38, 20, 64);
        const tp = tg.attributes.position;
        const tc: number[] = [];
        for (let i = 0; i < tp.count; i++) {
          const k = new THREE.Color().setHSL(
            0.62 + 0.1 * Math.sin(tp.getX(i) * 2.4),
            0.8,
            0.5 + 0.12 * Math.sin(tp.getY(i) * 3)
          );
          tc.push(k.r, k.g, k.b);
        }
        tg.setAttribute("color", new THREE.Float32BufferAttribute(tc, 3));
        tor.geometry = tg;
        tor.material = M(0xffffff, 0.5, 0.22, { vertexColors: true });

        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 5;
          pts.push(
            new THREE.Vector3(
              Math.cos(a) * (1.1 + i * 0.035),
              i * 0.09 - 1.7,
              Math.sin(a) * 0.5
            )
          );
        }
        const coil = mk(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.13, 10, false),
          M(0xe8582c, 0.5, 0.25),
          -3.7,
          0.3,
          -0.8
        );
        g.add(coil);

        const cl: THREE.Mesh[] = [];
        for (let i = 0; i < 6; i++) {
          const s = mk(
            new THREE.SphereGeometry(0.38, 28, 20),
            M(i % 2 ? 0x5a4ae0 : 0x2d3fb8, 0.4, 0.12),
            3.55 + Math.cos(i * 1.05) * 0.32,
            1.3 + Math.sin(i * 1.05) * 0.32,
            -0.4
          );
          g.add(s);
          cl.push(s);
        }
        const flame = mk(new THREE.TorusGeometry(1.3, 0.3, 14, 40, 3.8), M(0xe84a2a, 0.5, 0.3), -0.3, 2.3, -1.4);
        g.add(flame);

        const lp: THREE.Vector2[] = [];
        for (let i = 0; i <= 10; i++) {
          lp.push(
            new THREE.Vector2(
              Math.sin((i / 10) * Math.PI) * 0.26 + 0.001,
              (i / 10 - 0.5) * 1.5
            )
          );
        }
        const latheCap = new THREE.Mesh(new THREE.LatheGeometry(lp, 24), M(0xd04a9a, 0.4, 0.15));
        latheCap.position.set(3.2, -1.3, -0.2);
        latheCap.rotation.z = -0.5;
        g.add(latheCap);

        (
          [
            [0x24c8a8, -4.7, -0.9, 0.22],
            [0x3fb0d8, -0.9, 2.8, 0.2],
            [0x2fd0a0, 3.0, 2.9, 0.17],
          ] as [number, number, number, number][]
        ).forEach((b) => {
          g.add(mk(new THREE.SphereGeometry(b[3], 20, 14), M(b[0], 0.2, 0.12), b[1], b[2], -0.2));
        });

        SC[6] = {
          g,
          tick: (t: number) => {
            tor.rotation.z = t * 0.5;
            coil.rotation.y = t * 0.5;
            flame.rotation.z = t * 0.3;
            latheCap.rotation.y = t * 0.4;
            cl.forEach((s, i) => {
              s.position.y = 1.3 + Math.sin(i * 1.05 + t * 1.2) * 0.34;
            });
          },
        };
      })();

      SC.forEach((s) => {
        s.g.visible = false;
        scene!.add(s.g);
      });
      glReady = true;
    } catch (e) {
      glReady = false;
      console.warn("WebGL unavailable in PromoFilm", e);
    }

    /* ================= timeline renderer ================= */
    let lastIdx = -1;

    function renderTimeline(t: number) {
      let idx = 0;
      for (let i = 0; i < ST.length; i++) {
        if (t >= ST[i]) idx = i;
      }
      const ls = t - ST[idx];
      let a = RECT[idx];
      let b = a;
      let u = 1;

      for (let i = 1; i < ST.length; i++) {
        const q = pr(t, ST[i] - 0.25, ST[i] + 0.45);
        if (q > 0 && q < 1) {
          a = RECT[i - 1];
          b = RECT[i];
          u = eio(q);
        }
      }

      const rc = [0, 1, 2, 3].map((k) => lerp(a[k], b[k], u));
      const ein = eo(pr(t, 0, 0.7));
      const eout = 1 - eo(pr(t, END - 0.5, END));
      const vis = ein * eout;

      cardEl.style.left = rc[0] + "px";
      cardEl.style.top = rc[1] + "px";
      cardEl.style.width = rc[2] + "px";
      cardEl.style.height = rc[3] + "px";
      cardEl.style.opacity = String(vis);
      cardEl.style.transform = "scale(" + lerp(0.9, 1, ein) + ")";
      cardEl.style.filter = "blur(" + (1 - vis) * 8 + "px)";
      cardEl.style.setProperty("--sx", -30 + ((t * 22) % 160) + "%");

      if (idx !== lastIdx) {
        lastIdx = idx;
        bgcEl.style.background = BG[idx];
        cts.forEach((c, k) => {
          if (c) c.style.visibility = k === idx ? "visible" : "hidden";
        });
        hdEl.textContent = TITLE[idx];
        if (SC[0]) {
          SC.forEach((s, k) => {
            s.g.visible = k === idx;
          });
        }
      }

      if (UP[idx]) {
        UP[idx](ls);
      }

      const cf = eo(pr(ls, 0, 0.45));
      if (cts[idx]) cts[idx]!.style.opacity = String(cf);
      hdEl.style.opacity = String(cf);

      capEl.textContent = CAP[idx];
      const cp = eo(pr(ls, 0.5, 1)) * eout;
      capEl.style.opacity = CAP[idx] ? String(cp) : "0";
      capEl.style.transform =
        "translateX(-50%) translateY(" + (1 - cp) * 8 + "px)";

      const ctp = idx === 6 ? eo(pr(ls, 1.5, 2.1)) * eout : 0;
      ctaEl.style.opacity = String(ctp);
      ctaEl.style.transform =
        "translateX(-50%) translateY(" + (1 - ctp) * 10 + "px)";

      let ov = 0;
      for (let i = 1; i < ST.length; i++) {
        ov = Math.max(ov, 1 - Math.abs(t - ST[i]) / 0.32);
      }
      swapEl.style.opacity = String(clamp(ov));

      if (glReady && renderer && scene && camera) {
        if (SC[idx]) {
          SC[idx].tick(t);
        }
        camera.position.x = Math.sin(t * 0.2) * 0.35;
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
      }
    }

    // Responsive scaling
    const resizeObserver = new ResizeObserver(() => {
      if (film && stage) {
        stage.style.transform = "scale(" + film.clientWidth / 736 + ")";
      }
    });
    resizeObserver.observe(film);
    stage.style.transform = "scale(" + film.clientWidth / 736 + ")";

    let T = 0;
    let last = 0;
    let animId: number;

    function tick(ts: number) {
      const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
      last = ts;
      T += dt;
      if (T >= END) {
        T = 0;
      }
      renderTimeline(T);
      animId = requestAnimationFrame(tick);
    }

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      if (renderer) {
        renderer.dispose();
      }
    };
  }, []);

  return (
    <div className="tedora-promo-container">
      <div
        ref={filmRef}
        className="film"
        role="img"
        aria-label="Tedora Limited: high-scale software engineering, mobile apps, Flutter, React Native, and enterprise infrastructure."
      >
        <div ref={stageRef} className="stage">
          <div ref={bgcRef} className="bgc" />
          <canvas ref={canvasRef} id="gl" className="gl-canvas" width="1472" height="828" />
          <div className="brand">Tedora</div>
          <div ref={cardRef} className="glass">
            <div ref={hdRef} className="hd" />
            <div className="mn">
              <i />
              <i />
              <i />
            </div>
            <div ref={(el) => { cRefs.current[0] = el; }} className="ct" id="c1" />
            <div ref={(el) => { cRefs.current[1] = el; }} className="ct" id="c2" />
            <div ref={(el) => { cRefs.current[2] = el; }} className="ct" id="c3" />
            <div ref={(el) => { cRefs.current[3] = el; }} className="ct" id="c4" />
            <div ref={(el) => { cRefs.current[4] = el; }} className="ct" id="c5" />
            <div ref={(el) => { cRefs.current[5] = el; }} className="ct" id="c6" />
            <div ref={(el) => { cRefs.current[6] = el; }} className="ct" id="c7" />
          </div>
          <div ref={capRef} className="cap" />
          <div ref={ctaRef} className="cta">
            <span>Start a project</span>
            <span style={{ opacity: 0.75, fontWeight: 500 }}>tedoraltd.com</span>
          </div>
          <div ref={swapRef} className="swap" />
        </div>
      </div>
    </div>
  );
}
