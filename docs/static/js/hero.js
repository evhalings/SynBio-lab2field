/* The homepage animation: a 96-well lab plate becomes a planted field.

   WHY JAVASCRIPT: Python runs once, when the site is built. Something that
   moves while a visitor watches has to be redrawn in their browser about 60
   times a second, and browsers only run JavaScript.

   THE IDEA: every dot has two positions, one in the lab and one in the field.
   A single number, `progress`, runs from 0 (lab) to 1 (field), and each dot is
   drawn somewhere between its two positions. The slider sets that number.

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
const WELL_COLORS = ["#C6DE6B", "#8AA63C", "#3E93A0", "#DCEBEE"];

let width, height;        // size of the canvas in CSS pixels
let progress = 0;         // 0 = lab, 1 = field
let target = 0;           // where progress is heading
let wind = 0;             // how strongly the plants sway; dies down by itself
let running = false;      // is a next frame already booked?

// ---- Small helpers --------------------------------------------------------
const clamp = (x) => Math.min(1, Math.max(0, x));     // keep between 0 and 1
const mix = (a, b, t) => a + (b - a) * t;             // t=0 gives a, t=1 gives b
const smooth = (t) => t * t * (3 - 2 * t);            // start and stop gently

// ---- The dots -------------------------------------------------------------
const dots = [];
for (let row = -3; row <= 9; row++) {
  for (let col = -13; col <= 24; col++) {
    const onPlate = col >= 0 && col < COLS && row >= 0 && row < ROWS;
    dots.push({
      col, row, onPlate,
      // A repeating but irregular pattern: looks like a real assay result
      color: WELL_COLORS[(col * 7 + row * 5 + ((col * row) % 3) + 300) % 4],
      // Near rows leave the plate first, so the change travels like a wave
      delay: onPlate ? 0.25 * (1 - row / ROWS) + 0.02 * (col % 4) : 0.45,
    });
  }
}
// Paint far rows first, so near plants overlap the ones behind them
dots.sort((a, b) => a.row - b.row);

// ---- Where things go ------------------------------------------------------
// Tall screens (phones, upright tablets) put the picture below the text
const isTall = () => width < 760 || height > width;
const horizonY = () => height * (isTall() ? 0.68 : 0.64);

function plate() {
  const phone = isTall();
  const gap = phone ? Math.min(width / 14.5, height / 26)
                    : Math.min(width / 31, height / 13);   // distance between wells
  return {
    gap,
    // On wide screens the frame ends at the page's right margin (592px from center)
    left: phone ? (width - gap * 10.4) / 2 : Math.min(width * 0.96, width / 2 + 592) - gap * 11.85,
    top: phone ? height * 0.82 - gap * 7 : height * 0.44 - gap * 3.5,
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
  pen.strokeStyle = "rgba(247, 244, 236, .5)";
  pen.lineWidth = 1.5;
  pen.beginPath();
  pen.roundRect(left - gap * 1.35, top - gap * 1.35, gap * 13.2, gap * 9.2, [gap * 1.6, gap * 0.4, gap * 1.6, gap * 0.4]);
  pen.stroke();
  pen.fillStyle = "#F7F4EC";
  pen.font = `600 ${gap * 0.34}px "Big Shoulders Display", sans-serif`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (let c = 0; c < COLS; c++) pen.fillText(c + 1, left + c * gap, top - gap * 0.85);
  for (let r = 0; r < ROWS; r++) pen.fillText("ABCDEFGH"[r], left - gap * 0.85, top + r * gap);
}

function drawHills(amount) {
  // The brochure's cover circles: moss rises like a sun, water like a hill
  const horizon = horizonY();
  const size = Math.max(width, 700);
  const circle = (x, y, r, color, alpha) => {
    pen.globalAlpha = alpha * amount;
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
  };
  circle(width * 0.76, horizon - size * mix(-0.12, isTall() ? 0.05 : 0.09, amount), size * 0.13, "#C6DE6B", 0.95);
  circle(width * 0.98, horizon + size * 0.33, size * 0.42, "#3E93A0", 0.55);
  circle(width * 0.52, horizon + size * 0.62, size * 0.68, "#1C5D63", 0.9);
  // The ground, covering the lower half of those circles
  pen.globalAlpha = amount;
  const soil = pen.createLinearGradient(0, horizon, 0, height);
  soil.addColorStop(0, "#1C5D63");
  soil.addColorStop(0.55, "#0E3B45");
  pen.fillStyle = soil;
  pen.fillRect(0, horizon + height * 0.055, width, height);
}

function drawSeedling(x, y, size, growth, lean) {
  const tipX = x + lean * size;
  const tipY = y - size * 1.7 * growth;
  pen.strokeStyle = "#8AA63C";
  pen.lineWidth = Math.max(1, size * 0.13);
  pen.beginPath();
  pen.moveTo(x, y);
  pen.quadraticCurveTo(x, (y + tipY) / 2, tipX, tipY);   // the stem
  pen.stroke();
  for (const side of [-1, 1]) {                          // two leaves
    const leaf = size * 1.05 * growth;
    pen.fillStyle = side < 0 ? "#C6DE6B" : "#8AA63C";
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
  const plateFade = clamp(1 - progress * 3);
  if (plateFade > 0) drawPlate(p, plateFade);

  for (const dot of dots) {
    // Each dot runs its own 0-to-1 clock, started after its delay
    const t = smooth(clamp((progress - dot.delay) / 0.5));
    if (!dot.onPlate && t === 0) continue;               // field-only, not needed yet

    const spot = fieldSpot(dot);
    if (spot.x < -60 || spot.x > width + 60) continue;   // off the screen
    const x = dot.onPlate ? mix(p.left + dot.col * p.gap, spot.x, t) : spot.x;
    const y = dot.onPlate ? mix(p.top + dot.row * p.gap, spot.y, t) : spot.y;

    // While travelling it is a dot; near the end the dot sprouts
    const growth = clamp((t - 0.7) / 0.3);
    pen.globalAlpha = dot.onPlate ? 1 : t;
    if (growth < 1) {
      pen.fillStyle = dot.color;
      pen.beginPath();
      pen.arc(x, y, mix(p.gap * 0.33, spot.size * 0.2, t), 0, Math.PI * 2);
      pen.fill();
    }
    if (growth > 0) {
      const lean = Math.sin(time / 600 + dot.col * 0.5 + dot.row) * 0.35 * wind;
      drawSeedling(x, y, spot.size, growth, lean);
    }
  }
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
  draw(time);
  // Book another frame only while something is still changing. Once it is
  // still, the animation costs nothing.
  if (progress !== target || wind > 0.02) wake();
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
hero.addEventListener("pointermove", () => {
  if (!calm) { wind = Math.min(1, wind + 0.03); wake(); }
});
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
