# Emberwild — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Avapage/makefun-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Avapage/makefun-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberwild** — a 2D top-down survival game in a seeded forest. You wake at
dawn on day one with an axe, an empty pack and five days to live through.
Chop trees, mine stone, pick berries, and build a campfire before the first
night falls — because when the sun goes down the wolves come out of the
treeline, the cold bites, and the only safe place is the ring of firelight.

Survive all five days and the Long Night is behind you. Starve, freeze, or
let the wolves drag you down, and the wild claims you. Every run grows a
different forest from its seed; rain, hunger, warmth and the wolf packs keep
every day tense.

## Run it

```sh
python3 -m http.server -d game
# open http://localhost:8000 in desktop Chrome
```

WASD / arrows — move · Space / click — chop · mine · harvest · strike (aims at the cursor)
E — cook meat at the fire (or eat) · Q — eat · B — bandage · C — crafting menu
T — torch · M — mute · P — pause · R — restart after the end

## Survive

- **Gather** — trees give wood, rocks give stone, bushes give berries (they regrow).
- **Build** — campfire (5 wood + 3 stone) for warmth, light and cooking; log walls that block wolves; a torch to carry light; a spear for longer, harder strikes.
- **Eat** — berries stave off hunger; raw meat cooked at a campfire becomes a hot meal. At zero hunger your health drains.
- **Stay warm** — nights and rain drain warmth; freezing drains health. A campfire restores it fast.
- **Fight** — wolves spawn at night and chase you. A spear kill gives raw meat and hide; hide rolls into bandages.
- **Win** — see the dawn of day six. Score: days × 100, wolves × 25, gathered × 2, built × 15.

Screenshots are staged from the game's own code: `?shot=day|night|build|gather&seed=7`
freezes a real rendered scene for each frame.

## Layout

- `game/` — the playable game as static files (`index.html`, `src/`)
- `game/src/config.js` — every tuning number and colour in one place
- `game/src/world.js` — the seeded forest, day/night clock, needs, weather, win/lose
- `game/src/player.js` — eating, bandages, torch, pack helpers
- `game/src/creatures.js` — wolf behaviour around firelight
- `game/src/craft.js` — the six recipes, checked and applied
- `game/src/render.js` — terrain, entities, night lighting, title/end screens
- `game/src/ui.js` — survival bars, day dial, objective, hotbar, crafting menu
- `game/src/audio.js` — WebAudio-synthesized sounds, no audio files
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot, fixed-step loop, screens
- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

All art is drawn in code and all sound is synthesized — no assets, no network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=khyfqhy8&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
