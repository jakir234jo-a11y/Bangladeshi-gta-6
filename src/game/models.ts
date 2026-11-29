import * as THREE from 'three';
import type { TextureBundle } from './textures';
import type { VehicleType } from '../types/game';

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  torso: THREE.Object3D;
  pistolGroup: THREE.Group;
  smgGroup: THREE.Group;
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  lightBarRed?: THREE.Mesh;
  lightBarBlue?: THREE.Mesh;
  frontFork?: THREE.Object3D;
}

function makeContactShadow(tex: THREE.Texture, w: number, d: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  return mesh;
}

export function createCharacterModel(
  tex: TextureBundle,
  opts: {
    shirtColor: number;
    lowerColor: number;
    skinColor?: number;
    isPolice?: boolean;
    hasCap?: boolean;
    isSaree?: boolean;
    hasBag?: boolean;
    hasBeard?: boolean;
  },
): CharacterRig {
  const group = new THREE.Group();
  const skin = opts.skinColor ?? 0xc6865c;

  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.58, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: opts.isPolice ? 0x1e3a5f : opts.shirtColor,
    roughness: 0.78,
    metalness: 0.05,
  });
  const lowerMat = new THREE.MeshStandardMaterial({
    color: opts.isPolice ? 0x0f172a : opts.lowerColor,
    roughness: 0.84,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.18 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.72, metalness: 0.05 });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  group.add(makeContactShadow(tex.contactShadow, 1.1, 1.1));

  // Hip-pivoted Human Legs
  const makeLeg = (xOff: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.84, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.082, 0.38, 12),
      lowerMat,
    );
    thigh.position.y = -0.19;
    thigh.castShadow = true;

    const calf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.062, 0.38, 12),
      opts.isSaree ? lowerMat : lowerMat,
    );
    calf.position.y = -0.54;
    calf.castShadow = true;

    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.08, 10), skinMat);
    ankle.position.y = -0.75;

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.12, 4, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1, 1, 0.72);
    shoe.position.set(0, -0.79, 0.045);
    shoe.castShadow = true;

    legPivot.add(thigh, calf, ankle, shoe);
    return legPivot;
  };

  const leftLeg = makeLeg(-0.115);
  const rightLeg = makeLeg(0.115);
  group.add(leftLeg, rightLeg);

  // Pelvis / Waist blend (smoothly connects legs to torso; draped hem for Panjabi/Saree)
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.22, 14), lowerMat);
  pelvis.scale.set(1.08, 1, 0.72);
  pelvis.position.set(0, 0.86, 0);
  group.add(pelvis);

  // Contoured Human Torso
  const torso = new THREE.Group();
  torso.position.set(0, 1.18, 0);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.175, 0.52, 14), shirtMat);
  chest.scale.set(1.12, 1, 0.68);
  chest.castShadow = true;
  torso.add(chest);

  // Rounded shoulder-chest top cap
  const upperChest = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), shirtMat);
  upperChest.scale.set(1.14, 0.48, 0.72);
  upperChest.position.y = 0.22;
  torso.add(upperChest);

  // Bangladeshi Panjabi Placket / Police Badge / Saree Achol Sash
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.isPolice ? 0xfacc15 : opts.isSaree ? 0xf43f5e : 0xfef3c7,
    roughness: 0.48,
    metalness: opts.isPolice ? 0.6 : 0.12,
  });
  if (opts.isSaree) {
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.31), accentMat);
    sash.rotation.z = 0.42;
    torso.add(sash);
  } else {
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.04), accentMat);
    placket.position.set(0, 0.08, 0.14);
    torso.add(placket);
  }

  group.add(torso);

  // Shoulder-pivoted Jointed Human Arms (Sleeve + Bare Forearm + Hand)
  const makeArm = (xOff: number): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOff, 1.4, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.086, 10, 10), shirtMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.065, 0.26, 10), shirtMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.25, 10), skinMat);
    forearm.position.y = -0.37;
    forearm.castShadow = true;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.75);
    hand.position.y = -0.51;

    armPivot.add(shoulder, upperArm, forearm, hand);
    return armPivot;
  };

  const leftArm = makeArm(-0.295);
  const rightArm = makeArm(0.295);
  group.add(leftArm, rightArm);

  if (opts.hasBag) {
    const bagGroup = new THREE.Group();
    bagGroup.position.set(0, -0.58, 0.03);
    const bagBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.28, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 }),
    );
    bagBody.position.y = -0.1;
    bagBody.castShadow = true;
    const bagHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.06, 0.012, 6, 10, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 }),
    );
    bagHandle.position.y = 0.04;
    // Green veggies peeking out of the market bag
    const greens = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.065, 0),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 }),
    );
    greens.position.set(0.03, 0.05, 0);
    bagGroup.add(bagBody, bagHandle, greens);
    leftArm.add(bagGroup);
  }

  // Attach 3D Weapons to Right Hand (hidden by default until equipped)
  const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.85 });
  const gunGripMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.75, metalness: 0.1 });

  const pistolGroup = new THREE.Group();
  pistolGroup.position.set(0, -0.52, 0.04);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.11), gunGripMat);
  pGrip.position.set(0, 0, -0.02);
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.24, 0.06), gunMetalMat);
  pSlide.position.set(0, -0.1, 0.03);
  pistolGroup.add(pGrip, pSlide);
  pistolGroup.visible = false;
  rightArm.add(pistolGroup);

  const smgGroup = new THREE.Group();
  smgGroup.position.set(0, -0.52, 0.04);
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.09), gunMetalMat);
  sBody.position.set(0, -0.15, 0.04);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), gunMetalMat);
  sBarrel.position.set(0, -0.4, 0.05);
  const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.16), gunGripMat);
  sMag.position.set(0, -0.16, -0.05);
  smgGroup.add(sBody, sBarrel, sMag);
  smgGroup.visible = false;
  rightArm.add(smgGroup);

  // Neck + Sculpted Rounded Human Head + Facial Features
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.16, 10), skinMat);
  neck.position.set(0, 1.5, 0);
  group.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.69, 0);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), skinMat);
  cranium.scale.set(0.92, 1.08, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.036, 8, 8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.55, 1, 0.7);
  earL.position.set(-0.15, -0.01, -0.01);
  const earR = earL.clone();
  earR.position.x = 0.15;
  headGroup.add(earL, earR);

  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.065, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.01, 0.16);
  headGroup.add(nose);

  // Eyes + Pupils + Eyebrows
  for (const ex of [-0.055, 0.055]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeWhiteMat);
    eye.scale.set(1.1, 0.8, 0.6);
    eye.position.set(ex, 0.03, 0.14);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), pupilMat);
    pupil.position.set(ex, 0.03, 0.152);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.012, 0.015), hairMat);
    brow.position.set(ex, 0.06, 0.145);
    headGroup.add(eye, pupil, brow);
  }

  // Subtle mouth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.056, 0.012, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 }),
  );
  mouth.position.set(0, -0.068, 0.148);
  headGroup.add(mouth);

  // Hair dome & back hair
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hairTop.scale.set(0.94, 1.05, 0.99);
  hairTop.position.set(0, 0.015, -0.01);
  headGroup.add(hairTop);

  if (opts.isSaree) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), hairMat);
    bun.position.set(0, -0.02, -0.17);
    headGroup.add(bun);
  }

  if (opts.hasCap || opts.isPolice) {
    const capMat = new THREE.MeshStandardMaterial({
      color: opts.isPolice ? 0x1e3a8a : 0x0f766e,
      roughness: 0.45,
      metalness: 0.2,
    });
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.178, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      capMat,
    );
    capDome.position.set(0, 0.03, 0);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.022, 12, 1, false, -0.8, 1.6), capMat);
    visor.position.set(0, 0.065, 0.075);
    headGroup.add(capDome, visor);
  }

  if (opts.hasBeard) {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), hairMat);
    beard.scale.set(0.92, 0.95, 0.75);
    beard.position.set(0, -0.095, 0.065);
    headGroup.add(beard);
  }

  group.add(headGroup);

  return { group, leftLeg, rightLeg, leftArm, rightArm, torso, pistolGroup, smgGroup };
}

