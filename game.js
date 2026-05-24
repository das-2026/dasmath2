const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  classLabel: document.querySelector("#classLabel"),
  levelLabel: document.querySelector("#levelLabel"),
  scoreLabel: document.querySelector("#scoreLabel"),
  starsLabel: document.querySelector("#starsLabel"),
  levelTitle: document.querySelector("#levelTitle"),
  levelGoal: document.querySelector("#levelGoal"),
  progressText: document.querySelector("#progressText"),
  progressFill: document.querySelector("#progressFill"),
  hintText: document.querySelector("#hintText"),
  toast: document.querySelector("#toast"),
  classDialog: document.querySelector("#classDialog"),
  classGrid: document.querySelector("#classGrid"),
  challengeDialog: document.querySelector("#challengeDialog"),
  answerForm: document.querySelector("#answerForm"),
  answerInput: document.querySelector("#answerInput"),
  problemText: document.querySelector("#problemText"),
  topicText: document.querySelector("#topicText"),
  attemptText: document.querySelector("#attemptText"),
  feedbackText: document.querySelector("#feedbackText"),
  aiHelp: document.querySelector("#aiHelp"),
  aiHelpText: document.querySelector("#aiHelpText"),
  completeDialog: document.querySelector("#completeDialog"),
  completeText: document.querySelector("#completeText"),
  restartButton: document.querySelector("#restartButton")
};

const TILE = 80;
const COLS = 12;
const ROWS = 8;
const MAX_ATTEMPTS = 3;
const BASE_PROBLEMS_PER_LEVEL = 10;
const PROBLEM_GROWTH_PER_LEVEL = 4;
const MASTER_TOWN_ROUTE = [
  { x: 0, y: 7 }, { x: 1, y: 7 }, { x: 1, y: 6 }, { x: 2, y: 6 }, { x: 3, y: 6 },
  { x: 3, y: 7 }, { x: 4, y: 7 }, { x: 5, y: 7 }, { x: 5, y: 6 }, { x: 5, y: 5 },
  { x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }, { x: 1, y: 5 }, { x: 0, y: 5 },
  { x: 0, y: 4 }, { x: 1, y: 4 }, { x: 2, y: 4 }, { x: 2, y: 3 }, { x: 3, y: 3 },
  { x: 4, y: 3 }, { x: 4, y: 4 }, { x: 5, y: 4 }, { x: 6, y: 4 }, { x: 6, y: 5 },
  { x: 7, y: 5 }, { x: 8, y: 5 }, { x: 8, y: 6 }, { x: 9, y: 6 }, { x: 10, y: 6 },
  { x: 10, y: 7 }, { x: 11, y: 7 }, { x: 11, y: 6 }, { x: 11, y: 5 }, { x: 10, y: 5 },
  { x: 10, y: 4 }, { x: 9, y: 4 }, { x: 8, y: 4 }, { x: 8, y: 3 }, { x: 9, y: 3 },
  { x: 10, y: 3 }, { x: 11, y: 3 }, { x: 11, y: 2 }, { x: 10, y: 2 }, { x: 9, y: 2 },
  { x: 8, y: 2 }, { x: 7, y: 2 }, { x: 7, y: 1 }, { x: 8, y: 1 }, { x: 9, y: 1 },
  { x: 10, y: 1 }, { x: 11, y: 1 }, { x: 11, y: 0 }
];

const levelPlans = [
  { title: "Number Trail", topic: "Numbers and operations", theme: "garden", goal: "Build confidence with number facts and operations.", maker: makeNumberProblem },
  { title: "Order Bridge", topic: "Ordering and patterns", theme: "river", goal: "Order numbers and continue patterns.", maker: makeOrderingProblem },
  { title: "Story Market", topic: "Story problems", theme: "market", goal: "Read carefully and choose the right operation.", maker: makeStoryProblem },
  { title: "Shape Yard", topic: "Geometry", theme: "garden", goal: "Identify shape facts, sides, corners, perimeter, and area.", maker: makeGeometryProblem },
  { title: "Flip and Slide Sky", topic: "Transformation", theme: "sky", goal: "Think about turns, flips, and movement on a grid.", maker: makeTransformationProblem },
  { title: "Measure Lab", topic: "Mass and capacity", theme: "river", goal: "Compare grams, kilograms, millilitres, and litres.", maker: makeMeasureProblem },
  { title: "Money Quest", topic: "Money", theme: "market", goal: "Add, subtract, and compare money values.", maker: makeMoneyProblem },
  { title: "Percent Peak", topic: "Percentages", theme: "sky", goal: "Find simple percentages and connect them to fractions.", maker: makePercentageProblem },
  { title: "Ratio Road", topic: "Ratio and proportion", theme: "garden", goal: "Share quantities and scale recipes fairly.", maker: makeRatioProblem },
  { title: "Data Castle", topic: "Algebra, equations, patterns, statistics", theme: "market", goal: "Solve missing numbers, equations, and data questions.", maker: makeAlgebraStatsProblem }
];

const state = {
  classLevel: 1,
  levels: [],
  levelIndex: 0,
  player: { x: 0, y: 7, bob: 0 },
  score: 0,
  stars: 0,
  activeProblem: null,
  pendingGateMove: null,
  attemptsLeft: MAX_ATTEMPTS,
  toastTimer: null,
  isBusy: true,
  audio: null,
  music: null,
  time: 0,
  particles: [],
  renderLoop: null,
  viewportWidth: canvas.width,
  viewportHeight: canvas.height,
  footstepToggle: false
};

function currentLevel() {
  return state.levels[state.levelIndex];
}

function buildLevels(classLevel) {
  return levelPlans.map((plan, levelIndex) => {
    const questionCount = problemCountForLevel(levelIndex);
    const route = makeMeanderRoute();
    const problemPath = makeGateSpots(route, questionCount, levelIndex);

    return {
      title: plan.title,
      topic: plan.topic,
      goal: `${plan.goal} This level has ${questionCount} questions.`,
      theme: plan.theme,
      route,
      start: route[0],
      finish: route[route.length - 1],
      blocks: makeBlocks(route, levelIndex, problemPath),
      problems: problemPath.map((spot, problemIndex) => ({
        ...spot,
        ...plan.maker(classLevel, problemIndex, levelIndex),
        solved: false,
        helped: false
      }))
    };
  });
}

function problemCountForLevel(levelIndex) {
  return BASE_PROBLEMS_PER_LEVEL + levelIndex * PROBLEM_GROWTH_PER_LEVEL;
}

function makeMeanderRoute() {
  const route = [];
  for (let x = 0; x < COLS; x += 1) {
    const fromBottom = x % 2 === 0;
    for (let step = 0; step < ROWS; step += 1) {
      route.push({ x, y: fromBottom ? ROWS - 1 - step : step });
    }
  }
  return route;
}

function makeGateSpots(route, questionCount, levelIndex) {
  const first = 1;
  const last = route.length - 2;
  const candidates = route
    .map((cell, index) => ({ ...cell, index }))
    .filter((cell) => cell.index >= first && cell.index <= last);
  const spots = [];
  const used = new Set();
  let seed = 97 + levelIndex * 53 + questionCount * 11;

  while (spots.length < questionCount && candidates.length) {
    seed = seededNext(seed);
    let pickIndex = seed % candidates.length;
    let gate = candidates[pickIndex];
    let guard = 0;

    while (!isGoodGateSpacing(gate.index, used, levelIndex) && guard < candidates.length) {
      pickIndex = (pickIndex + 1) % candidates.length;
      gate = candidates[pickIndex];
      guard += 1;
    }

    used.add(gate.index);
    spots.push({ x: gate.x, y: gate.y, routeIndex: gate.index });
    candidates.splice(pickIndex, 1);
  }

  return spots.sort((a, b) => a.routeIndex - b.routeIndex);
}

function seededNext(seed) {
  return (seed * 1103515245 + 12345) & 0x7fffffff;
}

function isGoodGateSpacing(index, used, levelIndex) {
  const minimumGap = levelIndex < 3 ? 3 : levelIndex < 7 ? 2 : 1;
  for (const usedIndex of used) {
    if (Math.abs(index - usedIndex) < minimumGap) {
      return false;
    }
  }
  return true;
}

function makeBlocks(route, levelIndex, gateSpots) {
  const protectedCells = new Set([
    `${route[0].x},${route[0].y}`,
    `${route[route.length - 1].x},${route[route.length - 1].y}`,
    ...gateSpots.map((gate) => `${gate.x},${gate.y}`)
  ]);
  const candidates = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (!protectedCells.has(`${x},${y}`)) {
        candidates.push({ x, y, score: ((x + 3) * 17 + (y + 5) * 31 + levelIndex * 19) % 97 });
      }
    }
  }
  candidates.sort((a, b) => a.score - b.score);

  const targetCount = Math.min(candidates.length, 18 + (levelIndex % 4) * 3);
  return candidates.slice(0, targetCount).map((cell) => [cell.x, cell.y]);
}

function startClass(classLevel) {
  state.classLevel = classLevel;
  state.levels = buildLevels(classLevel);
  state.levelIndex = 0;
  state.score = 0;
  state.stars = 0;
  state.isBusy = false;
  ui.classDialog.close();
  initAudio();
  startMusic();
  setupLevel();
}

function setupLevel() {
  const level = currentLevel();
  state.player.x = level.start.x;
  state.player.y = level.start.y;
  state.activeProblem = null;
  state.pendingGateMove = null;
  state.attemptsLeft = MAX_ATTEMPTS;
  level.problems.forEach((problem) => {
    problem.solved = false;
    problem.helped = false;
  });
  updateHud();
  playSound("level");
  showToast(`Level ${state.levelIndex + 1}: ${level.title}`);
  draw();
}

