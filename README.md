# Automatic Sports Lottery Generator

**Host:** Ghopkhali Sports Arena  
**Website Developer:** Shadat Fatih  
**PDF & Image Credit:** Shadat Fatih

An international-standard sports tournament lottery and team allocation web application built with React, TypeScript, Vite, and Tailwind CSS. Designed for zero-backend client-side operation with Local Storage persistence, multi-page A4 vector PDF export, high-resolution PNG tournament poster export, and GitHub Pages compatibility.

## Features

- **Sports Categories**: Football, Cricket, Badminton, Tennis, Basketball, Volleyball, Esports, and custom sport names.
- **Strict 2–11 Players Per Team**: Configurable squad sizes (`2v2` through `11v11`) and preset or custom team counts (`2` to `64` teams) with live required-player calculation.
- **Player Management**: Individual entry with optional jersey numbers, multi-line bulk paste, `.csv` / `.txt` file import, live search, duplicate detection, inline editing, and per-player draw exclusion.
- **Automatic Lottery Engine**: Cryptographic Fisher-Yates shuffle (`crypto.getRandomValues`), zero duplicate assignments, random captain selection, color/emblem assignment, surplus player policies (Reserve Pool, Exclude, Extra Team, Auto-Adjust Size), staged reveal animations, and draw locking.
- **Team Results & Manual Controls**: Reveal all or reveal one team at a time, rename teams, apply Arena team presets or random names, transfer players between teams, promote/demote captains, and manage reserve pools.
- **Export & Share**:
  - **A4 PDF Export**: High-resolution multi-page vector PDF via `jspdf` with automatic page breaks and official credits.
  - **PNG Poster Export**: 2200px high-DPI Canvas tournament poster in gold, black, and white.
  - **Share Tools**: Copy formatted text, copy URL-hash share links, WhatsApp, Telegram, Facebook, and Native Mobile Share.
- **Lottery History**: Automatic Local Storage persistence for past draws, tournament templates, duplication, and re-runs.

## Local Development

```bash
npm install
npm run dev
```

## Production Build & Preview

```bash
npm run build
npm run preview
```

## GitHub Pages Deployment

`vite.config.ts` uses `base: process.env.VITE_BASE_PATH || './'`, allowing deployment at any root domain (Vercel, Netlify) or GitHub Pages repository subpath without broken asset paths.

A ready-to-use GitHub Actions workflow is included at `.github/workflows/deploy.yml`:
1. Push this repository to GitHub.
2. In **Settings → Pages**, set Source to **GitHub Actions**.
3. Push to `main` to build and publish automatically.
