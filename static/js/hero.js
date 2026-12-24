/* The homepage animation: the wells of a lab plate turn into drops of water,
   fall, and grow into a field beside a river.

   WHY JAVASCRIPT: Python runs once, when the site is built. Something that
   moves while a visitor watches has to be redrawn in their browser about 60
   times a second, and browsers only run JavaScript.

   THE IDEA: every dot has two positions, one in the lab and one in the field.
   A single number, `progress`, runs from 0 (lab) to 1 (field), and each dot is
   drawn somewhere between its two positions. The slider sets that number.
   Dots whose place in the field is under the river join the water instead.

   READING THIS AS A PYTHON PROGRAMMER
     const / let              variables (const is never reassigned)
     (a, b) => a + b          like lambda a, b: a + b
     `${x} px`                like f"{x} px"
     cond ? a : b             like a if cond else b                             */

const hero = document.querySelector("[data-hero]");
const canvas = hero.querySelector("canvas");
const pen = canvas.getContext("2d");              // the object we draw with
const sliderBox = hero.querySelector(".hero-slider");
const slider = sliderBox.querySelector("input");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The plate is 12 columns by 8 rows, like a real one. The field is bigger, so
// columns run from -13 to 24 and rows from -3 to 9; the extras fade in.
const COLS = 12, ROWS = 8;
const WELL_COLORS = ["leaf", "green", "page", "river"];   // names from themes.yml

let width, height;        // size of the canvas in CSS pixels
let progress = 0;         // 0 = lab, 1 = field
let target = 0;           // where progress is heading
let wind = 0;             // how strongly the plants sway; dies down by itself
let running = false;      // is a next frame already booked?
let color = {};           // the palette, filled in by readColors()
let ripples = [];         // rings on the water: {x, y, size, born}
let splashes = [];        // drops thrown up by a click: {x, y, vx, vy, born}

// ---- Small helpers --------------------------------------------------------
const clamp = (x) => Math.min(1, Math.max(0, x));     // keep between 0 and 1
const mix = (a, b, t) => a + (b - a) * t;             // t=0 gives a, t=1 gives b
const smooth = (t) => t * t * (3 - 2 * t);            // start and stop gently

function readColors() {
  // The palette lives in CSS variables, so the picture matches the page
  const css = getComputedStyle(document.documentElement);
  const names = ["lime", "green", "blue", "river", "page", "sky-text", "sun", "hill-far",
                 "hill-near", "soil-far", "soil-near", "leaf", "leaf-dark"];
  for (const name of names) color[name] = css.getPropertyValue(`--${name}`).trim();
  color.font = css.getPropertyValue("--body");
}

// ---- The river ------------------------------------------------------------
// The river is described in field coordinates (columns and rows, like the
// plants). fieldSpot() then handles the perspective.
const riverCol = (row) => 8.6 + 1.7 * Math.sin(row * 0.62 + 0.6);   // its middle
const riverHalf = (row) => 1.15 + 0.2 * Math.sin(row * 1.3);        // half its width
const RIVER_FAR = -7, RIVER_NEAR = 10;                              // rows it runs between

// Glints: short light strokes on the water. Each has a place along the river
// (0 to 1), a place across it (-1 to 1) and a length.
const glints = [];
for (let i = 0; i < 34; i++) {
  // Multiplying by odd fractions and keeping the remainder scatters the glints
  // evenly, and the same way on every visit
  glints.push({ along: (i * 0.618) % 1, across: ((i * 0.377) % 1) * 1.5 - 0.75, size: 0.3 + (i % 4) * 0.14 });
}

// ---- The dots -------------------------------------------------------------
const dots = [];
for (let row = -3; row <= 9; row++) {
  for (let col = -13; col <= 24; col++) {
    const onPlate = col >= 0 && col < COLS && row >= 0 && row < ROWS;
    dots.push({
      col, row, onPlate,
      inRiver: Math.abs(col - riverCol(row)) < riverHalf(row) + 0.35,
      // A repeating but irregular pattern: looks like a real assay result
      color: WELL_COLORS[(col * 7 + row * 5 + ((col * row) % 3) + 300) % 4],
      // Near rows leave the plate first, so the change travels like a wave
      delay: onPlate ? 0.25 * (1 - row / ROWS) + 0.02 * (col % 4)
                      : 0.3 + 0.2 * (((col * 13 + row * 29 + 900) % 17) / 17),   // rain: irregular
    });
  }
}
// Paint far rows first, so near plants overlap the ones behind them
dots.sort((a, b) => a.row - b.row);

