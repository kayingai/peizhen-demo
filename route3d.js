import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";

(function () {
  "use strict";
  var data = window.PeizhenData;
  if (!data) return;

  var stage = document.getElementById("stage");
  var labelLayer = document.getElementById("stageLabels");
  var fallback = document.getElementById("stageFallback");
  var chips = document.getElementById("originChips");
  var stepsEl = document.getElementById("routeSteps");
  var fromEl = document.getElementById("routeFrom");
  var noteEl = document.getElementById("routeNote");
  var hospEl = document.getElementById("routeHospital");
  var btnPlay = document.getElementById("btnPlay");
  var btnReset = document.getElementById("btnReset");
  var btnSpin = document.getElementById("btnSpin");
  var indexEl = document.getElementById("routeIndex");

  var current = { key: null, ri: 0 };
  // default: a hospital that has sourced station routes
  var withRoutes = data.all.filter(function (x) { return x.h.routes && x.h.routes.length; });
  var preferred = withRoutes.filter(function (x) { return x.h.name === "江苏省人民医院"; })[0] || withRoutes[0] || data.all[0];
  current.key = preferred.key;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function routeOptions(x) {
    var h = x.h;
    if (h.routes && h.routes.length) return h.routes.map(function (r) { return { from: r.from, steps: r.steps, sourced: true }; });
    if (h.local) return [{ from: "附近地铁或公交", steps: ["附近地铁或公交站", h.name], sourced: false }];
    return [{ from: "医院位置", steps: [h.address, h.name], sourced: false, addressOnly: true }];
  }

  indexEl.innerHTML = withRoutes.map(function (x) {
    return '<button type="button" data-key="' + x.key + '"' + (x.key === current.key ? ' class="active"' : "") + '><b>' + esc(x.h.name) + "</b><small>" + esc(x.c.province === x.c.capital ? x.c.province : x.c.capital) + " · " + x.h.routes.length + " 条出发路线</small></button>";
  }).join("");
  indexEl.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    selectHospital(b.dataset.key);
    data.select(b.dataset.key);
    document.getElementById("routes").scrollIntoView({ behavior: "smooth" });
  });

  function markIndex() {
    Array.prototype.forEach.call(indexEl.querySelectorAll("button"), function (b) {
      b.classList.toggle("active", b.dataset.key === current.key);
    });
  }
  function selectHospital(key) {
    current.key = key;
    current.ri = 0;
    renderPanel();
  }

  document.addEventListener("hospitalchange", function (e) { selectHospital(e.detail.key); });
  document.addEventListener("routeselect", function (e) { selectHospital(e.detail.key); });

  chips.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    current.ri = Number(b.dataset.ri);
    renderPanel();
  });

  // ---------- three.js ----------
  var renderer, scene, camera, controls;
  var routeGroup = null;
  var labels = [];
  var traveler = null;
  var curve = null;
  var play = { on: false, t: 0 };
  var spin = false;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clock = new THREE.Clock();
  var home = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  var webglOK = true;

  function initGL() {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (err) {
      webglOK = false;
      fallback.hidden = false;
      document.getElementById("stageHint").hidden = true;
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    stage.insertBefore(renderer.domElement, stage.firstChild);

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0f2f2a, 160, 420);

    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 12;
    controls.maxDistance = 400;
    controls.enablePan = false;

    scene.add(new THREE.HemisphereLight(0xdff5ee, 0x1a3a33, 0.9));
    var sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(18, 30, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -50; sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 50; sun.shadow.camera.bottom = -50;
    sun.shadow.camera.far = 120;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    var fill = new THREE.DirectionalLight(0x7fd1c0, 0.5);
    fill.position.set(-20, 12, -16);
    scene.add(fill);

    buildCity();
    resize();
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
    renderer.setAnimationLoop(tick);
  }

  var cityGroup = new THREE.Group();
  function buildCity() {
    scene.add(cityGroup);
    // base slab
    var slab = new THREE.Mesh(
      new THREE.BoxGeometry(96, 1.2, 64),
      new THREE.MeshStandardMaterial({ color: 0x1b4740, roughness: 0.95 })
    );
    slab.position.y = -0.6;
    slab.receiveShadow = true;
    cityGroup.add(slab);

    // ground surface
    var ground = new THREE.Mesh(
      new THREE.PlaneGeometry(96, 64),
      new THREE.MeshStandardMaterial({ color: 0x21524a, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.01;
    ground.receiveShadow = true;
    cityGroup.add(ground);

    // street grid
    var roadMat = new THREE.MeshStandardMaterial({ color: 0x2c6259, roughness: 1 });
    for (var x = -42; x <= 42; x += 12) {
      var r = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 64), roadMat);
      r.rotation.x = -Math.PI / 2; r.position.set(x, 0.02, 0);
      cityGroup.add(r);
    }
    for (var z = -24; z <= 24; z += 12) {
      var r2 = new THREE.Mesh(new THREE.PlaneGeometry(96, 1.6), roadMat);
      r2.rotation.x = -Math.PI / 2; r2.position.set(0, 0.02, z);
      cityGroup.add(r2);
    }

    // blocks: deterministic pseudo-random buildings
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var palette = [0x2f6b60, 0x356f64, 0x3b7a6d, 0x2a5f56, 0x447f72];
    for (var bx = -42; bx < 42; bx += 12) {
      for (var bz = -24; bz < 24; bz += 12) {
        var n = 1 + Math.floor(rnd() * 3);
        for (var k = 0; k < n; k++) {
          var w = 2.2 + rnd() * 3.2;
          var d = 2.2 + rnd() * 3.2;
          var h = 1.5 + rnd() * rnd() * 9;
          var m = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            new THREE.MeshStandardMaterial({ color: palette[Math.floor(rnd() * palette.length)], roughness: 0.8 })
          );
          var px = bx + 2.5 + rnd() * 7;
          var pz = bz + 2.5 + rnd() * 7;
          // keep a corridor clear along the route band (z around 0..6) — buildings stay, route floats above
          m.position.set(px, h / 2, pz);
          m.castShadow = true;
          m.receiveShadow = true;
          cityGroup.add(m);
          // roof cap
          if (h > 5) {
            var cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.5, d * 0.5), new THREE.MeshStandardMaterial({ color: 0x5a9587, roughness: 0.7 }));
            cap.position.set(px, h + 0.25, pz);
            cityGroup.add(cap);
          }
        }
      }
    }

    // trees
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4632 });
    var leafMat = new THREE.MeshStandardMaterial({ color: 0x3f8a6a, roughness: 0.9 });
    for (var t = 0; t < 40; t++) {
      var tx = -46 + rnd() * 92, tz = -30 + rnd() * 60;
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6), trunkMat);
      trunk.position.set(tx, 0.4, tz);
      var leaf = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 7), leafMat);
      leaf.position.set(tx, 1.6, tz);
      leaf.castShadow = true;
      cityGroup.add(trunk, leaf);
    }
  }

  function disposeGroup(g) {
    g.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(function (m) { m.dispose(); });
        else o.material.dispose();
      }
    });
  }

  function makeCross() {
    var g = new THREE.Group();
    var mat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.4 });
    var a = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.3), mat);
    var b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 0.3), mat);
    g.add(a, b);
    return g;
  }

  function buildRoute(steps, hospitalName) {
    if (!webglOK) return;
    if (routeGroup) { scene.remove(routeGroup); disposeGroup(routeGroup); }
    labelLayer.innerHTML = "";
    labels = [];
    routeGroup = new THREE.Group();
    scene.add(routeGroup);

    var n = steps.length;
    var span = Math.min(60, 22 + n * 6);
    var pts = [];
    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0 : i / (n - 1);
      var x = -span / 2 + span * t;
      var z = Math.sin(t * Math.PI * 1.6 + 0.4) * 7;
      pts.push(new THREE.Vector3(x, 0, z));
    }
    // smooth ground curve for the road
    var groundPts = pts.map(function (p) { return new THREE.Vector3(p.x, 0.08, p.z); });
    var groundCurve = new THREE.CatmullRomCurve3(groundPts, false, "centripetal", 0.5);

    // elevated route curve
    var airPts = pts.map(function (p, i) {
      var tt = n === 1 ? 0 : i / (n - 1);
      return new THREE.Vector3(p.x, 3.2 + Math.sin(tt * Math.PI) * 1.6, p.z);
    });
    curve = new THREE.CatmullRomCurve3(airPts, false, "centripetal", 0.5);

    // road ribbon on ground
    var roadGeo = new THREE.TubeGeometry(groundCurve, 120, 1.1, 8, false);
    var road = new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({ color: 0x3d7d70, roughness: 0.9 }));
    road.scale.y = 0.08;
    road.receiveShadow = true;
    routeGroup.add(road);

    // glowing route tube
    var tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 160, 0.22, 12, false),
      new THREE.MeshStandardMaterial({ color: 0xf2c46b, emissive: 0xc98f2a, emissiveIntensity: 0.55, roughness: 0.35 })
    );
    tube.castShadow = true;
    routeGroup.add(tube);

    // direction markers along the tube
    var arrowMat = new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xf2c46b, emissiveIntensity: 0.4 });
    var samples = Math.max(3, n * 2);
    for (var s = 1; s < samples; s++) {
      var u = s / samples;
      var p = curve.getPointAt(u);
      var tan = curve.getTangentAt(u);
      var cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 10), arrowMat);
      cone.position.copy(p);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.clone().normalize());
      routeGroup.add(cone);
    }

    // stations
    for (var j = 0; j < n; j++) {
      var gp = pts[j];
      var ap = airPts[j];
      var first = j === 0, last = j === n - 1;

      // pillar from ground to route
      var pillarH = ap.y;
      var pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, pillarH, 8),
        new THREE.MeshStandardMaterial({ color: 0xbfe3d9, transparent: true, opacity: 0.55 })
      );
      pillar.position.set(gp.x, pillarH / 2, gp.z);
      routeGroup.add(pillar);

      if (last) {
        // hospital building
        var base = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 5), new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.8 }));
        base.position.set(gp.x, 0.25, gp.z);
        base.receiveShadow = true;
        var body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.2, 3.6), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6 }));
        body.position.set(gp.x, 3.6, gp.z);
        body.castShadow = true;
        var wingL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 3.2), new THREE.MeshStandardMaterial({ color: 0xe3ded2, roughness: 0.6 }));
        wingL.position.set(gp.x - 3.2, 2.3, gp.z + 0.2);
        wingL.castShadow = true;
        var roof = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.35, 3.9), new THREE.MeshStandardMaterial({ color: 0x0f6e62, roughness: 0.5 }));
        roof.position.set(gp.x, 6.85, gp.z);
        // windows
        var winMat = new THREE.MeshStandardMaterial({ color: 0x8fd3c3, emissive: 0x3f8f80, emissiveIntensity: 0.35, roughness: 0.3 });
        for (var wy = 0; wy < 3; wy++) {
          for (var wx = 0; wx < 4; wx++) {
            var win = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.06), winMat);
            win.position.set(gp.x - 1.5 + wx * 1.0, 1.6 + wy * 1.6, gp.z + 1.82);
            routeGroup.add(win);
          }
        }
        var door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f6e62 }));
        door.position.set(gp.x, 1.2, gp.z + 1.83);
        var cross = makeCross();
        cross.position.set(gp.x, 5.6, gp.z + 1.85);
        routeGroup.add(base, body, wingL, roof, door, cross);
        // node on route above hospital
        var node = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8fd3c3, emissiveIntensity: 0.3 }));
        node.position.copy(ap);
        routeGroup.add(node);
        addLabel(hospitalName || steps[j], new THREE.Vector3(gp.x, 7.6, gp.z), "end", "终");
      } else {
        // station pad
        var pad = new THREE.Mesh(
          new THREE.CylinderGeometry(first ? 1.7 : 1.3, first ? 1.9 : 1.5, 0.35, 28),
          new THREE.MeshStandardMaterial({ color: first ? 0xf2c46b : 0xdfeee9, roughness: 0.6 })
        );
        pad.position.set(gp.x, 0.18, gp.z);
        pad.receiveShadow = true;
        pad.castShadow = true;
        routeGroup.add(pad);

        if (first) {
          var ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.1, 8, 40), new THREE.MeshStandardMaterial({ color: 0xf2c46b, emissive: 0xc98f2a, emissiveIntensity: 0.5 }));
          ring.rotation.x = Math.PI / 2;
          ring.position.set(gp.x, 0.12, gp.z);
          routeGroup.add(ring);
        }
        var ball = new THREE.Mesh(
          new THREE.SphereGeometry(first ? 0.6 : 0.45, 20, 16),
          new THREE.MeshStandardMaterial({ color: first ? 0xf2c46b : 0xffffff, emissive: first ? 0xc98f2a : 0x000000, emissiveIntensity: 0.4, roughness: 0.35 })
        );
        ball.position.copy(ap);
        ball.castShadow = true;
        routeGroup.add(ball);
        addLabel(steps[j], new THREE.Vector3(ap.x, ap.y + 0.9, ap.z), first ? "start" : "", first ? "起" : String(j + 1));
      }
    }

    // traveler
    traveler = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xff7a59, emissive: 0xff5a36, emissiveIntensity: 0.8 })
    );
    traveler.position.copy(curve.getPointAt(0));
    traveler.visible = false;
    routeGroup.add(traveler);
    play.on = false; play.t = 0;
    btnPlay.textContent = "播放行进";

    // camera framing
    var box = new THREE.Box3().setFromPoints(pts);
    var center = box.getCenter(new THREE.Vector3());
    var size = Math.max(span, 24);
    home.target.set(center.x + 1, 2.5, center.z);
    home.pos.set(center.x + size * 0.18, size * 0.62, center.z + size * 0.95);
    resetView();
  }

  function addLabel(text, pos, cls, num) {
    var el = document.createElement("div");
    el.className = "lbl" + (cls ? " " + cls : "");
    labelLayer.appendChild(el);
    labels.push({ el: el, pos: pos, text: text, cls: cls, num: num, compact: null });
  }
  var legendEl = document.getElementById("stageLegend");
  function setLabelMode(l, compact) {
    if (l.compact === compact) return;
    l.compact = compact;
    l.el.className = "lbl" + (l.cls ? " " + l.cls : "") + (compact ? " pin" : "");
    l.el.innerHTML = compact
      ? '<span class="n">' + esc(l.num) + "</span>"
      : (l.num && l.cls !== "end" ? '<span class="n">' + esc(l.num) + "</span>" : "") + esc(l.text);
  }
  function renderLegend(compact) {
    if (!legendEl) return;
    legendEl.classList.toggle("show", compact);
    if (!compact) return;
    var html = labels.map(function (l) {
      return '<span class="' + (l.cls === "start" ? "lg-start" : l.cls === "end" ? "lg-end" : "") + '"><i>' + esc(l.num) + "</i>" + esc(l.text) + "</span>";
    }).join("");
    if (legendEl.innerHTML !== html) legendEl.innerHTML = html;
  }

  function resetView() {
    if (!webglOK) return;
    // pull back on narrow (portrait) screens so the whole route stays in frame
    var aspect = camera.aspect || 1;
    // horizontal field of view shrinks on portrait screens; scale distance so the route width still fits
    var k = aspect < 1.6 ? Math.min(3.2, 1.75 / aspect) : 1;
    camera.position.copy(home.target).add(home.pos.clone().sub(home.target).multiplyScalar(k));
    controls.target.copy(home.target);
    controls.update();
  }

  function resize() {
    if (!webglOK) return;
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    var prev = camera.aspect;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (Math.abs(prev - camera.aspect) > 0.01 && routeGroup) resetView();
  }

  var tmp = new THREE.Vector3();
  function overlaps(a, b, pad) {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + pad;
  }
  function placeLabels() {
    var w = stage.clientWidth, h = stage.clientHeight;
    var compact = w < 620;
    renderLegend(compact);
    var reserveBottom = compact && legendEl ? legendEl.offsetHeight + 22 : 8;
    var items = [];
    labels.forEach(function (l) {
      setLabelMode(l, compact);
      tmp.copy(l.pos).project(camera);
      if (tmp.z >= 1) { l.el.style.display = "none"; return; }
      l.el.style.display = "";
      items.push({ l: l, ax: (tmp.x * 0.5 + 0.5) * w, ay: (-tmp.y * 0.5 + 0.5) * h, w: l.el.offsetWidth, h: l.el.offsetHeight });
    });
    var placed = [];
    function clampX(x, lw) { return Math.max(lw / 2 + 6, Math.min(w - lw / 2 - 6, x)); }
    if (compact) {
      items.forEach(function (it) {
        var cx = clampX(it.ax, it.w), cy = it.ay;
        var tries = [[0, 0], [0, -30], [0, 30], [-30, 0], [30, 0], [0, -60], [-30, -30], [30, -30]];
        for (var t = 0; t < tries.length; t++) {
          var c = { x: clampX(it.ax + tries[t][0], it.w), y: it.ay + tries[t][1], w: it.w, h: it.h };
          var hit = placed.some(function (p) { return overlaps(p, c, 3); });
          if (!hit || t === tries.length - 1) { cx = c.x; cy = c.y; break; }
        }
        placed.push({ x: cx, y: cy, w: it.w, h: it.h });
        it.l.el.style.transform = "translate(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px) translate(-50%,-50%)";
      });
      return;
    }
    items.forEach(function (it) {
      var lw = it.w, lh = it.h;
      var cands = [
        [0, -12], [0, -12 - (lh + 8)], [0, -12 - 2 * (lh + 8)],
        [lw * 0.55 + 14, -12], [-(lw * 0.55 + 14), -12],
        [0, lh + 26], [lw * 0.55 + 14, -12 - (lh + 8)], [-(lw * 0.55 + 14), -12 - (lh + 8)],
        [0, -12 - 3 * (lh + 8)]
      ];
      var best = null;
      for (var t = 0; t < cands.length; t++) {
        var cx = clampX(it.ax + cands[t][0], lw);
        var cy = it.ay + cands[t][1];
        var rect = { x: cx, y: cy - lh / 2, w: lw, h: lh };
        if (rect.y - lh / 2 < 6) continue;
        if (cy > h - reserveBottom) continue;
        var hit = placed.some(function (p) { return overlaps(p, rect, 5); });
        if (!hit) { best = rect; break; }
      }
      if (!best) best = { x: clampX(it.ax, lw), y: it.ay - 12 - lh / 2, w: lw, h: lh };
      placed.push(best);
      it.l.el.style.transform = "translate(" + best.x.toFixed(1) + "px," + (best.y + lh / 2).toFixed(1) + "px) translate(-50%,-100%)";
    });
  }

  function tick() {
    var dt = clock.getDelta();
    if (spin && !reduceMotion) controls.autoRotate = true; else controls.autoRotate = false;
    controls.autoRotateSpeed = 0.8;
    controls.update();
    if (play.on && curve && traveler) {
      play.t += dt / 7;
      if (play.t >= 1) { play.t = 1; play.on = false; btnPlay.textContent = "重新播放"; }
      traveler.position.copy(curve.getPointAt(Math.min(play.t, 1)));
      traveler.position.y += 0.55;
    }
    renderer.render(scene, camera);
    placeLabels();
  }

  btnPlay.addEventListener("click", function () {
    if (!webglOK || !traveler) return;
    play.t = 0;
    play.on = true;
    traveler.visible = true;
    btnPlay.textContent = "行进中…";
  });
  btnReset.addEventListener("click", resetView);
  btnSpin.addEventListener("click", function () {
    spin = !spin;
    btnSpin.setAttribute("aria-pressed", spin ? "true" : "false");
  });

  // ---------- panel ----------
  function renderPanel() {
    var x = data.get(current.key);
    var opts = routeOptions(x);
    if (current.ri >= opts.length) current.ri = 0;
    var r = opts[current.ri];
    hospEl.textContent = x.h.name;
    chips.innerHTML = opts.map(function (o, i) {
      return '<button type="button" class="chip' + (i === current.ri ? " active" : "") + '" data-ri="' + i + '" aria-pressed="' + (i === current.ri) + '">' + esc(o.from) + "</button>";
    }).join("");
    fromEl.textContent = r.from + " → " + x.h.name;
    stepsEl.innerHTML = r.steps.map(function (s, i) {
      var tag = i === 0 ? "<small>出发</small>" : i === r.steps.length - 1 ? "<small>到达</small>" : "";
      return "<li>" + esc(s) + tag + "</li>";
    }).join("");
    var src = (x.h.links || []).map(function (l) { return '<a href="' + esc(l.href) + '" target="_blank" rel="noopener noreferrer">' + esc(l.label) + "</a>"; }).join("、");
    var note;
    if (r.sourced) {
      note = "此路线依据公开交通信息绘制，为示意，不是实时导航，也不代表实际道路走向和距离。";
    } else if (r.addressOnly) {
      note = "这家医院暂未收录可靠的市内交通和站点到院路线，这里只标出医院位置。";
    } else {
      note = "这家医院暂未收录有公开来源的机场、高铁站或火车站到院路线，这里展示附近地铁或公交到医院的示意。";
    }
    noteEl.innerHTML = note + (src ? " 来源：" + src : "");
    markIndex();
    buildRoute(r.steps, x.h.name);
  }

  initGL();
  renderPanel();
})();
