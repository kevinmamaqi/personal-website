import { initial, render } from "./bloom/contours.js";

const time = document.querySelector("[data-barcelona]");
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid",
});
function tick() {
  time.textContent = clock.format(new Date());
  setTimeout(tick, 60000 - Date.now() % 60000);
}
tick();

function sculpture(figure, data) {
  const count = new Uint32Array(data, 0, 1)[0];
  const vertices = new Int16Array(data, 4, count * 4);
  const indices = new Uint16Array(data, 4 + count * 8);
  const canvas = figure.querySelector("canvas");
  const reset = figure.querySelector("button");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const view = { ...initial };
  const preview = {};
  let drag = null;
  let frame = 0;
  function paint() {
    frame = 0;
    // Use a lighter pass while dragging. Nothing runs between interactions.
    const size = drag ? 512 : 1024;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    // Reuse the preview buffers during continuous pointer movement.
    const buffers = drag ? preview : {};
    const mask = render(vertices, indices, size, view, buffers);
    const pixels = buffers.pixels ??= ctx.createImageData(size, size);
    for (let i = 0; i < mask.length; i++) pixels.data[i*4+3] = mask[i];
    ctx.putImageData(pixels, 0, 0);
    figure.dataset.moved = "true";
    const degrees = Math.round((initial.turn - view.turn) * 180 / Math.PI);
    const angle = (degrees % 360 + 360) % 360;
    canvas.setAttribute("aria-valuenow", String(angle));
    canvas.setAttribute("aria-valuetext", `${angle}° rotation, ${Math.round(view.tilt * 180 / Math.PI)}° tilt`);
  }
  function rotate(turn, tilt) {
    view.turn = turn;
    view.tilt = Math.min(Math.PI, Math.max(-Math.PI, tilt));
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function restore() {
    cancelAnimationFrame(frame);
    frame = 0;
    drag = null;
    Object.assign(view, initial);
    delete figure.dataset.moved;
    canvas.setAttribute("aria-valuenow", "0");
    canvas.removeAttribute("aria-valuetext");
    canvas.focus({ preventScroll: true });
  }
  canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId, ...view };
  });
  canvas.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.id) return;
    const speed = 5 / canvas.clientWidth;
    rotate(drag.turn - (event.clientX - drag.x) * speed, drag.tilt - (event.clientY - drag.y) * speed);
  });
  canvas.addEventListener("lostpointercapture", event => {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    if (frame || figure.dataset.moved) rotate(view.turn, view.tilt);
  });
  canvas.addEventListener("keydown", event => {
    const step = Math.PI / 12;
    switch (event.key) {
      case "ArrowLeft": rotate(view.turn + step, view.tilt); break;
      case "ArrowRight": rotate(view.turn - step, view.tilt); break;
      case "ArrowUp": rotate(view.turn, view.tilt + step); break;
      case "ArrowDown": rotate(view.turn, view.tilt - step); break;
      case "Home": case "Escape": restore(); break;
      default: return;
    }
    event.preventDefault();
  });
  reset.addEventListener("click", restore);
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "slider");
  canvas.setAttribute("aria-valuemin", "0");
  canvas.setAttribute("aria-valuemax", "359");
  canvas.setAttribute("aria-valuenow", "0");
  figure.dataset.ready = "true";
}

fetch("/bloom/shell.bin", { priority: "low" })
  .then(response => {
    if (!response.ok) throw new Error("Missing geometry");
    return response.arrayBuffer();
  })
  .then(data => sculpture(document.querySelector(".bloom"), data))
  .catch(() => { /* Keep the pre-rendered illustration and project link. */ });