export function poseCharacterSeated(rig: CharacterRig, isHandlebar = false): void {
  rig.leftLeg.rotation.x = -1.18;
  rig.rightLeg.rotation.x = -1.18;
  rig.leftArm.rotation.x = isHandlebar ? -0.92 : -0.75;
  rig.rightArm.rotation.x = isHandlebar ? -0.92 : -0.75;
}

function makeWheel(radius: number, width: number, tireMat: THREE.Material, rimMat: THREE.Material): THREE.Group {
  const wg = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 12), rimMat);
  rim.rotation.z = Math.PI / 2;
  wg.add(tire, rim);
  return wg;
}

export function createVehicleModel(
  type: Exclude<VehicleType, 'foot'>,
  tex: TextureBundle,
  bodyColor = 0x10b981,
  isSoftwareGl = false,
): VehicleRig {
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.18, metalness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.65 : 0.78,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.5,
    roughness: 0.25,
  });

  if (type === 'rickshaw') {
    const group = new THREE.Group();
    group.add(makeContactShadow(tex.contactShadow, 2.2, 3.2));

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4, metalness: 0.65 });
    const artMat = new THREE.MeshStandardMaterial({ map: tex.rickshawArt, roughness: 0.5, metalness: 0.1 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72, metalness: 0.08 });

    // Wheels (2 large rear spoked wheels + 1 front wheel)
    const wRearL = makeWheel(0.45, 0.09, tireMat, chromeMat);
    wRearL.position.set(-0.78, 0.45, -0.78);
    const wRearR = makeWheel(0.45, 0.09, tireMat, chromeMat);
    wRearR.position.set(0.78, 0.45, -0.78);
    const wFront = makeWheel(0.42, 0.08, tireMat, chromeMat);
    wFront.position.set(0, 0.42, 1.05);
    group.add(wRearL, wRearR, wFront);

    // Steel chassis & footboard
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 1.65), frameMat);
    chassis.position.set(0, 0.46, -0.2);
    chassis.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), chromeMat);
    stem.position.set(0, 0.85, 0.92);
    stem.rotation.x = -0.25;
    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.06), chromeMat);
    handlebar.position.set(0, 1.24, 0.8);
    group.add(chassis, stem, handlebar);

    // Driver saddle
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.34), seatMat);
    saddle.position.set(0, 0.95, 0.32);
    group.add(saddle);

    // Passenger bench & colourful side panels
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.46, 0.66), seatMat);
    bench.position.set(0, 0.72, -0.75);
    bench.castShadow = true;
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.72, 0.1), artMat);
    backPanel.position.set(0, 1.08, -1.08);
    backPanel.castShadow = true;
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.72), artMat);
    sideL.position.set(-0.62, 0.96, -0.75);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.72), artMat);
    sideR.position.set(0.62, 0.96, -0.75);
    group.add(bench, backPanel, sideL, sideR);

    // Iconic arched Rickshaw Hood
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.66, 1.0, 12, 1, false, -Math.PI * 0.5, Math.PI),
      artMat,
    );
    hood.rotation.z = Math.PI / 2;
    hood.rotation.y = Math.PI / 2;
    hood.position.set(0, 1.38, -0.68);
    hood.castShadow = true;
    group.add(hood);

    // Front lantern/headlight & rear reflectors
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), headMat);
    head.position.set(0, 0.92, 1.08);
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), tailMat);
    tailL.position.set(-0.48, 0.76, -1.14);
    const tailR = tailL.clone();
    tailR.position.x = 0.48;
    group.add(head, tailL, tailR);

    return {
      group,
      wheels: [wRearL, wRearR, wFront],
      headlights: [head],
      taillights: [tailL, tailR],
    };
  }

  if (type === 'cng') {
    const group = new THREE.Group();
    group.add(makeContactShadow(tex.contactShadow, 2.3, 3.5));

    const cngGreen = new THREE.MeshPhysicalMaterial({
      color: 0x059669,
      roughness: 0.32,
      metalness: 0.45,
      clearcoat: 0.85,
      clearcoatRoughness: 0.2,
    });
    const canopyYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65, metalness: 0.08 });
    const darkTrim = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7, metalness: 0.35 });

    const wRearL = makeWheel(0.32, 0.18, tireMat, rimMat);
    wRearL.position.set(-0.76, 0.32, -0.92);
    const wRearR = makeWheel(0.32, 0.18, tireMat, rimMat);
    wRearR.position.set(0.76, 0.32, -0.92);
    const wFront = makeWheel(0.32, 0.18, tireMat, rimMat);
    wFront.position.set(0, 0.32, 1.12);
    group.add(wRearL, wRearR, wFront);

    // Lower curved body
    const baseBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 2.3), cngGreen);
    baseBody.position.set(0, 0.62, -0.05);
    baseBody.castShadow = true;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.68, 0.68), cngGreen);
    nose.position.set(0, 0.74, 1.1);
    nose.castShadow = true;
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.52), cngGreen);
    fender.position.set(0, 0.54, 1.24);
    group.add(baseBody, nose, fender);

    // Windshield + yellow canopy roof + protective Dhaka cage bars
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.66, 0.08), glassMat);
    windshield.position.set(0, 1.32, 0.86);
    windshield.rotation.x = -0.22;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.18, 2.15), canopyYellow);
    roof.position.set(0, 1.72, -0.15);
    roof.castShadow = true;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.85, 0.12), cngGreen);
    backWall.position.set(0, 1.22, -1.16);
    group.add(windshield, roof, backWall);

    // Protective grill pillars
    const pillarGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.92, 6);
    for (const [px, pz] of [
      [-0.66, 0.65],
      [0.66, 0.65],
      [-0.68, -0.2],
      [0.68, -0.2],
      [-0.68, -1.08],
      [0.68, -1.08],
    ]) {
      const p = new THREE.Mesh(pillarGeo, darkTrim);
      p.position.set(px, 1.24, pz);
      group.add(p);
    }

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12), headMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.88, 1.44);
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.06), tailMat);
    tailL.position.set(-0.52, 0.68, -1.21);
    const tailR = tailL.clone();
    tailR.position.x = 0.52;
    group.add(head, tailL, tailR);

    return {
      group,
      wheels: [wRearL, wRearR, wFront],
      headlights: [head],
      taillights: [tailL, tailR],
    };
  }

  if (type === 'bus') {
    const group = new THREE.Group();
    group.add(makeContactShadow(tex.contactShadow, 3.6, 8.6));

    const busMat = new THREE.MeshPhysicalMaterial({
      map: tex.busLivery,
      roughness: 0.35,
      metalness: 0.25,
      clearcoat: 0.7,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6, metalness: 0.1 });
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.5 });

    const wheels: THREE.Object3D[] = [];
    for (const [wx, wz] of [
      [-1.18, 2.45],
      [1.18, 2.45],
      [-1.18, -2.35],
      [1.18, -2.35],
    ]) {
      const w = makeWheel(0.52, 0.34, tireMat, rimMat);
      w.position.set(wx, 0.52, wz);
      wheels.push(w);
      group.add(w);
    }

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.25, 7.8), busMat);
    hull.position.set(0, 1.66, 0);
    hull.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.18, 7.6), roofMat);
    roof.position.set(0, 2.84, 0);
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 4.4), chromeMat);
    roofRack.position.set(0, 2.98, -0.4);
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.05, 0.1), glassMat);
    frontGlass.position.set(0, 2.08, 3.89);
    const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 6.2), glassMat);
    sideGlassL.position.set(-1.26, 2.08, -0.2);
    const sideGlassR = sideGlassL.clone();
    sideGlassR.position.x = 1.26;
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 0.25), bumperMat);
    bumperF.position.set(0, 0.6, 3.92);
    group.add(hull, roof, roofRack, frontGlass, sideGlassL, sideGlassR, bumperF);

    const headL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), headMat);
    headL.position.set(-0.88, 0.92, 3.91);
    const headR = headL.clone();
    headR.position.x = 0.88;
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), tailMat);
    tailL.position.set(-0.92, 0.92, -3.91);
    const tailR = tailL.clone();
    tailR.position.x = 0.92;
    group.add(headL, headR, tailL, tailR);

    return {
      group,
      wheels,
      headlights: [headL, headR],
      taillights: [tailL, tailR],
    };
  }

  // Sedan, Supercar, or Police Patrol
  const group = new THREE.Group();
  group.add(makeContactShadow(tex.contactShadow, 2.9, 5.2));

  const isPolice = type === 'police';
  const isSuper = type === 'supercar';
  const paintColor = isPolice ? 0xf8fafc : bodyColor;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    roughness: isSuper ? 0.16 : 0.24,
    metalness: isSuper ? 0.88 : 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const policeStripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.4 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.45 });

  const wheels: THREE.Object3D[] = [];
  for (const [wx, wz] of [
    [-0.96, 1.38],
    [0.96, 1.38],
    [-0.96, -1.35],
    [0.96, -1.35],
  ]) {
    const w = makeWheel(0.36, 0.26, tireMat, rimMat);
    w.position.set(wx, 0.36, wz);
    wheels.push(w);
    group.add(w);
  }

  // Lower chassis + sculpted hood
  const bodyH = isSuper ? 0.56 : 0.66;
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.02, bodyH, 4.45), paintMat);
  body.position.set(0, 0.58, 0);
  body.castShadow = true;
  group.add(body);

  // Cabin
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, isSuper ? 0.48 : 0.58, isSuper ? 2.1 : 2.3),
    paintMat,
  );
  cabin.position.set(0, isSuper ? 1.05 : 1.15, -0.18);
  cabin.castShadow = true;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.48, 2.34), glassMat);
  windshield.position.set(0, isSuper ? 1.04 : 1.14, -0.18);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.26, 0.1), trimMat);
  grille.position.set(0, 0.52, 2.22);
  group.add(cabin, windshield, grille);

  if (isSuper) {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.34), trimMat);
    spoiler.position.set(0, 1.12, -2.05);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.16), trimMat);
    strutL.position.set(-0.62, 0.98, -2.05);
    const strutR = strutL.clone();
    strutR.position.x = 0.62;
    group.add(spoiler, strutL, strutR);
  }

  let lightBarRed: THREE.Mesh | undefined;
  let lightBarBlue: THREE.Mesh | undefined;
  if (isPolice) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.26, 2.4), policeStripeMat);
    stripe.position.set(0, 0.66, 0);
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.28), trimMat);
    barBase.position.set(0, 1.48, -0.1);
    lightBarRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 }),
    );
    lightBarRed.position.set(-0.32, 1.54, -0.1);
    lightBarBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.5 }),
    );
    lightBarBlue.position.set(0.32, 1.54, -0.1);
    group.add(stripe, barBase, lightBarRed, lightBarBlue);
  }

  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.08), headMat);
  headL.position.set(-0.7, 0.66, 2.23);
  const headR = headL.clone();
  headR.position.x = 0.7;
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), tailMat);
  tailL.position.set(-0.68, 0.68, -2.23);
  const tailR = tailL.clone();
  tailR.position.x = 0.68;
  group.add(headL, headR, tailL, tailR);

  return {
    group,
    wheels,
    headlights: [headL, headR],
    taillights: [tailL, tailR],
    lightBarRed,
    lightBarBlue,
  };
}

