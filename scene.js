import * as THREE from 'three';

const planetStyle = {
  Sun: [7, 0], Mercury: [.03, .075], Venus: [177, -.06],
  Earth: [23.4, .13, '#428bff'], Moon: [6.7, .062], Mars: [25.2, .1, '#eb9772'],
  Jupiter: [3.1, .2, '#dab799'], Saturn: [26.7, .16, '#ebd39e'],
  Uranus: [97.8, -.11, '#79cad1'], Neptune: [28.3, .15, '#779fff'],
};
const spin = { Earth: 4.5, Jupiter: 3.2, Mars: 3.4, Moon: 3.1 };
export const texturePath = (file) => `${import.meta.env.BASE_URL}textures/${file}`;

export function createView(canvas, { onFocus, reduced, stops }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(39, 1, .1, 100);
  const key = new THREE.DirectionalLight(0xfff3e4, 2.8);
  key.position.set(-4, 2, 4);
  scene.add(key, new THREE.AmbientLight(0xa9bddf, .15));

  const sphere = new THREE.SphereGeometry(1, 80, 56);
  const loader = new THREE.TextureLoader();
  const maps = new Map();
  function texture(file, srgb = true) {
    if (maps.has(file)) return maps.get(file);
    const map = loader.load(texturePath(file));
    map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    maps.set(file, map);
    return map;
  }

  function atmosphere(color, strength, size) {
    const mesh = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
      uniforms: {
        tint: { value: new THREE.Color(color) },
        strength: { value: strength },
        lightDirection: { value: key.position.clone().normalize() },
      },
      vertexShader: `
        varying vec3 worldNormal;
        varying vec3 worldPosition;
        void main() {
          worldNormal = normalize(mat3(modelMatrix) * normal);
          worldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 worldNormal;
        varying vec3 worldPosition;
        uniform vec3 tint;
        uniform vec3 lightDirection;
        uniform float strength;
        void main() {
          vec3 normal = normalize(worldNormal);
          vec3 viewDirection = normalize(cameraPosition - worldPosition);
          float rim = pow(1.0 - max(dot(normal, viewDirection), 0.0), 4.0);
          float light = smoothstep(-0.36, 0.70, dot(normal, lightDirection));
          gl_FragColor = vec4(tint, rim * (0.07 + light * 0.93) * strength);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    mesh.scale.setScalar(size);
    return mesh;
  }

  function makePlanet(name) {
    const [tilt, speed, glow] = planetStyle[name] || [5, .06];
    const file = (planetStyle[name] ? name : 'Moon').toLowerCase();
    const map = texture(`${file}.jpg`);
    const material = name === 'Sun'
      ? new THREE.MeshBasicMaterial({ map, color: new THREE.Color(2.05, 1.68, 1.28) })
      : new THREE.MeshStandardMaterial({ map, roughness: .93 });
    if (name === 'Earth') {
      material.emissiveMap = texture('earth_night.jpg');
      material.emissive.set(0xb78857);
      material.emissiveIntensity = .16;
      material.bumpMap = map;
      material.bumpScale = .017;
    }
    const group = new THREE.Group();
    const axis = new THREE.Group();
    axis.rotation.z = THREE.MathUtils.degToRad(tilt);
    group.add(axis);
    const surface = new THREE.Mesh(sphere, material);
    axis.add(surface);
    let clouds;
    if (name === 'Earth') {
      clouds = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({
        color: 0xe0efff, alphaMap: texture('earth_clouds.jpg', false),
        transparent: true, opacity: .67, depthWrite: false, roughness: 1,
      }));
      clouds.scale.setScalar(1.012);
      axis.add(clouds);
    }
    if (glow || name === 'Sun') {
      const halo = atmosphere(glow || '#ff8b30', name === 'Earth' ? .8 : .32, name === 'Earth' ? 1.04 : 1.023);
      group.add(halo);
    }
    let target = surface;
    if (name === 'Saturn') {
      const geometry = new THREE.RingGeometry(1.19, 2.04, 128);
      const positions = geometry.getAttribute('position');
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < positions.count; i++) {
        const fraction = (Math.hypot(positions.getX(i), positions.getY(i)) - 1.19) / .85;
        uv.setXY(i, fraction, .5);
      }
      const rings = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        map: texture('saturn_rings.png'), side: THREE.DoubleSide, transparent: true,
        alphaTest: .055, depthWrite: false, color: 0xd1c2af,
      }));
      rings.rotation.x = Math.PI / 2 - .25;
      axis.add(rings);
      target = axis;
    }
    return { group, axis, surface, clouds, target, speed, initialSpin: spin[name] || .9, width: name === 'Saturn' ? 1.92 : 1 };
  }

  function makeShip() {
    const group = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0xc4cbd4, metalness: .35, roughness: .35 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x26354a, metalness: .3, roughness: .4 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x1e4f8a, metalness: .3, roughness: .45 });
    const light = new THREE.MeshStandardMaterial({ color: 0x76caff, emissive: 0x3399ff, emissiveIntensity: 1.5 });
    function part(geometry, material, x, y, z) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    }
    part(new THREE.CylinderGeometry(.24, .3, 1.4, 32), metal, 0, 0, 0);
    part(new THREE.ConeGeometry(.24, .42, 32), metal, 0, .91, 0);
    for (const y of [-.53, -.24, .34, .6]) {
      part(new THREE.TorusGeometry(.28, .025, 12, 48), dark, 0, y, 0).rotation.x = Math.PI / 2;
    }
    for (const side of [-1, 1]) {
      part(new THREE.BoxGeometry(.96, .045, .06), metal, side * .63, 0, 0);
      for (let i = 0; i < 5; i++) {
        const x = side * (.44 + i * .18);
        part(new THREE.BoxGeometry(.16, .57, .025), blue, x, 0, 0);
        for (const y of [-.18, 0, .18]) part(new THREE.BoxGeometry(.16, .007, .03), metal, x, y, 0);
      }
      part(new THREE.CylinderGeometry(.11, .16, .27, 18), dark, side * .24, -.77, 0);
      part(new THREE.CylinderGeometry(.088, .088, .02, 18), light, side * .24, -.91, 0);
    }
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      part(new THREE.SphereGeometry(.043, 12, 8), light, Math.cos(angle) * .24, .43, Math.sin(angle) * .24);
    }
    group.rotation.z = -.52;
    return { group, axis: group, target: group, speed: .16, initialSpin: -.5, width: 1.25 };
  }

  const models = new Map();
  const ray = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  const spacing = 5.5;
  const heightAt = (index) => .47 * Math.sin(index * 1.55);
  let last = 0, age = 0, pointer;
  let yaw = 0, pitch = 0, zoom = 1, focusBody = null, targets = [];
  let progress = 0, position = 0, visible = [];
  const damp = THREE.MathUtils.damp;
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  function getModel(name) {
    if (!models.has(name)) models.set(name, name === 'Vessel' ? makeShip() : makePlanet(name));
    return models.get(name);
  }
  function distance(width, factor) {
    return Math.max(1, width / camera.aspect) / (halfFov * factor) + .45;
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function render(time) {
    requestAnimationFrame(render);
    const dt = Math.min(.05, (time - last) / 1000);
    last = time;
    if (!reduced && !pointer) age += dt;
    const destination = reduced && !focusBody ? Math.round(progress) : progress;
    position = reduced || focusBody || Math.abs(destination - position) > 2 ? destination : damp(position, destination, 13, dt);
    const from = Math.floor(position);
    const to = Math.min(from + 1, stops.length - 1);
    const fraction = position - from;
    const left = getModel(stops[from]);
    const right = getModel(stops[to]);
    const inspected = focusBody ? getModel(focusBody) : null;
    const primary = inspected || (fraction < .5 ? left : right);
    const width = inspected?.width ?? THREE.MathUtils.lerp(left.width, right.width, fraction);
    const recession = inspected || reduced ? 0 : Math.sin(fraction * Math.PI) * 1.65;
    const targetZ = distance(width, (inspected ? .89 : .71) * zoom) + recession;
    const centerY = THREE.MathUtils.lerp(heightAt(from), heightAt(to), fraction);
    camera.position.x = position * spacing;
    camera.position.y = centerY;
    camera.position.z = reduced || !camera.position.z ? targetZ : damp(camera.position.z, targetZ, 9, dt);

    const entries = inspected
      ? [[focusBody, inspected, position, centerY]]
      : [[stops[from], left, from, heightAt(from)], ...(from === to ? [] : [[stops[to], right, to, heightAt(to)]])];
    const nextVisible = entries.map(([, model]) => model.group);
    for (const group of visible) if (!nextVisible.includes(group)) scene.remove(group);
    for (const group of nextVisible) if (group.parent !== scene) scene.add(group);
    visible = nextVisible;
    targets = entries.map(([, model]) => model.target);

    for (const [name, model, index, height] of entries) {
      model.group.position.set(index * spacing, height, 0);
      model.target.userData.name = name;
      const rotation = model.surface || model.group;
      const interactive = model === primary;
      const spinTarget = model.initialSpin + model.speed * age + (interactive ? yaw : 0);
      rotation.rotation.y = reduced ? spinTarget : damp(rotation.rotation.y, spinTarget, 12, dt);
      const tiltTarget = interactive ? pitch : 0;
      model.axis.rotation.x = reduced ? tiltTarget : damp(model.axis.rotation.x, tiltTarget, 12, dt);
      if (model.clouds) model.clouds.rotation.y = rotation.rotation.y + age * .016;
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(render);

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    cursor.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    ray.setFromCamera(cursor, camera);
    let object = ray.intersectObjects(targets, true)[0]?.object;
    while (object && !object.userData.name) object = object.parent;
    return object?.userData.name;
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (pointer || event.button !== 0) return;
    pointer = { id: event.pointerId, startX: event.clientX, startY: event.clientY, yaw, pitch, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointer) {
      canvas.classList.toggle('over-body', !focusBody && Boolean(hit(event)));
      return;
    }
    if (pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.startX;
    const dy = event.clientY - pointer.startY;
    if (!pointer.moved && Math.hypot(dx, dy) < 6) return;
    pointer.moved = true;
    canvas.classList.add('dragging');
    yaw = pointer.yaw + dx * .009;
    pitch = THREE.MathUtils.clamp(pointer.pitch + dy * .008, -1.32, 1.32);
  });
  function clearPointer(event) {
    if (pointer?.id !== event.pointerId) return;
    if (event.type === 'pointerup' && !pointer.moved) {
      const hitBody = hit(event);
      if (hitBody) onFocus(hitBody);
    }
    pointer = null;
    canvas.classList.remove('dragging');
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, clearPointer);
  canvas.addEventListener('keydown', (event) => {
    const turns = { ArrowLeft: [-.22, 0], ArrowRight: [.22, 0], ArrowUp: [0, -.17], ArrowDown: [0, .17] };
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onFocus(focusBody || stops[Math.round(progress)]);
    } else if (turns[event.key]) {
      event.preventDefault();
      const [horizontal, vertical] = turns[event.key];
      yaw += horizontal;
      pitch = THREE.MathUtils.clamp(pitch + vertical, -1.32, 1.32);
    }
  });
  return {
    setProgress(value) { progress = value; },
    setFocus(name) { focusBody = name; canvas.classList.remove('over-body'); },
    zoomBy(delta) { zoom = THREE.MathUtils.clamp(zoom + delta, .7, 1.32); },
    reset() { yaw = pitch = age = 0; zoom = 1; },
  };
}
