/* ===== Bunni Games: three canvas games + a shared leaderboard =====
 * Everything runs here, drawn on a canvas in the page.
 * Scores go to Supabase when the table exists, and to this device always.
 */
(function () {
  "use strict";

  var host = document.getElementById("games");
  if (!host) return;

  var W = 480, H = 360;
  var canvas = document.getElementById("game-canvas");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  canvas.width = W;
  canvas.height = H;

  var sb = window.BunniSupabase;
  var TABLE = "game_scores";
  var NAME_KEY = "bunni-games-name";
  var LOCAL_KEY = "bunni-games-local";
  var BEST_KEY = "bunni-games-best";

  var listEl = document.getElementById("game-list");
  var titleEl = document.getElementById("game-title");
  var scoreEl = document.getElementById("game-score");
  var bestEl = document.getElementById("game-best");
  var restartBtn = document.getElementById("game-restart");
  var hintEl = document.getElementById("game-hint");
  var overEl = document.getElementById("game-over");
  var overTextEl = document.getElementById("game-over-text");
  var againBtn = document.getElementById("game-again");
  var boardEl = document.getElementById("game-leaderboard");
  var boardNoteEl = document.getElementById("game-board-note");
  var nameInput = document.getElementById("game-name");
  var nameSave = document.getElementById("game-name-save");

  function read(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function playerName() {
    var n = "";
    try { n = localStorage.getItem(NAME_KEY) || ""; } catch (e) {}
    if (n) return n;
    var u = window.BunniCurrentUser;
    if (u) {
      var meta = u.user_metadata || {};
      if (meta.username) return String(meta.username).slice(0, 16);
      if (u.email) return String(u.email).split("@")[0].slice(0, 16);
    }
    return "guest";
  }

  /* ---------- canvas helpers ---------- */
  function roundRect(x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function accent() {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
      if (v) return v;
    } catch (e) {}
    return "#d6336c";
  }

  function soft(fill) {
    ctx.fillStyle = fill;
  }

  /* ---------- shared loop ---------- */
  var raf = 0, lastTs = 0, running = false;

  function loop(ts) {
    if (!running || !active) return;
    /* Bunni shell: pause while the Games app is not on screen */
    if (window.BunniActiveApp !== "games") { lastTs = ts; raf = requestAnimationFrame(loop); return; }
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    active.update(dt);
    active.draw();
    raf = requestAnimationFrame(loop);
  }

  function startLoop() {
    cancelAnimationFrame(raf);
    lastTs = 0;
    running = true;
    raf = requestAnimationFrame(loop);
  }

  function stopLoop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  /* ---------- scores ---------- */
  var score = 0;

  function setScore(n) {
    score = n;
    scoreEl.textContent = String(n);
  }

  function bumpScore(n) {
    setScore(n);
    var best = parseInt(read(BEST_KEY + ":" + activeId, "0"), 10) || 0;
    if (n > best) store(BEST_KEY + ":" + activeId, String(n));
    bestEl.textContent = String(Math.max(best, n));
  }

  function localBoard() {
    try {
      var all = JSON.parse(read(LOCAL_KEY, "{}"));
      return all && typeof all === "object" ? all : {};
    } catch (e) { return {}; }
  }

  function saveLocal(game, entry) {
    var all = localBoard();
    var arr = Array.isArray(all[game]) ? all[game] : [];
    arr.push(entry);
    arr.sort(function (a, b) { return b.score - a.score; });
    all[game] = arr.slice(0, 20);
    store(LOCAL_KEY, JSON.stringify(all));
  }

  /* One row per player: keep each name's best score and drop the rest. */
  function bestPerName(rows) {
    var byName = {};
    (rows || []).forEach(function (r) {
      if (!r) return;
      var label = String(r.name || "guest");
      var key = label.toLowerCase();
      var score = Number(r.score) || 0;
      if (!byName[key] || score > byName[key].score) {
        byName[key] = { name: label, score: score };
      }
    });
    return Object.keys(byName).map(function (k) { return byName[k]; })
      .sort(function (a, b) { return b.score - a.score; });
  }

  function renderBoard(rows, note) {
    boardEl.textContent = "";
    var list = bestPerName(rows);
    if (!list.length) {
      var li0 = document.createElement("li");
      li0.className = "game-board-empty";
      li0.textContent = "No scores yet — play one and you're on it.";
      boardEl.appendChild(li0);
    } else {
      list.slice(0, 10).forEach(function (r, i) {
        var li = document.createElement("li");
        var pos = document.createElement("span");
        pos.className = "gb-pos";
        pos.textContent = String(i + 1);
        var who = document.createElement("span");
        who.className = "gb-name";
        who.textContent = r.name || "guest";
        var val = document.createElement("span");
        val.className = "gb-score";
        val.textContent = String(r.score);
        li.appendChild(pos);
        li.appendChild(who);
        li.appendChild(val);
        boardEl.appendChild(li);
      });
    }
    if (boardNoteEl) boardNoteEl.textContent = note || "";
  }

  function loadBoard(game) {
    var local = (localBoard()[game] || []).slice();
    if (!sb) {
      renderBoard(local, "Saved on this device. Sign in to share scores across devices.");
      return;
    }
    Promise.resolve(
      sb.from(TABLE)
        .select("name, score")
        .eq("game", game)
        .order("score", { ascending: false })
        .limit(10)
    ).then(function (res) {
      if (!res || res.error) {
        var why = (res && res.error && res.error.message) || "no response";
        renderBoard(local, "Shared board error: " + why);
        return;
      }
      var rows = (res.data || []).slice();
      renderBoard(rows.length ? rows : local, "Shared board · top 10");
    }).catch(function (err) {
      renderBoard(local, "Shared board unreachable: " + ((err && err.message) || "network"));
    });
  }

  function submitScore(game, value) {
    if (!value) return;
    var entry = { name: playerName().slice(0, 16), score: value };
    saveLocal(game, entry);
    if (!sb) { loadBoard(game); return; }

    /* Only write when it beats this player's own best — stops the board filling
       with the same name over and over. */
    Promise.resolve(
      sb.from(TABLE)
        .select("score")
        .eq("game", game)
        .eq("name", entry.name)
        .order("score", { ascending: false })
        .limit(1)
    ).then(function (res) {
      var best = (!res || res.error || !res.data || !res.data.length) ? 0 : (Number(res.data[0].score) || 0);
      if (best >= value) { loadBoard(game); return null; }
      return Promise.resolve(
        sb.from(TABLE).insert({ game: game, name: entry.name, score: value })
      ).then(function (ins) {
        if (!ins || ins.error) {
          var why = (ins && ins.error && ins.error.message) || "no response";
          renderBoard(localBoard()[game] || [], "Score kept on this device — post failed: " + why);
          return;
        }
        loadBoard(game);
      });
    }).catch(function (err) {
      renderBoard(localBoard()[game] || [], "Score kept on this device — " + ((err && err.message) || "network"));
    });
  }

  /* ---------- game over ---------- */
  function gameOver(message) {
    stopLoop();
    if (overTextEl) overTextEl.textContent = (message || "Game over") + " · " + score;
    if (overEl) overEl.hidden = false;
    submitScore(activeId, score);
  }

  /* ---------- Snake ---------- */
  var snakeGame = {
    id: "snake",
    name: "Snake",
    hint: "Arrow keys or WASD. On a phone, swipe.",
    options: [
      {
        label: "Walls kill you (turn off to wrap around)",
        get: function () { return read("bunni-snake-walls", "1") !== "0"; },
        set: function (v) { store("bunni-snake-walls", v ? "1" : "0"); }
      }
    ],
    create: function () {
      var cell = 20;
      var cols = Math.floor(W / cell);
      var rows = Math.floor(H / cell);
      var wallsOn = read("bunni-snake-walls", "1") !== "0";
      var body, dir, nextDir, food, timer, alive;

      function placeFood() {
        for (var tries = 0; tries < 200; tries++) {
          var f = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
          var hit = body.some(function (s) { return s.x === f.x && s.y === f.y; });
          if (!hit) return f;
        }
        return { x: 0, y: 0 };
      }

      function reset() {
        body = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
        dir = { x: 1, y: 0 };
        nextDir = dir;
        timer = 0;
        alive = true;
        setScore(0);
        food = placeFood();
      }

      function step() {
        dir = nextDir;
        var head = { x: body[0].x + dir.x, y: body[0].y + dir.y };
        if (head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows) {
          if (wallsOn) {
            alive = false;
            gameOver("Hit the wall");
            return;
          }
          head.x = (head.x + cols) % cols;
          head.y = (head.y + rows) % rows;
        }
        for (var i = 1; i < body.length; i++) {
          if (body[i].x === head.x && body[i].y === head.y) {
            alive = false;
            gameOver("Bit yourself");
            return;
          }
        }
        body.unshift(head);
        if (head.x === food.x && head.y === food.y) {
          bumpScore(score + 10);
          food = placeFood();
        } else {
          body.pop();
        }
      }

      reset();

      return {
        update: function (dt) {
          if (!alive) return;
          timer += dt;
          var speed = Math.max(0.07, 0.16 - body.length * 0.0012);
          if (timer >= speed) { timer = 0; step(); }
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "rgba(255,255,255,.05)";
          ctx.lineWidth = 1;
          for (var x = 0; x <= cols; x++) {
            ctx.beginPath(); ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, H); ctx.stroke();
          }
          for (var y = 0; y <= rows; y++) {
            ctx.beginPath(); ctx.moveTo(0, y * cell); ctx.lineTo(W, y * cell); ctx.stroke();
          }
          soft(accent());
          roundRect(food.x * cell + 3, food.y * cell + 3, cell - 6, cell - 6, 5);
          ctx.fill();
          body.forEach(function (s, i) {
            ctx.fillStyle = i === 0 ? accent() : "rgba(255,255,255,.82)";
            roundRect(s.x * cell + 2, s.y * cell + 2, cell - 4, cell - 4, 4);
            ctx.fill();
          });
        },
        key: function (k) {
          if (k === "ArrowUp" || k === "w" || k === "W") { if (dir.y !== 1) nextDir = { x: 0, y: -1 }; }
          else if (k === "ArrowDown" || k === "s" || k === "S") { if (dir.y !== -1) nextDir = { x: 0, y: 1 }; }
          else if (k === "ArrowLeft" || k === "a" || k === "A") { if (dir.x !== 1) nextDir = { x: -1, y: 0 }; }
          else if (k === "ArrowRight" || k === "d" || k === "D") { if (dir.x !== -1) nextDir = { x: 1, y: 0 }; }
        },
        swipe: function (dx, dy) {
          if (Math.abs(dx) > Math.abs(dy)) {
            if (dx > 0 && dir.x !== -1) nextDir = { x: 1, y: 0 };
            else if (dx < 0 && dir.x !== 1) nextDir = { x: -1, y: 0 };
          } else {
            if (dy > 0 && dir.y !== -1) nextDir = { x: 0, y: 1 };
            else if (dy < 0 && dir.y !== 1) nextDir = { x: 0, y: -1 };
          }
        },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- Breakout ---------- */
  var breakoutGame = {
    id: "breakout",
    name: "Breakout",
    hint: "Move with the mouse or arrow keys. Space to launch.",
    create: function () {
      var paddle = { w: 78, h: 10, x: W / 2 - 39, y: H - 24, speed: 420 };
      var ball = { x: W / 2, y: H - 40, vx: 0, vy: 0, r: 6, live: false };
      var bricks = [];
      var cols = 8, rows = 4, bw = 52, bh = 16, gap = 6;
      var offsetX = (W - (cols * bw + (cols - 1) * gap)) / 2;
      var left = false, right = false, over = false;

      function buildBricks() {
        bricks = [];
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            bricks.push({
              x: offsetX + c * (bw + gap),
              y: 40 + r * (bh + gap),
              w: bw, h: bh, alive: true
            });
          }
        }
      }

      function resetBall() {
        ball.x = paddle.x + paddle.w / 2;
        ball.y = paddle.y - 14;
        ball.vx = 0;
        ball.vy = 0;
        ball.live = false;
      }

      function launch() {
        if (ball.live) return;
        ball.live = true;
        var angle = (-60 + Math.random() * -60) * Math.PI / 180;
        var speed = 300;
        ball.vx = Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1);
        ball.vy = Math.sin(angle) * speed;
      }

      function reset() {
        buildBricks();
        paddle.x = W / 2 - paddle.w / 2;
        resetBall();
        over = false;
        setScore(0);
      }

      reset();

      return {
        update: function (dt) {
          if (over) return;
          if (left) paddle.x -= paddle.speed * dt;
          if (right) paddle.x += paddle.speed * dt;
          paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));

          if (!ball.live) {
            ball.x = paddle.x + paddle.w / 2;
            ball.y = paddle.y - 14;
            return;
          }

          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
          if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
          if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }

          if (ball.y > H + 20) {
            over = true;
            gameOver("Ball lost");
            return;
          }

          if (ball.y + ball.r >= paddle.y &&
              ball.y - ball.r <= paddle.y + paddle.h &&
              ball.x >= paddle.x - ball.r &&
              ball.x <= paddle.x + paddle.w + ball.r) {
            ball.y = paddle.y - ball.r;
            ball.vy = -Math.abs(ball.vy);
            var rel = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
            ball.vx = rel * 320;
            var speed = Math.min(520, Math.hypot(ball.vx, ball.vy) * 1.03);
            var mag = Math.hypot(ball.vx, ball.vy) || 1;
            ball.vx = (ball.vx / mag) * speed;
            ball.vy = (ball.vy / mag) * speed;
          }

          for (var i = 0; i < bricks.length; i++) {
            var b = bricks[i];
            if (!b.alive) continue;
            if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + b.w &&
                ball.y + ball.r > b.y && ball.y - ball.r < b.y + b.h) {
              b.alive = false;
              ball.vy = -ball.vy;
              bumpScore(score + 5);
              break;
            }
          }

          if (bricks.every(function (b) { return !b.alive; })) {
            over = true;
            gameOver("Board cleared");
          }
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          bricks.forEach(function (b) {
            if (!b.alive) return;
            ctx.fillStyle = accent();
            ctx.globalAlpha = 0.35 + (b.y / H) * 0.6;
            roundRect(b.x, b.y, b.w, b.h, 4);
            ctx.fill();
            ctx.globalAlpha = 1;
          });
          ctx.fillStyle = "#ffffff";
          roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 5);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
          ctx.fill();
          if (!ball.live && !over) {
            ctx.fillStyle = "rgba(255,255,255,.6)";
            ctx.font = "13px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("Space to launch", W / 2, paddle.y - 34);
          }
        },
        key: function (k) {
          if (k === " " || k === "Spacebar") launch();
          if (k === "ArrowLeft") left = true;
          if (k === "ArrowRight") right = true;
        },
        keyUp: function (k) {
          if (k === "ArrowLeft") left = false;
          if (k === "ArrowRight") right = false;
        },
        move: function (x) {
          paddle.x = Math.max(0, Math.min(W - paddle.w, x - paddle.w / 2));
        },
        tap: function () { launch(); },
        swipe: function (dx) { paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x + dx)); },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- 2048 ---------- */
  var g2048 = {
    id: "2048",
    name: "2048",
    hint: "Arrow keys or WASD. Swipe on a phone. Same numbers merge.",
    create: function () {
      var size = 4;
      var pad = 8;
      var board = [];
      var tile = (W - pad * (size + 1)) / size;
      var dead = false;

      function emptyCells() {
        var list = [];
        for (var y = 0; y < size; y++) {
          for (var x = 0; x < size; x++) {
            if (!board[y][x]) list.push({ x: x, y: y });
          }
        }
        return list;
      }

      function addTile() {
        var cells = emptyCells();
        if (!cells.length) return;
        var c = cells[Math.floor(Math.random() * cells.length)];
        board[c.y][c.x] = Math.random() < 0.9 ? 2 : 4;
      }

      function reset() {
        board = [];
        for (var y = 0; y < size; y++) {
          var row = [];
          for (var x = 0; x < size; x++) row.push(0);
          board.push(row);
        }
        addTile();
        addTile();
        dead = false;
        setScore(0);
      }

      function slideLine(line) {
        var nums = line.filter(function (n) { return n; });
        var out = [];
        for (var i = 0; i < nums.length; i++) {
          if (nums[i] === nums[i + 1]) {
            out.push(nums[i] * 2);
            bumpScore(score + nums[i] * 2);
            i++;
          } else {
            out.push(nums[i]);
          }
        }
        while (out.length < size) out.push(0);
        return out;
      }

      function move(dir) {
        if (dead) return;
        var moved = false;
        for (var i = 0; i < size; i++) {
          var line;
          if (dir === "left") line = board[i].slice();
          else if (dir === "right") line = board[i].slice().reverse();
          else {
            line = [];
            for (var j = 0; j < size; j++) line.push(board[j][i]);
            if (dir === "down") line.reverse();
          }
          var next = slideLine(line);
          if (next.join(",") !== line.join(",")) moved = true;
          if (dir === "left") board[i] = next;
          else if (dir === "right") board[i] = next.reverse();
          else {
            if (dir === "down") next.reverse();
            for (var k = 0; k < size; k++) board[k][i] = next[k];
          }
        }
        if (!moved) return;
        addTile();
        if (!canMove()) {
          dead = true;
          gameOver("No moves left");
        }
      }

      function canMove() {
        if (emptyCells().length) return true;
        for (var y = 0; y < size; y++) {
          for (var x = 0; x < size; x++) {
            var v = board[y][x];
            if (x + 1 < size && board[y][x + 1] === v) return true;
            if (y + 1 < size && board[y + 1][x] === v) return true;
          }
        }
        return false;
      }

      function colorFor(v) {
        var map = {
          2: "#eee4da", 4: "#ede0c8", 8: "#f2b179", 16: "#f59563",
          32: "#f67c5f", 64: "#f65e3b", 128: "#edcf72", 256: "#edcc61",
          512: "#edc850", 1024: "#edc53f", 2048: "#edc22e"
        };
        return map[v] || accent();
      }

      reset();

      return {
        update: function () {},
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          var ox = (W - (tile * size + pad * (size + 1))) / 2;
          var oy = (H - (tile * size + pad * (size + 1))) / 2;
          for (var y = 0; y < size; y++) {
            for (var x = 0; x < size; x++) {
              var bx = ox + pad + x * (tile + pad);
              var by = oy + pad + y * (tile + pad);
              ctx.fillStyle = "rgba(255,255,255,.06)";
              roundRect(bx, by, tile, tile, 8);
              ctx.fill();
              var v = board[y][x];
              if (!v) continue;
              ctx.fillStyle = colorFor(v);
              roundRect(bx, by, tile, tile, 8);
              ctx.fill();
              ctx.fillStyle = v > 4 ? "#2a1a1f" : "#5a4a45";
              ctx.font = (v > 999 ? 20 : 26) + "px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(String(v), bx + tile / 2, by + tile / 2 + 1);
            }
          }
        },
        key: function (k) {
          if (k === "ArrowLeft" || k === "a" || k === "A") move("left");
          else if (k === "ArrowRight" || k === "d" || k === "D") move("right");
          else if (k === "ArrowUp" || k === "w" || k === "W") move("up");
          else if (k === "ArrowDown" || k === "s" || k === "S") move("down");
        },
        swipe: function (dx, dy) {
          if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
          else move(dy > 0 ? "down" : "up");
        },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- Pong ---------- */
  var pongGame = {
    id: "pong",
    name: "Pong",
    hint: "Mouse or arrow keys. First to 5 wins.",
    create: function () {
      var pw = 10, ph = 64;
      var player = { y: H / 2 - ph / 2, up: false, down: false };
      var cpu = { y: H / 2 - ph / 2 };
      var ball = { x: W / 2, y: H / 2, vx: 240, vy: 120, r: 6 };
      var you = 0, them = 0, over = false;

      function serve(dir) {
        ball.x = W / 2;
        ball.y = H / 2;
        ball.vx = 240 * dir;
        ball.vy = (Math.random() * 2 - 1) * 170;
      }

      function reset() {
        you = 0; them = 0; over = false;
        player.y = H / 2 - ph / 2;
        cpu.y = H / 2 - ph / 2;
        setScore(0);
        serve(1);
      }

      reset();

      return {
        update: function (dt) {
          if (over) return;
          if (player.up) player.y -= 340 * dt;
          if (player.down) player.y += 340 * dt;
          player.y = Math.max(0, Math.min(H - ph, player.y));

          var target = ball.y - ph / 2;
          cpu.y += Math.max(-270 * dt, Math.min(270 * dt, target - cpu.y));
          cpu.y = Math.max(0, Math.min(H - ph, cpu.y));

          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
          if (ball.y > H - ball.r) { ball.y = H - ball.r; ball.vy = -Math.abs(ball.vy); }

          if (ball.vx < 0 && ball.x - ball.r < 24 && ball.x > 8 &&
              ball.y > player.y && ball.y < player.y + ph) {
            ball.x = 24 + ball.r;
            ball.vx = Math.abs(ball.vx) * 1.05;
            ball.vy += ((ball.y - (player.y + ph / 2)) / (ph / 2)) * 130;
          }
          if (ball.vx > 0 && ball.x + ball.r > W - 24 && ball.x < W - 8 &&
              ball.y > cpu.y && ball.y < cpu.y + ph) {
            ball.x = W - 24 - ball.r;
            ball.vx = -Math.abs(ball.vx) * 1.05;
            ball.vy += ((ball.y - (cpu.y + ph / 2)) / (ph / 2)) * 130;
          }

          if (ball.x < -30) {
            them++;
            if (them >= 5) { over = true; gameOver("CPU wins"); } else serve(1);
          }
          if (ball.x > W + 30) {
            you++;
            bumpScore(you);
            if (you >= 5) { over = true; gameOver("You win"); } else serve(-1);
          }
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "rgba(255,255,255,.12)";
          ctx.setLineDash([7, 9]);
          ctx.beginPath();
          ctx.moveTo(W / 2, 0);
          ctx.lineTo(W / 2, H);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#ffffff";
          roundRect(14, player.y, pw, ph, 5);
          ctx.fill();
          ctx.globalAlpha = 0.7;
          roundRect(W - 14 - pw, cpu.y, pw, ph, 5);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = "600 15px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "rgba(255,255,255,.5)";
          ctx.fillText(you + " : " + them, W / 2, 24);
        },
        key: function (k) {
          if (k === "ArrowUp" || k === "w" || k === "W") player.up = true;
          if (k === "ArrowDown" || k === "s" || k === "S") player.down = true;
        },
        keyUp: function (k) {
          if (k === "ArrowUp" || k === "w" || k === "W") player.up = false;
          if (k === "ArrowDown" || k === "s" || k === "S") player.down = false;
        },
        move: function (x, y) { player.y = Math.max(0, Math.min(H - ph, y - ph / 2)); },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- Bunni Hop ---------- */
  var flappyGame = {
    id: "flappy",
    name: "Bunni Hop",
    hint: "Space or tap to hop. Don't touch the pipes.",
    create: function () {
      var bird = { y: H / 2, vy: 0, r: 11 };
      var pipes = [];
      var gap = 118, pw = 46, speed = 135, spawn = 0, over = false, started = false;

      function reset() {
        bird.y = H / 2; bird.vy = 0;
        pipes = [];
        spawn = 0.9;
        over = false;
        started = false;
        setScore(0);
      }

      function flap() {
        if (over) return;
        started = true;
        bird.vy = -290;
      }

      reset();

      return {
        update: function (dt) {
          if (over) return;
          if (!started) return;
          bird.vy += 880 * dt;
          bird.y += bird.vy * dt;

          spawn -= dt;
          if (spawn <= 0) {
            spawn = 1.35;
            var top = 40 + Math.random() * (H - gap - 110);
            pipes.push({ x: W + 20, top: top, scored: false });
          }

          for (var i = pipes.length - 1; i >= 0; i--) {
            var p = pipes[i];
            p.x -= speed * dt;
            if (!p.scored && p.x + pw < 60) { p.scored = true; bumpScore(score + 10); }
            if (p.x + pw < -20) pipes.splice(i, 1);
          }

          if (bird.y + bird.r > H - 18) { over = true; gameOver("Down"); return; }
          if (bird.y - bird.r < 0) { bird.y = bird.r; bird.vy = 0; }

          for (var j = 0; j < pipes.length; j++) {
            var q = pipes[j];
            if (bird.x === undefined) bird.x = 96;
            if (96 + bird.r > q.x && 96 - bird.r < q.x + pw &&
                (bird.y - bird.r < q.top || bird.y + bird.r > q.top + gap)) {
              over = true;
              gameOver("Pipe");
              return;
            }
          }
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "rgba(255,255,255,.06)";
          ctx.fillRect(0, H - 18, W, 18);

          ctx.fillStyle = accent();
          pipes.forEach(function (p) {
            ctx.globalAlpha = 0.85;
            roundRect(p.x, 0, pw, p.top, 6);
            ctx.fill();
            roundRect(p.x, p.top + gap, pw, H - 18 - (p.top + gap), 6);
            ctx.fill();
            ctx.globalAlpha = 1;
          });

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(96, bird.y, bird.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#0b0912";
          ctx.beginPath();
          ctx.arc(100, bird.y - 3, 2.2, 0, Math.PI * 2);
          ctx.fill();

          if (!started) {
            ctx.fillStyle = "rgba(255,255,255,.65)";
            ctx.font = "13px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("Space or tap to start", W / 2, H / 2 + 60);
          }
        },
        key: function (k) { if (k === " " || k === "Spacebar" || k === "ArrowUp") flap(); },
        tap: function () { flap(); },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- Aim ---------- */
  var aimGame = {
    id: "aim",
    name: "Aim",
    hint: "Click the dots before the clock runs out.",
    create: function () {
      var target = null;
      var time = 30, hits = 0, misses = 0, over = false;

      function next() {
        var pad = 40;
        target = {
          x: pad + Math.random() * (W - pad * 2),
          y: pad + Math.random() * (H - pad * 2),
          r: 26
        };
      }

      function reset() {
        hits = 0; misses = 0; time = 30; over = false;
        setScore(0);
        next();
      }

      reset();

      return {
        update: function (dt) {
          if (over) return;
          time -= dt;
          if (time <= 0) {
            over = true;
            gameOver("Time — " + hits + " hits");
          }
          if (target) target.r = 20 + Math.min(16, (30 - time) * 0.5);
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          if (target) {
            ctx.fillStyle = accent();
            ctx.globalAlpha = 0.25;
            ctx.beginPath();
            ctx.arc(target.x, target.y, target.r + 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "rgba(255,255,255,.75)";
          ctx.font = "600 14px system-ui, sans-serif";
          ctx.textAlign = "left";
          ctx.fillText(Math.ceil(Math.max(0, time)) + "s", 14, 26);
          ctx.textAlign = "right";
          ctx.fillText(hits + " hits · " + misses + " missed", W - 14, 26);
        },
        tap: function (x, y) {
          if (over || !target || x === undefined) return;
          var d = Math.hypot(x - target.x, y - target.y);
          if (d <= target.r + 4) {
            hits++;
            bumpScore(score + 10);
            next();
          } else {
            misses++;
          }
        },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- Memory ---------- */
  var memoryGame = {
    id: "memory",
    name: "Memory",
    hint: "Click two cards. Match all eight pairs.",
    create: function () {
      var cols = 4, rows = 4;
      var cardW = 74, cardH = 74, gapX = 14, gapY = 14;
      var ox = (W - (cols * cardW + (cols - 1) * gapX)) / 2;
      var oy = (H - (rows * cardH + (rows - 1) * gapY)) / 2;
      var cards = [], open = [], moves = 0, lock = false, over = false, done = 0;

      function reset() {
        var symbols = [];
        for (var i = 0; i < 8; i++) { symbols.push(i); symbols.push(i); }
        for (var s = symbols.length - 1; s > 0; s--) {
          var j = Math.floor(Math.random() * (s + 1));
          var t = symbols[s]; symbols[s] = symbols[j]; symbols[j] = t;
        }
        cards = symbols.map(function (sym, idx) {
          return { sym: sym, x: ox + (idx % cols) * (cardW + gapX), y: oy + Math.floor(idx / cols) * (cardH + gapY), up: false, done: false };
        });
        open = [];
        moves = 0;
        done = 0;
        lock = false;
        over = false;
        setScore(0);
      }

      function hue(sym) {
        var hues = [0, 32, 55, 95, 160, 195, 235, 285];
        return "hsl(" + hues[sym % hues.length] + ", 72%, 58%)";
      }

      reset();

      return {
        update: function (dt) {
          if (lock && open.length === 2) {
            lock = false;
          }
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          cards.forEach(function (c) {
            if (c.up || c.done) {
              ctx.fillStyle = hue(c.sym);
            } else {
              ctx.fillStyle = "rgba(255,255,255,.10)";
            }
            roundRect(c.x, c.y, cardW, cardH, 10);
            ctx.fill();
            if (!c.up && !c.done) {
              ctx.strokeStyle = "rgba(255,255,255,.18)";
              ctx.lineWidth = 2;
              roundRect(c.x + 1, c.y + 1, cardW - 2, cardH - 2, 9);
              ctx.stroke();
            }
          });
          ctx.fillStyle = "rgba(255,255,255,.7)";
          ctx.font = "600 13px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(moves + " moves · " + done + "/8 pairs", W / 2, H - 10);
        },
        tap: function (x, y) {
          if (over || x === undefined) return;
          for (var i = 0; i < cards.length; i++) {
            var c = cards[i];
            if (c.done || c.up) continue;
            if (x >= c.x && x <= c.x + cardW && y >= c.y && y <= c.y + cardH) {
              c.up = true;
              open.push(c);
              if (open.length === 2) {
                moves++;
                var a = open[0], b = open[1];
                if (a.sym === b.sym) {
                  a.done = b.done = true;
                  done++;
                  open = [];
                  if (done === 8) {
                    over = true;
                    var pts = Math.max(120, 1000 - moves * 20);
                    setScore(pts);
                    gameOver("Cleared in " + moves + " moves");
                  }
                } else {
                  setTimeout(function () {
                    a.up = b.up = false;
                    open = [];
                  }, 620);
                }
              }
              return;
            }
          }
        },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- Whack ---------- */
  var whackGame = {
    id: "whack",
    name: "Whack",
    hint: "Click the mole. 30 seconds.",
    create: function () {
      var holes = [];
      var cols = 3, rows = 3, cell = 92;
      var ox = (W - cols * cell) / 2;
      var oy = (H - rows * cell) / 2 + 6;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          holes.push({ x: ox + c * cell + cell / 2, y: oy + r * cell + cell / 2, up: false });
        }
      }
      var activeHole = null, time = 30, wait = 0, over = false;

      function pop() {
        if (activeHole) activeHole.up = false;
        activeHole = holes[Math.floor(Math.random() * holes.length)];
        activeHole.up = true;
        wait = Math.max(0.45, 1.1 - (30 - time) * 0.02);
      }

      function reset() {
        time = 30;
        over = false;
        holes.forEach(function (h) { h.up = false; });
        activeHole = null;
        wait = 0.4;
        setScore(0);
      }

      reset();

      return {
        update: function (dt) {
          if (over) return;
          time -= dt;
          if (time <= 0) { over = true; gameOver("Time"); return; }
          wait -= dt;
          if (wait <= 0) pop();
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          holes.forEach(function (h) {
            ctx.fillStyle = "rgba(255,255,255,.07)";
            ctx.beginPath();
            ctx.ellipse(h.x, h.y + 16, 34, 15, 0, 0, Math.PI * 2);
            ctx.fill();
            if (h.up) {
              ctx.fillStyle = accent();
              ctx.beginPath();
              ctx.ellipse(h.x, h.y, 26, 24, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#0b0912";
              ctx.beginPath();
              ctx.arc(h.x - 8, h.y - 5, 3, 0, Math.PI * 2);
              ctx.arc(h.x + 8, h.y - 5, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          });
          ctx.fillStyle = "rgba(255,255,255,.75)";
          ctx.font = "600 14px system-ui, sans-serif";
          ctx.textAlign = "left";
          ctx.fillText(Math.ceil(Math.max(0, time)) + "s", 14, 26);
          ctx.textAlign = "right";
          ctx.fillText("Score " + score, W - 14, 26);
        },
        tap: function (x, y) {
          if (over || !activeHole || x === undefined) return;
          if (Math.hypot(x - activeHole.x, y - activeHole.y) < 34) {
            bumpScore(score + 15);
            activeHole.up = false;
            activeHole = null;
            wait = 0.15;
          } else {
            bumpScore(Math.max(0, score - 5));
          }
        },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- Dino Run ---------- */
  var dinoGame = {
    id: "dino",
    name: "Dino Run",
    hint: "Space or tap to jump over the blocks.",
    create: function () {
      var groundY = H - 46;
      var dino = { x: 54, y: groundY, w: 26, h: 34, vy: 0, jumping: false };
      var rocks = [];
      var speed = 250, spawn = 0.8, dist = 0, over = false;

      function reset() {
        dino.y = groundY;
        dino.vy = 0;
        dino.jumping = false;
        rocks = [];
        speed = 250;
        spawn = 0.8;
        dist = 0;
        over = false;
        setScore(0);
      }

      function jump() {
        if (over || dino.jumping) return;
        dino.vy = -520;
        dino.jumping = true;
      }

      reset();

      return {
        update: function (dt) {
          if (over) return;
          speed += dt * 7;
          dist += speed * dt;
          bumpScore(Math.floor(dist / 10));

          dino.vy += 1500 * dt;
          dino.y += dino.vy * dt;
          if (dino.y >= groundY) { dino.y = groundY; dino.vy = 0; dino.jumping = false; }

          spawn -= dt;
          if (spawn <= 0) {
            spawn = Math.max(0.55, 1.25 - dist / 4200);
            var h = 22 + Math.random() * 20;
            rocks.push({ x: W + 20, w: 18 + Math.random() * 14, h: h });
          }

          for (var i = rocks.length - 1; i >= 0; i--) {
            var r = rocks[i];
            r.x -= speed * dt;
            if (r.x + r.w < -20) { rocks.splice(i, 1); continue; }
            if (dino.x + dino.w > r.x && dino.x < r.x + r.w &&
                dino.y + dino.h > groundY - r.h) {
              over = true;
              gameOver("Crashed");
              return;
            }
          }
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "rgba(255,255,255,.18)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, groundY + 1);
          ctx.lineTo(W, groundY + 1);
          ctx.stroke();

          ctx.fillStyle = accent();
          roundRect(dino.x, dino.y, dino.w, dino.h, 6);
          ctx.fill();
          ctx.fillStyle = "#0b0912";
          ctx.beginPath();
          ctx.arc(dino.x + dino.w - 7, dino.y + 11, 2.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "rgba(255,255,255,.75)";
          rocks.forEach(function (r) {
            roundRect(r.x, groundY - r.h, r.w, r.h, 4);
            ctx.fill();
          });

          ctx.font = "600 14px system-ui, sans-serif";
          ctx.textAlign = "right";
          ctx.fillText(String(score), W - 14, 26);
        },
        key: function (k) { if (k === " " || k === "Spacebar" || k === "ArrowUp") jump(); },
        tap: function () { jump(); },
        restart: function () { reset(); }
      };
    }
  };

  /* ---------- Blocks (falling shapes) ---------- */
  var blocksGame = {
    id: "blocks",
    name: "Blocks",
    hint: "Arrows move, up rotates, down drops.",
    create: function () {
      var cols = 10, rows = 16;
      var cell = Math.floor(Math.min((W - 60) / cols, (H - 40) / rows));
      var ox = (W - cols * cell) / 2;
      var oy = (H - rows * cell) / 2 + 6;

      var SHAPES = [
        [[1, 1, 1, 1]],
        [[1, 1], [1, 1]],
        [[0, 1, 0], [1, 1, 1]],
        [[1, 0, 0], [1, 1, 1]],
        [[0, 0, 1], [1, 1, 1]],
        [[0, 1, 1], [1, 1, 0]],
        [[1, 1, 0], [0, 1, 1]]
      ];
      var COLORS = ["#22d3ee", "#facc15", "#a855f7", "#3b82f6", "#f97316", "#22c55e", "#ef4444"];

      var board, cur, dropTimer, over;

      function newPiece() {
        var i = Math.floor(Math.random() * SHAPES.length);
        return {
          shape: SHAPES[i].map(function (row) { return row.slice(); }),
          color: COLORS[i],
          x: Math.floor((cols - SHAPES[i][0].length) / 2),
          y: 0
        };
      }

      function collide(shape, px, py) {
        for (var y = 0; y < shape.length; y++) {
          for (var x = 0; x < shape[y].length; x++) {
            if (!shape[y][x]) continue;
            var bx = px + x, by = py + y;
            if (bx < 0 || bx >= cols || by >= rows) return true;
            if (by >= 0 && board[by][bx]) return true;
          }
        }
        return false;
      }

      function rotate(shape) {
        var out = [];
        for (var x = 0; x < shape[0].length; x++) {
          var row = [];
          for (var y = shape.length - 1; y >= 0; y--) row.push(shape[y][x]);
          out.push(row);
        }
        return out;
      }

      function lockPiece() {
        cur.shape.forEach(function (row, y) {
          row.forEach(function (v, x) {
            if (!v) return;
            var by = cur.y + y;
            if (by >= 0) board[by][cur.x + x] = cur.color;
          });
        });

        var cleared = 0;
        for (var y = rows - 1; y >= 0; y--) {
          if (board[y].every(function (c) { return c; })) {
            board.splice(y, 1);
            var empty = [];
            for (var i = 0; i < cols; i++) empty.push(0);
            board.unshift(empty);
            cleared++;
            y++;
          }
        }
        if (cleared) bumpScore(score + cleared * 100);

        cur = newPiece();
        if (collide(cur.shape, cur.x, cur.y)) {
          over = true;
          gameOver("Stacked out");
        }
      }

      function reset() {
        board = [];
        for (var y = 0; y < rows; y++) {
          var row = [];
          for (var x = 0; x < cols; x++) row.push(0);
          board.push(row);
        }
        cur = newPiece();
        dropTimer = 0;
        over = false;
        setScore(0);
      }

      reset();

      return {
        update: function (dt) {
          if (over) return;
          dropTimer += dt;
          var speed = 0.62;
          if (dropTimer >= speed) {
            dropTimer = 0;
            if (!collide(cur.shape, cur.x, cur.y + 1)) cur.y++;
            else lockPiece();
          }
        },
        draw: function () {
          ctx.fillStyle = "#0b0912";
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "rgba(255,255,255,.10)";
          ctx.lineWidth = 1;
          for (var x = 0; x <= cols; x++) {
            ctx.beginPath(); ctx.moveTo(ox + x * cell, oy); ctx.lineTo(ox + x * cell, oy + rows * cell); ctx.stroke();
          }
          for (var y = 0; y <= rows; y++) {
            ctx.beginPath(); ctx.moveTo(ox, oy + y * cell); ctx.lineTo(ox + cols * cell, oy + y * cell); ctx.stroke();
          }

          board.forEach(function (row, y) {
            row.forEach(function (c, x) {
              if (!c) return;
              ctx.fillStyle = c;
              roundRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2, 3);
              ctx.fill();
            });
          });

          if (cur) {
            ctx.fillStyle = cur.color;
            cur.shape.forEach(function (row, y) {
              row.forEach(function (v, x) {
                if (!v) return;
                roundRect(ox + (cur.x + x) * cell + 1, oy + (cur.y + y) * cell + 1, cell - 2, cell - 2, 3);
                ctx.fill();
              });
            });
          }
        },
        key: function (k) {
          if (over) return;
          if (k === "ArrowLeft" || k === "a" || k === "A") {
            if (!collide(cur.shape, cur.x - 1, cur.y)) cur.x--;
          } else if (k === "ArrowRight" || k === "d" || k === "D") {
            if (!collide(cur.shape, cur.x + 1, cur.y)) cur.x++;
          } else if (k === "ArrowUp" || k === "w" || k === "W") {
            var rot = rotate(cur.shape);
            if (!collide(rot, cur.x, cur.y)) cur.shape = rot;
          } else if (k === "ArrowDown" || k === "s" || k === "S") {
            if (!collide(cur.shape, cur.x, cur.y + 1)) { cur.y++; bumpScore(score + 1); }
            else lockPiece();
          }
        },
        restart: function () { reset(); }
      };
    }
  };

  var GAMES = [snakeGame, blocksGame, breakoutGame, g2048, pongGame, flappyGame, aimGame, memoryGame, whackGame, dinoGame];
  var activeId = "snake";
  var active = null;

  var optionsEl = document.getElementById("game-options");

  function renderOptions(g) {
    if (!optionsEl) return;
    optionsEl.textContent = "";
    (g.options || []).forEach(function (opt) {
      var lab = document.createElement("label");
      lab.className = "game-opt";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!opt.get();
      cb.addEventListener("change", function () {
        opt.set(cb.checked);
        selectGame(activeId);
      });
      var span = document.createElement("span");
      span.textContent = opt.label;
      lab.appendChild(cb);
      lab.appendChild(span);
      optionsEl.appendChild(lab);
    });
  }

  function selectGame(id) {
    var g = GAMES.filter(function (x) { return x.id === id; })[0] || GAMES[0];
    activeId = g.id;
    stopLoop();
    if (overEl) overEl.hidden = true;
    titleEl.textContent = g.name;
    hintEl.textContent = g.hint;
    renderOptions(g);
    setScore(0);
    bestEl.textContent = read(BEST_KEY + ":" + id, "0");
    active = g.create();
    Array.prototype.forEach.call(listEl.children, function (b) {
      b.classList.toggle("active", b.getAttribute("data-game") === id);
    });
    startLoop();
    loadBoard(id);
  }

  GAMES.forEach(function (g) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "game-pick";
    b.setAttribute("data-game", g.id);
    b.textContent = g.name;
    b.addEventListener("click", function () { selectGame(g.id); });
    listEl.appendChild(b);
  });

  if (restartBtn) {
    restartBtn.addEventListener("click", function () {
      if (overEl) overEl.hidden = true;
      setScore(0);
      if (active && active.restart) active.restart();
      startLoop();
    });
  }

  if (againBtn) {
    againBtn.addEventListener("click", function () {
      if (overEl) overEl.hidden = true;
      setScore(0);
      if (active && active.restart) active.restart();
      startLoop();
    });
  }

  if (nameInput) {
    nameInput.value = read(NAME_KEY, "");
    if (nameSave) {
      nameSave.addEventListener("click", function () {
        var v = (nameInput.value || "").replace(/\s+/g, " ").trim().slice(0, 16);
        if (v) store(NAME_KEY, v);
        loadBoard(activeId);
      });
    }
  }

  document.addEventListener("keydown", function (e) {
    if (!active || !active.key) return;
    if (window.BunniActiveApp !== "games") return; /* Bunni shell: keys only go to the game when it's open */
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    var k = e.key;
    if (k === " " || k === "Spacebar" || k.indexOf("Arrow") === 0) e.preventDefault();
    active.key(k);
  });

  document.addEventListener("keyup", function (e) {
    if (active && active.keyUp) active.keyUp(e.key);
  });

  function canvasPos(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return { x: 0, y: 0 };
    return {
      x: (clientX - r.left) * (W / r.width),
      y: (clientY - r.top) * (H / r.height)
    };
  }

  canvas.addEventListener("mousemove", function (e) {
    if (!active || !active.move) return;
    var p = canvasPos(e.clientX, e.clientY);
    active.move(p.x, p.y);
  });

  canvas.addEventListener("click", function (e) {
    if (!active || !active.tap) return;
    var p = canvasPos(e.clientX, e.clientY);
    active.tap(p.x, p.y);
  });

  var touchStart = null;
  canvas.addEventListener("touchstart", function (e) {
    var t = e.changedTouches[0];
    var p = canvasPos(t.clientX, t.clientY);
    touchStart = { x: t.clientX, y: t.clientY };
    if (active && active.move) active.move(p.x, p.y);
  }, { passive: true });

  canvas.addEventListener("touchend", function (e) {
    if (!touchStart || !active) return;
    var t = e.changedTouches[0];
    var dx = t.clientX - touchStart.x;
    var dy = t.clientY - touchStart.y;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) {
      if (active.tap) {
        var p = canvasPos(t.clientX, t.clientY);
        active.tap(p.x, p.y);
      }
    } else if (active.swipe) {
      active.swipe(dx, dy);
    }
    touchStart = null;
  }, { passive: true });

  selectGame("snake");
})();