export function createDhakaBuilding(
  tex: TextureBundle,
  width: number,
  depth: number,
  height: number,
  facadeIdx: number,
  shopSignIdx: number | null,
  signFacing: 'N' | 'S' | 'E' | 'W' = 'S',
): THREE.Group {
  const group = new THREE.Group();
  const facadeTex = tex.facades[facadeIdx % tex.facades.length];

  const wallMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.78,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.08 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.2 });
  const awningMat = new THREE.MeshStandardMaterial({ map: tex.tinRoof, roughness: 0.45, metalness: 0.55 });

  // Main tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  tower.position.y = height / 2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  // Rooftop parapet + Gazi-style black water tank
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.5, depth + 0.3), roofMat);
  parapet.position.y = height + 0.25;
  group.add(parapet);

  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.5, 12), tankMat);
  waterTank.position.set(width * 0.22, height + 1.1, depth * 0.2);
  waterTank.castShadow = true;
  group.add(waterTank);

  // Rooftop balcony/stairwell box
  const stairRoom = new THREE.Mesh(new THREE.BoxGeometry(width * 0.28, 1.8, depth * 0.28), roofMat);
  stairRoom.position.set(-width * 0.22, height + 0.9, -depth * 0.2);
  group.add(stairRoom);

  // Ground-floor Bangladeshi shopfront (signboard + tin awning + warm counter glow)
  if (shopSignIdx !== null) {
    const signTex = tex.shopSigns[shopSignIdx % tex.shopSigns.length];
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const shopFront = new THREE.Group();
    const span = signFacing === 'N' || signFacing === 'S' ? width : depth;
    const offsetZ = (signFacing === 'N' || signFacing === 'S' ? depth : width) / 2;

    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(Math.min(span - 0.8, 7.2), 1.65, 0.22), signMat);
    signBoard.position.set(0, 4.15, 0.14);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(Math.min(span - 0.5, 7.6), 0.14, 1.9), awningMat);
    awning.position.set(0, 3.05, 0.92);
    awning.rotation.x = 0.22;
    awning.castShadow = true;

    const warmInterior = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(span - 1.4, 6.2), 2.5, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.5,
      }),
    );
    warmInterior.position.set(0, 1.45, 0.08);

    shopFront.add(signBoard, awning, warmInterior);

    if (signFacing === 'S') {
      shopFront.position.set(0, 0, offsetZ);
    } else if (signFacing === 'N') {
      shopFront.position.set(0, 0, -offsetZ);
      shopFront.rotation.y = Math.PI;
    } else if (signFacing === 'E') {
      shopFront.position.set(offsetZ, 0, 0);
      shopFront.rotation.y = Math.PI / 2;
    } else {
      shopFront.position.set(-offsetZ, 0, 0);
      shopFront.rotation.y = -Math.PI / 2;
    }
    group.add(shopFront);
  }

  return group;
}

