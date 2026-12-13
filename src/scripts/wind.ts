import vertex from './wind.vert?raw';
import fragment from './wind.frag?raw';

// Round the four corners in plan and bevel the perimeter through the thickness.
// One indexed foil is shared by every blade of the rotor.
function foil() {
  const vertices: number[] = [],
    indices: number[] = [];
  const segments = 8;
  const stride = 4 * (segments + 1);
  for (let layer = 0; layer <= 6; layer++) {
    const bevel = Math.PI * (layer / 6 - 0.5);
    const radius = 0.066 + 0.012 * Math.cos(bevel);
    for (let corner = 0; corner < 4; corner++) {
      const x = corner === 0 || corner === 3 ? 0.452 : -0.452;
      const y = corner < 2 ? 0.178 : -0.178;
      for (let i = 0; i <= segments; i++) {
        const angle = ((corner + i / segments) * Math.PI) / 2;
        const u = Math.cos(angle),
          v = Math.sin(angle);
        vertices.push(
          x + radius * u,
          y + radius * v,
          0.012 * Math.sin(bevel),
          u * Math.cos(bevel),
          v * Math.cos(bevel),
          Math.sin(bevel),
        );
      }
    }
    for (let j = 0; j < stride; j++) {
      const k = layer * stride + j,
        next = layer * stride + ((j + 1) % stride);
      if (layer < 6)
        indices.push(k, next, k + stride, k + stride, next, next + stride);
      if ((layer === 0 || layer === 6) && j > 0 && j < stride - 1)
        indices.push(layer * stride, k, next);
    }
  }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
  };
}

function renderer(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!;
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  const mesh = foil();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  for (const slot of [0, 1]) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 24, slot * 12);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const fit = uniform('fit'),
    phase = uniform('phase'),
    tilt = uniform('tilt'),
    release = uniform('release'),
    arrival = uniform('arrival');
  const count = 100;
  gl.uniform1f(uniform('count'), count);
  return (
    angle: number,
    x: number,
    y: number,
    scroll: number,
    intro: number,
  ) => {
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight;
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const size = Math.min(w, h) / 1.86;
    gl.uniform2f(fit, size / w, size / h);
    gl.uniform1f(phase, angle);
    gl.uniform2f(tilt, x, y);
    gl.uniform1f(release, scroll);
    gl.uniform1f(arrival, intro);
    gl.drawElementsInstanced(
      gl.TRIANGLES,
      mesh.indices.length,
      gl.UNSIGNED_SHORT,
      0,
      count,
    );
  };
}

function start(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  let draw = renderer(gl);
  if (!draw) return;
  const controls = root.querySelector<HTMLElement>('.wind-controls')!;
  const pause = root.querySelector<HTMLButtonElement>('.pause')!;
  const turn = root.querySelector<HTMLButtonElement>('.turn')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = () =>
    reduced.matches ||
    new URLSearchParams(location.search).get('motion') === 'reduce';
  let paused = reducedMotion(),
    visible = true;
  let angle = 0.18,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    speed = 0,
    drag: number | null = null;
  let lastX = 0,
    lastT = 0,
    frame = 0,
    progress = 0;
  let reducedMode = reducedMotion();
  const startTime = performance.now();
  let arrived = reducedMode || !!location.hash;

  function render(now: number) {
    frame = 0;
    if (!visible || document.hidden || !draw) return;
    const dt = Math.min((now - lastT) * 0.001, 0.05);
    lastT = now;
    const moving = !paused && drag === null;
    if (moving) {
      angle += (0.215 + speed) * dt;
      speed *= Math.exp(-4.6 * dt);
      x += (tx - x) * (1 - Math.exp(-5 * dt));
      y += (ty - y) * (1 - Math.exp(-5 * dt));
    }
    const intro = arrived ? 1 : Math.min((now - startTime) / 1400, 1);
    if (intro >= 1) arrived = true;
    draw(angle + progress * 0.72, x, y, progress, intro);
    if (moving) request();
  }
  function request() {
    if (!frame && visible && !document.hidden && draw)
      frame = requestAnimationFrame(render);
  }
  function setPaused(value: boolean) {
    paused = value;
    pause.classList.toggle('stopped', paused);
    pause.setAttribute(
      'aria-label',
      paused ? 'Play rotation' : 'Pause rotation',
    );
    if (paused) {
      speed = 0;
      arrived = true;
    }
    request();
  }
  const scroll = () => {
    if (!visible) return;
    progress =
      paused || reducedMode
        ? 0
        : Math.min(1, Math.max(0, scrollY) / Math.max(innerHeight, 1));
  };
  window.addEventListener('scroll', scroll, { passive: true });
  reduced.addEventListener('change', () => {
    reducedMode = reducedMotion();
    setPaused(reducedMode);
    scroll();
  });
  pause.addEventListener('click', () => setPaused(!paused));
  turn.addEventListener('click', () => {
    angle += 0.34;
    request();
  });
  turn.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    angle += event.key === 'ArrowLeft' ? -0.2 : 0.2;
    request();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    arrived = true;
    canvas.setPointerCapture(e.pointerId);
    drag = e.pointerId;
    lastX = e.clientX;
    speed = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag === e.pointerId) {
      const delta = (e.clientX - lastX) * 0.009;
      lastX = e.clientX;
      angle += delta;
      speed = paused || reducedMode ? 0 : Math.min(4, Math.max(-4, delta * 48));
      request();
    } else if (!paused && e.pointerType === 'mouse') {
      tx = (e.offsetX / canvas.clientWidth - 0.5) * 0.96;
      ty = (e.offsetY / canvas.clientHeight - 0.5) * 0.84;
    }
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    request();
  });
  canvas.addEventListener('pointerleave', () => {
    tx = 0;
    ty = 0;
  });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    draw = undefined;
    root.classList.remove('ready');
    controls.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    draw = renderer(gl);
    controls.hidden = !draw;
    root.classList.toggle('ready', !!draw);
    request();
  });
  new ResizeObserver(() => {
    const ratio = Math.min(
      devicePixelRatio,
      1.7,
      1400 / Math.max(1, canvas.clientWidth),
    );
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    scroll();
    request();
  }).observe(root);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    scroll();
    request();
  }).observe(root);
  document.addEventListener('visibilitychange', request);
  root.classList.add('ready');
  controls.hidden = false;
  setPaused(paused);
}

const root = document.querySelector<HTMLElement>('[data-wind]');
if (root) start(root);
