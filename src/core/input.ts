import { clamp } from './math';

export type InputAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'confirm'
  | 'back'
  | 'start'
  | 'alt'
  | 'shoulderL'
  | 'shoulderR'
  | 'reset';

export interface DeviceSnapshot {
  id: string;
  kind: 'keyboard' | 'gamepad';
  label: string;
  shortLabel: string;
  connected: boolean;
  steer: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  held: Record<InputAction, boolean>;
  pressed: Record<InputAction, boolean>;
  anyPressed: boolean;
}

export const EMPTY_ACTIONS: Record<InputAction, boolean> = {
  up: false,
  down: false,
  left: false,
  right: false,
  confirm: false,
  back: false,
  start: false,
  alt: false,
  shoulderL: false,
  shoulderR: false,
  reset: false,
};

const ACTIONS: InputAction[] = [
  'up',
  'down',
  'left',
  'right',
  'confirm',
  'back',
  'start',
  'alt',
  'shoulderL',
  'shoulderR',
  'reset',
];

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyZ', 'KeyX',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'Enter', 'NumpadEnter', 'ShiftRight', 'ControlRight', 'Backspace',
  'Comma', 'Period', 'Slash',
]);

function deadzone(v: number, dz = 0.16): number {
  if (Math.abs(v) < dz) return 0;
  const sign = Math.sign(v);
  const scaled = (Math.abs(v) - dz) / (1 - dz);
  return sign * Math.pow(clamp(scaled, 0, 1), 1.25);
}

interface PadRaw {
  buttons: { pressed: boolean; value: number }[];
  axes: number[];
  connected: boolean;
  id: string;
}

interface InternalState {
  held: Record<InputAction, boolean>;
  prev: Record<InputAction, boolean>;
  steer: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
}

function freshInternal(): InternalState {
  return {
    held: { ...EMPTY_ACTIONS },
    prev: { ...EMPTY_ACTIONS },
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
  };
}

export class InputManager {
  private keysDown = new Set<string>();
  private keysJustDown = new Set<string>();
  private kbStates: Record<'kb1' | 'kb2', InternalState> = { kb1: freshInternal(), kb2: freshInternal() };
  private padStates = new Map<number, InternalState>();
  private snapshots = new Map<string, DeviceSnapshot>();
  private prevKbSteer: Record<'kb1' | 'kb2', number> = { kb1: 0, kb2: 0 };
  private prevKbThrottle: Record<'kb1' | 'kb2', number> = { kb1: 0, kb2: 0 };
  private prevKbBrake: Record<'kb1' | 'kb2', number> = { kb1: 0, kb2: 0 };
  private globalJustPressed = new Set<string>();
  gamepadCount = 0;

  constructor(private target: Window = window) {
    target.addEventListener('keydown', this.onKeyDown, { passive: false });
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  destroy(): void {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
      if (e.code !== 'Escape') return;
    }
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) {
      this.keysJustDown.add(e.code);
      this.globalJustPressed.add(e.code);
    }
    this.keysDown.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private onBlur = (): void => {
    this.keysDown.clear();
  };

  /** Call once at the top of each animation frame. */
  poll(): void {
    this.snapshots.clear();
    this.pollKeyboard('kb1', 'P1 Keyboard', 'P1 KEYS');
    this.pollKeyboard('kb2', 'P2 Keyboard', 'P2 KEYS');
    this.pollGamepads();
  }

