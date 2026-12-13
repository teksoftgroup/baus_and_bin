# Baus & Bin: expansion plan

## Where we are today
- Pure client-side JS, no build step. `index.html` loads scripts in order; `game/bootstrap.js` creates `Phaser.Game`.
- Phaser **3.17.0** (2019) in `lib/phaser.min.js`, Arcade Physics, 800x600, `pixelArt: true`.
- `TitleScene` (`game/scenes/scene1.js`): preloads *all* assets, creates *all* animations, shows the menu.
- `GameScene` (`game/scenes/scene2.js`): ship, 3 green enemies, beam shooting, score, respawn. No levels, no HP, no game over.
- Objects: `Beam`, `Explosion` (Sprite subclasses in `game/objects/`).
- `game/main.js` is the old prototype and is not loaded. It is dead code.

### Art style to match
Hand-drawn, kid-made look: thick black outlines, bright flat colors, round grumpy faces, orange/red "fin" tails.
Sprite sheets are horizontal strips (ship 2 frames 200x57, enemy 6 frames 61x45, enemy2 3 frames 59x45, explosion 8 frames 48x48, beam 5 frames 66x31).

### Issues found while reading (fix in Phase 0)
- `scene1.js` loads `play-button.png` and `play-button-black.png`, which don't exist (404s).
- Ship collides using its full 200x57 box, which feels unfair. Set a smaller body (`setSize`/`setOffset`).
- Enemies move by editing `x` directly rather than using physics velocity.
- Hit enemies are always instantly respawned, so there is no HP and no game over.
- Beam is only destroyed at the right edge. Beam speed is fixed at 250.
- Animations are created in `TitleScene`. A restart or a direct start of `GameScene` would break.
- Unused assets: `rocket2`, `bad_guy_f2-4`, `bad_guy2`, `shipsprite__`, `bad_guy_2`.
- Music has `loop: false`, so it ends mid-game.

## Phaser decision
- **Recommended: stay on Phaser 3, upgrade 3.17 -> 3.90** (last v3 release, a drop-in `phaser.min.js` swap).
  This gives fixes for Arcade Physics, input and audio, and keeps the no-build setup.
- Phaser 4 (released April 2026) is out, but its main changes are in the WebGL renderer. We don't need it for a 2D arcade game. Revisit later.
- Test the 3.90 swap first, in its own commit, before any new features.

## Target architecture (still no build step, plain `<script>` tags)
```
game/
  config/    settings.js (tunables), enemyTypes.js, powerupTypes.js, levels.js   <- data tables
  scenes/    BootScene (load + animations), TitleScene, GameScene, HudScene, GameOverScene
  objects/   Beam, Explosion, Enemy, Boss, PowerUp, Shield
  systems/   WaveSpawner, PowerUpManager, ScoreManager
```
New content is added by **adding a row to a data table**, not by writing new code.
That fits the earlier commit "added the ability to add more enemies".

## Phases

### Phase 0: Foundation (DONE)
1. Swap in Phaser 3.90 and verify the game still runs.
2. Fix the issues above. Move assets and animations to a `BootScene`. Delete `main.js`.
3. Add a local dev server note (`python3 -m http.server`), since audio and images need http, not `file://`.
4. Add player HP, with lives shown on a HUD, plus a game-over screen and restart.

### Phase 1: More bad guys (DONE; enemy table in game/config/enemyTypes.js, placeholder art from tools/make_sprites.mjs)
Each enemy type is defined by `{sprite, hp, speed, movement, fireRate, score}`.

| Enemy | Look | Behavior |
|---|---|---|
| Green Grump (exists) | green face, yellow fin | straight line, 1 HP |
| Purple Grump (art exists, `badsprite2`) | purple face | sine-wave, 2 HP |
| Spinner | round, spiky, spinning | fast zig-zag, 1 HP |
| Shooter | frowning with a cannon | stops at the right side and fires slow shots |
| Charger | red, angry | locks onto the ship's Y, then dashes |
| Splitter | large | splits into 2 small ones when killed |
| Boss (art exists, `bad_guy_boss`) | huge purple face with dotted hair | HP bar, multi-phase attacks, one per 5 levels |

Also: enemy bullet sprite and a hit-flash (tint white for 80 ms) to show damage.

### Phase 2: Power-ups (DONE; table in game/config/powerupTypes.js, logic in game/systems/powerups.js) (drops from killed enemies, about 15% chance, float left)
| Pickup | Effect |
|---|---|
| Shield bubble | absorbs 1-3 hits, visible bubble sprite around the ship |
| Rapid fire | shorter cooldown for 8 s |
| Triple shot | 3 beams in a spread for 10 s |
| Heart | +1 HP |
| Bomb | clears the screen, big explosion |
| Magnet | pulls pickups in |
| Score x2 | 10 s |
| Speed boost | faster ship movement for 8 s |

