const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 540;
const GROUND_HEIGHT = 88;
const GROUND_Y = CANVAS_HEIGHT - GROUND_HEIGHT;

const FIXED_STEP_MS = 1000 / 60;
const MAX_FRAME_MS = 100;

// Mario-like tuning (slower pace, floatier jump, wider spacing).
const GRAVITY = 1650;
const PLAYER_SPEED = 260;
const JUMP_FORCE = 700;
const MAX_FALL_SPEED = 900;

const LANDING_TOLERANCE = 8;
const MAX_STOMP_PENETRATION = 14;

const OBSTACLE_SCORE = 5;
const STOMP_SCORE = 10;

const INITIAL_OBSTACLE_SPAWN_BASE_MS = 1650;
const OBSTACLE_SPAWN_JITTER_MS = 450;
const INITIAL_MIN_GAP_X = 240;
const MIN_REACTION_TIME_MS = 900;

const INITIAL_ENEMY_SPEED_MIN = 90;
const INITIAL_ENEMY_SPEED_MAX = 130;
const DIFFICULTY_TICK_SECONDS = 20;
const ENEMY_SQUASH_LINGER_MS = 250;
const INITIAL_WORLD_SCROLL_SPEED = 145;

const HIGH_SCORE_KEY = "jumpAndSquashHighScore";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreLabel = document.getElementById("scoreLabel");
const highScoreLabel = document.getElementById("highScoreLabel");
const stateLabel = document.getElementById("stateLabel");
const restartBtn = document.getElementById("restartBtn");
const hintLabel = document.getElementById("hintLabel");

const input = {
  left: false,
  right: false,
  jumpPressed: false,
  jumpHeld: false
};

function getHighScore() {
  const raw = localStorage.getItem(HIGH_SCORE_KEY);
  return raw ? Number(raw) || 0 : 0;
}

function saveHighScore(score) {
  localStorage.setItem(HIGH_SCORE_KEY, String(score));
}

function onKeyDown(event) {
  const key = event.key.toLowerCase();
  if (key === "a" || key === "arrowleft") input.left = true;
  if (key === "d" || key === "arrowright") input.right = true;
  if (key === "w" || key === "arrowup" || key === " ") {
    if (!input.jumpHeld) input.jumpPressed = true;
    input.jumpHeld = true;
  }
  if (key === "r" && game.state === "gameOver") startGame();
}

function onKeyUp(event) {
  const key = event.key.toLowerCase();
  if (key === "a" || key === "arrowleft") input.left = false;
  if (key === "d" || key === "arrowright") input.right = false;
  if (key === "w" || key === "arrowup" || key === " ") input.jumpHeld = false;
}

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);
restartBtn.addEventListener("click", () => startGame());

function createPlayer() {
  return {
    id: "player",
    type: "player",
    x: 120,
    y: GROUND_Y - 52,
    width: 38,
    height: 52,
    vx: 0,
    vy: 0,
    onGround: true,
    alive: true,
    prevBottom: GROUND_Y
  };
}

let nextId = 1;
function createObstacle(x, width, height) {
  return {
    id: `ob-${nextId++}`,
    type: "obstacle",
    x,
    y: GROUND_Y - height,
    width,
    height,
    passedForScore: false,
    playerWasAirborneDuringPass: false,
    active: true
  };
}

function createEnemy(x) {
  const direction = Math.random() < 0.5 ? -1 : 1;
  const speed = randomBetween(game.enemySpeedMin, game.enemySpeedMax);
  return {
    id: `en-${nextId++}`,
    type: "enemy",
    x,
    y: GROUND_Y - 36,
    width: 40,
    height: 36,
    vx: speed * direction,
    vy: 0,
    isSquashed: false,
    scored: false,
    squashTimerMs: 0,
    patrolLeft: x - randomBetween(60, 150),
    patrolRight: x + randomBetween(60, 150),
    active: true
  };
}

const game = {
  state: "ready",
  reason: "",
  score: 0,
  highScore: getHighScore(),
  elapsedSeconds: 0,
  difficultyLevel: 0,
  player: createPlayer(),
  obstacles: [],
  enemies: [],
  obstacleSpawnTimerMs: 0,
  obstacleSpawnDelayMs: INITIAL_OBSTACLE_SPAWN_BASE_MS,
  enemySpawnTimerMs: 0,
  enemySpawnDelayMs: 1800,
  targetEnemyCount: 1,
  minGapX: INITIAL_MIN_GAP_X,
  enemySpeedMin: INITIAL_ENEMY_SPEED_MIN,
  enemySpeedMax: INITIAL_ENEMY_SPEED_MAX,
  worldScrollSpeed: INITIAL_WORLD_SCROLL_SPEED,
  groundScrollOffset: 0
};

