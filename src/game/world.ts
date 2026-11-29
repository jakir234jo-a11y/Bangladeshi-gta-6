import * as THREE from 'three';
import type { MissionDef, ShopDef } from '../types/game';
import {
  createArchBridge,
  createBazarStall,
  createChaStall,
  createDhakaBuilding,
  createFuchkaCart,
  createShaheedMinar,
  createStreetLamp,
} from './models';
import { SHOP_SIGN_SPECS, type TextureBundle } from './textures';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldData {
  worldGroup: THREE.Group;
  colliders: BoxCollider[];
  shops: ShopDef[];
  missions: MissionDef[];
  roadCenters: number[];
  waterUniforms: { uTime: { value: number } };
  lampMeshes: THREE.Mesh[];
  updateLighting: (
    timeOfDay: number,
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    playerX: number,
    playerZ: number,
  ) => void;
  getDistrictName: (x: number, z: number) => string;
}

export const ROAD_CENTERS = [-120, -45, 45, 120];
export const ROAD_WIDTH = 13;

export function buildDhakaWorld(tex: TextureBundle, isSoftwareGl: boolean): WorldData {
  const worldGroup = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const shops: ShopDef[] = [];
  const lampMeshes: THREE.Mesh[] = [];
  const waterUniforms = { uTime: { value: 0 } };

  // 1. Extended Ground Plane (never floating in void)
  const groundMat = new THREE.MeshStandardMaterial({
    map: tex.grass,
    roughness: 0.92,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(760, 760), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // 2. City Concrete Base Blocks (Sidewalks raised +0.02 above road)
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: tex.sidewalk,
    roughness: 0.88,
    metalness: 0.04,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: tex.curb,
    roughness: 0.78,
    metalness: 0.05,
  });

  // 3. Roads (North-South and East-West Avenues)
  const roadMatNS = new THREE.MeshStandardMaterial({
    map: tex.asphalt,
    roughness: 0.85,
    metalness: 0.06,
  });
  tex.asphalt.repeat.set(1, 22);

  for (const rx of ROAD_CENTERS) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 340), roadMatNS);
    road.rotation.x = -Math.PI / 2;
    road.position.set(rx, 0.01, 0);
    road.receiveShadow = true;
    worldGroup.add(road);
  }

  const roadTexEW = tex.asphalt.clone();
  roadTexEW.needsUpdate = true;
  roadTexEW.repeat.set(1, 22);
  const roadMatEW = new THREE.MeshStandardMaterial({
    map: roadTexEW,
    roughness: 0.85,
    metalness: 0.06,
  });

  for (const rz of ROAD_CENTERS) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 340), roadMatEW);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = Math.PI / 2;
    road.position.set(0, 0.015, rz);
    road.receiveShadow = true;
    worldGroup.add(road);
  }

  // East Island Boulevard & 3 Bridges across Hatirjheel Lake (z = -120, 0, 120)
  const eastIslandRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 340), roadMatNS);
  eastIslandRoad.rotation.x = -Math.PI / 2;
  eastIslandRoad.position.set(208, 0.014, 0);
  eastIslandRoad.receiveShadow = true;
  worldGroup.add(eastIslandRoad);

  for (const bz of [-120, 0, 120]) {
    const bridgeConnector = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 110), roadMatEW);
    bridgeConnector.rotation.x = -Math.PI / 2;
    bridgeConnector.rotation.z = Math.PI / 2;
    bridgeConnector.position.set(175, 0.013, bz);
    bridgeConnector.receiveShadow = true;
    worldGroup.add(bridgeConnector);
  }

  // 4. Hatirjheel Shimmering Water Channel on the East Flank (x = 148..198)
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e7490,
    roughness: 0.14,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  if (!isSoftwareGl) {
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.z += sin(position.x * 0.25 + uTime * 2.1) * 0.12 + cos(position.y * 0.3 + uTime * 1.6) * 0.1;`,
        );
    };
  }
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(50, 420, 24, 48), waterMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(172, -0.18, 0);
  lake.receiveShadow = true;
  worldGroup.add(lake);

  // Hatirjheel Arch Bridges spanning the lake at z = 0, -120, 120
  for (const bz of [-120, 0, 120]) {
    const bridge = createArchBridge(tex);
    bridge.position.set(172, 0, bz);
    worldGroup.add(bridge);
  }

  // 5. Central Shaheed Minar Cultural Plaza (x: -36..36, z: -36..36)
  const plazaFloor = new THREE.Mesh(new THREE.BoxGeometry(68, 0.14, 68), sidewalkMat);
  plazaFloor.position.set(0, 0.07, 0);
  plazaFloor.receiveShadow = true;
  worldGroup.add(plazaFloor);

  const brickCourtyard = new THREE.Mesh(
    new THREE.BoxGeometry(34, 0.18, 30),
    new THREE.MeshStandardMaterial({ map: tex.plaza, roughness: 0.85 }),
  );
  brickCourtyard.position.set(0, 0.1, 0);
  brickCourtyard.receiveShadow = true;
  worldGroup.add(brickCourtyard);

  const minar = createShaheedMinar(tex);
  minar.position.set(0, 0.18, -4);
  worldGroup.add(minar);
  colliders.push({ minX: -10.5, maxX: 10.5, minZ: -12, maxZ: 4 });

  // 6. City Blocks with Dhaka Buildings, Shops & Sidewalks
  const blockRanges: Array<[number, number]> = [
    [-108, -56],
    [-34, 34],
    [56, 108],
  ];

  let bSeed = 0;
  for (let bx = 0; bx < blockRanges.length; bx++) {
    for (let bz = 0; bz < blockRanges.length; bz++) {
      const [x0, x1] = blockRanges[bx];
      const [z0, z1] = blockRanges[bz];
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const bw = x1 - x0;
      const bd = z1 - z0;

      // Skip center block (reserved for Shaheed Minar Park)
      if (bx === 1 && bz === 1) continue;

      // Raised sidewalk slab + red-white curb border
      const pad = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.16, bd), sidewalkMat);
      pad.position.set(cx, 0.08, cz);
      pad.receiveShadow = true;
      worldGroup.add(pad);

      const curbRim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.14, bd + 0.4), curbMat);
      curbRim.position.set(cx, 0.07, cz);
      worldGroup.add(curbRim);

      // Subdivide each block into 4 Bangladeshi buildings with shops facing the avenues
      const subPositions: Array<{ dx: number; dz: number; w: number; d: number; face: 'N' | 'S' | 'E' | 'W' }> = [
        { dx: -bw * 0.24, dz: -bd * 0.24, w: bw * 0.4, d: bd * 0.4, face: 'N' },
        { dx: bw * 0.24, dz: -bd * 0.24, w: bw * 0.4, d: bd * 0.4, face: 'E' },
        { dx: -bw * 0.24, dz: bd * 0.24, w: bw * 0.4, d: bd * 0.4, face: 'W' },
        { dx: bw * 0.24, dz: bd * 0.24, w: bw * 0.4, d: bd * 0.4, face: 'S' },
      ];

      for (const sub of subPositions) {
        bSeed++;
        const h = bx === 2 ? 18 + ((bSeed * 7) % 24) : 11 + ((bSeed * 5) % 14);
        const signIdx = bSeed % SHOP_SIGN_SPECS.length;
        const facadeIdx = (bx === 2 ? 2 : bSeed) % tex.facades.length;
        const building = createDhakaBuilding(tex, sub.w, sub.d, h, facadeIdx, signIdx, sub.face);
        const px = cx + sub.dx;
        const pz = cz + sub.dz;
        building.position.set(px, 0.16, pz);
        worldGroup.add(building);

        colliders.push({
          minX: px - sub.w / 2 - 0.3,
          maxX: px + sub.w / 2 + 0.3,
          minZ: pz - sub.d / 2 - 0.3,
          maxZ: pz + sub.d / 2 + 0.3,
        });

        // Register first 8 distinct street shops as interactive healing / hangout spots
        if (shops.length < 10 && bSeed % 3 === 0) {
          const spec = SHOP_SIGN_SPECS[signIdx];
          const offset = 3.2;
          const sx = sub.face === 'E' ? px + sub.w / 2 + offset : sub.face === 'W' ? px - sub.w / 2 - offset : px;
          const sz = sub.face === 'S' ? pz + sub.d / 2 + offset : sub.face === 'N' ? pz - sub.d / 2 - offset : pz;
          const cat: ShopDef['category'] =
            signIdx === 0
              ? 'cha'
              : signIdx === 1
                ? 'biryani'
                : signIdx === 5
                  ? 'fuchka'
                  : signIdx === 2
                    ? 'pharmacy'
                    : 'grocery';
          shops.push({
            id: `shop_${shops.length}`,
            nameBn: spec.bn,
            nameEn: spec.en,
            category: cat,
            x: sx,
            z: sz,
            healAmount: cat === 'biryani' ? 100 : cat === 'pharmacy' ? 75 : 35,
            cost: cat === 'biryani' ? 150 : cat === 'pharmacy' ? 80 : 25,
          });
        }
      }
    }
  }

  // 7. Street-Side Cha Stalls & Fuchka Vans around Shaheed Minar & Old Dhaka Bazaar
  const chaSpots: Array<[number, number, number, string, string]> = [
    [-26, 26, Math.PI * 0.25, 'রহমান চা স্টল', 'Rahman Cha Stall'],
    [26, 26, -Math.PI * 0.25, 'টিএসসি চা আড্ডা', 'TSC Cha Adda'],
    [-55, -20, Math.PI / 2, 'নিউমার্কেট চা কর্নার', 'New Market Cha'],
    [55, 22, -Math.PI / 2, 'গুলশান চা ও কফি', 'Gulshan Cha House'],
  ];
  chaSpots.forEach(([x, z, rotY, nameBn, nameEn], i) => {
    const stall = createChaStall(tex, i % 2 === 0 ? 0 : 1);
    stall.position.set(x, 0.14, z);
    stall.rotation.y = rotY;
    worldGroup.add(stall);
    colliders.push({ minX: x - 1.9, maxX: x + 1.9, minZ: z - 1.3, maxZ: z + 1.3 });
    shops.push({
      id: `cha_${i}`,
      nameBn,
      nameEn,
      category: 'cha',
      x: x + Math.sin(rotY) * 3.0,
      z: z + Math.cos(rotY) * 3.0,
      healAmount: 40,
      cost: 20,
    });
  });

  const fuchkaSpots: Array<[number, number, number]> = [
    [-22, -26, 0],
    [22, -26, Math.PI],
    [132, 18, -Math.PI / 2],
  ];
  fuchkaSpots.forEach(([x, z, rotY], i) => {
    const cart = createFuchkaCart(tex);
    cart.position.set(x, 0.08, z);
    cart.rotation.y = rotY;
    worldGroup.add(cart);
    shops.push({
      id: `fuchka_${i}`,
      nameBn: 'মামা ফুচকা ভ্যান',
      nameEn: 'Mama Fuchka Van',
      category: 'fuchka',
      x: x + 2.4,
      z,
      healAmount: 30,
      cost: 30,
    });
  });

  // 7b. Dhaka Kacha Bazar Stalls (Fresh Vegetable, Fruit & Spice Market)
  const bazarSpots: Array<[number, number, number, string, string]> = [
    [-29, 10, Math.PI * 0.5, 'শহীদ মিনার কাঁচাবাজার', 'Shaheed Minar Bazar'],
    [29, 10, -Math.PI * 0.5, 'টিএসসি ফল ও সবজি বাজার', 'TSC Fresh Bazar'],
    [-55, 55, 0, 'পুরান ঢাকা কাঁচাবাজার', 'Old Dhaka Kacha Bazar'],
  ];
  bazarSpots.forEach(([x, z, rotY, nameBn, nameEn], i) => {
    const bazar = createBazarStall(tex, i % 2);
    bazar.position.set(x, 0.14, z);
    bazar.rotation.y = rotY;
    worldGroup.add(bazar);
    colliders.push({ minX: x - 2.1, maxX: x + 2.1, minZ: z - 1.3, maxZ: z + 1.3 });
    shops.push({
      id: `bazar_${i}`,
      nameBn,
      nameEn,
      category: 'grocery',
      x: x + Math.sin(rotY) * 2.8,
      z: z + Math.cos(rotY) * 2.8,
      healAmount: 45,
      cost: 30,
    });
  });

  // 8. Streetlamps along Avenues
  for (const rx of ROAD_CENTERS) {
    for (let z = -140; z <= 140; z += 35) {
      if (ROAD_CENTERS.some((rz) => Math.abs(z - rz) < 12)) continue;
      const lamp = createStreetLamp(true);
      lamp.position.set(rx - 8, 0, z);
      worldGroup.add(lamp);
      const bulb = lamp.children[2] as THREE.Mesh;
      if (bulb) lampMeshes.push(bulb);
    }
  }

  // 9. Instanced Tropical Trees: Krishnochura (flame-red blossoms) & Palms (InstancedMesh)
  const treePlacements: Array<{ x: number; z: number; scale: number; isKrishno: boolean }> = [];
  // Central park & lakeside trees
  for (let i = 0; i < 65; i++) {
    const angle = (i / 65) * Math.PI * 2;
    if (i < 16) {
      treePlacements.push({
        x: Math.cos(angle) * 28,
        z: Math.sin(angle) * 28,
        scale: 0.9 + (i % 3) * 0.15,
        isKrishno: i % 2 === 0,
      });
    } else if (i < 40) {
      treePlacements.push({
        x: 138 + ((i * 7) % 6),
        z: -155 + (i - 16) * 13,
        scale: 0.95 + (i % 4) * 0.12,
        isKrishno: i % 3 === 0,
      });
    } else {
      // Natural perimeter forest grove beyond the avenues
      const px = Math.cos(angle) * (195 + (i % 5) * 14);
      const pz = Math.sin(angle) * (195 + (i % 4) * 14);
      if (Math.abs(pz) > 16) {
        treePlacements.push({
          x: px,
          z: pz,
          scale: 1.05 + (i % 4) * 0.15,
          isKrishno: i % 3 === 1,
        });
      }
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 4.2, 7);
  trunkGeo.translate(0, 2.1, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePlacements.length);
  trunkInst.castShadow = true;

  const crownGeo = new THREE.DodecahedronGeometry(2.4, 1);
  crownGeo.translate(0, 4.8, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treePlacements.length);
  crownInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  treePlacements.forEach((tp, idx) => {
    dummy.position.set(tp.x, 0, tp.z);
    dummy.rotation.y = idx * 0.9;
    dummy.scale.setScalar(tp.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    crownInst.setMatrixAt(idx, dummy.matrix);

    if (tp.isKrishno) {
      cColor.setHex(idx % 4 === 1 ? 0xef4444 : 0xf97316); // Vibrant Krishnochura red-orange
    } else {
      cColor.setHex(idx % 2 === 0 ? 0x15803d : 0x166534); // Lush tropical green
    }
    crownInst.setColorAt(idx, cColor);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  worldGroup.add(trunkInst, crownInst);

  // 10. Open-World Bangladeshi Missions
  const missions: MissionDef[] = [
    {
      id: 'm_biryani',
      titleBn: 'কাচ্চি বিরিয়ানি ডেলিভারি',
      titleEn: 'Kacchi Express Delivery',
      description: 'Deliver hot Old Dhaka Kacchi Biryani to Gulshan Avenue before it cools!',
      type: 'delivery',
      startX: -45,
      startZ: 28,
      targetX: 120,
      targetZ: -95,
      reward: 450,
      timeLimit: 75,
    },
    {
      id: 'm_cng',
      titleBn: 'হাতিরঝিল সিএনজি ভাড়া',
      titleEn: 'Hatirjheel CNG Fare',
      description: 'Rush passenger from Shaheed Minar Chowk across the Hatirjheel Arch Bridge!',
      type: 'cng_fare',
      startX: 14,
      startZ: 34,
      targetX: 205,
      targetZ: 0,
      reward: 350,
      timeLimit: 65,
    },
    {
      id: 'm_race',
      titleBn: 'ঢাকা মিডনাইট স্ট্রিট রেস',
      titleEn: 'Dhaka Midnight Sprint',
      description: 'Tear through the 4 major Dhaka avenues and beat the city clock!',
      type: 'race',
      startX: 45,
      startZ: 45,
      targetX: -120,
      targetZ: -120,
      reward: 800,
      timeLimit: 90,
    },
  ];

  // Time-of-Day Dynamic GTA-6 Atmosphere Updater
  const skyColor = new THREE.Color();
  const dawnSky = new THREE.Color(0xfdba74);
  const noonSky = new THREE.Color(0x7dd3fc);
  const sunsetSky = new THREE.Color(0xfb7185); // Iconic GTA 6 Vice magenta-amber sky
  const nightSky = new THREE.Color(0x0b1026);

  const sunColor = new THREE.Color();
  const warmSun = new THREE.Color(0xfff1d6);
  const sunsetSun = new THREE.Color(0xff7e47);
  const moonTint = new THREE.Color(0x6366f1);

  const updateLighting = (
    timeOfDay: number,
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    playerX: number,
    playerZ: number,
  ) => {
    const t = ((timeOfDay % 1) + 1) % 1;
    // 0.00 = midnight, 0.25 = dawn, 0.50 = noon, 0.75 = GTA6 sunset, 1.0 = midnight
    let isNight = false;
    if (t < 0.22) {
      skyColor.copy(nightSky);
      isNight = true;
    } else if (t < 0.32) {
      skyColor.lerpColors(nightSky, dawnSky, (t - 0.22) / 0.1);
    } else if (t < 0.45) {
      skyColor.lerpColors(dawnSky, noonSky, (t - 0.32) / 0.13);
    } else if (t < 0.68) {
      skyColor.copy(noonSky);
    } else if (t < 0.8) {
      skyColor.lerpColors(noonSky, sunsetSky, (t - 0.68) / 0.12);
    } else if (t < 0.9) {
      skyColor.lerpColors(sunsetSky, nightSky, (t - 0.8) / 0.1);
      isNight = t > 0.85;
    } else {
      skyColor.copy(nightSky);
      isNight = true;
    }

    scene.background = skyColor;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(skyColor);
      scene.fog.density = isNight ? 0.0046 : 0.0032;
    }

    const sunAngle = (t - 0.25) * Math.PI * 2;
    const elev = Math.sin(sunAngle);
    const sunDist = 90;
    sunLight.position.set(
      playerX + Math.cos(sunAngle) * sunDist,
      Math.max(18, elev * sunDist),
      playerZ + 45,
    );
    sunLight.target.position.set(playerX, 0, playerZ);
    sunLight.target.updateMatrixWorld();

    if (elev > 0.15) {
      sunColor.lerpColors(sunsetSun, warmSun, Math.min(1, elev * 1.4));
      sunLight.color.copy(sunColor);
      sunLight.intensity = 1.05 + elev * 0.75;
      hemiLight.intensity = 0.62 + elev * 0.32;
      hemiLight.color.setHex(0x93c5fd);
      hemiLight.groundColor.setHex(0x4b5563);
    } else if (elev > -0.1) {
      sunLight.color.copy(sunsetSun);
      sunLight.intensity = 0.85;
      hemiLight.intensity = 0.55;
      hemiLight.color.setHex(0xf472b6);
      hemiLight.groundColor.setHex(0x1e293b);
    } else {
      sunLight.color.copy(moonTint);
      sunLight.intensity = 0.48;
      hemiLight.intensity = 0.42;
      hemiLight.color.setHex(0x312e81);
      hemiLight.groundColor.setHex(0x0f172a);
    }

    const glowStrength = isNight || elev < 0.1 ? 2.4 : 0.2;
    for (const bulb of lampMeshes) {
      const mat = bulb.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = glowStrength;
    }
  };

  const getDistrictName = (x: number, z: number): string => {
    if (x > 145) return 'হাতিরঝিল ব্রিজ · Hatirjheel';
    if (Math.abs(x) < 40 && Math.abs(z) < 40) return 'শহীদ মিনার চত্বর · Shaheed Minar';
    if (x < -45) return 'পুরান ঢাকা বাজার · Old Dhaka';
    if (x > 45 && z < 0) return 'গুলশান অ্যাভিনিউ · Gulshan';
    if (z > 45) return 'মতিঝিল · Motijheel';
    return 'শাহবাগ মোড় · Shahbagh';
  };

  return {
    worldGroup,
    colliders,
    shops,
    missions,
    roadCenters: ROAD_CENTERS,
    waterUniforms,
    lampMeshes,
    updateLighting,
    getDistrictName,
  };
}
