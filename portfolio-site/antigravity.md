# Antigravity Agent Memory & Implementation Context

## Project Overview
**Tedora Limited Portfolio Site** is a premium, multi-disciplinary technology firm website. It functions as a brand storyteller, lead generation platform, and a secure internal admin dashboard.

## Core Implementation Strategy & Directives for Future Agents

### 1. Theme, Styling & UI Aesthetics
- **Framework:** The frontend utilizes Vanilla HTML/CSS with structures likely exported from Webflow. Do **NOT** introduce TailwindCSS or other utility-first frameworks, as the current site relies on global CSS styling and Webflow-generated class structures.
- **Scaling System:** The site uses an adaptive scaling system driven by CSS variables in `index.html`:
  - `var(--size-font)` adjusts the base font size dynamically using `clamp` across different viewport widths (Desktop, Tablet, Mobile Landscape, Mobile Portrait).
  - All measurements should leverage rems (`rem`) or `em` based on this fluid typography root.
- **Cursor & Selection:** Global selection color is defined by `--_theme---cursor-select-bg` and `--_theme---cursor-select-text`. Ensure any new components respect these CSS variables.
- **Smooth Scrolling:** The site employs Lenis Smooth Scroll. If adding modal popups or fixed elements, ensure you handle overscroll behavior (`[data-lenis-prevent]`).
- **Animations:** 
  - Dynamic interactive design elements like the Menu rely heavily on attribute-driven state (e.g., `[data-menu-open="true"]`).
  - Button/Menu item hover effects are built using pseudo-elements (`::before`, `::after`) with complex cubic-bezier transitions (e.g., `cubic-bezier(0.32, 0.72, 0, 1)`). Do **NOT** use simple generic hover states. Maintain the "premium" bouncy/smooth transition feel.
- **Preloader:** There is a FOUC (Flash of Unstyled Content) preloader (`html.rk-preloading`). Ensure new pages implement this correctly.

### 2. Frontend Architecture
- **Build Tool:** **Vite** (`vite.config.js`). It is set up with Rollup multi-page inputs. When creating a new page, you **MUST** add it to `build.rollupOptions.input` in `vite.config.js`.
- **Pages:** `index.html` (Main), `about.html`, `work.html`, `insights.html`, `admin.html`, `proposal.html`, `proposal-template.html`, `privacy.html`, `terms.html`, `404.html`.
- **Assets:** Heavy media assets are stored in the `/public` directory (videos `.mp4`, `.webm`, webp images, and Lottie JSONs). Reference them as absolute paths from the root (e.g., `/ethureum.mp4`).

### 3. Backend & Business Logic
- **Database/Auth:** **Supabase**. The configuration is in `supabase-config.js` utilizing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env`.
- **Data Fetching:** Custom retry logic with exponential backoff (e.g., `getExponentialBackoffDelay`) is implemented for Supabase calls to handle rate-limiting and database locks gracefully. Future agents MUST use or mirror this pattern for robustness when writing DB queries.
- **Monitoring:** A centralized `ErrorLogger` service exists in `supabase-config.js`. Use this instead of simple `console.log` for production-grade error capturing.
- **Serverless:** Edge Functions (Deno/TypeScript) are located in `supabase/functions/` (e.g., `send-proposal`).

### 4. Code Maintenance & Best Practices
- **No JSX / React / Vue:** Stick to Vanilla JS module patterns.
- **Preserve Existing Markup:** Because of the Webflow/Vanilla CSS interplay, do not arbitrarily strip classes or `data-*` attributes unless you fully understand their consequence.
- **Scraped Files:** Files like `about_scraped.html` are backups. Only work on the primary `.html` files.

---
**When asked to modify the site, always check this document first to ensure architectural consistency.**