// ---- Where things go ------------------------------------------------------
// Tall screens (phones, upright tablets) put the picture below the text
const isTall = () => width < 760 || height > width;
const horizonY = () => height * (isTall() ? 0.66 : 0.62);
const groundY = () => horizonY() + height * 0.055;       // where the soil starts

function plate() {
  const phone = isTall();
  const gap = phone ? Math.min(width / 14.5, height / 26)
                    : Math.min(width / 31, height / 13);   // distance between wells
  return {
    gap,
    // On wide screens the frame ends at the page's right margin (592px from center)
    left: phone ? (width - gap * 10.4) / 2 : Math.min(width * 0.96, width / 2 + 592) - gap * 11.85,
    top: phone ? height * 0.77 - gap * 7 : height * 0.44 - gap * 3.5,
  };
}

function fieldSpot(dot) {
  // Perspective in two lines: things look smaller the further away they are,
  // so we divide by the distance. The horizon is where distance is infinite.
  const distance = 1.9 + (9 - dot.row) * 0.62;
  const horizon = horizonY();
  const scale = 1 / distance;
  return {
    x: width / 2 + (dot.col - 5.5) * width * 0.155 * scale,
    y: horizon + height * 0.62 * scale,
    size: Math.max(width, 700) * 0.034 * scale,
  };
}

// ---- Drawing --------------------------------------------------------------
function drawPlate(p, fade) {
  // The outline, column numbers 1-12 and row letters A-H
  const { gap, left, top } = p;
  pen.globalAlpha = fade;
  pen.strokeStyle = color["sky-text"];
  pen.lineWidth = 1.5;
  pen.beginPath();
  pen.roundRect(left - gap * 1.35, top - gap * 1.35, gap * 13.2, gap * 9.2, [gap * 1.6, gap * 0.4, gap * 1.6, gap * 0.4]);
  pen.stroke();
  pen.fillStyle = color["sky-text"];
  pen.font = `600 ${gap * 0.32}px ${color.font}`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (let c = 0; c < COLS; c++) pen.fillText(c + 1, left + c * gap, top - gap * 0.85);
  for (let r = 0; r < ROWS; r++) pen.fillText("ABCDEFGH"[r], left - gap * 0.85, top + r * gap);
}

function drawHills(amount) {
  // The brochure's cover circles: one rises like a sun, two like hills
  const horizon = horizonY();
  const size = Math.max(width, 700);
  const circle = (x, y, r, fill, alpha) => {
    pen.globalAlpha = alpha * amount;
    pen.fillStyle = fill;
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
  };
  circle(width * 0.76, horizon - size * mix(-0.12, isTall() ? 0.05 : 0.09, amount), size * 0.13, color.sun, 1);
  circle(width * 0.98, horizon + size * 0.33, size * 0.42, color["hill-far"], 0.75);
  circle(width * 0.52, horizon + size * 0.62, size * 0.68, color["hill-near"], 0.92);
  // The ground, covering the lower half of those circles
  pen.globalAlpha = amount;
  const soil = pen.createLinearGradient(0, horizon, 0, height);
  soil.addColorStop(0, color["soil-far"]);
  soil.addColorStop(0.7, color["soil-near"]);
  pen.fillStyle = soil;
  pen.fillRect(0, groundY(), width, height);
}

function drawRiver(amount, time) {
  // Runs from the horizon toward the viewer as `amount` goes from 0 to 1
  const end = mix(RIVER_FAR, RIVER_NEAR, amount);
  const left = [], right = [];
  for (let row = RIVER_FAR; row <= end; row += 0.2) {
    left.push(fieldSpot({ row, col: riverCol(row) - riverHalf(row) }));
    right.push(fieldSpot({ row, col: riverCol(row) + riverHalf(row) }));
  }
  if (left.length < 2) return;
  pen.save();                                   // remember the pen's settings...
  pen.beginPath();
  // Down the left bank, then back up the right one
  for (const p of [...left, ...right.reverse()]) pen.lineTo(p.x, Math.max(p.y, groundY()));
  pen.closePath();
  pen.globalAlpha = 1;
  pen.fillStyle = color.river;
  pen.fill();
  pen.clip();                                   // ...and paint only inside the river
  pen.strokeStyle = color.page;
  pen.lineCap = "round";
  for (const g of glints) {
    const along = (g.along + time / 26000) % 1;           // they drift downstream
    const row = mix(RIVER_FAR + 2, RIVER_NEAR, along);
    if (row > end) continue;
    const p = fieldSpot({ row, col: riverCol(row) + g.across * riverHalf(row) });
    pen.globalAlpha = 0.65 * Math.sin(along * Math.PI);   // fade in and out
    pen.lineWidth = Math.max(1, p.size * 0.09);
    pen.beginPath();
    pen.moveTo(p.x - p.size * g.size, p.y);
    pen.lineTo(p.x + p.size * g.size, p.y);
    pen.stroke();
  }
  pen.restore();                                // ...then put them back
}