export function createChaStall(tex: TextureBundle, signIdx = 0): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85, metalness: 0.05 });
  const tinMat = new THREE.MeshStandardMaterial({ map: tex.tinRoof, roughness: 0.45, metalness: 0.55 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
  const signTex = tex.shopSigns[signIdx % tex.shopSigns.length];
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
  });

  group.add(makeContactShadow(tex.contactShadow, 4.6, 3.6));

  // Counter & side walls
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.8), woodMat);
  counter.position.set(0, 0.525, 0);
  counter.castShadow = true;

  // 4 Bamboo/wooden corner posts
  const postGeo = new THREE.CylinderGeometry(0.07, 0.08, 2.7, 6);
  for (const [px, pz] of [
    [-1.6, -0.85],
    [1.6, -0.85],
    [-1.6, 0.85],
    [1.6, 0.85],
  ]) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(px, 1.35, pz);
    post.castShadow = true;
    group.add(post);
  }

  // Sloped tin roof + signboard
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.12, 2.6), tinMat);
  roof.position.set(0, 2.75, 0.1);
  roof.rotation.x = 0.14;
  roof.castShadow = true;

  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.82, 0.12), signMat);
  sign.position.set(0, 2.38, 1.05);

  // Brass tea kettle & glowing bulb
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 12), brassMat);
  kettle.position.set(-0.6, 1.22, 0.3);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 1.8 }),
  );
  bulb.position.set(0, 2.3, 0.2);

  // Street-side wooden bench for customers
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 0.55), woodMat);
  bench.position.set(0, 0.225, 1.65);
  bench.castShadow = true;

  group.add(counter, roof, sign, kettle, bulb, bench);
  return group;
}