function syncHud() {
  scoreLabel.textContent = `Score: ${game.score}`;
  highScoreLabel.textContent = `High Score: ${game.highScore}`;
}

function updatePhoneHint() {
  if (!hintLabel) return;
  const isPhonePortrait = window.matchMedia("(max-width: 600px) and (orientation: portrait)").matches;
  if (isPhonePortrait) {
    hintLabel.innerHTML = "Rotate phone for better play<br>Move: touch keyboard • Jump: touch keyboard";
    return;
  }
  hintLabel.innerHTML = "Move: A/D or Left/Right<br>Jump: W/Up/Space";
}

function updateHighScoreIfNeeded() {
  if (game.score > game.highScore) {
    game.highScore = game.score;
    saveHighScore(game.highScore);
  }
}

function resetGameState() {
  game.state = "running";
  game.reason = "";
  game.score = 0;
  game.elapsedSeconds = 0;
  game.difficultyLevel = 0;
  game.player = createPlayer();
  game.obstacles = [];
  game.enemies = [];
  game.obstacleSpawnTimerMs = 0;
  game.obstacleSpawnDelayMs = INITIAL_OBSTACLE_SPAWN_BASE_MS;
  game.enemySpawnTimerMs = 0;
  game.enemySpawnDelayMs = 1800;
  game.targetEnemyCount = 1;
  game.minGapX = INITIAL_MIN_GAP_X;
  game.enemySpeedMin = INITIAL_ENEMY_SPEED_MIN;
  game.enemySpeedMax = INITIAL_ENEMY_SPEED_MAX;
  game.worldScrollSpeed = INITIAL_WORLD_SCROLL_SPEED;
  game.groundScrollOffset = 0;
  syncHud();
  stateLabel.style.display = "none";
  restartBtn.style.display = "none";
}

