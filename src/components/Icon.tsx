const ICON_PATHS = {
  home: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z',
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11H4zM4 7l11-3v3M20 11h-5v4h5',
  transfer: 'M4 12h15M13 6l6 6-6 6',
  history: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  profile: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6',
  users:
    'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M2 20c0-4 3-5.5 7-5.5s7 1.5 7 5.5M16 5.5a3.5 3.5 0 0 1 0 6.5M18 15c2.5.6 4 2 4 5',
  transactions: 'M4 8h15l-4-4M20 16H5l4 4',
  topUp: 'M12 5v14M5 12h14',
  incoming: 'M12 5v14M6 13l6 6 6-6',
  outgoing: 'M12 19V5M6 11l6-6 6 6',
  userLock:
    'M10 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M3 21c0-4 3-6 7-6h1M14 17h8v5h-8zM16 17v-2a2 2 0 0 1 4 0v2',
  userUnlock:
    'M10 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M3 21c0-4 3-6 7-6h1M14 17h8v5h-8zM16 17v-3a2 2 0 0 1 3.9-.6',
  walletLock: 'M20 10V8a1 1 0 0 0-1-1H4v12h7M4 7l11-3v3M14 17h8v5h-8zM16 17v-2a2 2 0 0 1 4 0v2',
  walletUnlock: 'M20 10V8a1 1 0 0 0-1-1H4v12h7M4 7l11-3v3M14 17h8v5h-8zM16 17v-3a2 2 0 0 1 3.9-.6',
  show: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  hide: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M4 20 20 4',
  audit: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
};

export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
