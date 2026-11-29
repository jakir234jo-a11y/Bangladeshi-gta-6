import * as THREE from 'three';

export interface ShopSignSpec {
  bn: string;
  en: string;
  bg: string;
  accent: string;
  text: string;
}

export const SHOP_SIGN_SPECS: ShopSignSpec[] = [
  { bn: 'রহমান চা স্টল', en: 'RAHMAN CHA & SNACKS', bg: '#0f4c3a', accent: '#f59e0b', text: '#fffbeb' },
  { bn: 'বিসমিল্লাহ বিরিয়ানি', en: 'KACCHI & TEHARI HOUSE', bg: '#7f1d1d', accent: '#fbbf24', text: '#fef3c7' },
  { bn: 'মা-বাবা ফার্মেসি', en: '24H MEDICINE & CARE', bg: '#1e3a8a', accent: '#22c55e', text: '#ffffff' },
  { bn: 'ঢাকা ফ্যাশন হাউস', en: 'PANJABI · SAREE · BOUTIQUE', bg: '#581c87', accent: '#ec4899', text: '#fdf2f8' },
  { bn: 'ভাই ভাই ভ্যারাইটি', en: 'MUDI DOKAN & COLD DRINKS', bg: '#065f46', accent: '#38bdf8', text: '#ecfdf5' },
  { bn: 'মামা ফুচকা ও হালিম', en: 'DHAKA STREET CHOTPOTI', bg: '#9a3412', accent: '#fde047', text: '#fff7ed' },
  { bn: 'পদ্মা ইলেকট্রনিক্স', en: 'MOBILE · LED · REPAIR', bg: '#0f172a', accent: '#06b6d4', text: '#e0f2fe' },
  { bn: 'সোনার বাংলা বই ঘর', en: 'BOOKS · STATIONERY · PRESS', bg: '#14532d', accent: '#f43f5e', text: '#f0fdf4' },
];

export interface TextureBundle {
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  curb: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  plaza: THREE.CanvasTexture;
  tinRoof: THREE.CanvasTexture;
  rickshawArt: THREE.CanvasTexture;
  busLivery: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  facades: THREE.CanvasTexture[];
  shopSigns: THREE.CanvasTexture[];
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureBundle(maxAnisotropy: number): TextureBundle {
  const created: THREE.Texture[] = [];

  // 1. Dhaka Asphalt Road
  const [roadC, roadCtx] = makeCanvas(512, 512);
  roadCtx.fillStyle = '#262930';
  roadCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const v = 32 + ((i * 29) % 24);
    roadCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    roadCtx.fillRect(x, y, 2, 2);
  }
  // Subtle tire tracks
  roadCtx.fillStyle = 'rgba(15,17,22,0.28)';
  roadCtx.fillRect(90, 0, 64, 512);
  roadCtx.fillRect(358, 0, 64, 512);
  // Center double yellow lines
  roadCtx.fillStyle = '#eab308';
  roadCtx.fillRect(247, 0, 6, 512);
  roadCtx.fillRect(259, 0, 6, 512);
  // Dashed lane / rickshaw lane edge markings
  roadCtx.fillStyle = '#e2e8f0';
  for (let y = 16; y < 512; y += 64) {
    roadCtx.fillRect(22, y, 6, 36);
    roadCtx.fillRect(484, y, 6, 36);
  }
  const asphalt = finalizeColorTex(roadC, maxAnisotropy, 1, 1);
  created.push(asphalt);

  // 2. Sidewalk concrete paver
  const [swC, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#9ca3af';
  swCtx.fillRect(0, 0, 256, 256);
  swCtx.strokeStyle = '#6b7280';
  swCtx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 64) {
    swCtx.beginPath();
    swCtx.moveTo(x, 0);
    swCtx.lineTo(x, 256);
    swCtx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    swCtx.beginPath();
    swCtx.moveTo(0, y);
    swCtx.lineTo(256, y);
    swCtx.stroke();
  }
  const sidewalk = finalizeColorTex(swC, maxAnisotropy, 4, 4);
  created.push(sidewalk);

