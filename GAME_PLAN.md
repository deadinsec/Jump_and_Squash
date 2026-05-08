# Jump and Squash - Updated Game Plan

## Project Structure
- `index.html`
  - Game shell markup only (canvas + HUD + restart button)
  - Loads external `style.css` and `game.js`
- `style.css`
  - Global layout/theme
  - HUD styling
  - Responsive breakpoints for tablet and phone
- `game.js`
  - Constants and runtime state
  - Input handlers
  - Entity factories and systems
  - Game loop (`requestAnimationFrame` + fixed timestep)
  - Physics, collisions, scoring, spawning, rendering
  - High score persistence and phone hint behavior

## Game Loop Architecture
- Uses fixed-step simulation:
  - `FIXED_STEP_MS = 1000/60`
  - `requestAnimationFrame` drives draw calls
- Main flow per fixed update:
  1. Difficulty scaling
  2. Player update
  3. World scroll update
  4. Enemy update
  5. Obstacle collision + score checks
  6. Enemy collision resolution
  7. Spawn systems
  8. Entity cleanup
- Render is visual-only and does not mutate gameplay state.

## Entity Definitions

### Player
- Fields:
  - `x, y, width, height`
  - `vx, vy`
  - `onGround`
  - `prevBottom` (used for stomp checks)
  - `alive`
- Movement actions:
  - Left (`A`/`ArrowLeft`)
  - Right (`D`/`ArrowRight`)
  - Jump (`W`/`ArrowUp`/`Space`)

### Obstacle (Thorn)
- Fields:
  - `x, y, width, height`
  - `passedForScore`
  - `playerWasAirborneDuringPass`
  - `active`
- Behavior:
  - Moves left due to world scroll
  - Any collision with player => game over

### Enemy (Walker)
- Fields:
  - `x, y, width, height`
  - `vx`
  - `isSquashed`
  - `scored`
  - `squashTimerMs`
  - `patrolLeft`, `patrolRight`
  - `active`
- Behavior:
  - Patrols horizontally while world scroll pushes left
  - Can be stomped from top
  - Side/front contact kills player

## Physics & Movement
- Current tuned values:
  - `GRAVITY = 1650`
  - `PLAYER_SPEED = 260`
  - `JUMP_FORCE = 700`
  - `MAX_FALL_SPEED = 900`
  - `GROUND_Y = CANVAS_HEIGHT - GROUND_HEIGHT`
- Rules:
  - Jump only allowed when `onGround === true`
  - Ground snap sets `vy = 0` and `onGround = true`
  - Player x is clamped to canvas bounds

## Collision System
- AABB overlap for all collision checks.

### Enemy: Top Landing vs Side Hit
- Stomp is valid when all are true:
  - Player overlaps enemy
  - Player moving downward (`vy > 0`)
  - Previous frame bottom was above enemy top (`prevBottom <= enemy.top + LANDING_TOLERANCE`)
  - Penetration depth is small (`player.bottom - enemy.top <= MAX_STOMP_PENETRATION`)
- On stomp:
  - Enemy squashed
  - `+10` score once
  - Player bounce (`vy = -JUMP_FORCE * 0.45`)
- Otherwise:
  - Game over (`Hit by enemy`)

### Obstacle Collision
- Any overlap with obstacle:
  - Immediate game over (`Hit by thorn`)

## Scoring Logic
- `+10`: when enemy stomp succeeds (once per enemy).
- `+5`: when obstacle is fully cleared and the player was airborne while crossing obstacle x-range.
- Score updates call high-score check:
  - If `score > highScore`, persist to `localStorage`.

## High Score Feature
- Persistent key: `jumpAndSquashHighScore`.
- Shown in three places:
  - HUD during gameplay
  - Start screen
  - Game-over screen
- If beaten in run, game-over shows `New High Score!`.

## Enemy Behavior
- Base movement:
  - `enemy.x += (enemy.vx - worldScrollSpeed) * dt`
- Patrol flip:
  - Reverse `vx` at `patrolLeft` / `patrolRight`.
- Squashed lifecycle:
  - Remains briefly for squash effect, then removed.

## Obstacle Spawning
- Off-screen right spawning (forward progression model).
- Tuned values:
  - `INITIAL_OBSTACLE_SPAWN_BASE_MS = 1650`
  - `OBSTACLE_SPAWN_JITTER_MS = 450`
  - `INITIAL_MIN_GAP_X = 240`
  - `MIN_REACTION_TIME_MS = 900`
- Spawn fairness:
  - Uses reaction-distance and spacing from rightmost active entity.

## World Progression
- Endless-runner style forward motion:
  - `INITIAL_WORLD_SCROLL_SPEED = 145`
  - Obstacles and enemies drift left
  - Ground stripe pattern scrolls via `groundScrollOffset`
- Difficulty increases over time:
  - Faster world scroll
  - Faster enemy speeds
  - More concurrent enemies
  - Reduced (but bounded) spacing/intervals

## UI Layer
- HUD:
  - `Score`
  - `High Score`
  - Input hint text
- Game over:
  - Shows reason, score, high score
  - Restart button shown
- Restart:
  - Button click or `R`
  - Resets runtime state and respawns initial entities

## Responsive Behavior
- Tablet breakpoint (`max-width: 1024px`):
  - Scaled HUD text/button
  - Adjusted overlay text sizing
- Phone breakpoint (`max-width: 600px`):
  - Full-width layout
  - Compact HUD
  - Safe-area top spacing support
- Phone hint logic in JS:
  - In portrait mode, hint switches to: rotate device for better play
  - Restores default controls hint on larger/landscape screens

## Implementation Roadmap (Current State)
1. Split monolithic file into `index.html`, `style.css`, `game.js` - completed.
2. Implement fixed-step loop with deterministic update order - completed.
3. Add player controls/physics with jump gating - completed.
4. Implement obstacle/enemy entities and rendering - completed.
5. Implement AABB collision with stomp-vs-side logic - completed.
6. Implement obstacle and enemy scoring rules - completed.
7. Implement endless forward scrolling world model - completed.
8. Add spawn systems with spacing + fairness controls - completed.
9. Add progressive difficulty scaling - completed.
10. Add game states, overlay, restart flow - completed.
11. Add persistent high score UI + storage - completed.
12. Add responsive CSS + phone-specific gameplay hint - completed.