function updateHud() {
  const level = currentLevel();
  const solved = level.problems.filter((problem) => problem.solved).length;
  ui.classLabel.textContent = `P${state.classLevel}`;
  ui.levelLabel.textContent = state.levelIndex + 1;
  ui.scoreLabel.textContent = state.score;
  ui.starsLabel.textContent = state.stars;
  ui.levelTitle.textContent = level.title;
  ui.levelGoal.textContent = level.goal;
  ui.progressText.textContent = `${solved} / ${level.problems.length}`;
  ui.progressFill.style.width = `${(solved / level.problems.length) * 100}%`;
  ui.hintText.textContent = "Run through the platform world. Open every math question block, then reach the exit.";
}

function showToast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.remove("hide");
  window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => ui.toast.classList.add("hide"), 2800);
}

function isBlocked(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) {
    return true;
  }
  return currentLevel().blocks.some(([blockX, blockY]) => blockX === x && blockY === y);
}

function problemAt(x, y) {
  return currentLevel().problems.find((problem) => problem.x === x && problem.y === y && !problem.solved);
}

function movePlayer(dx, dy) {
  if (state.isBusy || !state.levels.length) {
    return;
  }
  initAudio();
  startMusic();

  const nextX = state.player.x + dx;
  const nextY = state.player.y + dy;

  if (isBlocked(nextX, nextY)) {
    playSound("wrong");
    showToast("That path is blocked. Try another way.");
    bumpAvatar();
    return;
  }

  const problem = problemAt(nextX, nextY);
  if (problem) {
    playSound("wrong");
    state.pendingGateMove = { x: nextX, y: nextY };
    state.player.bob = -1;
    showToast("Locked math block. Solve it to break through.");
    openChallenge(problem);
    return;
  }

  playFootstepSound();
  state.player.x = nextX;
  state.player.y = nextY;
  state.player.bob = 1;

  const finish = currentLevel().finish;
  if (nextX === finish.x && nextY === finish.y) {
    tryFinishLevel();
  } else {
    ui.hintText.textContent = `Keep moving. Solve all ${currentLevel().problems.length} locked gates before the finish.`;
  }
  draw();
}

function bumpAvatar() {
  state.player.bob = -1;
  draw();
  window.setTimeout(() => {
    state.player.bob = 0;
    draw();
  }, 120);
}

function openChallenge(problem) {
  state.isBusy = true;
  state.activeProblem = problem;
  state.attemptsLeft = MAX_ATTEMPTS;
  ui.topicText.textContent = problem.topic;
  ui.problemText.textContent = problem.question;
  ui.attemptText.textContent = `${state.attemptsLeft} attempts left`;
  ui.feedbackText.textContent = "";
  ui.feedbackText.className = "feedback";
  ui.aiHelp.hidden = true;
  ui.aiHelpText.textContent = "";
  ui.answerInput.value = "";
  ui.challengeDialog.showModal();
  window.setTimeout(() => ui.answerInput.focus(), 80);
  draw();
}

function closeChallenge() {
  ui.challengeDialog.close();
  if (state.activeProblem?.solved && state.pendingGateMove) {
    spawnGateBreak(state.pendingGateMove.x, state.pendingGateMove.y);
    state.player.x = state.pendingGateMove.x;
    state.player.y = state.pendingGateMove.y;
    state.player.bob = 1;
    playSound("break");
    window.setTimeout(playFootstepSound, 95);
    state.pendingGateMove = null;
  }
  state.isBusy = false;
  state.activeProblem = null;
  updateHud();
  draw();
}

function solveProblem() {
  const guess = ui.answerInput.value;
  const problem = state.activeProblem;

  if (!guess.trim()) {
    ui.feedbackText.textContent = "Type an answer first.";
    ui.feedbackText.className = "feedback bad";
    return;
  }

  if (answersMatch(guess, problem.answer)) {
    problem.solved = true;
    state.score += problem.helped ? 70 : 100 + state.attemptsLeft * 20;
    state.stars += problem.helped ? 0 : 1;
    ui.feedbackText.textContent = "Correct! The gate opens.";
    ui.feedbackText.className = "feedback good";
    ui.aiHelp.hidden = false;
    ui.aiHelpText.textContent = "Good thinking. You solved this gate yourself.";
    playSound("correct");
    showToast("Correct. The lock opens and the block breaks.");
    window.setTimeout(closeChallenge, 850);
    return;
  }

  state.attemptsLeft -= 1;
  problem.helped = true;
  playSound("wrong");
  ui.aiHelp.hidden = false;

  if (state.attemptsLeft > 0) {
    ui.attemptText.textContent = `${state.attemptsLeft} attempts left`;
    ui.feedbackText.textContent = "Not yet. The AI Coach is giving you a clue.";
    ui.feedbackText.className = "feedback bad";
    ui.aiHelpText.textContent = makeAiHint(problem, guess);
    ui.answerInput.select();
    return;
  }

  problem.solved = true;
  state.score = Math.max(0, state.score + 35);
  ui.feedbackText.textContent = `AI Coach solved it with you. Answer: ${formatAnswer(problem.answer)}.`;
  ui.feedbackText.className = "feedback bad";
  ui.aiHelpText.textContent = problem.solution;
  ui.attemptText.textContent = "No attempts left";
  playSound("coach");
  showToast("AI Coach helped open the gate. Try the next one.");
  window.setTimeout(closeChallenge, 2200);
}

function answersMatch(guess, answer) {
  const cleanGuess = normalizeAnswer(guess);
  if (Array.isArray(answer)) {
    return answer.some((item) => normalizeAnswer(item) === cleanGuess);
  }
  return normalizeAnswer(answer) === cleanGuess;
}

function normalizeAnswer(value) {
  return String(value)
    .toLowerCase()
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ghc|cents|cent|kg|g|l|ml|%/g, "")
    .trim();
}

function formatAnswer(answer) {
  return Array.isArray(answer) ? answer[0] : answer;
}

function makeAiHint(problem, guess) {
  const answer = formatAnswer(problem.answer);
  const numericGuess = Number(guess);
  const numericAnswer = Number(answer);
  if (Number.isFinite(numericGuess) && Number.isFinite(numericAnswer)) {
    if (numericGuess < numericAnswer) {
      return `${problem.skill}: your answer is too small. ${problem.solution}`;
    }
    if (numericGuess > numericAnswer) {
      return `${problem.skill}: your answer is too big. ${problem.solution}`;
    }
  }
  return `${problem.skill}: ${problem.solution}`;
}

function tryFinishLevel() {
  const level = currentLevel();
  const solved = level.problems.every((problem) => problem.solved);

  if (!solved) {
    playSound("wrong");
    showToast(`Solve all ${level.problems.length} math gates before finishing this level.`);
    ui.hintText.textContent = "Every glowing gate is part of the mission.";
    return;
  }

  state.score += 250;
  if (state.levelIndex < state.levels.length - 1) {
    state.levelIndex += 1;
    setupLevel();
    return;
  }

  state.isBusy = true;
  playSound("win");
  updateHud();
  ui.completeText.textContent = `Final score: ${state.score}. Stars earned without AI help: ${state.stars}.`;
  ui.completeDialog.showModal();
}

function draw() {
  if (!state.levels.length) {
    drawStartScreen();
    return;
  }
  const level = currentLevel();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground(level.theme);
  drawGrid();
  drawBlocks(level.theme);
  drawFinish(level.finish);
  drawProblems(level.problems);
  drawPlayer();
}

function drawStartScreen() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#a8ddff");
  gradient.addColorStop(1, "#8ee084");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#18202f";
  ctx.textAlign = "center";
  ctx.font = "900 58px system-ui";
  ctx.fillText("DasMath", canvas.width / 2, 275);
  ctx.font = "800 24px system-ui";
  ctx.fillText("Choose your class to begin", canvas.width / 2, 325);
}

function drawBackground(theme) {
  const colors = {
    garden: ["#8ee084", "#64bd62"],
    river: ["#7bd1ee", "#4facd4"],
    market: ["#f6cd78", "#e6a84f"],
    sky: ["#a8ddff", "#69b4ed"]
  }[theme];
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.globalAlpha = 0.2;
  for (let i = 0; i < 30; i += 1) {
    const x = (i * 137) % canvas.width;
    const y = (i * 89) % canvas.height;
    ctx.fillStyle = i % 2 ? "#ffffff" : "#223344";
    ctx.beginPath();
    ctx.arc(x, y, 18 + (i % 4) * 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGrid() {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const px = x * TILE;
      const py = y * TILE;
      ctx.fillStyle = (x + y) % 2 ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.08)";
      roundedRect(px + 5, py + 5, TILE - 10, TILE - 10, 12);
      ctx.fill();
    }
  }
}

function drawBlocks(theme) {
  const blockColor = {
    garden: "#2f9d65",
    river: "#236f9f",
    market: "#a65d2a",
    sky: "#6e79ad"
  }[theme];
  currentLevel().blocks.forEach(([x, y]) => {
    const px = x * TILE + 12;
    const py = y * TILE + 12;
    ctx.fillStyle = blockColor;
    roundedRect(px, py, TILE - 24, TILE - 24, 12);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.26)";
    ctx.fillRect(px + 10, py + 12, TILE - 44, 8);
  });
}

function drawFinish(finish) {
  const cx = finish.x * TILE + TILE / 2;
  const cy = finish.y * TILE + TILE / 2;
  ctx.fillStyle = "#f3b83f";
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 31 : 14;
    const angle = Math.PI / 5 * i - Math.PI / 2;
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#6c4300";
  ctx.font = "900 18px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("FINISH", cx, cy + 5);
}