export function createFuchkaCart(tex: TextureBundle): THREE.Group {
  const group = new THREE.Group();
  const cartMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5, metalness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45, roughness: 0.1 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.7, roughness: 0.3 });

  group.add(makeContactShadow(tex.contactShadow, 2.8, 2.2));

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.62, 1.3), cartMat);
  body.position.set(0, 0.68, 0);
  body.castShadow = true;

  const displayBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.58, 0.9), glassMat);
  displayBox.position.set(-0.2, 1.28, 0);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 0.55, 6),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 }),
  );
  canopy.position.set(0, 2.25, 0);
  canopy.castShadow = true;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6), woodMat);
  pole.position.set(0, 1.5, 0);

  for (const [wx, wz] of [
    [-0.85, 0.7],
    [0.85, 0.7],
    [-0.85, -0.7],
    [0.85, -0.7],
  ]) {
    const w = makeWheel(0.32, 0.08, tireMat, rimMat);
    w.rotation.y = Math.PI / 2;
    w.position.set(wx, 0.32, wz);
    group.add(w);
  }

  group.add(body, displayBox, pole, canopy);
  return group;
}

export function createShaheedMinar(tex: TextureBundle): THREE.Group {
  const group = new THREE.Group();
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.08 });
  const darkBaseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.15 });
  const sunMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });

  // Stepped Courtyard Platform
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 15), darkBaseMat);
  step1.position.y = 0.2;
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(16, 0.45, 11.5), marbleMat);
  step2.position.y = 0.62;
  step2.receiveShadow = true;
  group.add(step1, step2);

  // Crimson Rising Sun Disc
  const sunDisc = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.24, 32), sunMat);
  sunDisc.rotation.x = Math.PI / 2;
  sunDisc.position.set(0, 5.4, -2.1);
  group.add(sunDisc);

  // 5 Iconic Columns (tall bent center pair + flanking side pairs)
  const makeColumn = (x: number, h: number, w: number, bent: boolean) => {
    const colGroup = new THREE.Group();
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.36, h, 0.42), marbleMat);
    postL.position.set(-w / 2, h / 2, 0);
    postL.castShadow = true;
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.36, h, 0.42), marbleMat);
    postR.position.set(w / 2, h / 2, 0);
    postR.castShadow = true;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.4, 0.44), marbleMat);
    topBar.position.set(0, h, 0);
    colGroup.add(postL, postR, topBar);

    if (bent) {
      const overhang = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.4, 2.2), marbleMat);
      overhang.position.set(0, h + 0.6, 0.9);
      overhang.rotation.x = 0.55;
      colGroup.add(overhang);
    }

    colGroup.position.set(x, 0.84, 0);
    return colGroup;
  };

  group.add(
    makeColumn(0, 9.8, 2.8, true),
    makeColumn(-3.4, 7.4, 1.8, false),
    makeColumn(3.4, 7.4, 1.8, false),
    makeColumn(-5.8, 5.2, 1.4, false),
    makeColumn(5.8, 5.2, 1.4, false),
  );

  group.add(makeContactShadow(tex.contactShadow, 22, 17));
  return group;
}

