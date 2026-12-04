import * as THREE from "three";

(() => {
  "use strict";

  const CHARACTER_STYLE = {
    professor: {
      skin: 0xf2bd8e, hair: 0x59455f, coat: 0xeaf4ff, shirt: 0x42a7bd,
      pants: 0x435b82, shoes: 0xf3b65d, accent: 0xff8b79, metal: 0x7a91b7,
      type: "human"
    },
    brainy: {
      skin: 0xe9a4d8, hair: 0x653d87, coat: 0x8056bd, shirt: 0xb97ce2,
      pants: 0x57438e, shoes: 0xffdf7c, accent: 0xf6a4d5, metal: 0xe5c4ff,
      type: "brain"
    },
    detective: {
      skin: 0xe8b889, hair: 0x513b32, coat: 0x98683f, shirt: 0xe8d9b9,
      pants: 0x554b45, shoes: 0x60432f, accent: 0x5d9b98, metal: 0xc49a65,
      type: "detective"
    },
    glitch: {
      skin: 0x69d9ef, hair: 0x244c80, coat: 0x287bba, shirt: 0x173e69,
      pants: 0x294f83, shoes: 0xffcf70, accent: 0x7cecff, metal: 0x9ceaff,
      type: "robot"
    }
  };

  const THEME_LIGHTS = {
    "neon-lab": { key: 0x85eaff, fill: 0x4e6fff },
    space: { key: 0xc3a4ff, fill: 0x6a83ff },
    jungle: { key: 0x9be8a8, fill: 0x4c9b7b },
    mystery: { key: 0xe4b6ff, fill: 0x6e82cf }
  };

  const state = {
    character: null, renderer: null, scene: null, camera: null, model: null,
    skeleton: null, bones: null, face: null, prop: null, ring: null,
    gesture: "wave", expression: "excited", talking: false,
    lipSync: null, visemeTrack: null, motionTrack: null,
    startAt: 0, raf: 0, resizeObserver: null,
    lastFrame: 0, reducedMotion: false
  };

  const SUPPORTED_VISEMES = new Set([
    "REST","MBP","FV","TH","AA","EE","IH","OH","OO","SH","KG","L"
  ]);

  const mat = (color, roughness = 0.55, metalness = 0.02, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  function addBone(name, parent, position, bones, map) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(position[0], position[1], position[2]);
    parent.add(bone);
    map[name] = bone;
    bones.push(bone);
    return bone;
  }

  function setSkinWeights(geometry, boneIndex) {
    const count = geometry.getAttribute("position").count;
    const indices = new Uint16Array(count * 4);
    const weights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      indices[i * 4] = boneIndex;
      weights[i * 4] = 1;
    }
    geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
    geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
    return geometry;
  }

  function addSkinnedPart(model, skeleton, boneIndex, geometry, material, position, scale = [1, 1, 1]) {
    geometry.scale(scale[0], scale[1], scale[2]);
    geometry.translate(position[0], position[1], position[2]);
    setSkinWeights(geometry, boneIndex);
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    model.add(mesh);
    mesh.bind(skeleton);
    return mesh;
  }

  function addMesh(parent, geometry, material, position, rotation, scale) {
    const mesh = new THREE.Mesh(geometry, material);
    if (position) mesh.position.set(position[0], position[1], position[2]);
    if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function makeFace(head, style) {
    const skinMat = mat(style.skin, 0.68);
    const eyeWhite = mat(0xffffff, 0.22);
    const pupilMat = mat(style.type === "robot" ? 0x10375d : 0x26395d, 0.22, 0.05,
      style.type === "robot" ? { emissive: 0x1c88cc, emissiveIntensity: 0.5 } : {});
    const browMat = mat(style.hair, 0.82);
    const mouthMat = mat(0x6c3045, 0.38);
    const mouthInner = mat(0x180e25, 0.6);
    const lipMat = mat(style.type === "robot" ? style.accent : 0xc66e78, 0.48, 0.01);
    const tongueMat = mat(0xe87591, 0.58, 0.0);
    const face = {
      eyes: [], pupils: [], brows: [], mouth: null, jaw: null, teeth: null,
      lips: [], tongue: null,
      currentViseme: { open: 0.08, wide: 0.3, round: 0.04, press: 0, lower: 0, tongue: 0 }
    };

    for (const side of [-1, 1]) {
      const eyeBone = head.getObjectByName(side < 0 ? "eye.L" : "eye.R");
      if (!eyeBone) throw new Error("Facial eye bone is missing from the rig");
      const white = addMesh(eyeBone, new THREE.SphereGeometry(0.105, 20, 16), eyeWhite, [0, 0, 0], null, [0.9, 1.12, 0.58]);
      const pupil = addMesh(eyeBone, new THREE.SphereGeometry(style.type === "robot" ? 0.052 : 0.047, 16, 12),
        pupilMat, [0.012, -0.004, 0.052], null, [0.9, 1.0, 0.7]);
      addMesh(eyeBone, new THREE.SphereGeometry(0.018, 10, 8), mat(0xffffff, 0.1),
        [-0.012, 0.027, 0.088], null, [1, 1, 0.5]);
      face.eyes.push(white);
      face.pupils.push(pupil);

      const browBone = head.getObjectByName(side < 0 ? "brow.L" : "brow.R");
      if (!browBone) throw new Error("Facial brow bone is missing from the rig");
      addMesh(browBone, new THREE.BoxGeometry(0.17, 0.035, 0.045), browMat,
        [0, 0, 0], [0, 0, side * -0.08], [1, 1, 1]);
      face.brows.push(browBone);

      if (style.type === "human" || style.type === "detective") {
        addMesh(head, new THREE.SphereGeometry(0.12, 16, 12), skinMat,
          [side * 0.49, 0.34, 0], null, [0.55, 0.82, 0.45]);
      }
    }

    if (style.type === "human") {
      for (const side of [-1, 1]) {
        const glasses = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.014, 8, 28), mat(0x314b68, 0.28, 0.65));
        glasses.position.set(side * 0.18, 0.43, 0.47);
        head.add(glasses);
      }
      addMesh(head, new THREE.BoxGeometry(0.12, 0.018, 0.018), mat(0x314b68, 0.3, 0.5), [0, 0.43, 0.47]);
    }

    const jaw = head.getObjectByName("jaw");
    if (!jaw) throw new Error("Facial jaw bone is missing from the rig");
    const mouth = addMesh(jaw, new THREE.SphereGeometry(0.09, 20, 16), mouthMat,
      [0, -0.005, 0], null, [1.2, 0.24, 0.28]);
    const inner = addMesh(jaw, new THREE.SphereGeometry(0.07, 16, 12), mouthInner,
      [0, -0.012, 0.018], null, [1, 0.3, 0.25]);
    const teeth = addMesh(jaw, new THREE.BoxGeometry(0.11, 0.018, 0.012), mat(0xffffff, 0.2),
      [0, 0.016, 0.035], null, [1, 0.6, 1]);
    const upperLip = addMesh(jaw, new THREE.SphereGeometry(0.075, 18, 12), lipMat,
      [0, 0.043, 0.043], null, [1.42, 0.20, 0.34]);
    const lowerLip = addMesh(jaw, new THREE.SphereGeometry(0.075, 18, 12), lipMat,
      [0, -0.045, 0.043], null, [1.30, 0.22, 0.34]);
    const tongue = addMesh(jaw, new THREE.SphereGeometry(0.052, 16, 12), tongueMat,
      [0, -0.048, 0.052], null, [0.78, 0.12, 0.38]);
    tongue.visible = false;
    face.mouth = mouth;
    face.jaw = jaw;
    face.teeth = teeth;
    face.mouthInner = inner;
    face.lips = [upperLip, lowerLip];
    face.tongue = tongue;

    if (style.type === "robot") {
      addMesh(head, new THREE.SphereGeometry(0.53, 24, 18),
        mat(style.coat, 0.3, 0.55, { metalness: 0.38 }), [0, 0.36, -0.02], null, [1, 0.9, 0.8]);
      const visor = addMesh(head, new THREE.SphereGeometry(0.39, 24, 16),
        mat(0x122f55, 0.18, 0.65), [0, 0.42, 0.30], null, [1, 0.55, 0.18]);
      visor.material.side = THREE.DoubleSide;
      addMesh(head, new THREE.CylinderGeometry(0.035, 0.035, 0.28, 12),
        mat(style.metal, 0.28, 0.7), [0, 0.92, 0]);
      addMesh(head, new THREE.SphereGeometry(0.075, 16, 12),
        mat(0xff718d, 0.22, 0.1, { emissive: 0xff315f, emissiveIntensity: 0.9 }),
        [0, 1.08, 0]);
    }

    return face;
  }

  function buildRig(type) {
    const style = CHARACTER_STYLE[type] || CHARACTER_STYLE.professor;
    const model = new THREE.Group();
    model.name = `BrainArena_${type}_3D`;
    const bones = [];
    const map = {};
    const hips = addBone("hips", model, [0, 1.03, 0], bones, map);
    const spine = addBone("spine", hips, [0, 0.25, 0], bones, map);
    const chest = addBone("chest", spine, [0, 0.37, 0], bones, map);
    const neck = addBone("neck", chest, [0, 0.34, 0], bones, map);
    const head = addBone("head", neck, [0, 0.18, 0], bones, map);
    addBone("jaw", head, [0, 0.17, 0.45], bones, map);

    for (const side of [-1, 1]) {
      const label = side < 0 ? "L" : "R";
      const upperArm = addBone(`upperArm.${label}`, chest, [side * 0.48, 0.18, 0], bones, map);
      const lowerArm = addBone(`lowerArm.${label}`, upperArm, [0, -0.48, 0], bones, map);
      addBone(`hand.${label}`, lowerArm, [0, -0.42, 0], bones, map);
      const leg = addBone(`upperLeg.${label}`, hips, [side * 0.22, -0.08, 0], bones, map);
      const calf = addBone(`lowerLeg.${label}`, leg, [0, -0.55, 0], bones, map);
      addBone(`foot.${label}`, calf, [0, -0.49, 0], bones, map);
      addBone(`eye.${label}`, head, [side * 0.18, 0.43, 0.405], bones, map);
      addBone(`brow.${label}`, head, [side * 0.18, 0.59, 0.40], bones, map);
    }

    model.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    skeleton.calculateInverses();
    const index = name => bones.indexOf(map[name]);
    const skin = mat(style.skin, 0.72);
    const coat = mat(style.coat, 0.44, style.type === "robot" ? 0.35 : 0.03);
    const shirt = mat(style.shirt, 0.5);
    const pants = mat(style.pants, 0.62);
    const shoes = mat(style.shoes, 0.35, 0.06);
    const hair = mat(style.hair, 0.84);
    const accent = mat(style.accent, 0.32, 0.16, { emissive: style.accent, emissiveIntensity: 0.08 });
    const metal = mat(style.metal, 0.3, 0.58);

    addSkinnedPart(model, skeleton, index("chest"), new THREE.CapsuleGeometry(0.42, 0.66, 6, 14), coat, [0, 1.72, 0]);
    addSkinnedPart(model, skeleton, index("spine"), new THREE.CapsuleGeometry(0.27, 0.56, 4, 12), shirt, [0, 1.72, 0.19], [1, 1, 0.7]);

    for (const side of [-1, 1]) {
      const label = side < 0 ? "L" : "R";
      const x = side * 0.48;
      addSkinnedPart(model, skeleton, index(`upperArm.${label}`), new THREE.CapsuleGeometry(0.145, 0.43, 4, 10),
        coat, [x, 1.60, 0]);
      addSkinnedPart(model, skeleton, index(`lowerArm.${label}`), new THREE.CapsuleGeometry(0.12, 0.39, 4, 10),
        style.type === "robot" ? metal : coat, [x, 1.15, 0]);
      addSkinnedPart(model, skeleton, index(`hand.${label}`), new THREE.SphereGeometry(0.145, 16, 12),
        skin, [x, 0.91, 0.02], [1, 1.1, 0.8]);
      addSkinnedPart(model, skeleton, index(`upperLeg.${label}`), new THREE.CapsuleGeometry(0.17, 0.52, 4, 10),
        pants, [side * 0.22, 0.69, 0]);
      addSkinnedPart(model, skeleton, index(`lowerLeg.${label}`), new THREE.CapsuleGeometry(0.135, 0.45, 4, 10),
        pants, [side * 0.22, 0.18, 0]);
      addSkinnedPart(model, skeleton, index(`foot.${label}`), new THREE.SphereGeometry(0.19, 18, 12),
        shoes, [side * 0.22, 0.035, 0.11], [1.12, 0.62, 1.55]);
    }

    addSkinnedPart(model, skeleton, index("head"), new THREE.SphereGeometry(0.48, 32, 24),
      skin, [0, 2.54, 0], [1.0, 1.05, 0.88]);

    const face = makeFace(head, style);
    const headHair = new THREE.Group();
    headHair.name = "hair-and-headwear";
    head.add(headHair);

    if (style.type === "human") {
      addMesh(headHair, new THREE.SphereGeometry(0.49, 24, 16), hair, [0, 0.66, -0.05], null, [1.04, 0.5, 0.95]);
      addMesh(headHair, new THREE.ConeGeometry(0.14, 0.34, 12), hair, [-0.25, 0.94, 0.02], [0, 0, -0.35]);
      addMesh(headHair, new THREE.ConeGeometry(0.12, 0.3, 12), hair, [0.13, 0.98, 0.04], [0, 0, 0.2]);
      addMesh(chest, new THREE.BoxGeometry(0.14, 0.14, 0.08), accent, [0, -0.05, 0.34], [0, 0, Math.PI / 4]);
      addMesh(chest, new THREE.BoxGeometry(0.11, 0.06, 0.045), metal, [-0.25, -0.3, 0.31]);
    } else if (style.type === "brain") {
      addMesh(headHair, new THREE.SphereGeometry(0.56, 24, 18), coat, [0, 0.38, -0.26], null, [1.1, 1.1, 0.72]);
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        addMesh(headHair, new THREE.SphereGeometry(0.15, 16, 12), accent,
          [Math.cos(angle) * 0.22, 0.83 + Math.sin(angle) * 0.08, Math.sin(angle) * 0.16],
          null, [1, 0.82, 0.82]);
      }
      addMesh(chest, new THREE.TorusGeometry(0.16, 0.035, 8, 24), metal, [0, -0.08, 0.35]);
    } else if (style.type === "detective") {
      addMesh(headHair, new THREE.SphereGeometry(0.49, 24, 16), hair, [0, 0.67, -0.04], null, [1.02, 0.42, 0.94]);
      addMesh(headHair, new THREE.CylinderGeometry(0.34, 0.39, 0.2, 24), coat, [0, 0.79, 0], null, [1, 1, 0.88]);
      addMesh(headHair, new THREE.CylinderGeometry(0.53, 0.53, 0.055, 28), metal, [0, 0.69, 0.02]);
      addMesh(chest, new THREE.TorusGeometry(0.26, 0.06, 8, 24), accent, [0, 0.04, 0.28], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
    } else {
      addMesh(chest, new THREE.BoxGeometry(0.48, 0.32, 0.08), mat(0x0e3156, 0.2, 0.6),
        [0, -0.02, 0.34]);
      addMesh(chest, new THREE.BoxGeometry(0.31, 0.06, 0.04),
        mat(0x7df3ff, 0.18, 0.2, { emissive: 0x22bfff, emissiveIntensity: 1.1 }),
        [0, 0.04, 0.395]);
      addMesh(chest, new THREE.BoxGeometry(0.2, 0.035, 0.04),
        mat(0xffd76e, 0.18, 0.1, { emissive: 0xffa32c, emissiveIntensity: 0.9 }),
        [0, -0.055, 0.395]);
    }

    const rig = { model, skeleton, bones: map, face, style, materials: { accent, metal } };
    return rig;
  }

  function makePuzzleProp(kind, accentColor) {
    const group = new THREE.Group();
    group.name = `PuzzleProp_${kind}`;
    const base = mat(accentColor, 0.28, 0.28, { emissive: accentColor, emissiveIntensity: 0.12 });
    const gold = mat(0xffd477, 0.3, 0.3);
    const pale = mat(0xdff8ff, 0.25, 0.18);
    const dark = mat(0x19365b, 0.4, 0.28);
    const box = (w, h, d, material, p, r) => addMesh(group, new THREE.BoxGeometry(w, h, d), material, p, r);
    if (kind === "number") {
      addMesh(group, new THREE.BoxGeometry(0.54, 0.54, 0.54), gold, [0, 0, 0], [0.35, 0.55, 0.2]);
      for (let i = 0; i < 3; i++) addMesh(group, new THREE.SphereGeometry(0.045, 12, 8), dark,
        [-0.12 + i * 0.12, 0.08, 0.28]);
    } else if (kind === "visual") {
      addMesh(group, new THREE.TorusGeometry(0.28, 0.045, 10, 32), pale, [-0.08, 0.1, 0], [0, 0, 0]);
      addMesh(group, new THREE.CylinderGeometry(0.035, 0.035, 0.38, 10), gold, [0.2, -0.2, 0], [0, 0, -0.7]);
    } else if (kind === "pattern" || kind === "letters") {
      for (let i = 0; i < 3; i++) addMesh(group, new THREE.BoxGeometry(0.25, 0.25, 0.25),
        [base, gold, pale][i], [-0.25 + i * 0.25, (i % 2) * 0.16, 0], [0.2, i * 0.3, 0.15]);
    } else if (kind === "grid") {
      box(0.68, 0.58, 0.1, dark, [0, 0, 0]);
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
        addMesh(group, new THREE.BoxGeometry(0.13, 0.13, 0.07), (x + y) % 2 ? gold : pale,
          [x * 0.2, y * 0.16, 0.09]);
      }
    } else if (kind === "riddle" || kind === "word") {
      box(0.38, 0.48, 0.07, gold, [-0.19, 0, 0], [0, 0, -0.12]);
      box(0.38, 0.48, 0.07, pale, [0.19, 0, 0], [0, 0, 0.12]);
      for (let i = 0; i < 3; i++) box(0.22, 0.018, 0.018, dark, [0.18, 0.12 - i * 0.1, 0.05]);
    } else if (kind === "logic") {
      addMesh(group, new THREE.TorusGeometry(0.25, 0.06, 8, 28), gold);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        addMesh(group, new THREE.BoxGeometry(0.12, 0.12, 0.12), base,
          [Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0], [0, 0, a]);
      }
      addMesh(group, new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16), pale);
    } else if (kind === "count") {
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + i * Math.PI / 5;
        const r = i % 2 === 0 ? 0.34 : 0.15;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      }
      shape.closePath();
      addMesh(group, new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.025, bevelThickness: 0.02 }),
        gold, [0, 0, -0.04]);
    } else if (kind === "spatial") {
      addMesh(group, new THREE.CylinderGeometry(0.31, 0.31, 0.1, 32), dark);
      addMesh(group, new THREE.TorusGeometry(0.32, 0.025, 8, 32), pale, [0, 0.06, 0], [Math.PI / 2, 0, 0]);
      addMesh(group, new THREE.ConeGeometry(0.07, 0.48, 4), gold, [0, 0.24, 0.07], [0, 0, -0.18]);
      addMesh(group, new THREE.SphereGeometry(0.055, 12, 10), pale, [0, 0.02, 0.12]);
    } else {
      addMesh(group, new THREE.CylinderGeometry(0.31, 0.31, 0.1, 32), dark);
      addMesh(group, new THREE.ConeGeometry(0.07, 0.48, 4), gold, [0, 0.24, 0.07], [0, 0, -0.18]);
    }
    group.scale.setScalar(0.78);
    return group;
  }

  function createDust(scene, color) {
    const points = [];
    for (let i = 0; i < 36; i++) {
      points.push((Math.random() - 0.5) * 3.4, Math.random() * 3.2, (Math.random() - 0.5) * 1.2 - 0.3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const particles = new THREE.Points(geometry, new THREE.PointsMaterial({
      color, size: 0.025, transparent: true, opacity: 0.58, sizeAttenuation: true
    }));
    scene.add(particles);
    return particles;
  }

  function buildScene(characterType, theme, kind) {
    const style = CHARACTER_STYLE[characterType] || CHARACTER_STYLE.professor;
    const lightStyle = THEME_LIGHTS[theme] || THEME_LIGHTS["neon-lab"];
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 410 / 490, 0.1, 60);
    camera.position.set(0, 1.55, 5.9);
    camera.lookAt(0, 1.52, 0);

    scene.add(new THREE.HemisphereLight(0xd8f2ff, 0x25304d, 1.75));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-3.5, 5, 5);
    scene.add(key);
    const rim = new THREE.PointLight(lightStyle.key, 2.2, 9);
    rim.position.set(2.8, 3.0, -1.4);
    scene.add(rim);
    const fill = new THREE.PointLight(lightStyle.fill, 1.0, 8);
    fill.position.set(-3, 1.3, 2.2);
    scene.add(fill);
    const floorGlow = new THREE.PointLight(lightStyle.key, 0.8, 5);
    floorGlow.position.set(0, 0.25, 1.2);
    scene.add(floorGlow);

    const rig = buildRig(characterType);
    scene.add(rig.model);

    const ringMaterial = mat(lightStyle.key, 0.26, 0.42, { emissive: lightStyle.key, emissiveIntensity: 0.38 });
    const ring = addMesh(scene, new THREE.TorusGeometry(0.74, 0.018, 8, 72), ringMaterial,
      [0, 0.04, -0.05], [Math.PI / 2, 0, 0], [1.12, 0.82, 1]);
    const prop = makePuzzleProp(kind || "logic", lightStyle.key);
    prop.position.set(1.15, 1.62, 0.35);
    scene.add(prop);
    const dust = createDust(scene, lightStyle.key);

    return { scene, camera, rig, prop, ring, dust, lightStyle };
  }

  function applyPose(t) {
    if (!state.bones) return;
    const b = state.bones;
    const wave = Math.sin(t * 5.8);
    const bob = Math.sin(t * 2.3) * 0.025;
    const jump = state.gesture === "jump" ? Math.max(0, Math.sin(t * 7.5)) * 0.42 : 0;
    b.hips.position.y = 1.03 + bob + jump;
    b.spine.rotation.set(0, 0, 0);
    b.chest.rotation.set(0, 0, 0);
    b.head.rotation.set(0, 0, 0);
    b["eye.L"].rotation.set(0, 0, 0);
    b["eye.R"].rotation.set(0, 0, 0);
    for (const side of ["L", "R"]) {
      b[`upperArm.${side}`].rotation.set(0, 0, 0);
      b[`lowerArm.${side}`].rotation.set(0, 0, 0);
      b[`upperLeg.${side}`].rotation.set(0, 0, 0);
      b[`lowerLeg.${side}`].rotation.set(0, 0, 0);
    }
    const right = b["upperArm.R"], left = b["upperArm.L"];
    const rightFore = b["lowerArm.R"], leftFore = b["lowerArm.L"];
    switch (state.gesture) {
      case "enter":
        b.hips.position.y += Math.max(0, 1 - t * 2) * 0.28;
        right.rotation.z = 0.75; left.rotation.z = -0.75;
        break;
      case "wave":
        right.rotation.z = 1.18 + Math.sin(t * 6) * 0.12;
        rightFore.rotation.z = Math.sin(t * 7.5) * 0.55;
        break;
      case "think":
        right.rotation.z = 0.72;
        rightFore.rotation.z = -0.72;
        b.head.rotation.z = -0.12;
        break;
      case "glance-left":
        b.head.rotation.y = -0.28;
        b["eye.L"].rotation.y = -0.24; b["eye.R"].rotation.y = -0.24;
        break;
      case "glance-right":
        b.head.rotation.y = 0.28;
        b["eye.L"].rotation.y = 0.24; b["eye.R"].rotation.y = 0.24;
        break;
      case "lean-in":
        b.spine.rotation.x = 0.18;
        b.head.rotation.x = 0.1;
        right.rotation.z = 0.22;
        break;
      case "shrug":
        left.rotation.z = -1.08; right.rotation.z = 1.08;
        leftFore.rotation.z = -0.25; rightFore.rotation.z = 0.25;
        b.head.rotation.z = Math.sin(t * 2.5) * 0.08;
        break;
      case "surprise":
        left.rotation.z = -1.28; right.rotation.z = 1.28;
        b.head.rotation.x = -0.08;
        break;
      case "point":
        right.rotation.z = 1.15;
        right.rotation.x = -0.38;
        rightFore.rotation.z = -0.22;
        b.head.rotation.y = 0.18;
        break;
      case "cheer":
        left.rotation.z = -2.15; right.rotation.z = 2.15;
        leftFore.rotation.z = -0.2; rightFore.rotation.z = 0.2;
        b.chest.rotation.x = -0.06;
        break;
      case "jump":
        left.rotation.z = -1.3 + wave * 0.12; right.rotation.z = 1.3 - wave * 0.12;
        b["upperLeg.L"].rotation.x = -0.4; b["upperLeg.R"].rotation.x = -0.4;
        break;
      case "laugh":
        b.spine.rotation.x = 0.1 + Math.sin(t * 9) * 0.04;
        b.head.rotation.z = Math.sin(t * 7) * 0.1;
        right.rotation.z = 0.4; left.rotation.z = -0.4;
        break;
      default:
        right.rotation.z = Math.sin(t * 1.7) * 0.08;
        left.rotation.z = -Math.sin(t * 1.7) * 0.08;
    }
    if (state.talking && state.gesture !== "point" && state.gesture !== "cheer") {
      b.head.rotation.x += Math.sin(t * 8) * 0.025;
    }
    if (state.face) {
      const blinkPhase = t % 4.25;
      const autoBlink = blinkPhase > 3.68 && blinkPhase < 3.92
        ? Math.sin(((blinkPhase - 3.68) / 0.24) * Math.PI) : 0;
      const manualBlink = state.character?.classList?.contains("blink") ? 0.96 : 0;
      const eyeOpen = 1 - Math.max(autoBlink, manualBlink) * 0.94;
      state.face.eyes.forEach((eye, i) => {
        eye.scale.y = eyeOpen;
        state.face.pupils[i].scale.y = eyeOpen;
      });
      const curious = state.expression === "curious" || state.expression === "surprised";
      state.face.pupils.forEach((pupil, i) => {
        pupil.position.x = (i === 0 ? -0.012 : 0.012) + Math.sin(t * 0.72) * 0.008;
      });
      if (curious) {
        state.face.brows.forEach((brow, i) => { brow.rotation.z += (i === 0 ? -1 : 1) * Math.sin(t * 2.1) * 0.025; });
      }
    }
  }

  function applyMotionCapture(elapsed, delta) {
    const track = state.motionTrack;
    if (!track || !Array.isArray(track.frames) || !track.frames.length || !state.bones) return;
    const fps = Math.max(1, Number(track.fps) || 30);
    const position = elapsed * fps;
    const index = Math.floor(position);
    if (index >= track.frames.length) return;
    const first = track.frames[index];
    const second = track.frames[Math.min(index + 1, track.frames.length - 1)];
    const amount = position - index;
    const blend = 1 - Math.exp(-Math.max(0.001, delta) * 12);
    const names = ["upperArm.L","lowerArm.L","upperArm.R","lowerArm.R",
      "upperLeg.L","lowerLeg.L","upperLeg.R","lowerLeg.R","spine","head"];
    for (const name of names) {
      const bone = state.bones[name];
      const a = first?.bones?.[name];
      const b = second?.bones?.[name];
      if (!bone || !Array.isArray(a) || !Array.isArray(b)) continue;
      const target = [
        THREE.MathUtils.lerp(Number(a[0]) || 0, Number(b[0]) || 0, amount),
        THREE.MathUtils.lerp(Number(a[1]) || 0, Number(b[1]) || 0, amount),
        THREE.MathUtils.lerp(Number(a[2]) || 0, Number(b[2]) || 0, amount)
      ];
      bone.rotation.x += (target[0] - bone.rotation.x) * blend;
      bone.rotation.y += (target[1] - bone.rotation.y) * blend;
      bone.rotation.z += (target[2] - bone.rotation.z) * blend;
    }
  }

  function animate(now) {
    if (!state.renderer || !state.scene || !state.camera) return;
    const elapsed = Math.max(0, (now - state.startAt) / 1000);
    const t = state.reducedMotion ? 0 : elapsed;
    const delta = Math.min(0.05, state.lastFrame ? (now - state.lastFrame) / 1000 : 1 / 60);
    state.lastFrame = now;
    applyPose(t);
    applyMotionCapture(elapsed, delta);

    if (state.face) {
      const index = state.visemeTrack
        ? Math.floor(elapsed * (state.visemeTrack.fps || 30))
        : (state.lipSync ? Math.floor(elapsed * (state.lipSync.fps || 30)) : -1);
      const visemeFrame = index >= 0 ? state.visemeTrack?.frames?.[index] : null;
      const envelope = index >= 0 ? (state.lipSync?.frames?.[index] || 0) : 0;
      const talking = state.talking;
      const expressionOpen = ({happy:0.09,excited:0.12,surprised:0.34,curious:0.06,thinking:0.025,confused:0.035,focused:0.015})[state.expression] ?? 0.06;
      let target;
      if (talking && visemeFrame && visemeFrame.active) {
        target = {
          open: visemeFrame.open ?? 0.08, wide: visemeFrame.wide ?? 0.3,
          round: visemeFrame.round ?? 0, press: visemeFrame.press ?? 0,
          lower: visemeFrame.lower ?? 0, tongue: visemeFrame.tongue ?? 0
        };
      } else if (talking && state.lipSync) {
        const amount = Math.max(envelope, 0.015);
        target = { open: amount * 0.82, wide: 0.28, round: 0.04, press: 0, lower: 0, tongue: 0 };
      } else if (talking) {
        target = { open: 0.2 + Math.abs(Math.sin(t * 15.5)) * 0.32, wide: 0.3, round: 0.05, press: 0, lower: 0, tongue: 0 };
      } else {
        target = { open: expressionOpen, wide: 0.32, round: 0.02, press: 0, lower: 0, tongue: 0 };
      }

      const current = state.face.currentViseme;
      const blend = 1 - Math.exp(-Math.max(0.001, delta) * 25);
      for (const key of ["open","wide","round","press","lower","tongue"]) {
        current[key] += (target[key] - current[key]) * blend;
      }
      const { open, wide, round, press, lower, tongue: tongueAmount } = current;
      state.face.mouth.scale.set(1.0 + wide * 0.34, 0.10 + open * 1.82, 0.30 + round * 0.18);
      state.face.mouthInner.scale.set(1.0 + wide * 0.12, 0.18 + open * 1.28, 0.24 + round * 0.32);
      state.face.lips[0].scale.set(1.28 + wide * 0.2, 0.13 + press * 0.36, 0.30);
      state.face.lips[1].scale.set(1.18 + wide * 0.16, 0.15 + press * 0.42 + lower * 0.08, 0.30);
      state.face.lips[1].position.y = -0.045 - lower * 0.012;
      state.face.tongue.visible = tongueAmount > 0.22 && open > 0.08;
      state.face.tongue.scale.set(0.78 + wide * 0.08, 0.10 + tongueAmount * 0.22, 0.38);
      state.face.teeth.visible = open > 0.26 && press < 0.5;
      state.face.jaw.rotation.x = -open * 0.19;
    }

    if (state.prop) {
      const interaction = state.gesture === "point";
      state.prop.rotation.y += delta * (interaction ? 1.55 : 0.72);
      state.prop.position.y = 1.62 + Math.sin(t * (interaction ? 4.2 : 2.4)) * (interaction ? 0.11 : 0.07);
      state.prop.position.x = 1.15 + Math.sin(t * 0.7) * (interaction ? 0.09 : 0.025);
      state.prop.scale.setScalar(0.78 * (interaction ? 1.08 + Math.sin(t * 5) * 0.04 : 1));
    }
    if (state.ring) state.ring.rotation.z += delta * 0.42;
    if (state.dust) state.dust.rotation.y += delta * 0.018;
    if (state.camera) {
      state.camera.position.x = Math.sin(t * 0.22) * 0.035;
      state.camera.lookAt(0, 1.52 + Math.sin(t * 1.3) * 0.012, 0);
    }
    state.renderer.render(state.scene, state.camera);
    state.raf = requestAnimationFrame(animate);
  }

  function disposeCurrent() {
    if (state.raf) cancelAnimationFrame(state.raf);
    if (state.resizeObserver) state.resizeObserver.disconnect();
    if (state.renderer) {
      state.renderer.dispose();
      state.renderer.domElement?.remove();
    }
    if (state.scene) {
      state.scene.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
        }
      });
    }
    state.renderer = null;
    state.scene = null;
    state.camera = null;
    state.model = null;
    state.skeleton = null;
    state.bones = null;
    state.face = null;
    state.prop = null;
    state.ring = null;
    state.dust = null;
  }

  function mount(character, characterType, theme, kind) {
    if (!character) return false;
    disposeCurrent();
    state.character = character;
    let renderer = null;
    try {
      const width = Math.max(1, character.clientWidth || 410);
      const height = Math.max(1, character.clientHeight || 490);
      renderer = new THREE.WebGLRenderer({
        alpha: true, antialias: true, powerPreference: "high-performance",
        premultipliedAlpha: false, preserveDrawingBuffer: true
      });
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = false;
      renderer.domElement.className = "brain-arena-3d-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      character.appendChild(renderer.domElement);

      const built = buildScene(characterType, theme, kind);
      state.renderer = renderer;
      state.scene = built.scene;
      state.camera = built.camera;
      state.model = built.rig.model;
      state.skeleton = built.rig.skeleton;
      state.bones = built.rig.bones;
      state.face = built.rig.face;
      state.prop = built.prop;
      state.ring = built.ring;
      state.dust = built.dust;
      state.gesture = "wave";
      state.expression = "excited";
      state.startAt = performance.now();
      state.lastFrame = 0;
      state.reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;
      character.classList.add("webgl-ready");
      state.resizeObserver = new ResizeObserver(() => {
        if (!state.renderer || !state.camera) return;
        const w = Math.max(1, character.clientWidth);
        const h = Math.max(1, character.clientHeight);
        state.camera.aspect = w / h;
        state.camera.updateProjectionMatrix();
        state.renderer.setSize(w, h, false);
      });
      state.resizeObserver.observe(character);
      state.raf = requestAnimationFrame(animate);
      return true;
    } catch (error) {
      console.warn("Brain Arena 3D renderer unavailable; retaining SVG fallback.", error);
      character.querySelector(".brain-arena-3d-canvas")?.remove();
      renderer?.dispose();
      state.renderer?.dispose();
      state.renderer = null;
      character.classList.remove("webgl-ready");
      return false;
    }
  }

  function setGesture(value) { state.gesture = String(value || "idle"); }
  function setExpression(value) {
    state.expression = String(value || "neutral");
    if (!state.face) return;
    const expressions = {
      excited: { brow: -0.08, mouth: 0.5 },
      happy: { brow: -0.12, mouth: 0.35 },
      thinking: { brow: 0.16, mouth: 0.04 },
      curious: { brow: -0.04, mouth: 0.08 },
      confused: { brow: 0.22, mouth: 0.02 },
      focused: { brow: 0.18, mouth: 0.0 },
      surprised: { brow: -0.3, mouth: 0.72 }
    };
    const pose = expressions[state.expression] || expressions.happy;
    state.face.brows.forEach((brow, i) => { brow.rotation.z = (i === 0 ? -1 : 1) * pose.brow; });
    state.face.mouth.scale.y = 0.2 + pose.mouth;
    state.face.jaw.rotation.x = -pose.mouth * 0.12;
  }
  function setTalking(value) { state.talking = Boolean(value); }
  function setLipSync(data) {
    if (data && Array.isArray(data.frames)) state.lipSync = data;
  }
  function setVisemeTrack(data) {
    if (data && data.format === "brain-arena-visemes-v1" && Array.isArray(data.frames) &&
        data.frames.every(frame => SUPPORTED_VISEMES.has(frame.v))) {
      state.visemeTrack = data;
    } else {
      state.visemeTrack = null;
    }
  }
  function setMotionCaptureTrack(data) {
    if (data && data.format === "brain-arena-motion-v1" && Array.isArray(data.frames)) {
      state.motionTrack = data;
    } else {
      state.motionTrack = null;
    }
  }
  function startAt(timestamp) {
    if (Number.isFinite(timestamp)) state.startAt = timestamp;
  }

  window.BRAIN_ARENA_3D_ENGINE = Object.freeze({
    mount, setGesture, setExpression, setTalking, setLipSync,
    setVisemeTrack, setMotionCaptureTrack, startAt,
    getStatus: () => ({
      mounted: Boolean(state.renderer), skeletal: Boolean(state.skeleton),
      bones: state.skeleton?.bones?.length || 0,
      facialRig: Boolean(state.face?.jaw && state.face?.lips?.length === 2),
      lipSyncFrames: state.lipSync?.frames?.length || 0,
      visemeFrames: state.visemeTrack?.frames?.length || 0,
      visemeEvents: state.visemeTrack?.events?.length || 0,
      visemeMethod: state.visemeTrack?.method || null,
      motionCaptureFrames: state.motionTrack?.frames?.length || 0,
      motionCaptureSource: state.motionTrack?.source || null
    })
  });
})();