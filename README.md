# Automatic Sports Lottery Generator

**Hosted by:** Ghopkhali Sports Arena  
**Website Design by:** Shadat Fatih  
**PDF & Image Credit:** Shadat Fatih

A focused, automatic random sports team lottery generator built with React, TypeScript, Vite, and Tailwind CSS.

## How It Works

1. **Tournament Information**: Enter Tournament Name, Sport (`Football`, `Cricket`, `Badminton`, `Esports`, or `Other`), and optional Lottery Title.
2. **Player Entry**: Paste or type player names (one per line) into the roster box, load sample players, import `.csv`/`.txt` files, or edit/remove individual names.
3. **Team Size (2–11)**: Select any squad size from `2 Players Per Team` up to `11 Players Per Team`.
4. **Automatic Team Calculation**: Automatically calculates the exact number of teams (e.g., `12 Players ÷ 2 Per Team = 6 Teams`) and provides remainder handling options if the player count is not evenly divisible.
5. **Run Lottery**: Shuffles all eligible players using cryptographic Fisher-Yates randomization and generates numbered teams (`TEAM 01`, `TEAM 02`, ...).
6. **Results, Export & Share**:
   - **RE-DRAW LOTTERY**: Reshuffles all players on demand.
   - **DOWNLOAD LOTTERY PDF**: Multi-page A4 vector PDF export (`jspdf`) with zero cut-off names or overlapping cards.
   - **DOWNLOAD LOTTERY IMAGE**: High-resolution gold/black/white PNG poster export (automatically splits into readable parts for large tournaments).
   - **SHARE & COPY**: Copy formatted text, share via WhatsApp, Native Share, or URL-hash share link.

## Local Development

```bash
npm install
npm run dev
```

## Build & Preview

```bash
npm run build
npm run preview
```

## GitHub Pages Deployment

Configured with `base: process.env.VITE_BASE_PATH || './'` in `vite.config.ts` and `.github/workflows/deploy.yml` (Node.js 20, `package-lock.json` included).
