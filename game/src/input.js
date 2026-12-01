// Keyboard and pointer input. One-shot presses (confirm, pause, tool keys) are
// queued as bit flags and taken once by the loop, so a press between two frames
// is never lost and never counted twice. Space confirms on the title screen and
// ends the day while playing. Pointer clicks are queued with their logical
// (1280x720) coordinates; the mouse position is tracked every move so the
// renderer can draw the tool in the player's hand.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const TOOL_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
const CROP_KEYS = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3 };

export function createInput(canvas, view) {
  let actions = 0;
  let toolKey = -1;
  let cropKey = -1;
  const clicks = [];
  const mouse = { x: -100, y: -100, inside: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code in TOOL_KEYS) {
      toolKey = TOOL_KEYS[event.code];
    } else if (event.code in CROP_KEYS) {
      cropKey = CROP_KEYS[event.code];
    } else return;
    event.preventDefault();
  });

  // A key released while the tab is hidden never sends keyup: nothing held here
  // needs a keyup, so blur only clears the mouse.
  window.addEventListener('blur', () => {
    mouse.inside = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
    clicks.push(point);
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });

  return {
    mouse,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A tool key (1-4) pressed since the last call, or -1. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = -1;
      return taken;
    },
    /** A crop key (Q/W/E/R) pressed since the last call, or -1. */
    takeCropKey() {
      const taken = cropKey;
      cropKey = -1;
      return taken;
    },
    /** Clicks since the last call, oldest first; the queue is drained. */
    takeClicks() {
      if (clicks.length === 0) return clicks;
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
  };
}
