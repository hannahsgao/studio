import { turnPage as simpleTurn, spreadOffset } from '/sketchbook/turn.js';
export { spreadOffset };

// A sheet of unit width wrapped over a cylinder. The mean angle controls
// the edge and the arc controls the bend. Integrating along the sheet keeps
// the paper the same length, with the inner edge pinned to the stitching.
const vertex = `
  attribute vec2 uv;
  uniform float progress, direction, grip;
  varying vec2 paper;
  varying float slope;
  void main() {
    float lift = sin(progress * 3.14159265);
    float t = clamp(progress + grip * lift * (uv.y - .5) * .14, 0., 1.);
    float arc = max(.001, 2.15 * sin(t * 3.14159265));
    float mean = acos(clamp((1. - 2. * t) * arc / (2. * sin(.5 * arc)), -1., 1.));
    float start = mean - .5 * arc;
    float angle = start + uv.x * arc;
    float x = (sin(angle) - sin(start)) / arc;
    float z = (cos(start) - cos(angle)) / arc;
    float y = (1. - 2. * uv.y) * (1. + z * .065) + z * .024;
    gl_Position = vec4(direction * x, y / 1.12, -z * .9, 1.);
    paper = vec2(.5 + direction * (uv.x - .5), uv.y);
    slope = sin(angle);
  }
`;

const fragment = `
  precision highp float;
  varying vec2 paper;
  varying float slope;
  uniform sampler2D front, back;
  uniform vec4 rectA, rectB;
  uniform float direction;
  void main() {
    vec4 color = gl_FrontFacing
      ? texture2D(front, rectA.xy + paper * rectA.zw)
      : texture2D(back, rectB.xy + vec2(1. - paper.x, paper.y) * rectB.zw);
    if (color.a < .008) discard;
    // Directional light across the ridge and a soft occlusion at the seam.
    float normal = gl_FrontFacing ? direction : -direction;
    float seam = .13 * exp(-abs(paper.x - step(direction, 0.)) * 32.);
    float light = 1. - seam - .19 * slope * slope + .14 * normal * slope;
    gl_FragColor = vec4(color.rgb * color.a * light, color.a);
  }
`;

function createSheet() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  const mesh = [];
  const columns = 44, rows = 12;
  for (let i = 0; i < columns; ++i) for (let j = 0; j < rows; ++j) {
    const x = i / columns, y = j / rows, r = (i + 1) / columns, b = (j + 1) / rows;
    mesh.push(x, y, r, y, r, b, x, y, r, b, x, b);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
  const uv = gl.getAttribLocation(program, 'uv');
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);

  const uniform = name => gl.getUniformLocation(program, name);
  const progress = uniform('progress');
  const direction = uniform('direction');
  const grip = uniform('grip');
  const textures = ['front', 'back'].map((name, i) => {
    gl.uniform1i(uniform(name), i);
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const rect = uniform(i ? 'rectB' : 'rectA');
    return leaf => {
      // Register the image at exactly the same trim as the stationary page.
      const { style } = leaf.querySelector('.photo-surface');
      const w = parseFloat(style.width), h = parseFloat(style.height);
      gl.uniform4f(rect, -parseFloat(style.left) / w, -parseFloat(style.top) / h, 100 / w, 100 / h);
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, leaf.querySelector('img'));
    };
  });

  // WebKit can defer compiling the graphics pipeline to the first draw.
  // Do that while idle, before the first real swipe needs the GPU.
  gl.uniform1f(direction, 1);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 2);
  gl.flush();
  if (gl.getError() !== gl.NO_ERROR) return null;
  return {
    canvas,
    prepare(a, b, dir, grabY, bounds) {
      const scale = Math.min(devicePixelRatio, 2.5, 1440 / bounds.width);
      const width = Math.ceil(bounds.width * scale), height = Math.ceil(bounds.height * scale * 1.12);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.frontFace(dir > 0 ? gl.CW : gl.CCW);
      gl.uniform1f(direction, dir);
      gl.uniform1f(grip, 2 * grabY - 1);
      textures[0](a);
      textures[1](b);
      return !gl.isContextLost();
    },
    draw(t) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(progress, t);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 2);
    }
  };
}

// Share a single small drawing surface across volumes. Keep normal CSS turns
// for covers, reduced motion, and devices without a working GPU context.
let sheet;
function warm() {
  if (sheet !== undefined || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try { sheet = createSheet(); } catch { sheet = null; }
}
if (window.requestIdleCallback) requestIdleCallback(warm);
else setTimeout(warm, 180);

export function turnPage(leaves, from, to, options) {
  const { dir, grabY, reduced } = options;
  const fallback = () => simpleTurn(leaves, from, to, { ...options, curved: false });
  if (reduced || spreadOffset(from) || spreadOffset(to)) return fallback();
  const a = dir > 0 ? from.right : from.left;
  const b = dir > 0 ? to.left : to.right;
  warm();
  try {
    if (!sheet?.prepare(a, b, dir, grabY, leaves.getBoundingClientRect())) return fallback();
  } catch { return fallback(); }

  const layer = document.getElementById('turn-layer');
  const shade = document.createElement('div');
  shade.className = 'shadow-clip';
  const shadow = document.createElement('div');
  shadow.className = 'sheet-shadow';
  shade.append(shadow);
  layer.append(shade, sheet.canvas);
  leaves.append(to.left, to.right);
  a.hidden = b.hidden = true;
  let motion = 0, velocity = 0;
  function draw(t) {
    const height = Math.sin(t * Math.PI);
    shadow.style.opacity = String(.25 * height);
    shadow.style.transform = 'translateX(' + (dir * (.5 - t) * 100 - height * 2) + '%)';
    sheet.draw(t);
  }
  return {
    draw,
    release(speed) { velocity = speed; },
    settle(start, end, _, done) {
      const distance = end - start;
      if (Math.abs(distance) < .002) return done();
      // Match the finger on release and lose speed as the page lands.
      const duration = (115 + 265 * Math.sqrt(Math.abs(distance))) / (1 + Math.min(.48, Math.abs(velocity) * 115));
      const slope = Math.max(0, Math.min(3, velocity * duration / distance));
      const began = performance.now();
      function advance(now) {
        const t = Math.min(1, Math.max(0, (now - began) / duration));
        if (t === 1) return done();
        draw(start + distance * t * (slope * (1 - t) ** 2 + t * (3 - 2 * t)));
        motion = requestAnimationFrame(advance);
      }
      motion = requestAnimationFrame(advance);
    },
    destroy(commit) {
      cancelAnimationFrame(motion);
      layer.replaceChildren();
      a.hidden = b.hidden = false;
      for (const leaf of Object.values(commit ? from : to)) leaf.remove();
    },
  };
}
