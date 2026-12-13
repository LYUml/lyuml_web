import { demoSensors } from '../data/demo-sensors';
import {
  openingNames,
  openingTour,
  ventilation,
  type Opening,
  type Openings,
} from '../lib/airflow';

const reduction = matchMedia('(prefers-reduced-motion: reduce)');
const reduceForReview =
  new URLSearchParams(location.search).get('motion') === 'reduce';
const reduced = () => reduction.matches || reduceForReview;

// Changing a model is always deliberate. Animate its paths independently of
// whether the visitor has asked to cycle through the example configurations.
function tourControls(
  root: HTMLElement,
  step: () => void,
  animations: Animation[],
) {
  const button = root.querySelector<HTMLButtonElement>('[data-tour]')!;
  let active = false;
  let visible = false;
  let started = false;
  let timer: number | undefined;
  function refresh() {
    window.clearTimeout(timer);
    const motion = visible && !document.hidden && !reduced();
    for (const animation of animations) {
      if (motion) animation.play();
      else animation.pause();
    }
    button.textContent = reduced()
      ? 'Next example'
      : active
        ? 'Pause tour'
        : started
          ? 'Resume tour'
          : 'Play tour';
    if (motion && active) {
      timer = window.setTimeout(() => {
        step();
        refresh();
      }, 5000);
    }
  }
  function pause() {
    active = false;
    refresh();
  }
  button.addEventListener('click', () => {
    if (active) return pause();
    started = true;
    active = !reduced();
    step();
    refresh();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(root);
  document.addEventListener('visibilitychange', refresh);
  reduction.addEventListener('change', pause);
  refresh();
  return pause;
}

const sensorDemo = document.querySelector<HTMLElement>('[data-sensor-demo]');
if (sensorDemo) {
  const info = sensorDemo.querySelector<HTMLElement>('[data-sensor-info]')!;
  const buttons = Array.from(
    sensorDemo.querySelectorAll<HTMLButtonElement>('[data-sensor]'),
  );
  let current = -1,
    cardAnimation: Animation | undefined;
  const select = (index: number) => {
    if (index === current) return;
    current = index;
    const sensor = demoSensors[index];
    sensorDemo.dataset.activeSensor = sensor.id;
    buttons.forEach((button) =>
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.sensor === sensor.id),
      ),
    );
    sensorDemo
      .querySelectorAll<SVGGElement>('[data-sensor-marker]')
      .forEach((el) =>
        el.classList.toggle(
          'is-selected',
          el.dataset.sensorMarker === sensor.id,
        ),
      );
    const fields: Record<string, string> = {
      name: sensor.label,
      value: sensor.value,
      unit: sensor.unit,
      detail: sensor.detail,
      status: sensor.status,
    };
    Object.entries(fields).forEach(([key, value]) => {
      info.querySelector(`[data-sensor-${key}]`)!.textContent = value;
    });
    const min = Math.min(...sensor.trend),
      max = Math.max(...sensor.trend),
      range = max - min || 1;
    const path = sensor.trend
      .map(
        (v, i) =>
          `${i ? 'L' : 'M'}${i * 20} ${max === min ? 18 : 30 - ((v - min) / range) * 24}`,
      )
      .join('');
    info.querySelector('[data-sensor-trend]')!.setAttribute('d', path);
    cardAnimation?.cancel();
    if (!reduced())
      cardAnimation = info.animate(
        [
          { opacity: 0, transform: 'translateY(7px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' },
      );
  };
  const networkAnimations = Array.from(
    sensorDemo.querySelectorAll<SVGPathElement>('.twin-network path'),
  ).map((path, i) => {
    const animation = path.animate(
      [{ strokeDashoffset: '0' }, { strokeDashoffset: '-80' }],
      { duration: 3600 + i * 180, iterations: Infinity, easing: 'linear' },
    );
    animation.pause();
    return animation;
  });
  const pause = tourControls(
    sensorDemo,
    () => select((current + 1) % demoSensors.length),
    networkAnimations,
  );
  for (const button of buttons) {
    const index = demoSensors.findIndex(
      (sensor) => sensor.id === button.dataset.sensor,
    );
    const inspect = () => {
      pause();
      select(index);
    };
    button.addEventListener('click', inspect);
    button.addEventListener('focus', inspect);
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') inspect();
    });
    button.addEventListener('keydown', (event) => {
      const direction = ['ArrowDown', 'ArrowRight'].includes(event.key)
        ? 1
        : ['ArrowLeft', 'ArrowUp'].includes(event.key)
          ? -1
          : 0;
      if (direction) {
        event.preventDefault();
        const siblings =
          button.parentElement!.querySelectorAll<HTMLButtonElement>(
            '[data-sensor]',
          );
        siblings[
          (index + direction + siblings.length) % siblings.length
        ].focus();
      }
    });
  }
  reduction.addEventListener('change', () => cardAnimation?.cancel());
  select(0);
}