export function createArchBridge(tex: TextureBundle): THREE.Group {
  const group = new THREE.Group();
  const roadMat = new THREE.MeshStandardMaterial({ map: tex.asphalt, roughness: 0.85, metalness: 0.05 });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: 0.3,
    metalness: 0.72,
    clearcoat: 0.7,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65, metalness: 0.1 });

  // Deck spanning across Hatirjheel water channel
  const deck = new THREE.Mesh(new THREE.BoxGeometry(36, 0.7, 13), concreteMat);
  deck.position.y = 0.85;
  deck.receiveShadow = true;
  const roadTop = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 10.6), roadMat);
  roadTop.position.y = 1.24;
  roadTop.receiveShadow = true;
  group.add(deck, roadTop);

  // Twin Hatirjheel-style soaring steel arches
  for (const zOff of [-5.8, 5.8]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-16, 1.0, zOff),
      new THREE.Vector3(-8, 7.2, zOff),
      new THREE.Vector3(0, 9.4, zOff),
      new THREE.Vector3(8, 7.2, zOff),
      new THREE.Vector3(16, 1.0, zOff),
    ]);
    const arch = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.42, 8, false), steelMat);
    arch.castShadow = true;
    group.add(arch);
  }

  return group;
}

export function createStreetLamp(isNightGlow = false): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.75 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: isNightGlow ? 2.2 : 0.4,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 6.2, 8), poleMat);
  pole.position.y = 3.1;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), poleMat);
  arm.position.set(0.65, 6.05, 0);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.25), bulbMat);
  lamp.position.set(1.18, 5.94, 0);
  group.add(pole, arm, lamp);
  return group;
}