function startGame() {
  resetGameState();
  for (let i = 0; i < 2; i += 1) {
    spawnObstacle();
  }
  if (game.enemies.length === 0) spawnEnemy();
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function getBox(e) {
  return {
    left: e.x,
    right: e.x + e.width,
    top: e.y,
    bottom: e.y + e.height
  };
}

function isOverlapping(a, b) {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

function rangesOverlapX(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x;
}

function triggerGameOver(reason) {
  if (game.state === "gameOver") return;
  game.state = "gameOver";
  game.reason = reason;
  game.player.alive = false;
  updateHighScoreIfNeeded();

  const isNewRecord = game.score === game.highScore && game.score > 0;
  stateLabel.textContent =
    `Game Over\n${reason}\nScore: ${game.score}\nHigh Score: ${game.highScore}` +
    (isNewRecord ? "\nNew High Score!" : "");
  stateLabel.style.display = "block";
  restartBtn.style.display = "block";
  syncHud();
}

function updatePlayer(dt) {
  const p = game.player;
  p.prevBottom = p.y + p.height;

  if (!p.alive) return;

  if (input.left && !input.right) p.vx = -PLAYER_SPEED;
  else if (input.right && !input.left) p.vx = PLAYER_SPEED;
  else p.vx = 0;

  if (input.jumpPressed && p.onGround) {
    p.vy = -JUMP_FORCE;
    p.onGround = false;
  }
  input.jumpPressed = false;

  p.vy = Math.min(p.vy + GRAVITY * dt, MAX_FALL_SPEED);
  p.y += p.vy * dt;
  p.x += p.vx * dt;
  p.x = clamp(p.x, 0, CANVAS_WIDTH - p.width);

  if (p.y + p.height >= GROUND_Y) {
    p.y = GROUND_Y - p.height;
    p.vy = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }
}

function updateEnemies(dt) {
  for (const enemy of game.enemies) {
    if (!enemy.active) continue;
    if (enemy.isSquashed) {
      enemy.x -= game.worldScrollSpeed * dt;
      enemy.squashTimerMs += dt * 1000;
      if (enemy.squashTimerMs >= ENEMY_SQUASH_LINGER_MS) enemy.active = false;
      continue;
    }

    enemy.x += (enemy.vx - game.worldScrollSpeed) * dt;
    if (
      enemy.x < enemy.patrolLeft ||
      enemy.x + enemy.width > enemy.patrolRight
    ) {
      enemy.vx *= -1;
    }
  }
}

function updateWorldScroll(dt) {
  const worldDx = game.worldScrollSpeed * dt;
  game.groundScrollOffset = (game.groundScrollOffset + worldDx) % 28;
  for (const obstacle of game.obstacles) {
    if (obstacle.active) obstacle.x -= worldDx;
  }
}

function resolveObstacleCollisionsAndScore() {
  const p = game.player;
  const pBox = getBox(p);

  for (const obstacle of game.obstacles) {
    if (!obstacle.active) continue;
    const oBox = getBox(obstacle);

    if (isOverlapping(pBox, oBox)) {
      triggerGameOver("Hit by thorn");
      return;
    }

    if (rangesOverlapX(p, obstacle) && !p.onGround) {
      obstacle.playerWasAirborneDuringPass = true;
    }

    if (
      !obstacle.passedForScore &&
      p.x > obstacle.x + obstacle.width &&
      obstacle.playerWasAirborneDuringPass
    ) {
      game.score += OBSTACLE_SCORE;
      obstacle.passedForScore = true;
      updateHighScoreIfNeeded();
      syncHud();
    }
  }
}

function resolveEnemyCollisions() {
  const p = game.player;
  const pBox = getBox(p);

  for (const enemy of game.enemies) {
    if (!enemy.active || enemy.isSquashed) continue;
    const eBox = getBox(enemy);

    if (!isOverlapping(pBox, eBox)) continue;

    const stomped =
      p.vy > 0 &&
      p.prevBottom <= eBox.top + LANDING_TOLERANCE &&
      pBox.bottom - eBox.top <= MAX_STOMP_PENETRATION;

    if (stomped) {
      enemy.isSquashed = true;
      enemy.vx = 0;
      if (!enemy.scored) {
        enemy.scored = true;
        game.score += STOMP_SCORE;
        updateHighScoreIfNeeded();
        syncHud();
      }
      p.vy = -JUMP_FORCE * 0.45;
    } else {
      triggerGameOver("Hit by enemy");
      return;
    }
  }
}

function pruneEntities() {
  game.obstacles = game.obstacles.filter(
    (obstacle) => obstacle.active && obstacle.x + obstacle.width > -20
  );
  game.enemies = game.enemies.filter(
    (enemy) => enemy.active && enemy.x + enemy.width > -40
  );
}

function maybeIncreaseDifficulty() {
  const targetLevel = Math.floor(game.elapsedSeconds / DIFFICULTY_TICK_SECONDS);
  if (targetLevel <= game.difficultyLevel) return;
  game.difficultyLevel = targetLevel;

  game.obstacleSpawnDelayMs = Math.max(
    800,
    INITIAL_OBSTACLE_SPAWN_BASE_MS - game.difficultyLevel * 75
  );
  game.enemySpeedMin = Math.min(220, INITIAL_ENEMY_SPEED_MIN + game.difficultyLevel * 10);
  game.enemySpeedMax = Math.min(280, INITIAL_ENEMY_SPEED_MAX + game.difficultyLevel * 12);
  game.targetEnemyCount = Math.min(4, 1 + Math.floor(game.difficultyLevel / 2));
  game.minGapX = Math.max(160, INITIAL_MIN_GAP_X - game.difficultyLevel * 8);
  game.worldScrollSpeed = Math.min(240, INITIAL_WORLD_SCROLL_SPEED + game.difficultyLevel * 6);
}

function rightmostSpawnEdge() {
  const offscreenRightEdge = CANVAS_WIDTH + 80;
  const rightmostObstacle = game.obstacles.reduce(
    (max, o) => Math.max(max, o.x + o.width),
    offscreenRightEdge
  );
  const rightmostEnemy = game.enemies.reduce(
    (max, e) => Math.max(max, e.x + e.width),
    offscreenRightEdge
  );
  return Math.max(offscreenRightEdge, rightmostObstacle, rightmostEnemy);
}

function spawnObstacle() {
  const player = game.player;
  const obstacleWidth = randomBetween(28, 48);
  const obstacleHeight = randomBetween(28, 54);

  const reactionDistance = (game.worldScrollSpeed * MIN_REACTION_TIME_MS) / 1000;
  const safetyDistance = player.x + player.width + reactionDistance;
  const spacingBase = Math.max(rightmostSpawnEdge(), safetyDistance);
  const spawnX = spacingBase + game.minGapX + randomBetween(0, 140);

  game.obstacles.push(createObstacle(spawnX, obstacleWidth, obstacleHeight));
}

function spawnEnemy() {
  const player = game.player;
  const baseX = Math.max(
    player.x + 300,
    rightmostSpawnEdge() + game.minGapX + 40
  );
  const enemyX = baseX + randomBetween(0, 140);
  game.enemies.push(createEnemy(enemyX));
}

function updateSpawning(dt) {
  game.obstacleSpawnTimerMs += dt * 1000;
  game.enemySpawnTimerMs += dt * 1000;

  const obstacleDelay =
    game.obstacleSpawnDelayMs +
    randomBetween(-OBSTACLE_SPAWN_JITTER_MS, OBSTACLE_SPAWN_JITTER_MS);

  if (game.obstacleSpawnTimerMs >= obstacleDelay) {
    game.obstacleSpawnTimerMs = 0;
    if (game.obstacles.length < 8) spawnObstacle();
  }

  if (game.enemySpawnTimerMs >= game.enemySpawnDelayMs) {
    game.enemySpawnTimerMs = 0;
    if (
      game.enemies.filter((e) => e.active && !e.isSquashed).length <
      game.targetEnemyCount
    ) {
      spawnEnemy();
    }
  }
}

function update(dt) {
  game.elapsedSeconds += dt;
  maybeIncreaseDifficulty();
  updatePlayer(dt);
  updateWorldScroll(dt);
  updateEnemies(dt);
  resolveObstacleCollisionsAndScore();
  if (game.state !== "running") return;
  resolveEnemyCollisions();
  if (game.state !== "running") return;
  updateSpawning(dt);
  pruneEntities();
}

function drawGround() {
  ctx.fillStyle = "#7fd4ff";
  ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_Y);

  ctx.fillStyle = "#5d442f";
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, GROUND_HEIGHT);

  ctx.fillStyle = "#4a3827";
  const tileStep = 28;
  const stripeWidth = 16;
  for (let i = -tileStep; i < CANVAS_WIDTH + tileStep; i += tileStep) {
    ctx.fillRect(i - game.groundScrollOffset, GROUND_Y + 8, stripeWidth, 6);
  }
}