const airflow = document.querySelector<HTMLElement>('[data-airflow-demo]');
if (airflow) {
  let state: Openings = { ...openingTour[0] },
    tourIndex = 0;
  const paths = Array.from(
    airflow.querySelectorAll<SVGGeometryElement>('[data-flow-path]'),
  );
  const animations = paths.map((path, i) => {
    const strand = i % 3;
    const streak = [12, 24, 16][strand];
    const period = 104;
    const phase = strand * 31;
    path.style.strokeDasharray = `${streak} ${period - streak}`;
    const animation = path.animate(
      [
        { strokeDashoffset: String(phase) },
        { strokeDashoffset: String(phase - period) },
      ],
      { duration: 1550, iterations: Infinity, easing: 'linear' },
    );
    animation.pause();
    return animation;
  });
  const shortcut = airflow.querySelector<HTMLButtonElement>('[data-door]')!;
  const zoom = airflow.querySelector<HTMLButtonElement>('[data-zoom]')!;
  const viewport = airflow.querySelector<HTMLElement>('.plan-viewport')!;
  const controls = airflow.querySelector<HTMLDetailsElement>('.opening-list')!;
  controls.open = !matchMedia('(max-width: 700px)').matches;
  const update = () => {
    const flow = ventilation(state);
    airflow.querySelectorAll<SVGGElement>('[data-route]').forEach((group) => {
      const visible =
        flow.active.has(group.dataset.route!) &&
        (!group.dataset.next || flow.active.has(group.dataset.next));
      group.style.display = visible ? '' : 'none';
    });
    airflow.querySelector('[data-flow-label]')!.textContent = flow.label;
    shortcut.textContent = state.doorA ? 'Close door 09–06' : 'Open door 09–06';
    const summary = airflow.querySelector('[data-route-summary]')!;
    if (!flow.active.size)
      summary.textContent =
        'No through-route. Open a window on another side or reconnect the rooms.';
    else if (flow.active.has('9-6'))
      summary.textContent = 'Air passes directly from room 09 into room 06.';
    else if (flow.active.has('9-4') && flow.active.has('8-6'))
      summary.textContent = 'Air takes a detour through rooms 04 and 08.';
    else
      summary.textContent = 'Follow the airflow from the inlet to the outlet.';
    (Object.keys(openingNames) as Opening[]).forEach((key) => {
      const button = airflow.querySelector<HTMLButtonElement>(
        `[data-opening="${key}"]`,
      )!;
      button.setAttribute('aria-pressed', String(!!state[key]));
      airflow
        .querySelector(`[data-switch="${key}"]`)
        ?.setAttribute('aria-pressed', String(!!state[key]));
      button.setAttribute(
        'aria-label',
        `${state[key] ? 'Close' : 'Open'} ${openingNames[key]}`,
      );
      airflow.querySelector(`[data-opening-state="${key}"]`)!.textContent =
        flow.roles[key] ?? (state[key] ? 'Open' : 'Closed');
      const leaf = airflow.querySelector<SVGGElement>(
        `[data-opening-leaf="${key}"]`,
      )!;
      leaf.style.transform = leaf.dataset.slide
        ? `translateY(${state[key] ? leaf.dataset.slide : 0}px)`
        : `rotate(${state[key] ? leaf.dataset.openAngle : 0}deg)`;
    });
  };
  const pause = tourControls(
    airflow,
    () => {
      do {
        tourIndex = (tourIndex + 1) % openingTour.length;
      } while (
        Object.keys(openingNames).every(
          (key) => !!state[key] === !!openingTour[tourIndex][key],
        )
      );
      state = { ...openingTour[tourIndex] };
      update();
    },
    animations,
  );
  const toggle = (key: Opening) => {
    pause();
    state = { ...state, [key]: !state[key] };
    update();
  };
  shortcut.addEventListener('click', () => toggle('doorA'));
  airflow
    .querySelectorAll<HTMLButtonElement>('[data-opening],[data-switch]')
    .forEach((button) => {
      button.addEventListener('click', () =>
        toggle((button.dataset.opening ?? button.dataset.switch)!),
      );
    });
  zoom.addEventListener('click', () => {
    pause();
    const enlarged = airflow.classList.toggle('enlarged');
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.textContent = enlarged ? 'Fit plan' : 'Enlarge plan';
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
  });
  update();
}