  private pollKeyboard(id: 'kb1' | 'kb2', label: string, shortLabel: string): void {
    const st = this.kbStates[id];
    st.prev = { ...st.held };
    const k = this.keysDown;
    let held: Record<InputAction, boolean>;
    let steer = 0;
    let throttle = 0;
    let brake = 0;
    let handbrake = false;
    const tap = (...codes: string[]) => codes.some((c) => this.keysJustDown.has(c));
    if (id === 'kb1') {
      steer = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
      throttle = k.has('KeyW') ? 1 : 0;
      brake = k.has('KeyS') ? 1 : 0;
      handbrake = k.has('Space');
      held = {
        up: k.has('KeyW'),
        down: k.has('KeyS'),
        left: k.has('KeyA'),
        right: k.has('KeyD'),
        confirm: k.has('Space'),
        back: k.has('Backspace'),
        start: k.has('Enter') || k.has('NumpadEnter'),
        alt: k.has('KeyR'),
        shoulderL: k.has('KeyQ'),
        shoulderR: k.has('KeyE'),
        reset: k.has('KeyR'),
      };
    } else {
      steer = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0);
      throttle = k.has('ArrowUp') ? 1 : 0;
      brake = k.has('ArrowDown') ? 1 : 0;
      handbrake = k.has('ShiftRight');
      held = {
        up: k.has('ArrowUp'),
        down: k.has('ArrowDown'),
        left: k.has('ArrowLeft'),
        right: k.has('ArrowRight'),
        confirm: k.has('Enter') || k.has('NumpadEnter'),
        back: k.has('Backspace'),
        start: k.has('ShiftRight'),
        alt: k.has('Period'),
        shoulderL: k.has('Comma'),
        shoulderR: k.has('Period'),
        reset: k.has('ControlRight') || k.has('Slash'),
      };
    }
    // Fresh taps register even if keydown + keyup landed between two frames.
    const tapCodes: Record<InputAction, string[]> =
      id === 'kb1'
        ? {
            up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], confirm: ['Space'], back: ['Backspace'],
            start: ['Enter', 'NumpadEnter'], alt: ['KeyR'], shoulderL: ['KeyQ'], shoulderR: ['KeyE'], reset: ['KeyR'],
          }
        : {
            up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], confirm: ['Enter', 'NumpadEnter'],
            back: ['Backspace'], start: ['ShiftRight'], alt: ['Period'], shoulderL: ['Comma'], shoulderR: ['Period'],
            reset: ['ControlRight', 'Slash'],
          };
    const pSteer = this.prevKbSteer[id];
    const pThr = this.prevKbThrottle[id];
    const pBrk = this.prevKbBrake[id];
    const pressed = { ...EMPTY_ACTIONS };
    let any = false;
    for (const a of ACTIONS) {
      pressed[a] = (held[a] && !st.prev[a]) || tap(...tapCodes[a]);
      if (pressed[a]) any = true;
    }
    // Stick/WASD driving input should also count as "press any button to join".
    if ((steer !== 0 && pSteer === 0) || (throttle > 0 && pThr === 0) || (brake > 0 && pBrk === 0)) any = true;
    st.held = held;
    this.prevKbSteer[id] = steer;
    this.prevKbThrottle[id] = throttle;
    this.prevKbBrake[id] = brake;
    this.snapshots.set(id, {
      id,
      kind: 'keyboard',
      label,
      shortLabel,
      connected: true,
      steer,
      throttle,
      brake,
      handbrake,
      held,
      pressed,
      anyPressed: any,
    });
  }

  private pollGamepads(): void {
    const pads: (PadRaw | null)[] = [];
    try {
      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      for (let i = 0; i < 4; i++) pads.push((list[i] as unknown as PadRaw) ?? null);
    } catch {
      // Gamepad API unavailable: keyboards still work.
    }
    let count = 0;
    for (let idx = 0; idx < 4; idx++) {
      const pad = pads[idx];
      const id = `pad${idx}`;
      if (!pad || !pad.connected) continue;
      count++;
      let st = this.padStates.get(idx);
      if (!st) {
        st = freshInternal();
        // Avoid a phantom press from a button held before this poll.
        st.prev = { ...st.held };
        this.padStates.set(idx, st);
      }
      st.prev = { ...st.held };
      const b = (i: number) => !!pad.buttons[i]?.pressed;
      const val = (i: number) => pad.buttons[i]?.value ?? 0;
      const axis0 = pad.axes[0] ?? 0;
      const axis1 = pad.axes[1] ?? 0;
      let steer = deadzone(axis0);
      const dpadL = b(14);
      const dpadR = b(15);
      if (steer === 0) steer = (dpadR ? 1 : 0) - (dpadL ? 1 : 0);
      else steer = clamp(steer + (dpadR ? 0.5 : 0) - (dpadL ? 0.5 : 0), -1, 1);
      const throttle = clamp(val(7), 0, 1);
      const brake = clamp(val(6), 0, 1);
      const held: Record<InputAction, boolean> = {
        up: b(12) || axis1 < -0.55,
        down: b(13) || axis1 > 0.55,
        left: b(14) || axis0 < -0.55,
        right: b(15) || axis0 > 0.55,
        confirm: b(0),
        back: b(1),
        start: b(9),
        alt: b(3),
        shoulderL: b(4),
        shoulderR: b(5),
        reset: b(8),
      };
      const prevAny = st.throttle > 0.25 || st.brake > 0.25 || Math.abs(st.steer) > 0.3;
      const pressed = { ...EMPTY_ACTIONS };
      let any = false;
      for (const a of ACTIONS) {
        pressed[a] = held[a] && !st.prev[a];
        if (pressed[a]) any = true;
      }
      if ((throttle > 0.25 && st.throttle <= 0.25) || (brake > 0.25 && st.brake <= 0.25)) any = true;
      void prevAny;
      st.held = held;
      st.steer = steer;
      st.throttle = throttle;
      st.brake = brake;
      st.handbrake = b(0) || b(5);
      this.snapshots.set(id, {
        id,
        kind: 'gamepad',
        label: `Gamepad ${idx + 1}`,
        shortLabel: `PAD ${idx + 1}`,
        connected: true,
        steer,
        throttle,
        brake,
        handbrake: st.handbrake,
        held,
        pressed,
        anyPressed: any,
      });
    }
    this.gamepadCount = count;
  }

  /** All currently connected devices, keyboards first then gamepads. */
  devices(): DeviceSnapshot[] {
    return [...this.snapshots.values()];
  }

  get(id: string): DeviceSnapshot | undefined {
    if (this.snapshots.has(id)) return this.snapshots.get(id);
    // Disconnected gamepad: return a usable disconnected snapshot.
    if (id.startsWith('pad')) {
      const idx = parseInt(id.slice(3), 10) || 0;
      return {
        id,
        kind: 'gamepad',
        label: `Gamepad ${idx + 1}`,
        shortLabel: `PAD ${idx + 1}`,
        connected: false,
        steer: 0,
        throttle: 0,
        brake: 0,
        handbrake: false,
        held: { ...EMPTY_ACTIONS },
        pressed: { ...EMPTY_ACTIONS },
        anyPressed: false,
      };
    }
    return undefined;
  }

  /** Was a specific physical key pressed freshly this frame? */
  keyPressed(code: string): boolean {
    return this.globalJustPressed.has(code);
  }

  /** Call at the end of each frame to clear one-shot key edges. */
  endFrame(): void {
    this.globalJustPressed.clear();
    this.keysJustDown.clear();
  }

  clearPressedEdges(): void {
    for (const snap of this.snapshots.values()) {
      snap.pressed = { ...EMPTY_ACTIONS };
      snap.anyPressed = false;
    }
    this.globalJustPressed.clear();
  }
}
