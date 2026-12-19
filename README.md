# Baus & Bin

A space shooter made with Phaser 3 (3.90). Pure client-side JavaScript, no build step.

## Run it
Browsers block audio and image loading from `file://`, so serve the folder:

    python3 -m http.server 8000

then open http://localhost:8000

Controls: arrow keys or WASD to move, SPACE to shoot, ESC or P to pause (volume sliders are in the pause menu and under OPTIONS on the title). On phones/tablets drag the left half to steer and hold FIRE; add `?touch=1` to try that on a computer. See `PLAN.md` for the roadmap.

## Play on an iPad / tablet
1. On the computer, run `python3 -m http.server 8000` in this folder (leave it running).
2. Find the computer's address: `ipconfig getifaddr en0` (Mac). The tablet must be on the same Wi-Fi.
3. On the tablet open `http://<that address>:8000` (for example `http://192.168.1.23:8000`).
4. For full screen: tap the Share button, then **Add to Home Screen**. The game then opens like an app, full screen and sideways.
   (On Android tablets and computers there is a FULLSCREEN button on the title screen instead.)

Touch controls: drag anywhere on the left half to steer, hold FIRE on the right, tap the PAUSE box to pause.
The home screen icon and name come from `manifest.webmanifest` and `icon-*.png`.
The game only needs the server while loading; to put it online later any static host (GitHub Pages, Netlify) works as is.

## Explorer mode (endless)
Pick EXPLORER MODE on the title screen (or press E). Fly as far as you can: distance in light years is the score, a boss waits every 10 LY, and unknown `?` planets drift by. Fly close to one until the ring fills to scan it and add it to the PLANETARIUM (title screen, or L). Shop upgrades do not apply in Explorer, only the pilot's own traits.
- Run perks (pick 1 of 3 at the start of every sector, they last for the run): `game/config/perks.js` (the effects are in `applyPerk()` in explorer.js). Missions (3 per run, they pay energy): `game/systems/missions.js`.
- Sector rules, boss list and speeds: `EXPLORER` and `ExplorerManager` in `game/systems/explorer.js`.
- Planets are generated from a number (seed): name, rarity, colours, rings and moons in `game/systems/planetgen.js`. Only the seeds are saved.

## Tips
- Edit the credits (names, roles) in `game/config/credits.js`.
- Start at any level (1 to 12): http://localhost:8000/?level=7   (the map also lets you start from any stage you already beat)
- The journey is 5 stages of 3 levels, each ending in a boss: `STAGES` in `game/config/levels.js` (story text, difficulty per stage, map positions in `MAP_LAYOUT`).
- Hold FIRE with the CHARGE SHOT pickup (cyan orb) for a big piercing shot. One pickup is good for 5 charged shots (`shots` in `POWERUPS`), not a timer. Charge timings: `chargeLevel1/2` in `game/config/powerupTypes.js`.
- Bosses are table rows with `phases` in `game/config/enemyTypes.js`; kid art goes in `assets/sprites/boss_*.png` (same file names).
- Add an enemy: `game/config/enemyTypes.js`. Add or tweak levels: `game/config/levels.js`.
- Add a power-up: `game/config/powerupTypes.js` + its effect in `game/systems/powerups.js`.
- Shop upgrades and pilot stats: `game/config/upgradeTypes.js`. Progress is saved in the browser (`localStorage`); clear it with `SAVE.reset()` in the dev console.
- The cave level is `THE CAVE` in `game/config/levels.js` (`cave:` sets speed, length and how narrow it gets). Its generator is `game/systems/cave.js`.
- Regenerate placeholder sprites: `node tools/make_sprites.mjs`
- Feel tuning (ship size, thrust, drag, beam speed/range/cooldown) is in `settings` in `game/bootstrap.js`.

## Backgrounds and buttons
- `assets/images/Space_Background_0..9.png` are 200x200 tileable backdrops. Only Explorer uses them (a random one every sector). Story levels use the classic `background.png`, tinted, with a drifting haze cloud in the stage colour (`nebula` in `STAGES`, see `game/systems/backdrop.js`). They are shown 3x bigger, so the tile repeats exactly once per screen height.
- Buttons use the stone pixel style from `game/systems/ui.js` (`uiButton`, `uiPanel`); the textures are drawn in code.