  // 3. Red & White Bangladeshi Curb
  const [curbC, curbCtx] = makeCanvas(256, 64);
  for (let i = 0; i < 4; i++) {
    curbCtx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
    curbCtx.fillRect(i * 64, 0, 64, 64);
  }
  const curb = finalizeColorTex(curbC, maxAnisotropy, 6, 1);
  created.push(curb);

  // 4. Tropical Lush Grass
  const [grC, grCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#2d6a3e';
  grCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    grCtx.fillStyle = i % 3 === 0 ? '#3a7d44' : i % 3 === 1 ? '#245530' : '#4d8b55';
    grCtx.fillRect(x, y, 3, 3);
  }
  const grass = finalizeColorTex(grC, maxAnisotropy, 12, 12);
  created.push(grass);

  // 5. Shaheed Minar Red-Brick & Marble Courtyard Plaza
  const [plC, plCtx] = makeCanvas(256, 256);
  plCtx.fillStyle = '#b4533c';
  plCtx.fillRect(0, 0, 256, 256);
  plCtx.strokeStyle = '#7c2d12';
  plCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 256; x += 64) {
      plCtx.strokeRect(x + offset, y, 64, 32);
    }
  }
  const plaza = finalizeColorTex(plC, maxAnisotropy, 8, 8);
  created.push(plaza);

  // 6. Corrugated Tin Roof (টিনের চাল)
  const [tinC, tinCtx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 16) {
    const grad = tinCtx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.5, '#94a3b8');
    grad.addColorStop(1, '#334155');
    tinCtx.fillStyle = grad;
    tinCtx.fillRect(x, 0, 16, 256);
  }
  // Subtle rust patina
  tinCtx.fillStyle = 'rgba(154, 52, 18, 0.22)';
  tinCtx.fillRect(0, 24, 256, 18);
  tinCtx.fillRect(0, 180, 256, 26);
  const tinRoof = finalizeColorTex(tinC, maxAnisotropy, 2, 2);
  created.push(tinRoof);

  // 7. Authentic Bangladeshi Rickshaw Art Canopy Texture
  const [rkC, rkCtx] = makeCanvas(512, 256);
  rkCtx.fillStyle = '#be185d';
  rkCtx.fillRect(0, 0, 512, 256);
  // Gold & emerald borders
  rkCtx.strokeStyle = '#facc15';
  rkCtx.lineWidth = 14;
  rkCtx.strokeRect(10, 10, 492, 236);
  rkCtx.strokeStyle = '#10b981';
  rkCtx.lineWidth = 6;
  rkCtx.strokeRect(22, 22, 468, 212);
  // Floral / Lotus & Starburst motifs
  const flowerColors = ['#fde047', '#22d3ee', '#4ade80', '#fb923c', '#f8fafc'];
  for (let i = 0; i < 6; i++) {
    const cx = 68 + i * 76;
    const cy = i % 2 === 0 ? 110 : 146;
    for (let p = 0; p < 8; p++) {
      const ang = (p / 8) * Math.PI * 2;
      rkCtx.fillStyle = flowerColors[(i + p) % flowerColors.length];
      rkCtx.beginPath();
      rkCtx.ellipse(cx + Math.cos(ang) * 20, cy + Math.sin(ang) * 20, 11, 6, ang, 0, Math.PI * 2);
      rkCtx.fill();
    }
    rkCtx.fillStyle = '#dc2626';
    rkCtx.beginPath();
    rkCtx.arc(cx, cy, 10, 0, Math.PI * 2);
    rkCtx.fill();
  }
  // Decorative Bengali banner text
  rkCtx.fillStyle = '#fef08a';
  rkCtx.font = 'bold 24px sans-serif';
  rkCtx.textAlign = 'center';
  rkCtx.fillText('★ সোনার বাংলা ★', 256, 56);
  const rickshawArt = finalizeColorTex(rkC, maxAnisotropy, 1, 1);
  created.push(rickshawArt);

  // 8. Lal-Sobuj Dhaka Bus Livery
  const [busC, busCtx] = makeCanvas(512, 256);
  busCtx.fillStyle = '#047857';
  busCtx.fillRect(0, 0, 512, 256);
  busCtx.fillStyle = '#dc2626';
  busCtx.fillRect(0, 128, 512, 64);
  busCtx.fillStyle = '#facc15';
  busCtx.fillRect(0, 120, 512, 8);
  busCtx.fillRect(0, 192, 512, 6);
  busCtx.fillStyle = '#ffffff';
  busCtx.font = 'bold 28px sans-serif';
  busCtx.textAlign = 'center';
  busCtx.fillText('ঢাকা সিটি এক্সপ্রেস · DHAKA METRO', 256, 170);
  const busLivery = finalizeColorTex(busC, maxAnisotropy, 1, 1);
  created.push(busLivery);

  // 9. Soft Radial Contact Shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const rad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  rad.addColorStop(0, 'rgba(0,0,0,0.68)');
  rad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = rad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeColorTex(shC, 1, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  created.push(contactShadow);

  // 10. Dhaka Building Facades (4 distinctive palettes)
  const facadeConfigs = [
    { wall: '#c25e42', trim: '#f5e6d3', windowGlow: '#fde68a' }, // Terracotta Brick
    { wall: '#e7dcc8', trim: '#78716c', windowGlow: '#bae6fd' }, // Cream Concrete
    { wall: '#334155', trim: '#0ea5e9', windowGlow: '#fef08a' }, // Gulshan Glass Tower
    { wall: '#d97706', trim: '#fef3c7', windowGlow: '#fed7aa' }, // Warm Mustard Plaster
  ];

  const facades = facadeConfigs.map((cfg) => {
    const [fC, fCtx] = makeCanvas(256, 512);
    fCtx.fillStyle = cfg.wall;
    fCtx.fillRect(0, 0, 256, 512);
    // Horizontal floor bands
    for (let y = 0; y < 512; y += 64) {
      fCtx.fillStyle = cfg.trim;
      fCtx.fillRect(0, y, 256, 6);
    }
    // Windows with grilles
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 4; col++) {
        const wx = 18 + col * 60;
        const wy = 16 + row * 64;
        fCtx.fillStyle = '#1e293b';
        fCtx.fillRect(wx, wy, 40, 38);
        fCtx.fillStyle = (row + col) % 3 === 0 ? cfg.windowGlow : '#0f172a';
        fCtx.fillRect(wx + 4, wy + 4, 32, 30);
        // Window grille bars
        fCtx.fillStyle = '#334155';
        fCtx.fillRect(wx + 18, wy + 4, 3, 30);
        fCtx.fillRect(wx + 4, wy + 18, 32, 3);
      }
    }
    const tex = finalizeColorTex(fC, maxAnisotropy, 1, 1);
    created.push(tex);
    return tex;
  });

  // 11. Bengali Shop Signboards
  const shopSigns = SHOP_SIGN_SPECS.map((spec) => {
    const [sC, sCtx] = makeCanvas(512, 160);
    sCtx.fillStyle = spec.bg;
    sCtx.fillRect(0, 0, 512, 160);
    sCtx.strokeStyle = spec.accent;
    sCtx.lineWidth = 10;
    sCtx.strokeRect(8, 8, 496, 144);
    // Decorative corner dots
    sCtx.fillStyle = spec.accent;
    sCtx.fillRect(16, 16, 14, 14);
    sCtx.fillRect(482, 16, 14, 14);
    sCtx.fillRect(16, 130, 14, 14);
    sCtx.fillRect(482, 130, 14, 14);
    // Bengali title
    sCtx.fillStyle = spec.text;
    sCtx.font = 'bold 42px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText(spec.bn, 256, 62);
    // English subtitle
    sCtx.fillStyle = spec.accent;
    sCtx.font = 'bold 20px sans-serif';
    sCtx.fillText(spec.en, 256, 118);

    const tex = finalizeColorTex(sC, maxAnisotropy, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    created.push(tex);
    return tex;
  });

  return {
    asphalt,
    sidewalk,
    curb,
    grass,
    plaza,
    tinRoof,
    rickshawArt,
    busLivery,
    contactShadow,
    facades,
    shopSigns,
    dispose: () => {
      for (const t of created) t.dispose();
    },
  };
}
