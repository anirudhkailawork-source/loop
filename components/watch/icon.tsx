const PATHS = {
  play: 'M8 5.2v13.6L19 12z',
  pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z',
  sound: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15 8.5a5 5 0 0 1 0 7M17.6 6a8.4 8.4 0 0 1 0 12',
  quiet: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5m0-5-5 5',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  send: 'M12 19V5m-6 6 6-6 6 6',
  plus: 'M12 5v14M5 12h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  stop: 'M8 6.5h8A1.5 1.5 0 0 1 17.5 8v8a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 16V8A1.5 1.5 0 0 1 8 6.5z',
  screen: 'M4 5h16v11H4zM9 20h6',
  camera: 'M3 7h12v10H3zM15 11l6-3v8l-6-3',
  mic: 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  mute: 'M9 6.5a3 3 0 0 1 6 0v5M9 10v1.5a3 3 0 0 0 4.5 2.6M5.5 11.5a6.5 6.5 0 0 0 10 5.5M12 18v3M4 4l16 16',
  cover: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M9 9.5h6v5H9z',
  ask: 'M9 9a3 3 0 1 1 4.4 2.7c-.9.5-1.4 1.1-1.4 2.1M12 17.5h.01M4 4h16v16H4z',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  'back-drop': 'M3 5h18v14H3zM12 8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM7 19c0-3 2-4.500 5-4.500s5 1.500 5 4.500',
  crop: 'M7 3v14h14M3 7h14v14',
  again: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 4.5v4h4',
  down: 'M7 10l5 5 5-5',
  back: 'M19 12H5m6-6-6 6 6 6',
  search: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4',
};
const SOLID = new Set(['play', 'pause', 'stop']);

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) {
  const solid = SOLID.has(name);
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden
      fill={solid ? 'currentColor' : 'none'}
      stroke={solid ? 'none' : 'currentColor'}
      strokeWidth={name === 'more' ? 3 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
