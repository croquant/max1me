const canvas = document.querySelector(".print");
const ctx = canvas.getContext("2d");
const style = getComputedStyle(canvas);
const texture = new Image();
texture.src = "flow.svg";
await texture.decode();

// Read the seamless noise tile once, then reuse the buffer for the ink palette.
const size = texture.width;
const buffer = document.createElement("canvas").getContext("2d");
buffer.canvas.width = buffer.canvas.height = size;
buffer.drawImage(texture, 0, 0);
const noise = buffer.getImageData(0, 0, size, size).data;
const gradient = buffer.createLinearGradient(0, 0, 256, 0);
gradient.addColorStop(0.38, style.getPropertyValue("--orange"));
gradient.addColorStop(0.56, style.getPropertyValue("--rust"));
gradient.addColorStop(0.78, style.getPropertyValue("--ink"));
buffer.fillStyle = gradient;
buffer.fillRect(0, 0, 256, 1);
const colors = buffer.getImageData(0, 0, 256, 1).data;
const palette = Array.from({ length: 256 }, (_, i) =>
  `rgb(${colors.slice(i * 4, i * 4 + 3).join(",")})`
);

const clamp = value => Math.max(0, Math.min(1, value));
const points = [];
let elapsed = 0;

// Interpolate between pixels so the noise can drift by fractions of a pixel.
function sample(x, y) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const fx = x - left;
  const fy = y - top;
  const mask = size - 1;
  const x0 = (left & mask) * 4;
  const x1 = ((left + 1) & mask) * 4;
  const y0 = (top & mask) * size * 4;
  const y1 = ((top + 1) & mask) * size * 4;
  const upper = noise[y0 + x0] * (1 - fx) + noise[y0 + x1] * fx;
  const lower = noise[y1 + x0] * (1 - fx) + noise[y1 + x1] * fx;
  return upper * (1 - fy) + lower * fy;
}

function draw() {
  const rise = elapsed * size / 28000;
  const drift = elapsed * size / 36000;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const { x, y, weight, u, v, s, t } of points) {
    const value = (sample(u, v + rise) * 0.58 + sample(s - drift, t) * 0.42) / 255;
    const level = clamp((value - 0.5) * 1.22 + 0.54) * weight;
    if (level < 0.075) continue;
    // Slow the growth above half strength so the darkest dots leave more paper visible.
    const radius = 4.45 * level - 1.3 * Math.max(0, level - 0.5);
    ctx.fillStyle = palette[Math.round(level * 255)];
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function coverage(x, y) {
  const upper = clamp((x - 0.53) * 5.3 + (0.15 - y) * 0.45);
  const lower = clamp((y - 0.67) * 4.2) * clamp((x - 0.48) * 4.9);
  const corner = 0.71 - Math.hypot(x / 0.37, y / 0.16);
  return Math.max(upper, lower, corner);
}

function resize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.scale(scale, scale);

  const stacked = style.getPropertyValue("--stacked").trim() === "1";
  const viewport = Math.min(innerWidth, innerHeight);
  const broad = size / Math.max(416, Math.min(viewport * 0.72, 768));
  const fine = size / Math.max(288, Math.min(viewport * 0.5, 512));
  points.length = 0;
  for (let y = 5; y < height; y += 10) {
    for (let x = 5; x < width; x += 10) {
      const weight = stacked ? clamp((1 - y / height) * 2.4) : coverage(x / width, y / height);
      if (weight > 0) points.push({ x, y, weight, u: x * broad, v: y * broad, s: x * fine, t: y * fine });
    }
  }
  draw();
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let inView = false;
let frame;
let last;

function tick(now) {
  if (last !== undefined) elapsed += now - last;
  last = now;
  draw();
  frame = requestAnimationFrame(tick);
}

function updateMotion() {
  cancelAnimationFrame(frame);
  last = undefined;
  if (inView && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(tick);
}

new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  updateMotion();
}).observe(canvas);
document.addEventListener("visibilitychange", updateMotion);
reducedMotion.addEventListener("change", updateMotion);