function drawDrop(x, y, r, tip, fill) {
  // A drop of water: a circle whose top is pulled up into a point.
  // tip = 0 is a plain circle, 1 is a full teardrop.
  pen.fillStyle = fill;
  pen.beginPath();
  pen.arc(x, y, r, -0.15 * Math.PI, 1.15 * Math.PI);      // round bottom and sides
  pen.quadraticCurveTo(x - r * 0.35, y - r * 1.1, x, y - r * (1 + 1.5 * tip));
  pen.quadraticCurveTo(x + r * 0.35, y - r * 1.1, x + r * Math.cos(0.15 * Math.PI), y - r * Math.sin(0.15 * Math.PI));
  pen.fill();
}

function drawRing(x, y, r, alpha) {
  // Rings are flat ellipses, because we see the ground from the side
  pen.globalAlpha = alpha;
  pen.strokeStyle = color.page;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2);
  pen.stroke();
}

function drawPlay(time) {
  // Rings under the pointer, and the splash from a click
  ripples = ripples.filter((r) => time - r.born < 1400);
  for (const r of ripples) {
    const age = Math.max(0, time - r.born) / 1400;        // 0 = new, 1 = gone
    drawRing(r.x, r.y, r.size * (0.2 + age), 1 - age);
    if (age > 0.2) drawRing(r.x, r.y, r.size * (age - 0.1), (1 - age) * 0.7);
  }
  splashes = splashes.filter((s) => time - s.born < 800);
  for (const s of splashes) {
    const sec = Math.max(0, time - s.born) / 1000;
    pen.globalAlpha = 1 - sec / 0.8;
    // School physics: position = start + speed * time + half gravity * time squared
    drawDrop(s.x + s.vx * sec, s.y + s.vy * sec + 450 * sec * sec, s.r, 0.6, color.river);
  }
}

function drawSeedling(x, y, size, growth, lean) {
  const tipX = x + lean * size;
  const tipY = y - size * 1.7 * growth;
  pen.strokeStyle = color["leaf-dark"];
  pen.lineWidth = Math.max(1, size * 0.13);
  pen.beginPath();
  pen.moveTo(x, y);
  pen.quadraticCurveTo(x, (y + tipY) / 2, tipX, tipY);   // the stem
  pen.stroke();
  for (const side of [-1, 1]) {                          // two leaves
    const leaf = size * 1.05 * growth;
    pen.fillStyle = side < 0 ? color.leaf : color["leaf-dark"];
    pen.beginPath();
    pen.moveTo(tipX, tipY);
    pen.quadraticCurveTo(tipX + side * leaf * 0.35, tipY - leaf * 0.95, tipX + side * leaf, tipY - leaf * 0.55);
    pen.quadraticCurveTo(tipX + side * leaf * 0.75, tipY + leaf * 0.1, tipX, tipY);
    pen.fill();
  }
}

function draw(time) {
  pen.clearRect(0, 0, width, height);
  const p = plate();

  drawHills(smooth(clamp((progress - 0.25) / 0.6)));
  const riverAmount = smooth(clamp((progress - 0.45) / 0.45));
  if (riverAmount > 0) drawRiver(riverAmount, time);
  const plateFade = clamp(1 - progress * 3);
  if (plateFade > 0) drawPlate(p, plateFade);

  for (const dot of dots) {
    // Each dot runs its own 0-to-1 clock, started after its delay
    const t = smooth(clamp((progress - dot.delay) / 0.5));
    if (!dot.onPlate && (t === 0 || dot.inRiver)) continue;   // not needed

    const spot = fieldSpot(dot);
    if (spot.x < -60 || spot.x > width + 60) continue;   // off the screen
    // The first 80% of the time is the trip, and the rest is for growing
    const trip = clamp(t / 0.8);
    const growth = clamp((t - 0.8) / 0.2);
    let x = spot.x, y, tip;                              // tip: how pointed the drop is
    if (dot.onPlate) {
      // Wells rise out of the plate, then fall. The sine is 0 at both ends of
      // the trip and 1 in the middle.
      tip = Math.sin(Math.PI * trip);
      x = mix(p.left + dot.col * p.gap, spot.x, trip);
      y = mix(p.top + dot.row * p.gap, spot.y, trip) - tip * height * 0.12;
    } else {
      // The extra plants grow from rain, falling faster and faster
      tip = 1 - growth;
      y = spot.y - (1 - trip * trip) * height * 0.3;
    }

    // Landed drops sprout, unless they hit the river
    if (growth < 1) {
      const r = (dot.onPlate ? mix(p.gap * 0.33, spot.size * 0.3, trip) : spot.size * 0.22) * (1 - growth);
      pen.globalAlpha = dot.onPlate ? 1 : t;
      drawDrop(x, y, r, tip, color[dot.color]);
      // Every color turns to water on the way: paint river blue over it
      if (dot.onPlate) pen.globalAlpha = clamp(t * 3);
      drawDrop(x, y, r, tip, color.river);
    }
    if (growth > 0 && growth < 1) drawRing(spot.x, spot.y, spot.size * 1.5 * growth, 1 - growth);
    if (growth > 0 && !dot.inRiver) {
      pen.globalAlpha = 1;
      const lean = Math.sin(time / 600 + dot.col * 0.5 + dot.row) * 0.35 * wind;
      drawSeedling(spot.x, spot.y, spot.size, growth, lean);
    }
  }
  drawPlay(time);
  pen.globalAlpha = 1;
}

