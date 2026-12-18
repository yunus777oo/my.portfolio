// Faster start and smoother frames on the web (Chrome/ANGLE).
// Godot 4.7 puts the code for "area lights" into every 3D shader. This room has no area
// lights, but on Windows + Chrome (ANGLE/Direct3D) that unused code made each shader take
// ~1.1 s to compile, freezing the page for 20-30 s. Defining DISABLE_LIGHT_AREA (a switch the
// engine's own shader already has) drops it: ~0.24 s per shader, same picture.
// The base pass also skips unshadowed spot lights: the room's only spot light (desk lamp)
// casts shadows, and the Compatibility renderer draws shadowed lights in a separate pass.
// Frame comparison original vs. this: mean difference 1-2/255 (animation noise).
// Instancing twins of the 3D shaders (MultiMesh/particles only; the room has none) get a stub.
// ?sf=0 turns this off, ?sf=1 removes area lights only (for A/B comparison). window.__sf holds compile statistics.
(function () {
  var q = new URLSearchParams(location.search);
  var mode = q.get('sf');
  var cold = q.has('cold') ? '#define SF_COLD_' + Date.now() + '\n' : '';   // test: bypass the browser's shader cache
  var diag = q.has('sfdiag');
  var st = window.__sf = { mode: mode === null ? '2' : mode, programs: 0, waitMs: 0, slow: 0, stubbed: 0 };
  if (st.mode === '0') return;
  var orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    var gl = orig.call(this, type, attrs);
    if (!gl || gl.__sf || String(type).indexOf('webgl') < 0) return gl;
    gl.__sf = true;
    var src = gl.shaderSource.bind(gl);
    gl.shaderSource = function (sh, text) {
      if (cold) text = text.replace(/^(#version[^\n]*\n)/, '$1' + cold);
      if (text.indexOf('DISABLE_LIGHT_AREA') >= 0 && /^#define USE_INSTANCING[ \t]*$/m.test(text)) {
        // Godot compiles the MultiMesh/particle ("instancing") twin of every 3D shader too.
        // This room has neither, so the twin is never drawn: give it a stub that compiles at once.
        st.stubbed++;
        var frag = gl.getShaderParameter(sh, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER;
        return src(sh, frag
          ? '#version 300 es\nprecision mediump float;\nout vec4 sf_c;\nvoid main() { sf_c = vec4(0.0); }\n'
          : '#version 300 es\nvoid main() { gl_Position = vec4(0.0); }\n');
      }
      if (text.indexOf('DISABLE_LIGHT_AREA') >= 0) {
        var defs = '#define DISABLE_LIGHT_AREA\n';
        if (st.mode === '2' && text.indexOf('#define BASE_PASS') >= 0) defs += '#define DISABLE_LIGHT_SPOT\n';
        text = text.replace(/^(#version[^\n]*\n)/, '$1' + defs);
      }
      return src(sh, text);
    };
    // Each frame Emscripten copies its offscreen buffer to the canvas and first asks WebGL for
    // SCISSOR_TEST and DRAW_FRAMEBUFFER_BINDING. In Chrome such a query waits until the GPU
    // process has run every command of the frame (~9 ms/frame here), so the CPU and GPU work
    // one after the other instead of side by side. Track those two states here and answer
    // from memory: same values, no waiting.
    var scissor = false, drawFb = null;
    var en = gl.enable.bind(gl), dis = gl.disable.bind(gl), bfb = gl.bindFramebuffer.bind(gl);
    var dfb = gl.deleteFramebuffer.bind(gl), gp = gl.getParameter.bind(gl);
    gl.enable = function (cap) { if (cap === 3089) scissor = true; return en(cap); };
    gl.disable = function (cap) { if (cap === 3089) scissor = false; return dis(cap); };
    gl.bindFramebuffer = function (target, fb) { if (target === 36160 || target === 36009) drawFb = fb; return bfb(target, fb); };
    gl.deleteFramebuffer = function (fb) { if (fb && fb === drawFb) drawFb = null; return dfb(fb); };
    gl.getParameter = function (p) {
      if (p === 3089) return scissor;
      if (p === 36006) return drawFb;
      return gp(p);
    };
    var srcOf = new WeakMap(), progOf = new WeakMap();
    if (diag) {
      st.list = [];
      var at = gl.attachShader.bind(gl);
      gl.attachShader = function (p, sh) { var a = progOf.get(p) || []; a.push(srcOf.get(sh) || ''); progOf.set(p, a); return at(p, sh); };
      var src2 = gl.shaderSource;
      gl.shaderSource = function (sh, text) { srcOf.set(sh, text); return src2(sh, text); };
    }
    var gpp = gl.getProgramParameter.bind(gl);
    gl.getProgramParameter = function (p, n) {
      var t = performance.now(), r = gpp(p, n), d = performance.now() - t;
      if (n === gl.LINK_STATUS) {
        st.programs++; st.waitMs += d; if (d > 100) st.slow++;
        if (diag) {
          var all = (progOf.get(p) || []).join('\n');
          var head = all.slice(0, 4000).match(/#define [A-Z_]+/g) || [];
          var flags = (all.match(/^#define [A-Z_0-9]+[ \t]*$/mg) || []).map(function (x) { return x.slice(8).trim(); });
          var uniq = flags.filter(function (x, i) { return flags.indexOf(x) === i; }).sort().join(' ');
          st.list.push({ ms: Math.round(d), t: performance.now() | 0, defs: head.slice(0, 14).join(' ').replace(/#define /g, ''), flags: uniq, len: all.length });
          if (d > 60 && (st.srcs = st.srcs || []).length < 4 && /BASE_PASS/.test(uniq) && !/USE_INSTANCING/.test(uniq)) st.srcs.push(progOf.get(p));
        }
      }
      return r;
    };
    return gl;
  };
})();