function drawProblems(problems) {
  problems.forEach((problem, index) => {
    const cx = problem.x * TILE + TILE / 2;
    const cy = problem.y * TILE + TILE / 2;
    if (problem.solved) {
      drawBrokenGate(cx, cy, index);
    } else {
      drawLockedGate(cx, cy, index);
    }
  });
}

function drawLockedGate(cx, cy, index) {
  ctx.save();
  ctx.shadowColor = "rgba(243, 184, 63, 0.9)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#7b4b25";
  roundedRect(cx - 31, cy - 31, 62, 62, 10);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#9b6737";
  for (let y = -22; y <= 14; y += 18) {
    ctx.fillRect(cx - 25, cy + y, 50, 8);
  }

  ctx.strokeStyle = "#f3d073";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 13, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f3b83f";
  roundedRect(cx - 16, cy - 4, 32, 26, 6);
  ctx.fill();
  ctx.fillStyle = "#6c4300";
  ctx.beginPath();
  ctx.arc(cx, cy + 6, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 1.5, cy + 7, 3, 8);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 16px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(index + 1, cx, cy + 44);
  ctx.restore();
}

function drawBrokenGate(cx, cy, index) {
  ctx.save();
  ctx.fillStyle = "#35a869";
  roundedRect(cx - 29, cy - 29, 58, 58, 14);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "900 30px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("✓", cx, cy + 10);

  ctx.fillStyle = "rgba(123, 75, 37, 0.75)";
  ctx.beginPath();
  ctx.moveTo(cx - 35, cy + 22);
  ctx.lineTo(cx - 15, cy + 10);
  ctx.lineTo(cx - 9, cy + 34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 35, cy + 22);
  ctx.lineTo(cx + 16, cy + 9);
  ctx.lineTo(cx + 8, cy + 34);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 13px system-ui";
  ctx.fillText(index + 1, cx, cy + 45);
  ctx.restore();
}

