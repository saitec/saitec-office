/*
 * 5aitec Office FX: a subtle post-process layer over the 3D office.
 *
 * Reads the scene canvas every frame and redraws it with:
 *   LIGHT  auto | day | golden | night   (grading, window light, monitor glow)
 *   LOOK   clean | watercolor | film     (Kuwahara paint + paper, or grain + halation)
 * The monitor's webpage (a CSS3D iframe behind a transparent hole in the canvas)
 * is left crisp; at night it switches to its dark theme instead.
 *
 * Load this file synchronously BEFORE the bundle: it asks the scene renderer
 * for preserveDrawingBuffer so the canvas can be read after it renders.
 */
(function () {
    'use strict';

    // ---- 1. Let us read the scene canvas (only the alpha:true scene renderer) ----
    var origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, attrs) {
        if ((type === 'webgl' || type === 'webgl2') && attrs && attrs.alpha === true && !this.__fxSrc) {
            attrs = Object.assign({}, attrs, { preserveDrawingBuffer: true });
            this.__fxSrc = true;
        }
        return origGetContext.call(this, type, attrs);
    };

    // ---- 2. State ----
    var LIGHTS = ['auto', 'day', 'golden', 'night'];
    var LOOKS = ['clean', 'watercolor', 'film'];
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem('saitec-fx') || '{}'); } catch (e) {}
    var state = {
        on: saved.on !== false,
        light: LIGHTS.indexOf(saved.light) >= 0 ? saved.light : 'auto',
        look: LOOKS.indexOf(saved.look) >= 0 ? saved.look : 'clean',
    };
    function save() { try { localStorage.setItem('saitec-fx', JSON.stringify(state)); } catch (e) {} }

    // Smoothed weights the shader blends between
    var lightW = [1, 0, 0], lookW = [1, 0, 0];

    function autoLight() {
        var d = new Date(), h = d.getHours() + d.getMinutes() / 60;
        // day 7:30-16, golden 16-19 and 6-7:30, night otherwise (soft edges)
        function band(a, b, s) { return smooth(a - s, a + s, h) * (1 - smooth(b - s, b + s, h)); }
        var day = band(7.5, 16, 0.5), golden = band(16, 19, 0.5) + band(6, 7.5, 0.4);
        var night = Math.max(0, 1 - day - golden);
        var t = day + golden + night;
        return [day / t, golden / t, night / t];
    }
    function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
    function targetLight() {
        if (state.light === 'auto') return autoLight();
        return LIGHTS.slice(1).map(function (l) { return l === state.light ? 1 : 0; });
    }
    function targetLook() { return LOOKS.map(function (l) { return l === state.look ? 1 : 0; }); }
    function nightAmount() { return targetLight()[2]; }

    // ---- 3. Shaders ----
    var VERT = 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.0,1.0); }';
    var FRAG = [
        'precision highp float;',
        'varying vec2 vUv;',
        'uniform sampler2D uTex;',
        'uniform vec2 uRes;',
        'uniform float uTime, uDpr;',
        'uniform vec3 uLight;', // day, golden, night
        'uniform vec3 uLook;',  // clean, watercolor, film
        '',
        'float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }',
        'float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);',
        '  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }',
        'float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+17.1; a*=0.5; } return v; }',
        'float luma(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }',
        '',
        // straight (un-premultiplied) color, alpha in .a
        'vec4 straight(vec2 uv){ vec4 c = texture2D(uTex, uv); return c.a > 0.001 ? vec4(c.rgb/c.a, c.a) : vec4(0.0); }',
        '',
        // 4-sector Kuwahara (the "Susurrus" watercolor trick), radius 3 taps
        'vec3 kuwahara(vec2 uv, vec2 px){',
        '  vec3 m[4]; vec3 s[4]; float n[4];',
        '  for(int k=0;k<4;k++){ m[k]=vec3(0.0); s[k]=vec3(0.0); n[k]=0.0; }',
        '  for(int j=-3;j<=3;j++){ for(int i=-3;i<=3;i++){',
        '    vec4 c = texture2D(uTex, uv + vec2(float(i),float(j))*px);',
        '    if (c.a < 0.5) continue; vec3 col = c.rgb/c.a;',
        '    vec3 cc = col*col;',
        '    if(i<=0 && j<=0){ m[0]+=col; s[0]+=cc; n[0]+=1.0; }',
        '    if(i>=0 && j<=0){ m[1]+=col; s[1]+=cc; n[1]+=1.0; }',
        '    if(i<=0 && j>=0){ m[2]+=col; s[2]+=cc; n[2]+=1.0; }',
        '    if(i>=0 && j>=0){ m[3]+=col; s[3]+=cc; n[3]+=1.0; }',
        '  }}',
        '  vec3 best = straight(uv).rgb; float minV = 1e9;',
        '  for(int k=0;k<4;k++){ if(n[k] < 1.0) continue; vec3 mu = m[k]/n[k]; vec3 v = abs(s[k]/n[k] - mu*mu);',
        '    float vv = v.r+v.g+v.b; if(vv < minV){ minV = vv; best = mu; } }',
        '  return best;',
        '}',
        '',
        'vec3 sat(vec3 c, float s){ return mix(vec3(luma(c)), c, s); }',
        '',
        'void main(){',
        '  vec2 uv = vUv;',
        '  vec2 px = 1.0/uRes;',
        '  vec4 src = straight(uv);',
        '  if (src.a <= 0.001) { gl_FragColor = vec4(0.0); return; }', // monitor hole: leave the iframe untouched
        '  vec3 col = src.rgb;',
        '  float aspect = uRes.x/uRes.y;',
        '',
        // --- LOOK: watercolor ---
        '  if (uLook.y > 0.001) {',
        '    vec2 q = uv*vec2(aspect,1.0);',
        '    vec2 wob = (vec2(fbm(q*5.0), fbm(q*5.0+9.7)) - 0.5) * 2.2*uDpr*px;', // hand-drawn wobble
        '    vec3 w = kuwahara(uv + wob, px*1.35*uDpr);',
        '    float e = 0.0;', // pigment pooling at edges
        '    float l0 = luma(w);',
        '    e += abs(luma(straight(uv+vec2(2.0,0.0)*px*uDpr).rgb) - l0);',
        '    e += abs(luma(straight(uv-vec2(2.0,0.0)*px*uDpr).rgb) - l0);',
        '    e += abs(luma(straight(uv+vec2(0.0,2.0)*px*uDpr).rgb) - l0);',
        '    e += abs(luma(straight(uv-vec2(0.0,2.0)*px*uDpr).rgb) - l0);',
        '    w *= 1.0 - 0.22*smoothstep(0.03, 0.35, e);',
        '    vec2 g = uv*uRes/uDpr;',
        '    float paper = fbm(g/140.0)*0.55 + noise(g/2.6)*0.45;',
        '    w *= mix(0.955, 1.02, paper);',
        '    w *= 1.0 - (1.0-luma(w))*0.10*noise(g/1.8 + 3.0);', // granulation in darker washes
        '    w = mix(w, vec3(1.0,0.985,0.96), 0.045);',          // a touch of paper white
        '    col = mix(col, w, uLook.y);',
        '  }',
        '',
        // --- LOOK: film ---
        '  if (uLook.z > 0.001) {',
        '    vec2 d = (uv-0.5); float r = length(d);',
        '    vec3 f = vec3(straight(uv + d*0.0022*r).r, col.g, straight(uv - d*0.0022*r).b);', // tiny lateral CA
        '    vec3 hal = vec3(0.0);',
        '    for(int k=0;k<8;k++){ float a = float(k)*0.785398; vec2 o = vec2(cos(a),sin(a))*7.0*uDpr*px;',
        '      hal += max(straight(uv+o).rgb - 0.72, 0.0); }',
        '    f += hal/8.0 * vec3(1.0,0.5,0.32) * 0.55;',          // warm halation
        '    float gr = hash(uv*uRes + fract(uTime*7.3)*91.7) - 0.5;',
        '    f += gr * 0.055 * (1.0 - abs(luma(f)-0.5)*1.4);',     // midtone grain
        '    f = sat(f, 0.92);',
        '    col = mix(col, f, uLook.z);',
        '  }',
        '',
        // --- LIGHT ---
        '  float lum = luma(col);',
        // day: clean, slight cool shadows / warm highs
        '  vec3 day = sat(col, 1.04);',
        '  day = mix(day*vec3(0.985,1.0,1.02), day*vec3(1.01,1.0,0.985), smoothstep(0.2,0.8,lum));',
        // golden: warm, window light from the left
        '  float win = pow(clamp(1.0 - distance(uv*vec2(aspect,1.0), vec2(-0.15, 0.95))/(1.35*max(aspect,1.0)), 0.0, 1.0), 1.6);',
        '  vec3 golden = sat(col, 1.1) * vec3(1.07, 0.975, 0.86);',
        '  golden += vec3(1.0, 0.62, 0.32) * win * 0.16;',
        '  golden = mix(golden, golden*vec3(1.0,0.92,0.95), 1.0 - smoothstep(0.1,0.6,lum));',
        // night: blue, low exposure, monitor spill light
        '  vec3 night = sat(col, 0.62) * vec3(0.55, 0.66, 1.0) * 0.27;',
        '  float glow = 0.0;',
        '  float j0 = hash(uv*uRes) * 6.2832, j1 = hash(uv*uRes + 7.13);',
        '  for(int k=0;k<16;k++){ float fk = float(k); float a = fk*2.39996 + j0;',  // golden-angle spiral, jittered per pixel
        '    vec2 dir = vec2(cos(a), sin(a));',
        '    float r = pow((fk + j1)/16.0, 1.6);',
        '    float rr = mix(30.0, 480.0, r);',
        '    glow += (1.0 - texture2D(uTex, uv + dir*rr*uDpr*px).a) * mix(1.6, 0.45, r); }',
        '  glow = clamp(glow/16.0, 0.0, 1.5);',
        '  night += vec3(1.0, 0.84, 0.74) * glow * 0.6 * (0.3 + lum);',
        '  float moon = pow(clamp(1.0 - distance(uv*vec2(aspect,1.0), vec2(aspect+0.1, 1.05))/(1.6*max(aspect,1.0)), 0.0, 1.0), 2.0);',
        '  night += vec3(0.35, 0.45, 0.8) * moon * 0.05;',
        '  col = day*uLight.x + golden*uLight.y + night*uLight.z;',
        '',
        // vignette + a whisper of grain everywhere
        '  vec2 vd = (uv-0.5)*vec2(aspect,1.0);',
        '  float vig = smoothstep(1.05, 0.25, length(vd));',
        '  float vStrength = 0.07*uLight.x + 0.12*uLight.y + 0.28*uLight.z + 0.1*uLook.z;',
        '  col *= mix(1.0 - vStrength, 1.0, vig);',
        '  col += (hash(uv*uRes + fract(uTime*3.1)*37.0) - 0.5) * 0.012;',
        '  col = clamp(col, 0.0, 1.0);',
        '  gl_FragColor = vec4(col*src.a, src.a);',
        '}'
    ].join('\n');

    // ---- 4. Renderer ----
    var src, out, gl, prog, tex, U = {}, last = performance.now();

    function compile(type, code) {
        var s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[fx]', gl.getShaderInfoLog(s)); return null; }
        return s;
    }

    function setup() {
        src = document.querySelector('#webgl canvas');
        if (!src) return false;
        out = document.createElement('canvas');
        out.id = 'fx-canvas';
        out.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;';
        src.parentNode.insertBefore(out, src.nextSibling);
        gl = out.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
        if (!gl) return false;
        var vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
        if (!vs || !fs) return false;
        prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[fx]', gl.getProgramInfoLog(prog)); return false; }
        gl.useProgram(prog);
        var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        ['uTex', 'uRes', 'uTime', 'uDpr', 'uLight', 'uLook'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
        tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        return true;
    }

    function lerpTo(w, t, k) { for (var i = 0; i < 3; i++) w[i] += (t[i] - w[i]) * k; }

    var lastNight = -1, lastPost = 0;
    function frame(now) {
        requestAnimationFrame(frame);
        var dt = Math.min(0.1, (now - last) / 1000); last = now;
        var k = 1 - Math.exp(-dt * 2.6); // ~1s ease between modes
        lerpTo(lightW, targetLight(), k);
        lerpTo(lookW, targetLook(), k);

        // Night theme for the monitor page
        // (re-sent every second so a freshly loaded iframe picks it up)
        var n = nightAmount() > 0.5 && state.on ? 1 : 0;
        if (n !== lastNight || now - lastPost > 1000) {
            var ifr = document.getElementById('computer-screen');
            if (ifr && ifr.contentWindow) {
                ifr.contentWindow.postMessage({ type: '5aitec-theme', theme: n ? 'night' : 'day' }, '*');
                lastNight = n; lastPost = now;
            }
        }

        if (!state.on) { out.style.visibility = 'hidden'; src.style.visibility = 'visible'; return; }
        if (out.width !== src.width || out.height !== src.height) {
            out.width = src.width; out.height = src.height;
        }
        out.style.width = src.style.width; out.style.height = src.style.height;
        out.style.visibility = 'visible'; src.style.visibility = 'hidden';

        gl.viewport(0, 0, out.width, out.height);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { return; }
        gl.uniform1i(U.uTex, 0);
        gl.uniform2f(U.uRes, out.width, out.height);
        gl.uniform1f(U.uTime, now / 1000);
        gl.uniform1f(U.uDpr, out.width / Math.max(1, parseFloat(src.style.width) || out.width));
        gl.uniform3fv(U.uLight, lightW);
        gl.uniform3fv(U.uLook, lookW);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // ---- 5. Toggle panel ----
    var CSS = [
        '#fx-panel{position:fixed;right:20px;bottom:20px;z-index:9999;font-family:ocr-a-std,monospace;font-size:13px;color:#fff;',
        '  user-select:none;opacity:0;transform:translateY(8px);transition:opacity .6s,transform .6s;pointer-events:none}',
        '#fx-panel.show{opacity:1;transform:none;pointer-events:auto}',
        '#fx-panel .fx-toggle{background:#000;padding:6px 10px;cursor:pointer;display:inline-block;float:right}',
        '#fx-panel .fx-body{clear:both;background:#000;padding:10px 12px 8px;margin-bottom:6px;display:none}',
        '#fx-panel.open .fx-body{display:block}',
        '#fx-panel .row{display:flex;align-items:center;gap:6px;margin:0 0 6px}',
        '#fx-panel .lab{width:46px;color:#9a9a9a}',
        '#fx-panel button{font:inherit;color:#fff;background:transparent;border:1px solid #555;padding:3px 7px;cursor:pointer}',
        '#fx-panel button:hover{border-color:#fff}',
        '#fx-panel button.on{background:#fff;color:#000;border-color:#fff}',
        '#fx-panel .hint{color:#777;font-size:11px;margin-top:2px}'
    ].join('');

    function buildPanel() {
        var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
        var p = document.createElement('div'); p.id = 'fx-panel';
        function row(label, key, items) {
            return '<div class="row"><span class="lab">' + label + '</span>' + items.map(function (v) {
                return '<button data-k="' + key + '" data-v="' + v + '">' + v + '</button>';
            }).join('') + '</div>';
        }
        p.innerHTML = '<div class="fx-body">' +
            row('LIGHT', 'light', LIGHTS) + row('LOOK', 'look', LOOKS) +
            row('FX', 'on', ['on', 'off']) +
            '<div class="hint">L light · V look · auto follows your clock</div></div>' +
            '<span class="fx-toggle" id="prevent-click">✦ ATMOSPHERE</span>';
        document.body.appendChild(p);

        // Keep clicks here from moving the camera
        ['mousedown', 'mouseup', 'click', 'pointerdown', 'pointerup', 'wheel'].forEach(function (ev) {
            p.addEventListener(ev, function (e) { e.stopPropagation(); });
        });
        p.addEventListener('mousedown', function (e) {
            var t = e.target;
            if (t.classList.contains('fx-toggle')) { p.classList.toggle('open'); return; }
            if (t.tagName !== 'BUTTON') return;
            var k = t.getAttribute('data-k'), v = t.getAttribute('data-v');
            if (k === 'on') state.on = v === 'on'; else state[k] = v;
            save(); refresh();
        });
        function refresh() {
            p.querySelectorAll('button').forEach(function (b) {
                var k = b.getAttribute('data-k'), v = b.getAttribute('data-v');
                b.classList.toggle('on', k === 'on' ? (state.on === (v === 'on')) : state[k] === v);
            });
        }
        refresh();

        document.addEventListener('keydown', function (e) {
            if (e.target && /input|textarea/i.test(e.target.tagName)) return;
            var key = (e.key || '').toLowerCase();
            if (key === 'l') { state.light = LIGHTS[(LIGHTS.indexOf(state.light) + 1) % LIGHTS.length]; save(); refresh(); }
            if (key === 'v') { state.look = LOOKS[(LOOKS.indexOf(state.look) + 1) % LOOKS.length]; save(); refresh(); }
        });

        // Reveal after the visitor has started the experience
        var shown = false;
        document.addEventListener('mousedown', function () {
            if (shown) return; shown = true;
            setTimeout(function () { p.classList.add('show'); }, 2500);
        });
        window.__fxPanel = { show: function () { p.classList.add('show', 'open'); } };
    }

    // ---- 6. Boot once the scene canvas exists ----
    function start() {
        buildPanel();
        (function wait() {
            if (!document.querySelector('#webgl canvas')) return setTimeout(wait, 100);
            if (setup()) requestAnimationFrame(frame);
            else if (out) out.remove(); // no WebGL / shader error: leave the original scene as is
        })();
    }
    window.__fx = state;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
