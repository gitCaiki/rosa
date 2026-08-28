import { FlowerRenderer } from './renderer';
import { easeInOutSine } from './math';

// ============================================================
// TIMING  (mirrors Python durations)
// ============================================================
const STEM_DUR  = 2.45;   // seconds
const LEAF_DUR  = 1.35;
const BLOOM_DUR = 5.60;
const TOTAL_DUR = STEM_DUR + LEAF_DUR + BLOOM_DUR;

// ============================================================
// AUDIO
// ============================================================
async function startMusic(volume = 0.55): Promise<void> {
  try {
    const audio = new Audio('/music.mp3');
    audio.volume = volume;
    audio.loop   = true;
    await audio.play();
  } catch (err) {
    console.warn('[ÁUDIO] Não foi possível tocar a música:', err);
  }
}

// ============================================================
// ANIMATION LOOP
// ============================================================
function run(canvas: HTMLCanvasElement): void {
  const renderer = new FlowerRenderer(canvas);
  let startTime: number | null = null;

  function frame(now: number): void {
    if (startTime === null) startTime = now;
    const elapsed = (now - startTime) / 1000; // seconds

    // Stem phase
    const stemRaw  = Math.min(elapsed / STEM_DUR, 1);
    const stemP    = easeInOutSine(stemRaw);

    // Leaf phase (starts after stem)
    const leafElapsed = Math.max(0, elapsed - STEM_DUR);
    const leafP       = easeInOutSine(Math.min(leafElapsed / LEAF_DUR, 1));

    // Bloom phase (starts after stem + leaf)
    const bloomElapsed = Math.max(0, elapsed - STEM_DUR - LEAF_DUR);
    const bloomP       = easeInOutSine(Math.min(bloomElapsed / BLOOM_DUR, 1));

    renderer.draw(stemP, leafP, bloomP);

    if (elapsed < TOTAL_DUR + 0.5) requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

// ============================================================
// ENTRY POINT
// ============================================================
const canvas    = document.getElementById('canvas') as HTMLCanvasElement;
const screen    = document.getElementById('start-screen') as HTMLDivElement;
const startBtn  = document.getElementById('start-btn') as HTMLButtonElement;

// Draw first frame immediately so the canvas is not blank
const preRenderer = new FlowerRenderer(canvas);
preRenderer.draw(0, 0, 0);

startBtn.addEventListener('click', async () => {
  screen.classList.add('fade-out');
  await startMusic();
  setTimeout(() => {
    screen.style.display = 'none';
    run(canvas);
  }, 800);
});
