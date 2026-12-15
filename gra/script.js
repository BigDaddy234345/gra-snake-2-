(() => {
  const styles = `
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      color: #e2e4d8;
      background: #171d20;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    .snake-game { width: min(100%, 980px); }
    .game-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 14px;
    }
    .game-title { margin: 0; font-size: clamp(20px, 4vw, 30px); letter-spacing: .12em; }
    .game-title span { color: #a8b987; }
    .score-box {
      min-width: 116px;
      padding: 9px 16px;
      border: 1px solid #414a42;
      border-radius: 12px;
      background: #222b29;
      text-align: center;
    }
    .score-label { display: block; color: #a5ada0; font-size: 10px; letter-spacing: .18em; }
    .score-value { color: #c4cf9c; font-size: 24px; font-weight: 800; line-height: 1.2; }
    .board-wrap {
      position: relative;
      overflow: hidden;
      border: 1px solid #414a42;
      border-radius: 18px;
      background: #101719;
      box-shadow: 0 18px 48px #0005;
    }
    #snake-board { display: block; width: 100%; aspect-ratio: 3 / 2; }
    .game-overlay {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      padding: 20px;
      background: #101719d9;
    }
    .game-overlay[hidden] { display: none; }
    .menu-card {
      width: min(100%, 370px);
      padding: 28px;
      border: 1px solid #4b5548;
      border-radius: 18px;
      background: #242d2b;
      box-shadow: 0 18px 60px #0008;
      text-align: center;
    }
    .menu-card h2 { margin: 0 0 8px; font-size: 25px; }
    .menu-card p { margin: 0 0 20px; color: #bdc3b6; line-height: 1.55; }
    .game-button {
      width: 100%;
      padding: 12px 16px;
      border: 0;
      border-radius: 10px;
      color: #20271d;
      background: #a8b987;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
    }
    .game-button:hover { background: #bac99a; }
    .game-button.secondary { margin-top: 9px; color: #e2e4d8; background: #3a4541; }
    .game-button.secondary:hover { background: #49554e; }
    .game-help {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px 18px;
      padding: 13px 4px 0;
      color: #a4ada1;
      font-size: 12px;
    }
    .game-help strong { color: #d9dece; }
    @media (max-width: 520px) {
      body { padding: 14px; }
      .game-help { font-size: 11px; }
    }
  `;

  const style = document.createElement("style");
  style.textContent = styles;
  document.head.appendChild(style);

  const app = document.createElement("main");
  app.className = "snake-game";
  app.innerHTML = `
    <header class="game-header">
      <h1 class="game-title"><span>VECTOR</span> SNAKE</h1>
      <div class="score-box" aria-live="polite">
        <span class="score-label">PUNKTY</span>
        <span class="score-value" id="snake-score">0</span>
      </div>
    </header>
    <div class="board-wrap">
      <canvas id="snake-board" aria-label="Plansza gry Snake"></canvas>
      <section class="game-overlay" id="snake-overlay">
        <div class="menu-card">
          <h2 id="menu-title">Vector Snake</h2>
          <p id="menu-message">Zbieraj zielone i czerwone kwadraty, ale nie zderz się ze sobą ani ze ścianą.</p>
          <button class="game-button" id="primary-action" type="button">Rozpocznij grę</button>
          <button class="game-button secondary" id="secondary-action" type="button" hidden>Menu główne</button>
        </div>
      </section>
    </div>
    <footer class="game-help">
      <span><strong>WASD</strong> ruch</span>
      <span><strong>SPACJA</strong> pauza</span>
      <span><strong>ESC</strong> menu</span>
      <span><strong>3 zielone</strong> dłuższy i szybszy wąż</span>
      <span><strong>3 czerwone</strong> krótszy wąż</span>
    </footer>
  `;
  document.body.appendChild(app);

  const canvas = app.querySelector("#snake-board");
  const ctx = canvas.getContext("2d");
  const overlay = app.querySelector("#snake-overlay");
  const title = app.querySelector("#menu-title");
  const message = app.querySelector("#menu-message");
  const primaryButton = app.querySelector("#primary-action");
  const secondaryButton = app.querySelector("#secondary-action");
  const scoreElement = app.querySelector("#snake-score");

  const columns = 30;
  const rows = 20;
  const directions = {
    w: { x: 0, y: -1 },
    a: { x: -1, y: 0 },
    s: { x: 0, y: 1 },
    d: { x: 1, y: 0 }
  };
  const opposite = (a, b) => a.x + b.x === 0 && a.y + b.y === 0;
  let state = "menu";
  let snake = [];
  let direction;
  let queuedDirection;
  let foods = [];
  let score;
  let greenCount;
  let redCount;
  let tickLength;
  let elapsed = 0;
  let lastFrame = 0;
  let spawnAt = 0;
  let portal = null;
  let portalAt = 0;
  let portalExpires = 0;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let accumulator = 0;

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function randomEmptyCell() {
    const occupied = new Set(snake.map(part => `${part.x},${part.y}`));
    foods.forEach(food => occupied.add(`${food.x},${food.y}`));
    for (let attempt = 0; attempt < 300; attempt += 1) {
      const cell = {
        x: Math.floor(Math.random() * columns),
        y: Math.floor(Math.random() * rows)
      };
      if (!occupied.has(`${cell.x},${cell.y}`)) return cell;
    }
    return null;
  }

  function spawnFood() {
    if (foods.length >= 5) return;
    const cell = randomEmptyCell();
    if (cell) foods.push({ ...cell, type: Math.random() < 0.68 ? "green" : "red" });
  }

  function startGame() {
    snake = [
      { x: 14, y: 10 },
      { x: 13, y: 10 },
      { x: 12, y: 10 },
      { x: 11, y: 10 }
    ];
    direction = { x: 1, y: 0 };
    queuedDirection = direction;
    foods = [];
    score = 0;
    greenCount = 0;
    redCount = 0;
    tickLength = 145;
    elapsed = 0;
    portal = null;
    portalAt = 9000 + Math.random() * 6000;
    portalExpires = 0;
    spawnAt = 900;
    scoreElement.textContent = "0";
    spawnFood();
    state = "playing";
    overlay.hidden = true;
    lastFrame = 0;
    draw();
  }

  function showMenu(kind) {
    state = kind;
    overlay.hidden = false;
    secondaryButton.hidden = kind !== "paused" && kind !== "over";
    if (kind === "menu") {
      title.textContent = "Vector Snake";
      message.textContent = "Zbieraj zielone i czerwone kwadraty, ale nie zderz się ze sobą ani ze ścianą.";
      primaryButton.textContent = "Rozpocznij grę";
    } else if (kind === "paused") {
      title.textContent = "Pauza";
      message.textContent = "Gra jest zatrzymana. Wznów rozgrywkę albo wróć do menu.";
      primaryButton.textContent = "Wznów grę";
    } else {
      title.textContent = "Koniec gry";
      message.textContent = `Twój wynik: ${score} punktów. Spróbujesz jeszcze raz?`;
      primaryButton.textContent = "Zagraj ponownie";
    }
    draw();
  }

  function endGame() {
    showMenu("over");
  }

  function step() {
    direction = queuedDirection;
    const head = snake[0];
    const next = { x: head.x + direction.x, y: head.y + direction.y };

    if (next.x < 0 || next.x >= columns || next.y < 0 || next.y >= rows) {
      if (!portal) {
        endGame();
        return;
      }
      if (portal.side === "left" && next.x < 0) next.x = columns - 1;
      else if (portal.side === "right" && next.x >= columns) next.x = 0;
      else if (portal.side === "top" && next.y < 0) next.y = rows - 1;
      else if (portal.side === "bottom" && next.y >= rows) next.y = 0;
      else {
        endGame();
        return;
      }
    }

    const foodIndex = foods.findIndex(food => food.x === next.x && food.y === next.y);
    const food = foodIndex === -1 ? null : foods[foodIndex];
    let grow = false;
    let shrink = false;
    if (food) {
      foods.splice(foodIndex, 1);
      score += 10;
      if (food.type === "green") {
        greenCount += 1;
        if (greenCount % 3 === 0) {
          grow = true;
          tickLength = Math.max(65, tickLength - 12);
        }
      } else {
        redCount += 1;
        if (redCount % 3 === 0) shrink = true;
      }
      scoreElement.textContent = String(score);
    }

    const bodyToCheck = grow ? snake : snake.slice(0, -1);
    if (bodyToCheck.some(part => part.x === next.x && part.y === next.y)) {
      endGame();
      return;
    }

    snake.unshift(next);
    if (!grow) snake.pop();
    if (shrink && snake.length > 2) snake.pop();
    if (food) spawnFood();
  }

  function update(delta) {
    elapsed += delta;
    if (portal && elapsed >= portalExpires) portal = null;
    if (!portal && elapsed >= portalAt) {
      portal = {
        side: ["left", "right", "top", "bottom"][Math.floor(Math.random() * 4)]
      };
      portalExpires = elapsed + 6500;
      portalAt = elapsed + 15000 + Math.random() * 9000;
    }
    if (elapsed >= spawnAt) {
      spawnFood();
      spawnAt = elapsed + 1800 + Math.random() * 1700;
    }
  }

  function drawPortal(cellWidth, cellHeight) {
    if (!portal) return;
    ctx.save();
    ctx.fillStyle = "#a85e59";
    if (portal.side === "left" || portal.side === "right") {
      const x = portal.side === "left" ? 0 : width - 5;
      ctx.fillRect(x, 0, 5, height);
      for (let y = cellHeight / 2; y < height; y += cellHeight * 2) {
        ctx.fillStyle = "#d59b8c";
        ctx.fillRect(x, y, 5, cellHeight);
        ctx.fillStyle = "#a85e59";
      }
    } else {
      const y = portal.side === "top" ? 0 : height - 5;
      ctx.fillRect(0, y, width, 5);
      for (let x = cellWidth / 2; x < width; x += cellWidth * 2) {
        ctx.fillStyle = "#d59b8c";
        ctx.fillRect(x, y, cellWidth, 5);
        ctx.fillStyle = "#a85e59";
      }
    }
    ctx.restore();
  }

  function draw() {
    if (!ctx || !width || !height) return;
    const cellWidth = width / columns;
    const cellHeight = height / rows;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#101719";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "#202c2d";
    ctx.lineWidth = 1;
    for (let x = 0; x <= columns; x += 1) {
      ctx.beginPath();
      ctx.moveTo(x * cellWidth, 0);
      ctx.lineTo(x * cellWidth, height);
      ctx.stroke();
    }
    for (let y = 0; y <= rows; y += 1) {
      ctx.beginPath();
      ctx.moveTo(0, y * cellHeight);
      ctx.lineTo(width, y * cellHeight);
      ctx.stroke();
    }

    foods.forEach(food => {
      const cx = (food.x + 0.5) * cellWidth;
      const cy = (food.y + 0.5) * cellHeight;
      ctx.save();
      ctx.translate(cx, cy);
      const size = Math.min(cellWidth, cellHeight) * 0.52;
      if (food.type === "green") {
        ctx.fillStyle = "#879969";
        ctx.beginPath();
        ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.18);
        ctx.fill();
        ctx.rotate(-0.55);
        ctx.fillStyle = "#e1e4c9";
        ctx.beginPath();
        ctx.ellipse(-size * 0.1, 0, size * 0.12, size * 0.27, 0, 0, Math.PI * 2);
        ctx.ellipse(size * 0.12, 0, size * 0.1, size * 0.21, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#c4776b";
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.fillStyle = "#e2b39b";
        ctx.fillRect(-size * 0.08, -size * 0.08, size * 0.16, size * 0.16);
      }
      ctx.restore();
    });

    snake.forEach((part, index) => {
      const inset = Math.min(cellWidth, cellHeight) * 0.09;
      ctx.fillStyle = index === 0 ? "#d0d5aa" : `hsl(${82 - Math.min(index, 18) * 0.7}, 25%, ${48 - Math.min(index, 18) * 0.45}%)`;
      const x = part.x * cellWidth + inset;
      const y = part.y * cellHeight + inset;
      const w = cellWidth - inset * 2;
      const h = cellHeight - inset * 2;
      const radius = Math.min(w, h) * 0.24;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fill();
    });
    drawPortal(cellWidth, cellHeight);
  }

  function frame(timestamp) {
    if (state !== "playing") return;
    if (!lastFrame) lastFrame = timestamp;
    const delta = Math.min(timestamp - lastFrame, 100);
    lastFrame = timestamp;
    update(delta);
    accumulator += delta;
    while (accumulator >= tickLength && state === "playing") {
      accumulator -= tickLength;
      step();
    }
    draw();
    if (state === "playing") requestAnimationFrame(frame);
  }

  function launchLoop() {
    accumulator = 0;
    lastFrame = 0;
    requestAnimationFrame(frame);
  }

  primaryButton.addEventListener("click", () => {
    if (state === "paused") {
      state = "playing";
      overlay.hidden = true;
      launchLoop();
    } else {
      startGame();
      launchLoop();
    }
  });
  secondaryButton.addEventListener("click", () => showMenu("menu"));

  window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (key === " " || key.startsWith("arrow")) event.preventDefault();
    if (key === "escape") {
      if (state === "playing") showMenu("paused");
      else if (state === "paused" || state === "over") showMenu("menu");
      return;
    }
    if (key === " " && state === "playing") {
      showMenu("paused");
      return;
    }
    const nextDirection = directions[key];
    if (nextDirection && state === "playing" && !opposite(nextDirection, queuedDirection)) {
      queuedDirection = nextDirection;
    }
  });

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  showMenu("menu");
})();