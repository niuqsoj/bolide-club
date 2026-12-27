import '@fontsource/bungee/latin.css';
import '@fontsource-variable/outfit/wght.css';
import './styles.css';
import { App } from './app';

declare global {
  interface Window {
    __bolideClub?: {
      info: () => unknown;
      state: () => unknown;
      perf: () => unknown;
      quickRace: (opts?: { track?: number; laps?: number; slots?: number[]; skipCountdown?: boolean }) => unknown;
      autopilot: (on?: boolean) => void;
      openGarage: (slot?: number) => unknown;
      closeGarage: () => unknown;
      exitToTitle: () => unknown;
    };
  }
}

function boot(): void {
  try {
    new App();
  } catch (err) {
    console.error('Failed to start Bolide Club', err);
    const app = document.getElementById('app');
    if (app) {
      const pre = document.createElement('pre');
      pre.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#10131d;color:#ffb4a5;padding:24px;white-space:pre-wrap;font:14px/1.5 monospace;overflow:auto';
      pre.textContent = `Bolide Club failed to boot:\n\n${err instanceof Error ? err.stack ?? err.message : String(err)}`;
      app.appendChild(pre);
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
