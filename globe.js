// 3D globe with shipping routes from Surat to cities abroad. Falls back to the CSS background if WebGL is unavailable.
import * as THREE from "three";

const canvas = document.getElementById("globe");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const R = 3;
const SURAT = [21.17, 72.83];
const CITIES = [
  [51.51, -0.13],   // London
  [40.71, -74.0],   // New York
  [43.65, -79.38],  // Toronto
  [25.2, 55.27],    // Dubai
  [-33.87, 151.21], // Sydney
  [1.35, 103.82],   // Singapore
  [-1.29, 36.82],   // Nairobi
];

function toVec(lat, lon, r = R) {
  const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}

function arcPoints(a, b, n = 90) {
  const va = toVec(...a).normalize(), vb = toVec(...b).normalize();
  const ang = va.angleTo(vb), pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const v = new THREE.Vector3().copy(va).multiplyScalar(Math.sin((1 - t) * ang))
      .add(new THREE.Vector3().copy(vb).multiplyScalar(Math.sin(t * ang))).divideScalar(Math.sin(ang));
    const lift = 1 + Math.sin(Math.PI * t) * (0.12 + ang * 0.12);
    pts.push(v.multiplyScalar(R * lift));
  }
  return pts;
}

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(0, 0, 14);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d2c4, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-5, 6, 8); scene.add(key);

  const world = new THREE.Group();
  const globe = new THREE.Group();
  world.add(globe);

  // solid core
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 64, 64),
    new THREE.MeshPhysicalMaterial({ color: 0xeef3f2, roughness: 0.6, clearcoat: 0.4, transparent: true, opacity: 0.92 })));

  // dotted surface (fibonacci sphere)
  const N = 2200, dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i;
    dp[i * 3] = Math.cos(th) * r * R; dp[i * 3 + 1] = y * R; dp[i * 3 + 2] = Math.sin(th) * r * R;
  }
  const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  globe.add(new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0x1d5c63, size: 0.045, transparent: true, opacity: 0.55 })));

  // latitude threads
  for (let lat = -60; lat <= 60; lat += 30) {
    const pts = []; for (let lon = -180; lon <= 180; lon += 4) pts.push(toVec(lat, lon, R * 1.003));
    globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1d5c63, transparent: true, opacity: 0.18 })));
  }

  // Surat marker
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 24), new THREE.MeshStandardMaterial({ color: 0xc4572e, emissive: 0xc4572e, emissiveIntensity: 0.6 }));
  hub.position.copy(toVec(...SURAT, R * 1.01)); globe.add(hub);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 40), new THREE.MeshBasicMaterial({ color: 0xc4572e, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  halo.position.copy(hub.position); halo.lookAt(new THREE.Vector3()); globe.add(halo);

  // routes
  const travellers = [];
  const routeMat = new THREE.MeshStandardMaterial({ color: 0xc4572e, emissive: 0x7a2a10, emissiveIntensity: 0.3, roughness: 0.4 });
  CITIES.forEach((c, i) => {
    const curve = new THREE.CatmullRomCurve3(arcPoints(SURAT, c));
    globe.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.022, 6, false), routeMat));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), new THREE.MeshStandardMaterial({ color: 0x1d5c63 }));
    dot.position.copy(toVec(...c, R * 1.01)); globe.add(dot);
    const tr = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffb27a }));
    tr.userData = { curve, offset: i / CITIES.length };
    globe.add(tr); travellers.push(tr);
  });

  // orbiting thread ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.32, 0.02, 10, 200), new THREE.MeshStandardMaterial({ color: 0xc4572e, metalness: 0.5, roughness: 0.3 }));
  ring.rotation.x = Math.PI / 2.4; world.add(ring);
  const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 20), new THREE.MeshStandardMaterial({ color: 0x1d5c63, roughness: 0.35 }));
  world.add(spool);

  scene.add(world);

  // face Surat towards the camera
  const s = toVec(...SURAT);
  const baseY = -Math.atan2(s.x, s.z);
  globe.rotation.x = 0.25;

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const mobile = w < 640, tablet = w < 1100;
    world.position.set(mobile ? 2.4 : tablet ? 3.4 : 3.9, mobile ? 3.6 : -0.2, 0);
    world.scale.setScalar(mobile ? 0.62 : tablet ? 0.78 : 0.86);
    camera.position.z = mobile ? 17 : 14;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", layout); layout();

  const m = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => { m.tx = (e.clientX / innerWidth - 0.5) * 2; m.ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);

  function pose(t) {
    globe.rotation.y = baseY - 0.35 + Math.sin(t * 0.18) * 0.35 + m.x * 0.25;
    world.rotation.x = m.y * 0.12;
    travellers.forEach((tr) => {
      const p = (t * 0.12 + tr.userData.offset) % 1;
      tr.position.copy(tr.userData.curve.getPointAt(p));
    });
    const a = t * 0.5;
    spool.position.set(Math.cos(a) * R * 1.32, 0, Math.sin(a) * R * 1.32).applyAxisAngle(new THREE.Vector3(1, 0, 0), ring.rotation.x - Math.PI / 2);
    spool.rotation.y = a;
    halo.scale.setScalar(1 + (Math.sin(t * 3) + 1) * 0.35);
    halo.material.opacity = 0.6 - (Math.sin(t * 3) + 1) * 0.25;
  }

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    m.x += (m.tx - m.x) * 0.04; m.y += (m.ty - m.y) * 0.04;
    pose(t);
    renderer.render(scene, camera);
  }
  if (reduce) { pose(2); renderer.render(scene, camera); window.addEventListener("resize", () => renderer.render(scene, camera)); }
  else frame();
}

init();
