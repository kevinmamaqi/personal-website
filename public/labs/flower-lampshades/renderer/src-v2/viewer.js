// Z-up, in millimetres. A studio key grounds the assembly, a warm bulb
// lights the interior and a thickness-dependent term diffuses light through
// the shade. This is a preview, with no calibrated filament measurements.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createViewer(container, { still = false } = {}) {
  const compact = matchMedia('(max-width: 760px)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: still });
  renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0b0d);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  scene.environmentIntensity = 0.30;

  const camera = new THREE.PerspectiveCamera(34, 1, 1, 5000);
  camera.position.set(360, -440, 315);
  camera.up.set(0, 0, 1); // Z up: the print orientation, not the graphics default.

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.55; // not through the floor
  controls.target.set(0, 0, 110);

  // Auto-fit gets out of the way once the user has dollied: orbiting and
  // panning hold the distance constant, so a distance that changed across an
  // interaction can only have been a zoom, and that is a deliberate choice we
  // should not undo on the next slider tick.
  let userZoomed = false;
  let distanceAtStart = 0;
  controls.addEventListener('start', () => {
    distanceAtStart = camera.position.distanceTo(controls.target);
  });
  controls.addEventListener('end', () => {
    if (Math.abs(camera.position.distanceTo(controls.target) - distanceAtStart) > 0.5) {
      userZoomed = true;
    }
  });

  // A fixed studio light needs one orthographic depth map. Camera motion
  // changes neither light nor casters, so rebuild it only on geometry changes.
  const key = new THREE.DirectionalLight(0xfff4e6, 1.15);
  key.position.set(340, -110, 700);
  key.target.position.z = 150;
  key.castShadow = true;
  const size = compact ? 512 : 1024;
  key.shadow.mapSize.set(size, size);
  Object.assign(key.shadow.camera, { left: -310, right: 310, bottom: -310, top: 310, near: 10, far: 1200 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.4;
  key.shadow.autoUpdate = false;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xdbe4ff, 0.48);
  fill.position.set(-500, 300, 200);
  scene.add(fill);

  const bulb = new THREE.PointLight(0xffdbac, 0, 0, 2);
  scene.add(bulb);
  const bulbMesh = new THREE.Mesh(
    new THREE.SphereGeometry(28, 32, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1.4) })
  );
  bulbMesh.position.copy(bulb.position);
  bulbMesh.visible = false;
  scene.add(bulbMesh);

  // A floor, so height reads as height and the shadow has somewhere to land.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(2400, 96),
    new THREE.MeshStandardMaterial({ color: 0x1e1e21, roughness: 0.95, metalness: 0 })
  );
  floor.position.z = -0.1;
  floor.receiveShadow = true;
  scene.add(floor);

  const parts = new THREE.Group();
  scene.add(parts);
  let lit = false;
  let shade = null;

  const bounds = new THREE.Box3();
  const sphere = new THREE.Sphere();
  let fitted = false;
  let topView = false;
  let savedView = null;

  function fitDistance(radius) {
    // Fit the sphere in the narrower of the two half-angles: the vertical FOV
    // is fixed and the horizontal one follows the aspect, so a tall window is
    // limited by its width and a wide one by its height.
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    return (radius * 1.02) / Math.sin(Math.min(vFov, hFov) / 2);
  }

  /**
   * Point the camera at whatever is currently in `parts` and, unless the user
   * has zoomed, pull it back far enough to hold all of it. Called on rebuild
   * and on resize, because the framing depends on the aspect ratio too.
   */
  function fit() {
    if (!parts.children.length) return;
    bounds.setFromObject(parts);
    if (bounds.isEmpty()) return;
    bounds.getBoundingSphere(sphere);

    // Read the view direction before the target moves - that is what preserves
    // whatever the user orbited to.
    const distanceBeforeFit = camera.position.distanceTo(controls.target);
    const direction = camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(sphere.center);
    if (topView && userZoomed && fitted) {
      // A deliberate zoom wins over auto-fit even while Top is active. Move
      // both views to the current centre without changing either view's scale.
      savedView.target.copy(sphere.center);
      savedView.position.copy(savedView.target).addScaledVector(savedView.direction, savedView.distance);
      camera.position.copy(controls.target).addScaledVector(direction, savedView.distance);
      return;
    }
    if (!topView && userZoomed && fitted) {
      camera.position.copy(controls.target).addScaledVector(direction, distanceBeforeFit);
      return;
    }

    const distance = fitDistance(sphere.radius);
    if (topView) {
      // Top is a temporary inspection mode. Keep its saved side direction,
      // but update that saved framing whenever current bounds or aspect change.
      savedView.target.copy(sphere.center);
      savedView.position.copy(savedView.target).addScaledVector(savedView.direction, distance);
    }
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    fitted = true;
  }

  // OrbitControls emits change while damping decays. Coalesce UI, worker
  // and resize events into one draw, and stop scheduling frames at rest.
  let pending = false;
  function render() {
    pending = false;
    if (!topView) controls.update();
    renderer.render(scene, camera);
  }

  function invalidate() {
    if (still) render();
    else if (!pending) {
      pending = true;
      requestAnimationFrame(render);
    }
  }
  if (!still) controls.addEventListener('change', invalidate);

  let lastW = 0;
  let lastH = 0;
  function resize() {
    const { clientWidth: w, clientHeight: h } = container;
    // Bail on no-op resizes as well as zero ones: the observer fires for the
    // canvas we just sized, and reacting to that is how you get a feedback loop.
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w;
    lastH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fit(); // The horizontal FOV just changed, so the framing has to be redone.
    invalidate();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  return {
    scene,
    parts,
    render,
    clearParts() {
      // Hardware geometries are shared across builds. Only the changing
      // shade or growth sheet belongs to this frame.
      shade?.geometry.dispose();
      shade = null;
      parts.clear();
    },
    setTopView(on) {
      if (on === topView) return;

      if (on) {
        // Consume any damped orbit still in flight before recording the view,
        // so the first update after restoring it cannot apply stale motion.
        const damping = controls.enableDamping;
        controls.enableDamping = false;
        controls.update();
        controls.enableDamping = damping;
        savedView = {
          position: camera.position.clone(),
          target: controls.target.clone(),
          direction: camera.position.clone().sub(controls.target).normalize(),
          distance: camera.position.distanceTo(controls.target),
          up: camera.up.clone(),
          controlsEnabled: controls.enabled,
        };
        const distance = camera.position.distanceTo(controls.target);
        controls.enabled = false;
        camera.up.set(0, 1, 0);
        camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(0, 0, 1), distance);
        camera.lookAt(controls.target);
      } else {
        camera.position.copy(savedView.position);
        controls.target.copy(savedView.target);
        camera.up.copy(savedView.up);
        camera.lookAt(controls.target);
        controls.enabled = savedView.controlsEnabled;
        savedView = null;
      }
      topView = on;
      invalidate();
    },
    setBulb(on) {
      lit = on;
      // Lower studio illumination when lit, keeping the exposure fixed.
      key.intensity = on ? 0.75 : 1.15;
      fill.intensity = on ? 0.30 : 0.48;
      scene.environmentIntensity = on ? 0.22 : 0.30;
      bulb.intensity = on ? 14500 : 0;
      bulbMesh.visible = on;
      if (shade?.material.userData.lamp) shade.material.userData.lamp.value = Number(on);
      invalidate();
    },
    frame(object, shadeBottomZ = 0) {
      shade = object;
      key.shadow.needsUpdate = true;
      bulb.position.z = shadeBottomZ + BULB_Z;
      bulbMesh.position.copy(bulb.position);
      if (shade.material.userData.lamp) shade.material.userData.lamp.value = Number(lit);
      fit();
      invalidate();
    },
  };
}