Implementation: one `PowerUp` class driven by `powerupTypes.js`, a timed-effects list shown on the HUD.

### Phase 3: Upgrades (DONE: shop.js, pilot.js, save.js, upgradeTypes.js) (permanent, bought between levels with collected "energy pellets")
An upgrade screen shows after each level.
- Beam damage (levels 1-5)
- Fire rate
- Ship speed
- Max HP
- Shield capacity
- Pickup duration
- **Baus / Bin choice** at the start: two characters with slightly different stats (e.g. Baus = tankier, Bin = faster). Both are co-workers, so a co-op / "pick your pilot" screen would fit the theme.

Save upgrades and high score in `localStorage` (still no backend).

### Phase 4: Levels (DONE; level data in game/config/levels.js, runner in game/systems/levelManager.js)
`levels.js` describes each level as waves: `{time, enemyType, count, pattern}`, plus a background tint or parallax speed, plus a boss every 5th level.
- Level intro banner ("LEVEL 2") and a level-clear screen with stats.
- Difficulty ramps by adding enemy types first, then HP and speed.
- Start with 5 levels + 1 boss, so the scope stays finishable.

### Phase 5: Polish (DONE except per-level music)
Screen shake on hit, pickup and upgrade sounds (`upgrade.wav` already exists), parallax layers, pause menu, volume option on the Options button, mobile touch controls, looped music per level.

## New sprites needed (match existing style)
Enemies: spinner, shooter, charger, splitter (+ 2 small), boss 2.
Pickups: shield, heart, bolt, bomb, magnet, energy pellet.
Other: shield bubble, enemy bullet, triple-shot beam, HUD heart, upgrade icons, Bin portrait + Baus portrait, second ship color.

**Open question: who makes the art?** Options:
1. Your kid draws them, since the current art has real charm. We use the same strip format, and I add a script to slice and normalize them.
2. I generate placeholder sprites in code (canvas, thick outlines, flat colors) so the game is playable, and your kid redraws them over time. This is the fastest way to keep moving.
3. A mix: I do pickups and UI, and your kid does enemies and the boss.

## Suggested order
Phase 0 -> Phase 1 (2-3 new enemies) -> Phase 4 (level system, so enemies have somewhere to live) -> Phase 2 -> Phase 3 -> Phase 5.
Each phase ends in a playable game and one commit.

## Later additions
- Cave level (level 3, procedural tunnel built from top/bottom_platform.png) and the space worm enemy.
- Tablet support: responsive fullscreen canvas, touch controls, Add-to-Home-Screen app (manifest + icons), rotate hint.
- Stages and story (4 stages x 3 levels, a boss ending each stage, difficulty rising per stage via `speedMult/hpBonus/countBonus/bulletMult/shotDelayMult`), intro story, a journey map (`game/scenes/map.js`: shown at the start to pick an unlocked stage, and between levels with the ship flying to the next planet), star ratings (3 stars = no life lost).
- Stage 2 asteroids (big -> medium -> small -> gone), distant planets and a nebula per stage (`game/systems/backdrop.js`), Earth shrinking behind you in level 1 and Earth 2.0 appearing before the last boss.
- Three new bosses (Rock King, Worm Queen, Mothership) driven by `phases` data, plus the Mega Man style CHARGE SHOT power-up (20 s timed, one is guaranteed at every boss).
- Art still to be redrawn by the kid: asteroids, the 3 new bosses, the planets sheet.
- Feedback round: coins renamed to ENERGY pellets (green orb; still saved as `coins`), SHIELD count in the HUD before the hearts, background planets drawn behind everything and much rarer (stage 1 shows only Earth), map re-laid out so Earth 2.0 is in the far corner with a light-year distance (`LIGHT_YEARS`).
- Level end sequence: banner, then free flying to collect pickups (they drift slowly; waits until all are taken, max 8 s), 3-2-1 countdown, hyperdrive (light streaks, ship shrinks away, white flash), then the map fades in from white and the rocket flies to the next planet with an engine sound and spark trail. Map taps use one scene-wide listener (zones did not work on iPad); scripts carry a `?v=` cache-buster in index.html (bump it when you change JS, so Safari fetches the new files).
- Explorer mode, steps 1 and 2 (endless run + planet discovery + Planetarium) are DONE. Next: step 3 (run perks every 5 LY, missions) and step 4 (daily route seeded by date, cosmetic unlocks).
- Credits scroll after beating the final boss (game/scenes/credits.js, text in game/config/credits.js), then the win screen.
- Explorer step 3 DONE: run perks (11 perks, pick 1 of 3 each sector, perkscene) and missions (3 per run, MissionTracker). Step 4 (daily route, cosmetics) still open.
