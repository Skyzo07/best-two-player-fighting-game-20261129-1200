// Ember Clash — keyboard input.
// Tracks which keys are held and which were pressed on this frame, so attacks
// and jumps fire once per press instead of repeating while the key is held.
// Digit1, Digit2 and Digit3 are menu keys too: on the title screen they start
// a match against the CPU (rival, rookie or the adaptive champion) instead of
// a two-player match.

export const PLAYER_BINDINGS = [
  {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS',
    punch: 'KeyF', kick: 'KeyG', special: 'KeyH',
  },
  {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown',
    punch: 'KeyK', kick: 'KeyL', special: 'Semicolon',
  },
];

export const MENU_KEYS = new Set(['Enter', 'Space', 'KeyR', 'KeyP', 'KeyM', 'Digit1', 'Digit2', 'Digit3']);

const GAME_CODES = new Set([
  ...Object.values(PLAYER_BINDINGS[0]),
  ...Object.values(PLAYER_BINDINGS[1]),
  ...MENU_KEYS,
]);

export class InputManager {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    // Called once, on the first key press: sounds need a user gesture to start.
    this.onFirstGesture = null;
    window.addEventListener('keydown', (event) => {
      if (GAME_CODES.has(event.code)) event.preventDefault();
      if (!event.repeat) {
        this.pressed.add(event.code);
        if (this.onFirstGesture !== null) {
          const unlock = this.onFirstGesture;
          this.onFirstGesture = null;
          unlock();
        }
      }
      this.down.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });
  }

  isDown(code) {
    return this.down.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // True when any menu key (start, rematch, pause, mute) was pressed this frame.
  anyMenuPressed() {
    for (const code of MENU_KEYS) {
      if (this.pressed.has(code)) return true;
    }
    return false;
  }

  clear() {
    this.down.clear();
    this.pressed.clear();
  }

  // Call at the end of every rendered frame: a press counts for one frame only.
  endFrame() {
    this.pressed.clear();
  }
}