const BULB_Z = 55;

export function toGeometry(mesh, wall = null) {
  // Worker results are already typed arrays; generator Mesh instances need
  // converting. Accept both so the hardware can stay local while the grown
  // shade crosses the worker boundary without being copied again.
  const { positions, indices } = typeof mesh.toTypedArrays === 'function' ? mesh.toTypedArrays() : mesh;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  if (wall) geometry.setAttribute('wallMM', new THREE.BufferAttribute(wall.thickness, 1));
  return geometry;
}

export function shadeMaterial() {
  // The finished solid already has an inward-facing skin. Render both
  // skins with normal depth testing and no screen-space refraction pass.
  const material = new THREE.MeshStandardMaterial({ color: 0xf3eee4, roughness: 0.74 });
  const lamp = { value: 0 };
  const layer = { value: 0.15 };
  material.userData = { lamp, layer };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lampOn = lamp;
    shader.uniforms.layerMM = layer;
    const varying = 'varying vec3 vToBulb; varying vec2 vWall;\n';
    shader.vertexShader = varying + 'attribute float wallMM;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       vWall = vec2(wallMM, position.z);
       vToBulb = mat3(modelViewMatrix) * (vec3(0., 0., ${BULB_Z.toFixed(1)}) - position);`
    );
    shader.fragmentShader = varying + 'uniform float lampOn, layerMM;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       // Broad source, inverse-square falloff and a diffuse backlight lobe.
       // Longer paths through ribs absorb more, especially in blue.
       float r2 = dot(vToBulb, vToBulb);
       float incidence = max(0., -dot(normal, normalize(vToBulb)));
       float pathMM = vWall.x / mix(0.55, 1., incidence);
       vec3 through = exp(-vec3(1.30, 1.67, 2.10) * pathMM);
       float light = lampOn * (0.35 + 0.65 * incidence) * 24000. / (r2 + 2400.);
       totalEmissiveRadiance += vec3(1., 0.68, 0.38) * through * light;

       // Printed terraces stay horizontal in local Z. Fade before the
       // layer pitch falls below two pixels to avoid moire during orbit.
       float row = vWall.y / layerMM;
       float detail = 1. - smoothstep(0.18, 0.5, fwidth(row));
       float bead = 1. + 0.045 * detail * cos(6.2831853 * row);
       diffuseColor.rgb *= bead;
       totalEmissiveRadiance *= bead;`
    );
  };
  return material;
}

export function hardwareMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.15 });
}