export function createBazarStall(tex: TextureBundle, variant = 0): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: variant === 0 ? 0x059669 : 0xd97706,
    roughness: 0.78,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: variant === 0 ? 0xfacc15 : 0xbe185d,
    roughness: 0.78,
  });

  group.add(makeContactShadow(tex.contactShadow, 4.4, 3.0));

  // Bamboo corner poles
  for (const [px, pz] of [
    [-1.7, -0.8],
    [1.7, -0.8],
    [-1.7, 0.8],
    [1.7, 0.8],
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.6, 6), woodMat);
    pole.position.set(px, 1.3, pz);
    pole.castShadow = true;
    group.add(pole);
  }

  // Wooden bazar display table
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 1.45), woodMat);
  tableTop.position.set(0, 0.92, 0.15);
  tableTop.castShadow = true;
  const tableSkirt = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 0.78, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 }),
  );
  tableSkirt.position.set(0, 0.45, 0.15);
  group.add(tableTop, tableSkirt);

  // Slanted bazar canopy
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.1, 2.2), canopyMat);
  roof.position.set(0, 2.55, 0.05);
  roof.rotation.x = 0.12;
  roof.castShadow = true;
  const valance = new THREE.Mesh(new THREE.BoxGeometry(3.98, 0.24, 0.12), stripeMat);
  valance.position.set(0, 2.38, 1.08);
  group.add(roof, valance);

  // Baskets of tomatoes, green veggies, lemons, and rice sacks
  const basketMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.9 });
  const produceColors = [0xdc2626, 0x16a34a, 0xfacc15, 0xf97316];
  for (let i = 0; i < 4; i++) {
    const bx = -1.2 + i * 0.8;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.24, 10), basketMat);
    basket.position.set(bx, 1.1, 0.18);
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: produceColors[i], roughness: 0.6 }),
    );
    mound.position.set(bx, 1.18, 0.18);
    group.add(basket, mound);
  }

  // Hanging yellow market bulb
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 1.7 }),
  );
  bulb.position.set(0, 2.32, 0.35);
  group.add(bulb);

  return group;
}