function drawPlayer() {
  const p = game.player;
  ctx.fillStyle = "#d73f3f";
  ctx.fillRect(p.x, p.y, p.width, p.height);
  ctx.fillStyle = "#ffd9a0";
  ctx.fillRect(p.x + 8, p.y + 8, p.width - 16, p.height - 20);
}

function drawObstacle(obstacle) {
  ctx.fillStyle = "#7f1f29";
  ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
  ctx.fillStyle = "#ff9ca9";
  const spikes = Math.max(2, Math.floor(obstacle.width / 8));
  const step = obstacle.width / spikes;
  for (let i = 0; i < spikes; i += 1) {
    const sx = obstacle.x + i * step;
    ctx.beginPath();
    ctx.moveTo(sx, obstacle.y);
    ctx.lineTo(sx + step * 0.5, obstacle.y - 8);
    ctx.lineTo(sx + step, obstacle.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawEnemy(enemy) {
  if (enemy.isSquashed) {
    ctx.fillStyle = "#558f2a";
    ctx.fillRect(enemy.x, enemy.y + enemy.height - 10, enemy.width, 10);
    return;
  }
  ctx.fillStyle = "#58b031";
  ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
  ctx.fillStyle = "#1f3021";
  ctx.fillRect(enemy.x + 6, enemy.y + 8, 6, 6);
  ctx.fillRect(enemy.x + enemy.width - 12, enemy.y + 8, 6, 6);
}

function render() {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawGround();
  for (const obstacle of game.obstacles) {
    if (obstacle.active) drawObstacle(obstacle);
  }
  for (const enemy of game.enemies) {
    if (enemy.active) drawEnemy(enemy);
  }
  if (game.player.alive) drawPlayer();
}

let lastTimeMs = performance.now();
let accumulatorMs = 0;

function gameLoop(nowMs) {
  const frameMs = clamp(nowMs - lastTimeMs, 0, MAX_FRAME_MS);
  lastTimeMs = nowMs;

  if (game.state === "running") {
    accumulatorMs += frameMs;
    while (accumulatorMs >= FIXED_STEP_MS) {
      update(FIXED_STEP_MS / 1000);
      accumulatorMs -= FIXED_STEP_MS;
    }
  }

  render();
  requestAnimationFrame(gameLoop);
}

function init() {
  syncHud();
  updatePhoneHint();
  stateLabel.textContent = `Jump and Squash\nHigh Score: ${game.highScore}\nPress Restart to Begin`;
  stateLabel.style.display = "block";
  restartBtn.style.display = "block";
  render();
  requestAnimationFrame(gameLoop);
}

init();
window.addEventListener("resize", updatePhoneHint);
