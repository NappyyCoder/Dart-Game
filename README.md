# Dartboard Scorer

Interactive web scoreboard for real-life multiplayer darts. Tap the board as you throw — no backend required.

## Features

- Clickable SVG dartboard (singles, doubles, triples, bull, miss)
- Number pad fallback for quick entry
- **Game modes:** X01, Around the Clock, Cricket, Shanghai, Pub Night, Smoke Session
- **Board themes:** Classic, Neon, Midnight, Arctic, Sunset, Pub Night, Smoke
- Drinking animations: sip, give, cheers, chug with pouring pints
- Smoking animations: puff, pass, cloud, hotbox — confirm to continue
- 301 / 501 / 701 countdown with best of 1 / 3 / 5
- Double-out / straight-out, optional double-in
- 2–8 named players, 3 darts per turn, who-goes-first picker
- Target highlighting, celebrations, bust/undo, checkout hints
- Match stats, throw log, optional turn timer, sound effects
- Match state saved in `localStorage`

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Build

```bash
npm run build
npm run preview
```

## How to play

1. Add players and choose match options on the setup screen.
2. Tap board segments (or use the number pad) for each dart.
3. Busts restore the turn-start score and end the turn.
4. Finish on a double when double-out is enabled.
5. First to win enough legs takes the match.
