# Coral Abacus – The Mystery of the Bioluminescent Reef

A complete, polished 2D action-puzzle browser game built with **HTML5 Canvas**, **CSS3**, **Vanilla JavaScript**, and **Web Audio Synthesis**.

---

## Game Overview

Deep beneath the ocean lies an ancient bioluminescent coral civilization powered by **Atoll-Current Abacus** networks. As the reef's currents begin to flicker and its Great Ledger becomes unstable, you play as a young underwater explorer diving through five distinct chambers to restore balance before the ancient ledger locks.

- **Format:** Single-screen 2D gameplay per level (`1280 × 720` logical resolution, responsive 16:9 viewport)
- **Genre:** Stealth & Mathematical Action-Puzzle
- **Zero External Dependencies:** Runs directly via `index.html` (`file://` or any static HTTP server)

---

## Controls

| Input | Action |
|---|---|
| `A` / `D` or `←` / `→` | Move along reef shelves (or slide selected abacus bead) |
| `Shift` (Hold) | Swim-dash faster (generates higher noise) |
| `W` / `↑` | Climb coral ladders / select upper rail in Abacus |
| `S` / `↓` | Climb down / crouch sneak / select lower rail in Abacus |
| `SPACE` | Hide inside glowing kelp & anemone alcoves |
| `E` | Open or close nearby Abacus node |
| `Tab` | Switch Abacus columns while interacting |
| `Mouse Drag / Click` | Slide Abacus beads smoothly (slow = quiet, fast = loud) |
| `R` | Restart current chamber |
| `ESC` | Pause game or step back from Abacus |

---

## Core Mechanics

### 1. Atoll-Current Abacus
- Every abacus contains **vertical columns** composed of **horizontal rails** with numbered beads.
- Beads slid past the center golden threshold onto the **right (glowing active side)** add their value (including negative counter-beads in Levels 4–5) to that column's **Current Sum**.
- Non-crossing physical bead collision prevents beads from overlapping or leaving their rails.
- Match every column's **Current Sum** to its **Target Sum** to balance the node.

### 2. Sound-Sensitive Sentry AI
- Nautilus acoustic sentries transition across 6 states: `IDLE`, `PATROL`, `SUSPICIOUS`, `INVESTIGATING`, `ALERT`, and `RETURN` (plus `RESTING` on victory).
- Movement speed, resonant shell floors, and fast bead clacking emit acoustic ripple rings.
- Line-of-sight cones are occluded by solid reef floors, pillars, and closed tide barriers.
- Crouching inside glowing **Kelp Alcoves** (`SPACE`) conceals you from sentry sight.

### 3. Calcifying Tide Barriers
- Animated coral crystal gates cycle predictably through `OPEN` → `WARNING` (amber countdown) → `GROWING` → `CLOSED` → `RETRACTING`.
- Barriers block movement and sentry vision while solidified and safely nudge players aside so you are never permanently trapped.

---

## The Five Reef Chambers

1. **Level 1 – The Quiet Reef** (`Easy`): Sunlit coral garden introducing abacus interaction and ladder traversal across 2 nodes.
2. **Level 2 – The Sentry Walk** (`Medium`): Two-tier walkway guarded by 2 acoustic sentries, kelp hiding alcoves, and calcifying tide barriers.
3. **Level 3 – The Shifting Shelves** (`Medium-Hard`): Elevated coral tiers with periodic ocean current streams and 3 interconnected nodes (Crown Node unlocks after Lower & Mid Nodes are balanced).
4. **Level 4 – The Echoing Abyss** (`Hard`): Deep-sea ruins featuring resonant shell walkways (double noise unless crouched), negative counter-beads, 3 sentries, and 4 abacus nodes.
5. **Level 5 – The Final Ledger** (`Very Hard`): Grand golden sanctum with 4 outer Pillar Nodes (+25s Ledger Stability each) that unseal the 4-column Final Master Ledger under a live countdown timer.

---

## Project Structure

```text
coral-abacus/
├── index.html
├── README.md
├── styles/
│   ├── main.css
│   ├── menu.css
│   └── game.css
├── js/
│   ├── main.js
│   ├── gameEngine.js
│   ├── gameState.js
│   ├── inputManager.js
│   ├── player.js
│   ├── animationManager.js
│   ├── abacus.js
│   ├── puzzleManager.js
│   ├── sentryAI.js
│   ├── tideBarrier.js
│   ├── collisionManager.js
│   ├── levelManager.js
│   ├── uiManager.js
│   ├── audioManager.js
│   └── saveManager.js
├── assets/
│   ├── audio/
│   ├── backgrounds/
│   ├── characters/
│   ├── effects/
│   ├── enemies/
│   └── objects/
└── tests/
    ├── game.test.js
    ├── gameplay_sim.test.js
    └── e2e_browser.test.js
```

---

## Running & Testing

### Play in Browser
- Open `index.html` directly in any modern desktop browser, **or**
- Serve locally with Node/Python:
  ```bash
  npx serve .
  # or
  python -m http.server 8080
  ```

### Run Automated Test Suites (Node.js 22+)
```bash
node --test tests/game.test.js tests/gameplay_sim.test.js
node --test tests/e2e_browser.test.js
```
