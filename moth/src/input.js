export function makeInput(dispatch, gamepadAction) {
  const edges = [];
  let lastPad = new Set();
  let padReady = false;
  const queue = (type, value, source) => edges.push({ type, value, source });
  const padButtons = { 0: "accept", 1: "back", 9: "pause", 12: "up", 13: "down", 14: "left", 15: "right" };

  function pollGamepad() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(candidate => candidate?.mapping === "standard");
    const current = new Set();
    if (pad) {
      for (const [index, action] of Object.entries(padButtons)) {
        const button = pad.buttons[index];
        if (button?.pressed || button?.value >= .6) current.add(action);
      }
      const [x, y] = pad.axes;
      if (x < -.55) current.add("left");
      if (x > .55) current.add("right");
      if (y < -.55) current.add("up");
      if (y > .55) current.add("down");
    }
    if (document.hasFocus() && padReady) {
      for (const action of current) if (!lastPad.has(action)) gamepadAction(action, true);
      for (const action of lastPad) if (!current.has(action)) gamepadAction(action, false);
    }
    if (document.hasFocus()) padReady = true;
    else padReady = false;
    lastPad = current;
  }

  return {
    queue,
    flush() { return dispatch(edges.splice(0)); },
    pollGamepad,
  };
}