// ---- The clock ------------------------------------------------------------
function frame(time) {
  running = false;
  // Move at a steady pace toward the target, and let the wind drop
  const step = 0.0055;
  if (Math.abs(target - progress) <= step) progress = target;
  else progress += Math.sign(target - progress) * step;
  wind *= 0.992;
  if (document.activeElement !== slider) slider.value = progress * 100;
  hero.style.setProperty("--progress", smooth(progress));   // style.css widens the name with it
  draw(time);
  // Book another frame only while something is still changing. Once it is
  // still, the animation costs nothing.
  if (progress !== target || wind > 0.02 || ripples.length || splashes.length) wake();
}

function wake() {
  if (!running) {
    running = true;
    requestAnimationFrame(frame);     // "call frame() before the next repaint"
  }
}

function resize() {
  // Sharp screens have 2 or 3 real pixels per CSS pixel, so make the canvas
  // that much bigger and scale the pen to match.
  const sharpness = Math.min(devicePixelRatio, 2);
  width = hero.clientWidth;
  height = hero.clientHeight;
  canvas.width = width * sharpness;
  canvas.height = height * sharpness;
  pen.setTransform(sharpness, 0, 0, sharpness, 0, 0);
  draw(performance.now());
}

// ---- Connect it to the page -----------------------------------------------
sliderBox.hidden = false;
slider.addEventListener("input", () => {
  progress = target = slider.value / 100;   // follow the visitor's hand exactly
  if (!calm) wind = Math.max(wind, 0.6);
  wake();
});
let lastX = 0, lastY = 0;                   // where the last ripple was made
function pointerSpot(event) {
  // The event gives a position on the screen; we need one inside the canvas
  const box = canvas.getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top];
}
function addRipple(x, y, factor) {
  // Bigger the closer it is to the viewer
  const depth = (y - horizonY()) / (height - horizonY());
  ripples.push({ x, y, size: (14 + 60 * depth) * factor, born: performance.now() });
}
hero.addEventListener("pointermove", (event) => {
  if (calm) return;
  wind = Math.min(1, wind + 0.03);
  const [x, y] = pointerSpot(event);
  if (progress > 0.9 && y > groundY() && Math.hypot(x - lastX, y - lastY) > 45) {
    addRipple(x, y, 1);
    [lastX, lastY] = [x, y];
  }
  wake();
});
hero.addEventListener("pointerdown", (event) => {
  const [x, y] = pointerSpot(event);
  if (calm || progress < 0.9 || y < groundY() || event.target.closest("a, label")) return;
  addRipple(x, y, 2);
  for (let i = 0; i < 9; i++) {
    splashes.push({ x, y, r: 3 + (i % 3) * 1.6, vx: (i - 4) * 38, vy: -190 - (i % 4) * 55, born: performance.now() });
  }
  wake();
});
document.addEventListener("lookchange", () => { readColors(); draw(performance.now()); });
hero.style.setProperty("--progress", calm ? 1 : 0);
readColors();
resize();
new ResizeObserver(resize).observe(hero);
document.fonts.ready.then(() => draw(performance.now()));   // redraw the labels

if (calm) {
  // This visitor's device asks for less motion: show the field, standing still
  progress = target = 1;
  slider.value = 100;
} else {
  // Give people a moment to recognize the plate, then set it going
  setTimeout(() => {
    if (progress === 0) { target = 1; wind = 1; wake(); }
  }, 1300);
}
