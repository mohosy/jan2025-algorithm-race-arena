const sizeInput = document.getElementById("size");
const speedInput = document.getElementById("speed");
const shuffleBtn = document.getElementById("shuffle");
const runBtn = document.getElementById("run");
const stopBtn = document.getElementById("stop");
const statusEl = document.getElementById("status");
const arenaEl = document.getElementById("arena");

const specs = [
  { key: "bubble", label: "Bubble Sort", color: "#6ef3db" },
  { key: "insertion", label: "Insertion Sort", color: "#ffa86c" },
  { key: "selection", label: "Selection Sort", color: "#8ac7ff" },
  { key: "quick", label: "Quick Sort", color: "#d7a9ff" },
];

let baseData = [];
let racers = [];
let runningToken = 0;
let running = false;

function randomData() {
  const n = Number(sizeInput.value);
  return Array.from({ length: n }, () => Math.floor(20 + Math.random() * 380));
}

function delayMs() {
  return Math.max(0, 20 - Number(speedInput.value) * 0.2);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createRacer(spec) {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <h3>${spec.label}</h3>
    <div class="meta" id="meta-${spec.key}">Comparisons: 0 | Swaps: 0 | Time: -</div>
    <canvas id="cv-${spec.key}" width="520" height="210"></canvas>
  `;
  arenaEl.appendChild(card);

  return {
    ...spec,
    arr: [...baseData],
    comparisons: 0,
    swaps: 0,
    done: false,
    highlight: [-1, -1],
    started: 0,
    elapsed: 0,
    ctx: card.querySelector("canvas").getContext("2d"),
    metaEl: card.querySelector(".meta"),
  };
}

function rebuildArena() {
  arenaEl.innerHTML = "";
  racers = specs.map(createRacer);
}

function drawRacer(r) {
  const ctx = r.ctx;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  ctx.fillStyle = "#060f1d";
  ctx.fillRect(0, 0, w, h);

  const max = Math.max(...r.arr, 1);
  const barW = w / r.arr.length;

  r.arr.forEach((v, i) => {
    const bh = (v / max) * (h - 20);
    const x = i * barW;
    const y = h - bh;

    const active = i === r.highlight[0] || i === r.highlight[1];
    ctx.fillStyle = active ? "#ffd56d" : r.color;
    ctx.fillRect(x + 1, y, Math.max(1, barW - 2), bh);
  });

  r.metaEl.textContent = `Comparisons: ${r.comparisons} | Swaps: ${r.swaps} | Time: ${r.done ? `${r.elapsed.toFixed(1)}ms` : "..."}`;
}

function renderLoop() {
  racers.forEach(drawRacer);
  requestAnimationFrame(renderLoop);
}

async function step(r, i, j, swapped = false, token) {
  if (token !== runningToken) return false;
  r.highlight = [i, j];
  r.comparisons += 1;
  if (swapped) r.swaps += 1;
  const d = delayMs();
  if (d > 0) await sleep(d);
  return token === runningToken;
}

async function bubbleSort(r, token) {
  const a = r.arr;
  for (let i = 0; i < a.length - 1; i += 1) {
    for (let j = 0; j < a.length - i - 1; j += 1) {
      if (!(await step(r, j, j + 1, false, token))) return;
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        r.swaps += 1;
      }
    }
  }
}

async function insertionSort(r, token) {
  const a = r.arr;
  for (let i = 1; i < a.length; i += 1) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0) {
      if (!(await step(r, j, j + 1, false, token))) return;
      if (a[j] <= key) break;
      a[j + 1] = a[j];
      r.swaps += 1;
      j -= 1;
    }
    a[j + 1] = key;
  }
}

async function selectionSort(r, token) {
  const a = r.arr;
  for (let i = 0; i < a.length - 1; i += 1) {
    let min = i;
    for (let j = i + 1; j < a.length; j += 1) {
      if (!(await step(r, min, j, false, token))) return;
      if (a[j] < a[min]) min = j;
    }
    if (min !== i) {
      [a[i], a[min]] = [a[min], a[i]];
      r.swaps += 1;
    }
  }
}

async function partition(r, a, lo, hi, token) {
  const pivot = a[hi];
  let i = lo;
  for (let j = lo; j < hi; j += 1) {
    if (!(await step(r, j, hi, false, token))) return null;
    if (a[j] < pivot) {
      [a[i], a[j]] = [a[j], a[i]];
      r.swaps += 1;
      i += 1;
    }
  }
  [a[i], a[hi]] = [a[hi], a[i]];
  r.swaps += 1;
  return i;
}

async function quickSortRec(r, a, lo, hi, token) {
  if (lo >= hi || token !== runningToken) return;
  const p = await partition(r, a, lo, hi, token);
  if (p === null) return;
  await quickSortRec(r, a, lo, p - 1, token);
  await quickSortRec(r, a, p + 1, hi, token);
}

async function quickSort(r, token) {
  await quickSortRec(r, r.arr, 0, r.arr.length - 1, token);
}

async function runRacer(r, token) {
  r.started = performance.now();
  if (r.key === "bubble") await bubbleSort(r, token);
  if (r.key === "insertion") await insertionSort(r, token);
  if (r.key === "selection") await selectionSort(r, token);
  if (r.key === "quick") await quickSort(r, token);
  if (token !== runningToken) return;
  r.done = true;
  r.elapsed = performance.now() - r.started;
  r.highlight = [-1, -1];
}

async function runRace() {
  if (running) return;
  running = true;
  runningToken += 1;
  const token = runningToken;

  racers.forEach((r) => {
    r.arr = [...baseData];
    r.comparisons = 0;
    r.swaps = 0;
    r.done = false;
    r.elapsed = 0;
    r.highlight = [-1, -1];
  });

  statusEl.textContent = "Race running...";

  await Promise.all(racers.map((r) => runRacer(r, token)));

  if (token === runningToken) {
    running = false;
    const winner = [...racers].sort((a, b) => a.elapsed - b.elapsed)[0];
    statusEl.textContent = `Winner: ${winner.label} (${winner.elapsed.toFixed(1)}ms)`;
  }
}

function stopRace() {
  if (!running) return;
  running = false;
  runningToken += 1;
  statusEl.textContent = "Race stopped.";
}

function reshuffle() {
  baseData = randomData();
  rebuildArena();
  statusEl.textContent = `Dataset refreshed (${baseData.length} items)`;
}

shuffleBtn.addEventListener("click", () => {
  stopRace();
  reshuffle();
});

runBtn.addEventListener("click", runRace);
stopBtn.addEventListener("click", stopRace);
sizeInput.addEventListener("input", () => {
  stopRace();
  reshuffle();
});

reshuffle();
renderLoop();
