// Faster first start on the web.
// Godot 4.7 puts the code for "area lights" into every 3D shader. This room has no area
// lights, but on Windows + Chrome (ANGLE/Direct3D) that unused code made each shader take
// ~1.1 s to compile, freezing the page for 20-30 s. Defining DISABLE_LIGHT_AREA (a switch the
// engine's own shader already has) drops it: ~0.24 s per shader, same picture.
// The base pass also skips unshadowed spot lights: the room's only spot light (desk lamp)
// casts shadows, and the Compatibility renderer draws shadowed lights in a separate pass.
// Frame comparison original vs. this: mean difference 1-2/255 (animation noise).
// ?sf=0 turns this off, ?sf=1 removes area lights only (for A/B comparison). window.__sf holds compile statistics.
(function () {
  var mode = new URLSearchParams(location.search).get('sf');
  var st = window.__sf = { mode: mode === null ? '2' : mode, programs: 0, waitMs: 0, slow: 0 };
  if (st.mode === '0') return;
  var orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    var gl = orig.call(this, type, attrs);
    if (!gl || gl.__sf || String(type).indexOf('webgl') < 0) return gl;
    gl.__sf = true;
    var src = gl.shaderSource.bind(gl);
    gl.shaderSource = function (sh, text) {
      if (text.indexOf('DISABLE_LIGHT_AREA') >= 0) {
        var defs = '#define DISABLE_LIGHT_AREA\n';
        if (st.mode === '2' && text.indexOf('#define BASE_PASS') >= 0) defs += '#define DISABLE_LIGHT_SPOT\n';
        text = text.replace(/^(#version[^\n]*\n)/, '$1' + defs);
      }
      return src(sh, text);
    };
    var gpp = gl.getProgramParameter.bind(gl);
    gl.getProgramParameter = function (p, n) {
      var t = performance.now(), r = gpp(p, n), d = performance.now() - t;
      if (n === gl.LINK_STATUS) { st.programs++; st.waitMs += d; if (d > 100) st.slow++; }
      return r;
    };
    return gl;
  };
})();
