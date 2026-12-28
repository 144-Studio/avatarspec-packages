// The page side of render-fallbacks.mjs. It draws exact frames with the 3D demo's own stage and hands back pixels.
// The Node side calls window.fallbacks over the DevTools protocol; opened by hand, this page does nothing.

import { createStage } from '../../../demo/3d/vrm-stage.js';

const canvas = document.getElementById('stage');
let stage, gl, pixels;

async function json(url) {
  const res = await fetch(url, { credentials: 'omit', mode: 'same-origin', redirect: 'error' });
  if (!res.ok) throw new Error(`${url} (${res.status})`);
  return res.json();
}

function base64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// Average k x k blocks of the bottom-up, premultiplied drawing into a top-down image with straight alpha.
function shrink(size) {
  const full = canvas.width, k = full / size;
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < k; j++) {
        let p = ((full - 1 - (y * k + j)) * full + x * k) * 4;
        for (let i = 0; i < k; i++, p += 4) { r += pixels[p]; g += pixels[p + 1]; b += pixels[p + 2]; a += pixels[p + 3]; }
      }
      const alpha = Math.round(a / (k * k));
      if (alpha === 0) continue;
      const o = (y * size + x) * 4;
      out[o] = Math.min(255, Math.round((r * 255) / a));
      out[o + 1] = Math.min(255, Math.round((g * 255) / a));
      out[o + 2] = Math.min(255, Math.round((b * 255) / a));
      out[o + 3] = alpha;
    }
  }
  return out;
}

window.fallbacks = {
  /** Load the package at `base` and the clips at `source`, and frame it. Returns the drawing size and the WebGL renderer's name. */
  async open(base, source, framing) {
    const [manifest, clips] = await Promise.all([json(`${base}avatar.json`), json(source)]);
    stage = await createStage(canvas, { modelUrl: base + manifest.body.model.file, body: manifest.body, clips, ground: null, manual: true, framing });
    gl = canvas.getContext('webgl2'); // the stage's own context
    pixels = new Uint8Array(canvas.width * canvas.height * 4);
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return { size: canvas.width, square: canvas.width === canvas.height, renderer: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) };
  },
  /** Draw the exact frame at each time and return them all, in order, at one size, as base64 RGBA. */
  draw(state, mood, times, size) {
    return times.map((t) => {
      stage.drawAt(state, mood, t);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (gl.isContextLost() || gl.getError()) throw new Error('WebGL failed');
      return base64(shrink(size));
    });
  },
};