function drawPlayer() {
  const x = state.player.x * TILE + TILE / 2;
  const y = state.player.y * TILE + TILE / 2 + state.player.bob * 5;

  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath();
  ctx.ellipse(x, y + 30, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#244ed8";
  roundedRect(x - 16, y - 1, 32, 39, 13);
  ctx.fill();

  ctx.strokeStyle = "#142c7a";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 35);
  ctx.lineTo(x - 18, y + 49);
  ctx.moveTo(x + 12, y + 35);
  ctx.lineTo(x + 18, y + 49);
  ctx.stroke();

  ctx.strokeStyle = "#8d5628";
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 9);
  ctx.lineTo(x - 30, y + 20);
  ctx.moveTo(x + 15, y + 9);
  ctx.lineTo(x + 30, y + 3);
  ctx.stroke();

  ctx.fillStyle = "#8d5628";
  ctx.beginPath();
  ctx.arc(x, y - 19, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2a1d14";
  ctx.beginPath();
  ctx.arc(x - 6, y - 21, 2.5, 0, Math.PI * 2);
  ctx.arc(x + 6, y - 21, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#2a1d14";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y - 15, 7, 0.1, Math.PI - 0.1);
  ctx.stroke();
}

function roundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

const ISO = {
  width: 70,
  height: 36,
  blockHeight: 38,
  originX: 480,
  originY: 92
};

const WORLD = {
  tile: 70,
  originX: 70,
  originY: 120,
  compactScale: 0.94
};

function projectIso(x, y, z = 0) {
  return {
    x: (x - y) * (ISO.width / 2) + ISO.originX,
    y: (x + y) * (ISO.height / 2) + ISO.originY - z
  };
}

function cellCorners(x, y, z = 0) {
  return [
    projectIso(x, y, z),
    projectIso(x + 1, y, z),
    projectIso(x + 1, y + 1, z),
    projectIso(x, y + 1, z)
  ];
}

function drawPolygon(points, fill, stroke = null) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function shade(hex, amount) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = Math.round(Math.max(0, Math.min(255, (value >> 16) + amount)));
  const g = Math.round(Math.max(0, Math.min(255, ((value >> 8) & 255) + amount)));
  const b = Math.round(Math.max(0, Math.min(255, (value & 255) + amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const visualWidth = window.visualViewport?.width || window.innerWidth;
  const visualHeight = window.visualViewport?.height || window.innerHeight;
  const width = Math.max(280, Math.round(rect.width || visualWidth));
  const height = Math.max(300, Math.round(rect.height || visualHeight));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  state.viewportWidth = width;
  state.viewportHeight = height;
  ISO.width = Math.max(46, Math.min(78, width / 15.5, height / 8.7));
  ISO.height = ISO.width * 0.52;
  ISO.blockHeight = ISO.width * 0.58;
  ISO.originX = width / 2;
  ISO.originY = Math.max(104, height * 0.17);

  const isTabletOrPhone = width < 860;
  const isPhone = width < 560;
  const topReserved = width < 380 ? 48 : isPhone ? 68 : 88;
  const bottomReserved = isTabletOrPhone ? Math.min(width < 380 ? 108 : 124, height * 0.2) : 28;
  const rightReserved = isTabletOrPhone ? 0 : 270;
  const usableWidth = Math.max(280, width - rightReserved - 20);
  const usableHeight = Math.max(260, height - topReserved - bottomReserved - 16);

  const fittedTile = Math.min(usableWidth / COLS, usableHeight / ROWS);
  const scale = isPhone ? 1 : isTabletOrPhone ? 0.98 : WORLD.compactScale;
  WORLD.tile = Math.max(18, fittedTile * scale);
  WORLD.originX = Math.max(8, (usableWidth - COLS * WORLD.tile) / 2 + 10);
  WORLD.originY = topReserved + Math.max(0, (usableHeight - ROWS * WORLD.tile) / 2);
}

function cellRect(x, y, inset = 0) {
  return {
    x: WORLD.originX + x * WORLD.tile + inset,
    y: WORLD.originY + y * WORLD.tile + inset,
    size: WORLD.tile - inset * 2
  };
}

function cellCenter(x, y) {
  return {
    x: WORLD.originX + (x + 0.5) * WORLD.tile,
    y: WORLD.originY + (y + 0.5) * WORLD.tile
  };
}

function drawPrism(x, y, height, color) {
  const top = cellCorners(x, y, height);
  const base = cellCorners(x, y, 0);
  drawPolygon([top[1], top[2], base[2], base[1]], shade(color, -36));
  drawPolygon([top[2], top[3], base[3], base[2]], shade(color, -58));
  drawPolygon(top, shade(color, 22), "rgba(255,255,255,0.22)");
}

function drawIsoTile(x, y, color, raised = false) {
  const corners = cellCorners(x, y, raised ? 4 : 0);
  drawPolygon(corners, color, "rgba(255,255,255,0.22)");
  if (raised) {
    const base = cellCorners(x, y, 0);
    drawPolygon([corners[1], corners[2], base[2], base[1]], "rgba(0,0,0,0.08)");
    drawPolygon([corners[2], corners[3], base[3], base[2]], "rgba(0,0,0,0.12)");
  }
}

function draw() {
  resizeCanvas();
  state.time += 0.016;
  if (!state.levels.length) {
    drawStartScreen();
    return;
  }
  const level = currentLevel();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground(level.theme);
  drawTownGrid(level);
  drawTownWorld(level);
  drawParticles();
}

function drawStartScreen() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#bfe9ff");
  gradient.addColorStop(0.62, "#eaf7dc");
  gradient.addColorStop(1, "#93d674");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawAnimatedClouds();
  drawTownBackdrop();
  ctx.fillStyle = "#18202f";
  ctx.textAlign = "center";
  ctx.font = "900 62px system-ui";
  ctx.fillText("DasMath Town", canvas.width / 2, Math.max(210, canvas.height * 0.34));
  ctx.font = "800 24px system-ui";
  ctx.fillText("Choose your class to enter the town simulation", canvas.width / 2, Math.max(260, canvas.height * 0.41));
  drawTownPreview();
}

function drawTownPreview() {
  const startX = canvas.width / 2 - 180;
  const y = Math.max(315, canvas.height * 0.5);
  for (let i = 0; i < 5; i += 1) {
    drawMapBuilding(startX + i * 84, y + (i % 2) * 18, 58, 54, ["#d86f45", "#e2b94d", "#5b9bd5", "#d86e80", "#6fa878"][i]);
  }
}

function drawBackground(theme) {
  const colors = {
    garden: ["#78cfff", "#b9ecff", "#7bd768"],
    river: ["#74caff", "#b8ecff", "#55bfe1"],
    market: ["#75cfff", "#ffe29a", "#77d26d"],
    sky: ["#68c9ff", "#bfeeff", "#7cc7ef"]
  }[theme];
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(0.58, colors[1]);
  gradient.addColorStop(1, colors[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawAnimatedClouds();
  drawTownBackdrop();

  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.arc(canvas.width - 170, 96, 46 + Math.sin(state.time) * 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawTownBackdrop() {
  const ground = ctx.createLinearGradient(0, canvas.height * 0.45, 0, canvas.height);
  ground.addColorStop(0, "rgba(127, 197, 109, 0.18)");
  ground.addColorStop(1, "rgba(63, 137, 88, 0.56)");
  ctx.fillStyle = ground;
  ctx.fillRect(0, canvas.height * 0.42, canvas.width, canvas.height * 0.58);

  ctx.save();
  ctx.globalAlpha = 0.42;
  const baseY = canvas.height * 0.38;
  for (let i = 0; i < 18; i += 1) {
    const w = 36 + (i % 5) * 13;
    const h = 46 + (i % 6) * 18;
    const x = i * (canvas.width / 16.5) - 34;
    ctx.fillStyle = i % 2 ? "#5f8fb1" : "#4d7898";
    ctx.fillRect(x, baseY - h, w, h);
    ctx.fillStyle = "rgba(255, 239, 170, 0.7)";
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        ctx.fillRect(x + 8 + col * 16, baseY - h + 10 + row * 18, 6, 7);
      }
    }
  }
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = "#2d6d43";
  for (let i = 0; i < 12; i += 1) {
    const x = i * (canvas.width / 11) - 20;
    ctx.beginPath();
    ctx.arc(x, baseY + 22 + (i % 2) * 9, 28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawPlatformHills();
}

function drawPlatformHills() {
  ctx.save();
  const base = canvas.height * 0.78;
  const hills = [
    { x: canvas.width * 0.1, r: canvas.width * 0.18, c: "#63c45b" },
    { x: canvas.width * 0.38, r: canvas.width * 0.24, c: "#54b957" },
    { x: canvas.width * 0.72, r: canvas.width * 0.21, c: "#70cd61" }
  ];
  hills.forEach((hill) => {
    ctx.fillStyle = hill.c;
    ctx.beginPath();
    ctx.arc(hill.x, base, hill.r, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.24)";
    ctx.beginPath();
    ctx.arc(hill.x - hill.r * 0.26, base - hill.r * 0.42, hill.r * 0.08, 0, Math.PI * 2);
    ctx.arc(hill.x + hill.r * 0.12, base - hill.r * 0.56, hill.r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawAnimatedClouds() {
  ctx.save();
  ctx.globalAlpha = 0.62;
  for (let i = 0; i < 5; i += 1) {
    const x = ((state.time * 18 + i * 230) % 1180) - 120;
    const y = 42 + (i % 3) * 34;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(x, y, 46, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 30, y - 8, 34, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 66, y, 42, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawIsoGrid(level) {
  const theme = level.theme;
  const pathCells = new Set(level.route.map((cell) => `${cell.x},${cell.y}`));
  const grassColors = {
    garden: ["#5fb966", "#75c86a"],
    river: ["#5aaeca", "#74d0e9"],
    market: ["#b88944", "#d0a65a"],
    sky: ["#75bde4", "#98d3ef"]
  }[theme];

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const isPath = pathCells.has(`${x},${y}`);
      const pulse = Math.sin(state.time * 2 + x + y) * 5;
      if (isPath) {
        drawRoadTile(x, y, pulse);
      } else {
        drawTownLot(x, y, shade(grassColors[(x + y) % 2], -((x + y) % 2) * 6));
      }
    }
  }
  drawRoadMarkings(level.route);
}

function drawRoadTile(x, y, pulse) {
  const corners = cellCorners(x, y, 3);
  drawPolygon(corners, shade("#444b54", pulse * 0.25), "rgba(255,255,255,0.18)");
  const base = cellCorners(x, y, 0);
  drawPolygon([corners[1], corners[2], base[2], base[1]], "#303741");
  drawPolygon([corners[2], corners[3], base[3], base[2]], "#262c35");

  const inset = [
    projectIso(x + 0.13, y + 0.13, 5),
    projectIso(x + 0.87, y + 0.13, 5),
    projectIso(x + 0.87, y + 0.87, 5),
    projectIso(x + 0.13, y + 0.87, 5)
  ];
  drawPolygon(inset, "#d4d1c4");

  const road = [
    projectIso(x + 0.22, y + 0.22, 6),
    projectIso(x + 0.78, y + 0.22, 6),
    projectIso(x + 0.78, y + 0.78, 6),
    projectIso(x + 0.22, y + 0.78, 6)
  ];
  drawPolygon(road, shade("#3a414b", pulse * 0.18));
}

function drawTownLot(x, y, color) {
  drawIsoTile(x, y, color, false);
  if ((x * 7 + y * 11) % 9 === 0) {
    drawTree(x + 0.5, y + 0.52, 6);
  }
}

function drawRoadMarkings(route) {
  ctx.save();
  ctx.strokeStyle = "rgba(255, 231, 102, 0.82)";
  ctx.lineWidth = Math.max(2, ISO.width * 0.045);
  ctx.setLineDash([8, 8]);
  ctx.lineCap = "round";
  ctx.beginPath();
  route.forEach((cell, index) => {
    const point = projectIso(cell.x + 0.5, cell.y + 0.5, 8);
    if (index === 0) {
      ctx.moveTo(point.x, point.y);
    } else {
      ctx.lineTo(point.x, point.y);
    }
  });
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawIsoWorld(level) {
  const objects = [];
  level.route.forEach((cell, index) => {
    if (index % 5 === 2) {
      objects.push({ type: "streetlight", x: cell.x, y: cell.y, depth: cell.x + cell.y + 0.1 });
    }
  });
  level.blocks.forEach(([x, y]) => objects.push({ type: "block", x, y, depth: x + y }));
  level.problems.forEach((problem, index) => objects.push({ type: "gate", x: problem.x, y: problem.y, depth: problem.x + problem.y, problem, index }));
  objects.push({ type: "finish", x: level.finish.x, y: level.finish.y, depth: level.finish.x + level.finish.y });
  objects.push({ type: "player", x: state.player.x, y: state.player.y, depth: state.player.x + state.player.y + 0.45 });
  objects.sort((a, b) => a.depth - b.depth);

  objects.forEach((object) => {
    if (object.type === "block") {
      drawIsoBlock(object.x, object.y, level.theme);
    } else if (object.type === "streetlight") {
      drawStreetLight(object.x, object.y);
    } else if (object.type === "gate") {
      drawIsoGate(object.problem, object.index);
    } else if (object.type === "finish") {
      drawIsoFinish(object.x, object.y);
    } else {
      drawIsoPlayer();
    }
  });
}

function drawIsoBlock(x, y, theme) {
  if ((x * 5 + y * 3) % 7 === 0) {
    drawTree(x + 0.5, y + 0.55, 6);
    return;
  }

  const palette = {
    garden: ["#d86f45", "#e2b94d", "#5b9bd5", "#d86e80"],
    river: ["#4f9fc8", "#75a8d8", "#d4b15e", "#d0714f"],
    market: ["#d9893d", "#c86955", "#e0bc58", "#6fa878"],
    sky: ["#7f91cf", "#6fb3d7", "#d8a958", "#c76d88"]
  }[theme];
  const color = palette[(x * 2 + y) % palette.length];
  const height = ISO.blockHeight * (0.95 + ((x + y) % 4) * 0.22);
  drawBuilding(x, y, height, color);
}

function drawBuilding(x, y, height, color) {
  drawPrism(x, y, height, color);
  const roof = cellCorners(x, y, height + ISO.width * 0.18);
  const top = cellCorners(x, y, height);
  drawPolygon([roof[0], roof[1], top[1], top[0]], "#8d3f3f");
  drawPolygon([roof[1], roof[2], top[2], top[1]], "#743434");
  drawPolygon([roof[2], roof[3], top[3], top[2]], "#682f2f");
  drawPolygon([roof[3], roof[0], top[0], top[3]], "#9a4848");

  const front = projectIso(x + 0.55, y + 0.86, height * 0.54);
  const side = projectIso(x + 0.86, y + 0.55, height * 0.54);
  drawWindows(front.x, front.y, 1);
  drawWindows(side.x, side.y, -1);
}

function drawWindows(x, y, direction) {
  ctx.save();
  ctx.fillStyle = "rgba(255, 238, 151, 0.92)";
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      ctx.fillRect(x + direction * col * 12 - 10, y + row * 14 - 10, 7, 8);
    }
  }
  ctx.restore();
}

function drawTree(x, y, z) {
  const base = projectIso(x, y, z);
  ctx.save();
  ctx.strokeStyle = "#7a4b27";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y + 14);
  ctx.lineTo(base.x, base.y - 10);
  ctx.stroke();
  const sway = Math.sin(state.time * 2 + x * 3 + y) * 2;
  ctx.fillStyle = "#267447";
  ctx.beginPath();
  ctx.arc(base.x + sway, base.y - 18, 16, 0, Math.PI * 2);
  ctx.arc(base.x - 10 + sway, base.y - 8, 13, 0, Math.PI * 2);
  ctx.arc(base.x + 12 + sway, base.y - 7, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStreetLight(x, y) {
  const base = projectIso(x + 0.18, y + 0.7, 9);
  ctx.save();
  ctx.strokeStyle = "#3a414b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y + 10);
  ctx.lineTo(base.x, base.y - 34);
  ctx.lineTo(base.x + 16, base.y - 39);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 239, 153, 0.85)";
  ctx.shadowColor = "rgba(255, 223, 100, 0.75)";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(base.x + 19, base.y - 38, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTownGrid(level) {
  const routeCells = new Set(level.route.map((cell) => `${cell.x},${cell.y}`));
  const parkColors = {
    garden: ["#74c86b", "#61b65d"],
    river: ["#75c86b", "#63bfcf"],
    market: ["#84bf62", "#c9a85a"],
    sky: ["#87c975", "#7fc0dd"]
  }[level.theme];

  drawMapShadow();
  drawPerimeterNeighborhood(level.theme);
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (routeCells.has(`${x},${y}`)) {
        drawStreetCell(x, y);
      } else {
        drawLotCell(x, y, parkColors[(x + y) % 2]);
      }
    }
  }
  drawRoadLine(level.route);
}

function drawPerimeterNeighborhood(theme) {
  const colors = {
    garden: ["#d86f45", "#e2b94d", "#5b9bd5"],
    river: ["#4f9fc8", "#75a8d8", "#d0714f"],
    market: ["#d9893d", "#c86955", "#6fa878"],
    sky: ["#7f91cf", "#6fb3d7", "#d8a958"]
  }[theme];
  const left = WORLD.originX;
  const top = WORLD.originY;
  const width = COLS * WORLD.tile;
  const height = ROWS * WORLD.tile;
  const small = Math.max(18, WORLD.tile * 0.38);

  for (let i = 0; i < 10; i += 1) {
    const x = left + i * (width / 9) - small * 0.5;
    drawTinyHouse(x, top - small * 1.05, small, colors[i % colors.length]);
    drawTinyHouse(x + small * 0.25, top + height + small * 0.18, small, colors[(i + 1) % colors.length]);
  }

  for (let i = 0; i < 7; i += 1) {
    const y = top + i * (height / 6) - small * 0.4;
    drawTinyHouse(left - small * 1.15, y, small, colors[(i + 2) % colors.length]);
    drawTinyHouse(left + width + small * 0.25, y + small * 0.18, small, colors[i % colors.length]);
  }
}

function drawTinyHouse(x, y, size, color) {
  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.fillStyle = color;
  roundedRect(x, y + size * 0.2, size, size * 0.72, 4);
  ctx.fill();
  ctx.fillStyle = "#8d3f3f";
  ctx.beginPath();
  ctx.moveTo(x - size * 0.07, y + size * 0.24);
  ctx.lineTo(x + size * 0.5, y - size * 0.08);
  ctx.lineTo(x + size * 1.07, y + size * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255, 238, 151, 0.8)";
  ctx.fillRect(x + size * 0.22, y + size * 0.42, size * 0.16, size * 0.16);
  ctx.fillRect(x + size * 0.62, y + size * 0.42, size * 0.16, size * 0.16);
  ctx.restore();
}

function drawMapShadow() {
  const pad = WORLD.tile * 0.2;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  roundedRect(WORLD.originX - pad, WORLD.originY - pad, COLS * WORLD.tile + pad * 2, ROWS * WORLD.tile + pad * 2, 18);
  ctx.fill();
  ctx.restore();
}

function drawStreetCell(x, y) {
  const rect = cellRect(x, y);
  ctx.fillStyle = "#8b5b35";
  ctx.fillRect(rect.x, rect.y, rect.size, rect.size);

  ctx.fillStyle = "#42b84d";
  ctx.fillRect(rect.x, rect.y, rect.size, rect.size * 0.23);
  ctx.fillStyle = "#6fd66b";
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(rect.x + i * rect.size * 0.22, rect.y + rect.size * 0.23);
    ctx.lineTo(rect.x + rect.size * (0.09 + i * 0.22), rect.y + rect.size * 0.05);
    ctx.lineTo(rect.x + rect.size * (0.18 + i * 0.22), rect.y + rect.size * 0.23);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(82, 45, 22, 0.42)";
  ctx.lineWidth = Math.max(1, WORLD.tile * 0.025);
  const brickH = rect.size / 4;
  for (let row = 1; row < 4; row += 1) {
    ctx.beginPath();
    ctx.moveTo(rect.x, rect.y + rect.size * 0.23 + row * brickH * 0.78);
    ctx.lineTo(rect.x + rect.size, rect.y + rect.size * 0.23 + row * brickH * 0.78);
    ctx.stroke();
  }
}

function drawLotCell(x, y, color) {
  const rect = cellRect(x, y);
  ctx.fillStyle = color;
  ctx.fillRect(rect.x, rect.y, rect.size, rect.size);
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.strokeRect(rect.x + 1, rect.y + 1, rect.size - 2, rect.size - 2);

  const detail = (x * 7 + y * 13) % 5;
  if (detail === 0) {
    drawMapTree(rect.x + rect.size * 0.5, rect.y + rect.size * 0.54, rect.size * 0.18);
  } else if (detail === 1) {
    drawGardenPatch(rect);
  } else if (detail === 2) {
    drawFence(rect);
  } else if (detail === 3) {
    drawYardStones(rect);
  }
}

function drawGardenPatch(rect) {
  ctx.save();
  ctx.fillStyle = "rgba(79, 112, 45, 0.35)";
  roundedRect(rect.x + rect.size * 0.18, rect.y + rect.size * 0.2, rect.size * 0.64, rect.size * 0.5, 6);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 ? "#f0d85d" : "#e96d6d";
    ctx.beginPath();
    ctx.arc(rect.x + rect.size * (0.25 + i * 0.11), rect.y + rect.size * (0.36 + (i % 2) * 0.15), rect.size * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFence(rect) {
  ctx.save();
  ctx.strokeStyle = "#d8bd83";
  ctx.lineWidth = Math.max(2, rect.size * 0.035);
  const y = rect.y + rect.size * 0.72;
  ctx.beginPath();
  ctx.moveTo(rect.x + rect.size * 0.12, y);
  ctx.lineTo(rect.x + rect.size * 0.88, y);
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    const x = rect.x + rect.size * (0.16 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(x, y - rect.size * 0.12);
    ctx.lineTo(x, y + rect.size * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawYardStones(rect) {
  ctx.save();
  ctx.fillStyle = "rgba(240, 239, 226, 0.7)";
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.ellipse(rect.x + rect.size * (0.24 + i * 0.14), rect.y + rect.size * (0.28 + i * 0.1), rect.size * 0.05, rect.size * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRoadLine(route) {
  ctx.save();
  ctx.strokeStyle = "rgba(255, 221, 84, 0.88)";
  ctx.lineWidth = Math.max(3, WORLD.tile * 0.055);
  ctx.setLineDash([WORLD.tile * 0.22, WORLD.tile * 0.18]);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  route.forEach((cell, index) => {
    const point = cellCenter(cell.x, cell.y);
    if (index === 0) {
      ctx.moveTo(point.x, point.y);
    } else {
      ctx.lineTo(point.x, point.y);
    }
  });
  ctx.stroke();
  ctx.restore();
}

function drawTownWorld(level) {
  level.blocks.forEach(([x, y]) => drawTownBlock(x, y, level.theme));
  level.route.forEach((cell, index) => {
    if (index % 5 === 2) {
      drawMapStreetLight(cell.x, cell.y);
    }
  });
  drawZumaTrack(level.route);
  drawZumaMarbles(level);
  level.problems.forEach((problem, index) => drawTownGate(problem, index));
  drawTownFinish(level.finish.x, level.finish.y);
  drawTownPlayer();
}

function drawZumaTrack(route) {
  const points = route.map((cell) => cellCenter(cell.x, cell.y));
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = "rgba(25, 80, 35, 0.35)";
  ctx.lineWidth = WORLD.tile * 0.18;
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
  ctx.lineWidth = Math.max(2, WORLD.tile * 0.03);
  ctx.setLineDash([WORLD.tile * 0.1, WORLD.tile * 0.14]);
  drawPolyline(points);
  ctx.stroke();
  ctx.restore();
}

function drawPolyline(points) {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) {
      ctx.moveTo(point.x, point.y);
    } else {
      ctx.lineTo(point.x, point.y);
    }
  });
}

function pointOnRoute(route, progress) {
  const clamped = Math.max(0, Math.min(route.length - 1.001, progress));
  const index = Math.floor(clamped);
  const next = Math.min(route.length - 1, index + 1);
  const local = clamped - index;
  const a = cellCenter(route[index].x, route[index].y);
  const b = cellCenter(route[next].x, route[next].y);
  return {
    x: a.x + (b.x - a.x) * local,
    y: a.y + (b.y - a.y) * local
  };
}

function drawZumaMarbles(level) {
  const count = Math.min(24, Math.max(12, level.problems.length));
  const range = Math.max(8, level.route.length - 8);
  for (let i = 0; i < count; i += 1) {
    const progress = ((state.time * 0.9 + i * 2.65) % range) + 2;
    const point = pointOnRoute(level.route, progress);
    const radius = WORLD.tile * 0.11;
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.shadowColor = "rgba(0,0,0,0.2)";
    ctx.shadowBlur = 5;
    const coin = ctx.createRadialGradient(point.x - radius * 0.35, point.y - radius * 0.45, radius * 0.1, point.x, point.y, radius);
    coin.addColorStop(0, "#fff5b8");
    coin.addColorStop(0.45, "#f3b83f");
    coin.addColorStop(1, "#b8731e");
    ctx.fillStyle = coin;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a4d00";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }
}

function drawTownBlock(x, y, theme) {
  const rect = cellRect(x, y, WORLD.tile * 0.12);
  const kind = (x * 5 + y * 3) % 9;
  if (kind === 0 || kind === 5) {
    drawMapTree(rect.x + rect.size / 2, rect.y + rect.size / 2, rect.size * 0.2);
    return;
  }
  if (kind === 2 || kind === 7) {
    drawBrickBlock(rect.x, rect.y, rect.size, rect.size);
    return;
  }
  if (kind === 3) {
    drawPipeBlock(rect.x, rect.y, rect.size, rect.size);
    return;
  }

  const palette = {
    garden: ["#d86f45", "#e2b94d", "#5b9bd5", "#d86e80"],
    river: ["#4f9fc8", "#75a8d8", "#d4b15e", "#d0714f"],
    market: ["#d9893d", "#c86955", "#e0bc58", "#6fa878"],
    sky: ["#7f91cf", "#6fb3d7", "#d8a958", "#c76d88"]
  }[theme];
  drawMapBuilding(rect.x, rect.y, rect.size, rect.size, palette[(x * 2 + y) % palette.length]);
}

function drawPipeBlock(x, y, width, height) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.2)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  const pipe = ctx.createLinearGradient(x, y, x + width, y);
  pipe.addColorStop(0, "#15813b");
  pipe.addColorStop(0.45, "#35c864");
  pipe.addColorStop(1, "#0f6b32");
  ctx.fillStyle = pipe;
  roundedRect(x + width * 0.18, y + height * 0.22, width * 0.64, height * 0.72, 6);
  ctx.fill();
  roundedRect(x + width * 0.08, y + height * 0.08, width * 0.84, height * 0.25, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(x + width * 0.25, y + height * 0.16, width * 0.12, height * 0.72);
  ctx.restore();
}

function drawBrickBlock(x, y, width, height) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.2)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "#b6533f";
  roundedRect(x, y, width, height, 6);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = "rgba(255, 224, 188, 0.55)";
  ctx.lineWidth = Math.max(1, width * 0.025);
  const rowHeight = height / 5;
  for (let row = 1; row < 5; row += 1) {
    ctx.beginPath();
    ctx.moveTo(x + 4, y + row * rowHeight);
    ctx.lineTo(x + width - 4, y + row * rowHeight);
    ctx.stroke();
  }
  for (let row = 0; row < 5; row += 1) {
    const offset = row % 2 ? width * 0.24 : width * 0.48;
    for (let col = offset; col < width; col += width * 0.48) {
      ctx.beginPath();
      ctx.moveTo(x + col, y + row * rowHeight);
      ctx.lineTo(x + col, y + (row + 1) * rowHeight);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(x + width * 0.12, y + height * 0.12, width * 0.72, height * 0.08);
  ctx.restore();
}

function drawMapBuilding(x, y, width, height, color) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.18)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = color;
  roundedRect(x, y + height * 0.14, width, height * 0.78, 6);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#8d3f3f";
  ctx.beginPath();
  ctx.moveTo(x - width * 0.04, y + height * 0.18);
  ctx.lineTo(x + width * 0.5, y - height * 0.08);
  ctx.lineTo(x + width * 1.04, y + height * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255, 238, 151, 0.94)";
  const w = Math.max(5, width * 0.15);
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      ctx.fillRect(x + width * 0.22 + col * width * 0.34, y + height * 0.32 + row * height * 0.24, w, w);
    }
  }
  ctx.fillStyle = "#4e3427";
  ctx.fillRect(x + width * 0.43, y + height * 0.64, width * 0.16, height * 0.28);
  if ((Math.round(x + y) % 3) === 0) {
    ctx.fillStyle = "#fff3ce";
    roundedRect(x + width * 0.18, y + height * 0.19, width * 0.64, height * 0.14, 3);
    ctx.fill();
    ctx.fillStyle = "#8a4d00";
    ctx.font = `900 ${Math.max(7, width * 0.12)}px system-ui`;
    ctx.textAlign = "center";
    ctx.fillText("SHOP", x + width * 0.5, y + height * 0.3);
  }
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(x + width * 0.1, y + height * 0.18, width * 0.74, height * 0.055);
  ctx.restore();
}

function drawMapTree(x, y, radius) {
  const sway = Math.sin(state.time * 2 + x * 0.01 + y * 0.01) * 1.5;
  ctx.save();
  ctx.fillStyle = "#7a4b27";
  ctx.fillRect(x - radius * 0.18, y, radius * 0.36, radius * 1.3);
  ctx.fillStyle = "#247543";
  ctx.beginPath();
  ctx.arc(x + sway, y - radius * 0.55, radius, 0, Math.PI * 2);
  ctx.arc(x - radius * 0.72 + sway, y, radius * 0.78, 0, Math.PI * 2);
  ctx.arc(x + radius * 0.72 + sway, y, radius * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMapStreetLight(x, y) {
  const center = cellCenter(x, y);
  const size = WORLD.tile;
  ctx.save();
  ctx.strokeStyle = "#2d333c";
  ctx.lineWidth = Math.max(2, size * 0.04);
  ctx.beginPath();
  ctx.moveTo(center.x - size * 0.32, center.y + size * 0.24);
  ctx.lineTo(center.x - size * 0.32, center.y - size * 0.22);
  ctx.lineTo(center.x - size * 0.08, center.y - size * 0.28);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 239, 153, 0.9)";
  ctx.shadowColor = "rgba(255, 223, 100, 0.75)";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(center.x - size * 0.05, center.y - size * 0.28, size * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTownGate(problem, index) {
  if (problem.solved) {
    drawOpenTownGate(problem.x, problem.y, index);
    return;
  }
  const rect = cellRect(problem.x, problem.y, WORLD.tile * 0.16);
  const pulse = Math.sin(state.time * 5 + index) * 2;
  ctx.save();
  ctx.shadowColor = "rgba(243,184,63,0.82)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#f3b83f";
  roundedRect(rect.x, rect.y + pulse, rect.size, rect.size, 8);
  ctx.fill();
  ctx.strokeStyle = "#6c4300";
  ctx.lineWidth = Math.max(3, WORLD.tile * 0.04);
  ctx.strokeRect(rect.x, rect.y + pulse, rect.size, rect.size);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,0.26)";
  ctx.fillRect(rect.x + rect.size * 0.12, rect.y + rect.size * 0.12 + pulse, rect.size * 0.72, rect.size * 0.08);
  ctx.fillStyle = "#fff8df";
  ctx.font = `900 ${Math.max(22, WORLD.tile * 0.42)}px system-ui`;
  ctx.textAlign = "center";
  ctx.fillText("?", rect.x + rect.size * 0.5, rect.y + rect.size * 0.63 + pulse);
  ctx.fillStyle = "#fff";
  ctx.font = `900 ${Math.max(12, WORLD.tile * 0.19)}px system-ui`;
  ctx.fillText(index + 1, rect.x + rect.size * 0.5, rect.y + rect.size * 1.18);
  ctx.restore();
}

function drawOpenTownGate(x, y, index) {
  const rect = cellRect(x, y, WORLD.tile * 0.18);
  ctx.save();
  ctx.fillStyle = "#b8854f";
  roundedRect(rect.x, rect.y, rect.size, rect.size, 8);
  ctx.fill();
  ctx.strokeStyle = "#70471f";
  ctx.lineWidth = Math.max(2, WORLD.tile * 0.04);
  ctx.strokeRect(rect.x, rect.y, rect.size, rect.size);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(rect.x + rect.size * 0.12, rect.y + rect.size * 0.15, rect.size * 0.72, rect.size * 0.08);
  ctx.fillStyle = "#fff";
  ctx.font = `900 ${Math.max(14, WORLD.tile * 0.22)}px system-ui`;
  ctx.textAlign = "center";
  ctx.fillText("OPEN", rect.x + rect.size * 0.5, rect.y + rect.size * 0.58);
  ctx.font = `900 ${Math.max(10, WORLD.tile * 0.15)}px system-ui`;
  ctx.fillText(index + 1, rect.x + rect.size * 0.5, rect.y + rect.size * 1.15);
  ctx.restore();
}

function drawTownFinish(x, y) {
  const center = cellCenter(x, y);
  const radius = WORLD.tile * 0.36 + Math.sin(state.time * 3) * 2;
  ctx.save();
  ctx.fillStyle = "#f3b83f";
  ctx.strokeStyle = "#8a4d00";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const angle = Math.PI / 5 * i - Math.PI / 2;
    ctx.lineTo(center.x + Math.cos(angle) * r, center.y + Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#6c4300";
  ctx.font = `900 ${Math.max(11, WORLD.tile * 0.16)}px system-ui`;
  ctx.textAlign = "center";
  ctx.fillText("FINISH", center.x, center.y + 4);
  ctx.restore();
}

function drawTownPlayer() {
  const center = cellCenter(state.player.x, state.player.y);
  const bounce = Math.sin(state.time * 7) * 1.5 + state.player.bob * 4;
  const size = WORLD.tile;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.24)";
  ctx.beginPath();
  ctx.ellipse(center.x, center.y + size * 0.28, size * 0.24, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#102a78";
  ctx.lineWidth = Math.max(4, size * 0.08);
  ctx.lineCap = "round";
  const swing = Math.sin(state.time * 9) * size * 0.06;
  ctx.beginPath();
  ctx.moveTo(center.x - size * 0.08, center.y + size * 0.1 + bounce);
  ctx.lineTo(center.x - size * 0.18 - swing, center.y + size * 0.32 + bounce);
  ctx.moveTo(center.x + size * 0.08, center.y + size * 0.1 + bounce);
  ctx.lineTo(center.x + size * 0.18 + swing, center.y + size * 0.32 + bounce);
  ctx.stroke();

  const body = ctx.createLinearGradient(center.x - size * 0.18, center.y - size * 0.2, center.x + size * 0.18, center.y + size * 0.2);
  body.addColorStop(0, "#2f7cff");
  body.addColorStop(1, "#173aa5");
  ctx.fillStyle = body;
  roundedRect(center.x - size * 0.18, center.y - size * 0.18 + bounce, size * 0.36, size * 0.42, 12);
  ctx.fill();
  ctx.fillStyle = "#e74732";
  roundedRect(center.x - size * 0.2, center.y - size * 0.22 + bounce, size * 0.4, size * 0.18, 8);
  ctx.fill();

  ctx.strokeStyle = "#8d5628";
  ctx.lineWidth = Math.max(4, size * 0.07);
  ctx.beginPath();
  ctx.moveTo(center.x - size * 0.15, center.y - size * 0.05 + bounce);
  ctx.lineTo(center.x - size * 0.31, center.y + size * 0.12 + bounce);
  ctx.moveTo(center.x + size * 0.15, center.y - size * 0.05 + bounce);
  ctx.lineTo(center.x + size * 0.31, center.y + size * 0.02 + bounce);
  ctx.stroke();

  ctx.fillStyle = "#8d5628";
  ctx.beginPath();
  ctx.arc(center.x, center.y - size * 0.34 + bounce, size * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e74732";
  ctx.beginPath();
  ctx.arc(center.x, center.y - size * 0.48 + bounce, size * 0.2, Math.PI, Math.PI * 2);
  ctx.lineTo(center.x + size * 0.27, center.y - size * 0.46 + bounce);
  ctx.lineTo(center.x + size * 0.08, center.y - size * 0.41 + bounce);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(center.x, center.y - size * 0.46 + bounce, size * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1d14";
  ctx.beginPath();
  ctx.arc(center.x - size * 0.06, center.y - size * 0.36 + bounce, size * 0.028, 0, Math.PI * 2);
  ctx.arc(center.x + size * 0.06, center.y - size * 0.36 + bounce, size * 0.028, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2a1d14";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(center.x, center.y - size * 0.31 + bounce, size * 0.08, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.restore();
}

function drawIsoFinish(x, y) {
  drawPrism(x, y, 14, "#f3b83f");
  const center = projectIso(x + 0.5, y + 0.5, 36 + Math.sin(state.time * 3) * 4);
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(Math.sin(state.time * 2) * 0.08);
  ctx.fillStyle = "#fff2a8";
  ctx.strokeStyle = "#8a4d00";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 30 : 13;
    const angle = Math.PI / 5 * i - Math.PI / 2;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#6c4300";
  ctx.font = "900 13px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("FINISH", 0, 5);
  ctx.restore();
}

function drawIsoGate(problem, index) {
  if (problem.solved) {
    drawOpenIsoGate(problem.x, problem.y, index);
    return;
  }
  const pulse = Math.sin(state.time * 5 + index) * 5;
  drawPrism(problem.x, problem.y, 52 + pulse, "#7b4b25");
  const front = projectIso(problem.x + 0.5, problem.y + 0.72, 42 + pulse);

  ctx.save();
  ctx.shadowColor = "rgba(243,184,63,0.9)";
  ctx.shadowBlur = 14;
  ctx.strokeStyle = "#f3d073";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(front.x, front.y - 7, 13, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f3b83f";
  roundedRect(front.x - 17, front.y - 9, 34, 28, 6);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#6c4300";
  ctx.beginPath();
  ctx.arc(front.x, front.y + 4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(front.x - 1.5, front.y + 6, 3, 9);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 14px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(index + 1, front.x, front.y + 38);
  ctx.restore();
}

function drawOpenIsoGate(x, y, index) {
  drawPrism(x, y, 10, "#35a869");
  const left = projectIso(x + 0.28, y + 0.63, 24);
  const right = projectIso(x + 0.72, y + 0.63, 24);
  ctx.save();
  ctx.fillStyle = "rgba(123,75,37,0.85)";
  ctx.beginPath();
  ctx.moveTo(left.x - 22, left.y + 9);
  ctx.lineTo(left.x + 2, left.y - 20);
  ctx.lineTo(left.x + 12, left.y + 20);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(right.x + 22, right.y + 9);
  ctx.lineTo(right.x - 2, right.y - 20);
  ctx.lineTo(right.x - 12, right.y + 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "900 20px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("OK", projectIso(x + 0.5, y + 0.6, 28).x, projectIso(x + 0.5, y + 0.6, 28).y);
  ctx.font = "900 12px system-ui";
  ctx.fillText(index + 1, projectIso(x + 0.5, y + 0.5, 3).x, projectIso(x + 0.5, y + 0.5, 3).y + 20);
  ctx.restore();
}

function drawIsoPlayer() {
  const bounce = Math.sin(state.time * 7) * 2 + state.player.bob * 5;
  const base = projectIso(state.player.x + 0.5, state.player.y + 0.5, 18 + bounce);

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  const shadow = projectIso(state.player.x + 0.5, state.player.y + 0.5, 2);
  ctx.beginPath();
  ctx.ellipse(shadow.x, shadow.y + 10, 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const legSwing = Math.sin(state.time * 9) * 6;
  ctx.strokeStyle = "#102a78";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(base.x - 7, base.y + 21);
  ctx.lineTo(base.x - 15 - legSwing * 0.2, base.y + 42);
  ctx.moveTo(base.x + 7, base.y + 21);
  ctx.lineTo(base.x + 15 + legSwing * 0.2, base.y + 42);
  ctx.stroke();

  const bodyGradient = ctx.createLinearGradient(base.x - 18, base.y - 16, base.x + 20, base.y + 26);
  bodyGradient.addColorStop(0, "#45b6ff");
  bodyGradient.addColorStop(1, "#244ed8");
  ctx.fillStyle = bodyGradient;
  roundedRect(base.x - 18, base.y - 18, 36, 42, 14);
  ctx.fill();

  ctx.strokeStyle = "#8d5628";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(base.x - 15, base.y - 6);
  ctx.lineTo(base.x - 30, base.y + 7 + legSwing * 0.15);
  ctx.moveTo(base.x + 15, base.y - 6);
  ctx.lineTo(base.x + 30, base.y + 1 - legSwing * 0.15);
  ctx.stroke();

  ctx.fillStyle = "#8d5628";
  ctx.beginPath();
  ctx.arc(base.x, base.y - 38, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1d14";
  ctx.beginPath();
  ctx.arc(base.x - 6, base.y - 41, 2.5, 0, Math.PI * 2);
  ctx.arc(base.x + 6, base.y - 41, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2a1d14";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(base.x, base.y - 35, 7, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.restore();
}

function spawnGateBreak(x, y) {
  const origin = cellCenter(x, y);
  for (let i = 0; i < 20; i += 1) {
    state.particles.push({
      x: origin.x,
      y: origin.y,
      vx: (Math.random() - 0.5) * 5,
      vy: -Math.random() * 4 - 1,
      life: 42 + Math.random() * 20,
      size: 4 + Math.random() * 5,
      color: i % 3 === 0 ? "#f3b83f" : "#7b4b25"
    });
  }
}

function drawParticles() {
  state.particles = state.particles.filter((particle) => particle.life > 0);
  state.particles.forEach((particle) => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.16;
    particle.life -= 1;
    ctx.globalAlpha = Math.max(0, particle.life / 50);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    ctx.globalAlpha = 1;
  });
}

function startRenderLoop() {
  if (state.renderLoop) {
    return;
  }
  const tick = () => {
    draw();
    state.renderLoop = window.requestAnimationFrame(tick);
  };
  state.renderLoop = window.requestAnimationFrame(tick);
}

function initAudio() {
  if (!state.audio) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      state.audio = new AudioContext();
    }
  }
  if (state.audio?.state === "suspended") {
    state.audio.resume();
  }
}

function startMusic() {
  if (!state.audio || state.music) {
    return;
  }

  const master = state.audio.createGain();
  master.gain.value = 0.045;
  master.connect(state.audio.destination);
  state.music = {
    master,
    timer: window.setInterval(playMusicBar, 2100)
  };
  playMusicBar();
}

function stopMusic() {
  if (!state.music) {
    return;
  }
  window.clearInterval(state.music.timer);
  state.music.master.disconnect();
  state.music = null;
}

function playMusicBar() {
  if (!state.audio || !state.music) {
    return;
  }
  const notes = [392, 440, 494, 587, 494, 440, 392, 330];
  notes.forEach((note, index) => {
    musicTone(note, 0.22, index * 0.25);
  });
}

function playFootstepSound() {
  if (!state.audio) {
    return;
  }
  state.footstepToggle = !state.footstepToggle;
  const base = state.footstepToggle ? 92 : 116;
  footstepTone(base, 0);
  footstepTone(base * 1.7, 0.035);
}

function footstepTone(frequency, delay) {
  const now = state.audio.currentTime + delay;
  const oscillator = state.audio.createOscillator();
  const gain = state.audio.createGain();
  oscillator.type = "square";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
  oscillator.connect(gain).connect(state.audio.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.09);
}

function musicTone(frequency, duration, delay) {
  const now = state.audio.currentTime + delay;
  const oscillator = state.audio.createOscillator();
  const gain = state.audio.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain).connect(state.music.master);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.04);
}

function playSound(type) {
  if (!state.audio) {
    return;
  }
  const patterns = {
    move: [260, 0.04],
    stepA: [118, 0.035, 190, 0.025],
    stepB: [148, 0.035, 220, 0.025],
    correct: [620, 0.12, 820, 0.1],
    wrong: [150, 0.12],
    coach: [300, 0.08, 420, 0.12],
    break: [180, 0.05, 140, 0.05, 760, 0.1],
    level: [520, 0.09, 700, 0.09, 900, 0.12],
    win: [520, 0.1, 660, 0.1, 784, 0.1, 1040, 0.2]
  }[type];
  let delay = 0;
  for (let i = 0; i < patterns.length; i += 2) {
    tone(patterns[i], patterns[i + 1], delay);
    delay += patterns[i + 1] + 0.035;
  }
}

function tone(frequency, duration, delay) {
  const now = state.audio.currentTime + delay;
  const oscillator = state.audio.createOscillator();
  const gain = state.audio.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain).connect(state.audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function restartGame() {
  state.levelIndex = 0;
  state.score = 0;
  state.stars = 0;
  state.isBusy = false;
  ui.completeDialog.close();
  setupLevel();
}

function pick(values, index) {
  return values[index % values.length];
}

function scale(classLevel) {
  return [10, 20, 50, 100, 500, 1000][classLevel - 1];
}

function problem(topic, skill, question, answer, solution) {
  return { topic, skill, question, answer, solution };
}

function makeNumberProblem(classLevel, i) {
  const max = scale(classLevel);
  const a = (i + 3) * classLevel + 4;
  const b = (i + 2) * (classLevel + 1);
  if (classLevel <= 2) {
    const answer = a + b;
    return problem("Numbers and operations", "Addition", `${a} + ${b} = ?`, answer, `Add ${a} and ${b}: ${a} + ${b} = ${answer}.`);
  }
  if (i % 3 === 0) {
    const answer = a * (classLevel + 1);
    return problem("Numbers and operations", "Multiplication", `${a} x ${classLevel + 1} = ?`, answer, `${a} groups of ${classLevel + 1} gives ${answer}.`);
  }
  if (i % 3 === 1) {
    const answer = max - a;
    return problem("Numbers and operations", "Subtraction", `${max} - ${a} = ?`, answer, `Count back ${a} from ${max}: ${answer}.`);
  }
  const divisor = classLevel + 1;
  const answer = i + 4;
  return problem("Numbers and operations", "Division", `${answer * divisor} ÷ ${divisor} = ?`, answer, `${answer * divisor} shared into ${divisor} equal groups is ${answer}.`);
}

function makeOrderingProblem(classLevel, i) {
  const step = classLevel + (i % 3) + 1;
  const start = (i + 1) * classLevel;
  if (i % 2 === 0) {
    const sequence = [start, start + step, start + step * 2, start + step * 3];
    const answer = start + step * 4;
    return problem("Ordering and patterns", "Pattern rule", `${sequence.join(", ")}, ?`, answer, `The pattern adds ${step} each time, so the next number is ${answer}.`);
  }
  const nums = [start + 9, start + 2, start + 14, start + 6].map((n) => n * Math.max(1, classLevel - 1));
  const answer = [...nums].sort((a, b) => a - b).join(" ");
  return problem("Ordering and patterns", "Ascending order", `Write in order from smallest: ${nums.join(", ")}`, answer, `Smallest to largest is ${answer}.`);
}

function makeStoryProblem(classLevel, i) {
  const a = 5 * classLevel + i + 6;
  const b = 2 * classLevel + i + 3;
  if (i % 3 === 0) {
    const answer = a + b;
    return problem("Story problems", "Join story", `Ama has ${a} stickers and gets ${b} more. How many stickers now?`, answer, `This is addition: ${a} + ${b} = ${answer}.`);
  }
  if (i % 3 === 1) {
    const answer = a - b;
    return problem("Story problems", "Take-away story", `Kofi has ${a} oranges and gives away ${b}. How many are left?`, answer, `This is subtraction: ${a} - ${b} = ${answer}.`);
  }
  const groups = Math.max(2, classLevel);
  const answer = groups * b;
  return problem("Story problems", "Equal groups", `${groups} baskets have ${b} mangoes each. How many mangoes altogether?`, answer, `Multiply equal groups: ${groups} x ${b} = ${answer}.`);
}

function makeGeometryProblem(classLevel, i) {
  const shapes = [
    ["triangle", 3, 3], ["square", 4, 4], ["rectangle", 4, 4], ["pentagon", 5, 5], ["hexagon", 6, 6]
  ];
  const shape = pick(shapes, i);
  if (classLevel <= 2 || i % 3 === 0) {
    return problem("Geometry", "Shape sides", `How many sides has a ${shape[0]}?`, shape[1], `A ${shape[0]} has ${shape[1]} sides.`);
  }
  const length = classLevel + i + 3;
  const width = classLevel + 2;
  if (i % 3 === 1) {
    const answer = 2 * (length + width);
    return problem("Geometry", "Perimeter", `A rectangle is ${length} cm by ${width} cm. What is its perimeter?`, answer, `Perimeter is ${length} + ${width} + ${length} + ${width} = ${answer} cm.`);
  }
  const answer = length * width;
  return problem("Geometry", "Area", `A rectangle is ${length} cm by ${width} cm. What is its area?`, answer, `Area is length x width: ${length} x ${width} = ${answer} square cm.`);
}

function makeTransformationProblem(classLevel, i) {
  const right = classLevel + i + 2;
  const left = i % 4;
  if (i % 3 === 0) {
    const answer = right - left;
    return problem("Transformation", "Grid movement", `A shape moves ${right} squares right, then ${left} left. How many squares right from the start?`, answer, `Subtract the left move: ${right} - ${left} = ${answer}.`);
  }
  if (i % 3 === 1) {
    return problem("Transformation", "Turn", "A half turn is how many degrees?", 180, "A half turn is 180 degrees.");
  }
  return problem("Transformation", "Reflection", "A mirror image is called a what?", ["reflection", "a reflection"], "A mirror image of a shape is a reflection.");
}

function makeMeasureProblem(classLevel, i) {
  if (i % 2 === 0) {
    const kg = classLevel + i + 1;
    const grams = kg * 1000;
    return problem("Mass and capacity", "Mass conversion", `${kg} kg = how many g?`, grams, `1 kg is 1000 g, so ${kg} kg is ${grams} g.`);
  }
  const litres = Math.max(1, classLevel + Math.floor(i / 2));
  const ml = litres * 1000;
  return problem("Mass and capacity", "Capacity conversion", `${litres} L = how many ml?`, ml, `1 L is 1000 ml, so ${litres} L is ${ml} ml.`);
}

function makeMoneyProblem(classLevel, i) {
  const price = (classLevel * 2 + i + 3) * 5;
  const qty = (i % 3) + 2;
  if (i % 2 === 0) {
    const answer = price * qty;
    return problem("Money", "Total cost", `${qty} books cost GHC ${price} each. What is the total cost?`, answer, `Multiply cost by quantity: ${price} x ${qty} = GHC ${answer}.`);
  }
  const paid = price + 50 + classLevel * 10;
  const answer = paid - price;
  return problem("Money", "Change", `You pay GHC ${paid} for an item costing GHC ${price}. What change do you get?`, answer, `Change is ${paid} - ${price} = GHC ${answer}.`);
}

function makePercentageProblem(classLevel, i) {
  const percents = classLevel <= 3 ? [10, 25, 50, 75] : [5, 10, 20, 25, 40, 50, 75];
  const percent = pick(percents, i);
  const base = (classLevel + i + 2) * 20;
  const answer = (percent / 100) * base;
  return problem("Percentages", "Percent of a number", `What is ${percent}% of ${base}?`, answer, `${percent}% means ${percent}/100. ${percent}/100 x ${base} = ${answer}.`);
}

function makeRatioProblem(classLevel, i) {
  const a = (i % 4) + 1;
  const b = classLevel + 2;
  const multiplier = i + 2;
  if (i % 2 === 0) {
    const answer = a * multiplier;
    return problem("Ratio and proportion", "Scale a ratio", `In the ratio ${a}:${b}, if the second amount is ${b * multiplier}, what is the first?`, answer, `The ratio was multiplied by ${multiplier}, so ${a} x ${multiplier} = ${answer}.`);
  }
  const totalParts = a + b;
  const total = totalParts * multiplier;
  const answer = b * multiplier;
  return problem("Ratio and proportion", "Share by ratio", `Share ${total} in the ratio ${a}:${b}. What is the larger share?`, answer, `There are ${totalParts} parts. Each part is ${multiplier}, so the larger share is ${b} x ${multiplier} = ${answer}.`);
}

function makeAlgebraStatsProblem(classLevel, i) {
  if (i % 4 === 0) {
    const answer = classLevel + i + 5;
    const add = classLevel + 3;
    return problem("Algebra and equations", "Missing number", `n + ${add} = ${answer + add}. What is n?`, answer, `Subtract ${add} from both sides: n = ${answer}.`);
  }
  if (i % 4 === 1) {
    const answer = classLevel + i + 2;
    const multiplier = Math.max(2, classLevel);
    return problem("Algebra and equations", "Equation", `${multiplier} x n = ${answer * multiplier}. What is n?`, answer, `Divide ${answer * multiplier} by ${multiplier}: n = ${answer}.`);
  }
  if (i % 4 === 2) {
    const data = [classLevel, classLevel + 2, classLevel + 2, i + 4, i + 5];
    const answer = classLevel + 2;
    return problem("Statistics", "Mode", `Find the mode: ${data.join(", ")}`, answer, `The mode is the number that appears most often. ${answer} appears twice.`);
  }
  const values = [classLevel + 2, classLevel + 4, classLevel + 6];
  const answer = values.reduce((sum, value) => sum + value, 0) / values.length;
  return problem("Statistics", "Mean average", `Find the mean: ${values.join(", ")}`, answer, `Add the numbers and divide by 3: (${values.join(" + ")}) ÷ 3 = ${answer}.`);
}

document.addEventListener("keydown", (event) => {
  const keys = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    w: [0, -1],
    s: [0, 1],
    a: [-1, 0],
    d: [1, 0]
  };
  const move = keys[event.key];
  if (!move || ui.challengeDialog.open || ui.completeDialog.open || ui.classDialog.open) {
    return;
  }
  event.preventDefault();
  movePlayer(move[0], move[1]);
});

document.querySelectorAll("[data-move]").forEach((button) => {
  const moves = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  };
  button.addEventListener("click", () => {
    const move = moves[button.dataset.move];
    movePlayer(move[0], move[1]);
  });
});

ui.classGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-class]");
  if (!button) {
    return;
  }
  startClass(Number(button.dataset.class));
});

ui.classDialog.addEventListener("cancel", (event) => {
  if (!state.levels.length) {
    event.preventDefault();
  }
});

ui.answerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  solveProblem();
});

ui.restartButton.addEventListener("click", () => {
  ui.completeDialog.close();
  ui.classDialog.showModal();
  draw();
});

window.addEventListener("resize", draw);
window.addEventListener("orientationchange", () => window.setTimeout(draw, 180));
window.visualViewport?.addEventListener("resize", draw);
window.visualViewport?.addEventListener("scroll", draw);

startRenderLoop();
ui.classDialog.showModal();
