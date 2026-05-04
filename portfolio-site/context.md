# Project Context: Tedora Limited Portfolio Site

## Overview
**Tedora Limited** is a premium, multi-disciplinary technology firm specializing in high-scale software engineering, strategic research, and innovative growth solutions. This repository contains the source code for the firm's official portfolio website.

The site is designed to be a high-fidelity visual experience that double-hats as a lead generation and client management platform.

## Core Functionalities
- **Brand Storytelling:** Deep-dive pages for Services (`about.html`), Case Studies (`work.html`), and Insights (`insights.html`).
- **Lead Generation:** Integrated `contact-form.js` that captures user inquiries and persists them to a secure database.
- **Admin HQ:** A protected dashboard (`admin.html`) for the Tedora team to manage leads, track pipeline velocity, and monitor system diagnostics.
- **Proposal Automation:** A custom composer within the Admin HQ that generates and dispatches trackable, professional proposals (`proposal.html`) to prospects via Supabase Edge Functions.

## Technical Architecture

### Architecture Layout
```mermaid
graph TD
    subgraph Frontend_Client
        Vite[Vite Build System]
        HTML[Multi-page HTML<br/>(Core + Admin + Proposals)]
        CSS[Vanilla CSS & Webflow Fragments]
        JS[Modular JS Components<br/>(contact-form, supabase-config)]
    end

    subgraph Backend_Infrastructure
        Auth[Supabase Auth<br/>(Magic Links/OTP)]
        DB[(PostgreSQL DB<br/>leads, proposals, tracking)]
        Edge[Edge Functions<br/>(Deno/TypeScript - Email Dispatch)]
    end

    subgraph External_Services
        Vercel[Hosting & Deployment]
        Umami[Privacy-focused Analytics]
        SMTP[Email Delivery Service]
    end

    HTML --> JS
    JS --> Auth
    JS --> DB
    JS --> Edge
    Edge --> SMTP
    Vite -.-> HTML
```

### Project Structure
```mermaid
graph TD
    Root[portfolio-site/]
    
    subgraph Source_Files
        Root --> Pages["Core Pages (HTML)"]
        Pages --> P1[index.html]
        Pages --> P2[about.html]
        Pages --> P3[work.html]
        Pages --> P4[insights.html]
        Pages --> P5[admin.html]
        Pages --> P6[proposal.html]
        
        Root --> Logic["Business Logic (JS)"]
        Logic --> L1[supabase-config.js]
        Logic --> L2[contact-form.js]
    end

    subgraph Backend_Config
        Root --> SB[supabase/]
        SB --> Functions[functions/send-proposal]
        Root --> Schema[supabase_schema.sql]
    end

    subgraph Tooling
        Root --> V[vite.config.js]
        Root --> PJ[package.json]
        Root --> VJ[vercel.json]
    end
```

## Maintenance & Housekeeping

### Recommended File Removals
The following files appear to be redundant, temporary, or debug-related and should be removed to maintain a clean production environment:

1.  **Scraped Backups:**
    - `about_scraped.html`
    - `insights_scraped.html`
    - `work_scraped.html`
    *(These are usually artifacts from Webflow export/scraping and are superseded by the main HTML files.)*

2.  **Debug Logs:**
    - `vite_debug.log`
    *(Temporary log file from build/dev issues.)*

3.  **Scratch / Temp Scripts:**
    - `scratch/` directory (contains `check-db.js`)
    *(Internal testing scripts that shouldn't be in the production repo.)*

4.  **Environment Examples:**
    - `.env.example`
    *(Only keep if needed for new developers; otherwise, use a secure vault.)*

## Deployment
Deployed via **Vercel** with automatic builds triggered by the Vite configuration. Database and serverless functions are managed via the **Supabase** CLI and dashboard.

## Antigravity Memory & Implementation Context
A dedicated file **`antigravity.md`** has been created in the root directory. 
**Future AI Agents:** You MUST read `antigravity.md` to understand the precise styling mechanics, theming rules, UI constraints (like the fluid typography scaling and animation state machines), and the centralized monitoring implementation before making any frontend architectural changes.