## Debug mode
Open the game with `?debug=1` (for example `https://game.teksoftgroup.com/?debug=1`). It is remembered on that device; `?debug=0` turns it off.
- an FPS and object counter at the top of the game
- any JavaScript error is printed in a red box at the bottom of the page (works on a phone, even if the game froze)
- buttons in the game: GOD (can't be hurt), PWR (gives the next power-up), LVL- / LVL+ (jump level), KILL (clears the screen), ENERGY (+500), BOX (shows hit boxes)
- every level is open on the map

## Explorer extras
- **Generated bosses**: `game/systems/bossgen.js` builds a boss from a seed out of the kit in `assets/bosskit/`; its arms, eyes and mouth decide its attacks.
- **Galaxies**: `game/systems/galaxygen.js` draws faint spiral / barred / elliptical / ring galaxies far behind the action.
- **Star chart**: `game/config/places.js` lists real places (Proxima Centauri to the edge of the universe) with their distance in light years. Explorer's LY counter finds them as you fly; `game/scenes/chart.js` shows them (title screen, Explorer pause menu, run-over screen).
- No hyperdrive in Explorer: after a sector you grab your pickups and fly on.
- **New elements**: `game/config/elements.js` lists 168 elements beyond the periodic table (119-286): 24 handmade ones first, then 18 more for each of the 8 kinds of help. Made only from rare ore mined on planets with life (see Planet surfaces); scanning planets and bosses give no elements. About one comet in three carries 1-2 ore in its glowing head; fly into it to collect. `game/scenes/elements.js` shows them, 24 to a page with page buttons (Q and E or Page Up and Down flip pages), and the "life on Earth 2.0" meter. Every element is worth about the same share of the 8000 million people. Collection only.
- **Black holes** (Explorer only, `game/systems/blackhole.js`): a rare black hole drifts by with a lensed star field and a glowing accretion disk. Gravity falls off as 1/r², and inside the point of no return (where the pull beats your engines, shown as a red ring when you get close) you fall in, are stretched like spaghetti, and restart in a random sector you already finished (never a later one).
- **Planet surfaces** (Explorer only, `game/systems/surface.js`): some scanned planets show signs of life and offer a LAND prompt you can ignore. Down there it is the same flying and shooting, with a sky (blue, pink or light red), mountains, and solid ground in the planet's colour (or water). Small tentacled aliens made from the boss kit attack, there are no energy pellets, and rare ore crystals lie on the ground: 8 ores refine into a new element. A visit lasts 45 seconds.
- **Saving** (`game/systems/save.js`): progress is kept in localStorage (fast, used by the game) and mirrored to IndexedDB a moment after every write; at start-up the newer copy wins, so clearing localStorage does not lose progress. Each write bumps a revision number. To add a backend later, set `SAVE.uploader = async record => { ...; return true; }`: it is called with the newest save that was not uploaded yet (`record.data` plus `rev`, `updatedAt`, `deviceId`).
- **Difficulty** (`game/config/difficulty.js`): EASY, MEDIUM and HARD, picked above PLAY on the title screen (or with Left / Right) and saved. MEDIUM is the game as made. EASY gives enemies fewer hits, slower speed and bullets, fewer enemies per wave, 20% less boss health and twice the energy drops. HARD adds a hit, speed, enemies and faster shots, and 25% more boss health. It applies to the story only (Explorer is unchanged). Levels cleared on HARD are remembered in `hardStars` for the hard-only badges.
- **Arrival film** (`game/scenes/arrival.js`): after the last boss and the flight to Earth 2.0, a short scene (about 17 seconds, any key skips it) shows the rocket reaching the planet and Baus and Bins home at sunrise, then the credits.
- **Badges** (`game/config/badges.js`, `game/scenes/badges.js`): 34 medals (bronze, silver, gold, platinum) for the story (levels, stages, stars, kills), four that can only be earned on HARD, Explorer (distance, planets, elements, missions) and special moments (docking, landing, a black hole). They are checked after every save, so progress made before badges existed counts too. To add one, add a row to `BADGES`; a badge for a moment in the game is given with `Badges.award('id')`.
- **Story bosses** (`game/config/enemyTypes.js`, `Enemy.enrage` in `game/objects/enemy.js`): each has two phases. At half health the boss stops, cannot be hurt for about 2 seconds, shakes the screen and glows red, then fights harder (more bullets, ring bursts, faster). Boss bullets are red and glow.
- **Space station**: after a boss sector in Explorer a DOCK button appears for 7 seconds (tap it or press D); ignore it and the next sector starts. `game/scenes/station.js`: the lab (Elements), the chart, a shop (`stationshop.js`: repair, shield refill and two perks for ENERGY, for this run only) and LAUNCH. The station grows with Earth 2.0 (more lit windows, more docked ships).
