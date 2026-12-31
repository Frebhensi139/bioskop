import * as THREE from "three";
import { BANNER_ITEM, POSTER_ITEMS, STUDIO_VIDEOS } from "./config.js";
import { EXTERNAL_PBR_TEXTURES } from "./realismAssets.js";
import {
  createVideoOrCanvasScreen,
  createAspectCorrectDisplay,
  createCarpetTexture,
  createMarbleTexture,
  createWoodTexture,
  createAcousticWallTexture,
  createFabricTexture,
  createPlasterTexture,
  createLeafTexture,
  createDoorPanelTexture,
  createGoldPanelTexture,
  createMenuBoardTexture,
  applyOptionalExternalTexture,
  createDialogBubble,
  createTextSprite,
} from "./textures.js";
import { createAvatar, createPropMesh } from "./avatar.js";

/**
 * Membangun seluruh lingkungan bioskop Lumière Cinema 3D:
 * - Lobi Utama lapang: konter gabungan Loket Tiket & Konsesi di kiri, sofa lounge di kanan
 * - NPC Petugas Loket + NPC Petugas Pintu Studio 1 & Studio 2 (wajib serahkan 1 tiket per pemain!)
 * - Pintu kayu tetap SOLID baik saat tertutup maupun terbuka
 * - Layar Studio 1 & Studio 2 lurus & belum diputar sampai tombol Putar ditekan
 */
export function buildCinemaWorld(scene, interactions) {
  const npcs = [];
  const npcBubbles = []; // { sprite, pos, dist }
  const world = {
    doors: {},
    seats: {},
    screens: {},
    studioGates: {},
    gateDialogs: {}, // { studio_1: { entry, defaultText, timer } }
    getAreaName(x, z) {
      if (z > -2) return "Lobi Utama";
      if (z > -8.2) return "Koridor Studio";
      return x < 0 ? "Studio 1" : "Studio 2";
    },
  };

  // --- PENCAHAYAAN ---
  scene.background = new THREE.Color("#0c101b");
  scene.fog = new THREE.Fog("#0c101b", 18, 48);

  const hemi = new THREE.HemisphereLight("#fff7e6", "#23293a", 1.15);
  scene.add(hemi);

  const lobbyLight = new THREE.PointLight("#ffe4b5", 22, 24, 1.3);
  lobbyLight.position.set(0, 4.6, 4.2);
  lobbyLight.castShadow = true;
  scene.add(lobbyLight);

  const lobbyLightLeft = new THREE.PointLight("#ffd6a5", 14, 16, 1.4);
  lobbyLightLeft.position.set(-6.5, 4.2, 4.0);
  scene.add(lobbyLightLeft);

  const corridorLight = new THREE.PointLight("#fde68a", 14, 18, 1.5);
  corridorLight.position.set(0, 3.8, -5.0);
  scene.add(corridorLight);

  // Lampu dinding (sconce) hangat agar lobi & koridor lebih realistis
  function addWallSconce(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.36, 0.05),
      new THREE.MeshStandardMaterial({ color: "#c9973e", roughness: 0.3, metalness: 0.8 })
    );
    const bulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.055, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: "#fff7ed", emissive: "#f59e0b", emissiveIntensity: 0.85, roughness: 0.25 })
    );
    bulb.position.z = 0.08;
    g.add(plate, bulb);
    scene.add(g);
  }
  addWallSconce(-9.86, 2.9, 1.2, Math.PI / 2);
  addWallSconce(-9.86, 2.9, 7.6, Math.PI / 2);
  addWallSconce(9.86, 2.9, 1.2, -Math.PI / 2);
  addWallSconce(9.86, 2.9, 7.6, -Math.PI / 2);
  addWallSconce(-2.6, 2.9, -8.0, 0);
  addWallSconce(2.6, 2.9, -8.0, 0);

  // --- MATERIAL BERSAMA (PROCEDURAL PBR REALISM) ---
  const marbleTex = createMarbleTexture();
  marbleTex.repeat.set(5, 4);
  const lobbyFloorMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    bumpMap: marbleTex,
    bumpScale: 0.015,
    roughness: 0.22,
    metalness: 0.1,
  });

  const carpetTex = createCarpetTexture("#2a1220", "#5c1f35", "#d4a44a");
  carpetTex.repeat.set(6, 3);
  const carpetMat = new THREE.MeshStandardMaterial({
    map: carpetTex,
    bumpMap: carpetTex,
    bumpScale: 0.035,
    roughness: 0.95,
  });

  const studio2CarpetTex = createCarpetTexture("#0d2230", "#164e63", "#38bdf8");
  studio2CarpetTex.repeat.set(5, 5);
  const studio2CarpetMat = new THREE.MeshStandardMaterial({
    map: studio2CarpetTex,
    bumpMap: studio2CarpetTex,
    bumpScale: 0.035,
    roughness: 0.95,
  });

  const acousticTex = createAcousticWallTexture("#1c1e28", "#0d0f16");
  acousticTex.repeat.set(5, 2);
  const wallMat = new THREE.MeshStandardMaterial({
    map: acousticTex,
    bumpMap: acousticTex,
    bumpScale: 0.045,
    roughness: 0.85,
  });

  const plasterTex = createPlasterTexture("#2f222a");
  plasterTex.repeat.set(4, 2);
  const warmWallMat = new THREE.MeshStandardMaterial({
    map: plasterTex,
    bumpMap: plasterTex,
    bumpScale: 0.025,
    roughness: 0.82,
  });

  const woodTex = createWoodTexture("#4e2f20", "#2d180e");
  woodTex.repeat.set(2, 1);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    bumpMap: woodTex,
    bumpScale: 0.028,
    roughness: 0.52,
    metalness: 0.05,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: "#e0b354",
    roughness: 0.24,
    metalness: 0.84,
  });

  // Terapkan tekstur PBR eksternal dari internet jika user mengisi realismAssets.js
  applyOptionalExternalTexture(lobbyFloorMat, EXTERNAL_PBR_TEXTURES.marbleFloor, 5, 4);
  applyOptionalExternalTexture(woodMat, EXTERNAL_PBR_TEXTURES.walnutWood, 2, 1);
  applyOptionalExternalTexture(wallMat, EXTERNAL_PBR_TEXTURES.acousticWall, 5, 2);
  applyOptionalExternalTexture(warmWallMat, EXTERNAL_PBR_TEXTURES.plasterWall, 4, 2);
  applyOptionalExternalTexture(carpetMat, EXTERNAL_PBR_TEXTURES.cinemaCarpet, 6, 3);
  const glassMat = new THREE.MeshStandardMaterial({
    color: "#c7e6ff",
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    metalness: 0.2,
  });

  function addWall(x, y, z, w, h, d, mat = wallMat, collide = true, id = "wall") {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (collide) interactions.registerCollider(mesh, id);
    return mesh;
  }

  // --- LANTAI ---
  const lobbyFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), lobbyFloorMat);
  lobbyFloor.rotation.x = -Math.PI / 2;
  lobbyFloor.position.set(0, 0, 4);
  lobbyFloor.receiveShadow = true;
  scene.add(lobbyFloor);

  const runnerRug = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.02, 11.4), carpetMat);
  runnerRug.position.set(0, 0.01, 3.8);
  runnerRug.receiveShadow = true;
  scene.add(runnerRug);

  const corridorFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 6.2), carpetMat);
  corridorFloor.rotation.x = -Math.PI / 2;
  corridorFloor.position.set(0, 0, -5.1);
  corridorFloor.receiveShadow = true;
  scene.add(corridorFloor);

  const s1Floor = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 13.8), carpetMat);
  s1Floor.rotation.x = -Math.PI / 2;
  s1Floor.position.set(-6.2, 0, -15.1);
  s1Floor.receiveShadow = true;
  scene.add(s1Floor);

  const s2Floor = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 13.8), studio2CarpetMat);
  s2Floor.rotation.x = -Math.PI / 2;
  s2Floor.position.set(6.2, 0, -15.1);
  s2Floor.receiveShadow = true;
  scene.add(s2Floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 36),
    new THREE.MeshStandardMaterial({ color: "#10131e", roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 5.2, -6);
  scene.add(ceiling);

  // --- DINDING LUAR LOBI & KORIDOR ---
  addWall(0, 2.6, 10.1, 20.4, 5.2, 0.35, warmWallMat, true, "wall_front");
  addWall(-10.1, 2.6, 1.0, 0.35, 5.2, 18.6, warmWallMat, true, "wall_left");
  addWall(10.1, 2.6, 1.0, 0.35, 5.2, 18.6, warmWallMat, true, "wall_right");

  addWall(-6.6, 2.6, -2.0, 6.8, 5.2, 0.35, warmWallMat, true, "part_left");
  addWall(6.6, 2.6, -2.0, 6.8, 5.2, 0.35, warmWallMat, true, "part_right");
  addWall(0, 4.3, -2.0, 6.4, 1.8, 0.35, woodMat, false);

  // --- BANNER UTAMA & POSTER BERASIO ASLI ---
  const mainBanner = createAspectCorrectDisplay(BANNER_ITEM, 5.8, 1.85, true);
  mainBanner.position.set(0, 4.25, -1.78);
  scene.add(mainBanner);

  const pLobby1 = createAspectCorrectDisplay(POSTER_ITEMS[0], 1.75, 2.6, false);
  pLobby1.position.set(-4.9, 2.45, -1.78);
  scene.add(pLobby1);

  const pLobby2 = createAspectCorrectDisplay(POSTER_ITEMS[1], 1.75, 2.6, false);
  pLobby2.position.set(4.9, 2.45, -1.78);
  scene.add(pLobby2);

  const pCorr1 = createAspectCorrectDisplay(POSTER_ITEMS[2], 1.45, 2.15, false);
  pCorr1.position.set(-9.86, 2.2, -5.1);
  pCorr1.rotation.y = Math.PI / 2;
  scene.add(pCorr1);

  const pCorr2 = createAspectCorrectDisplay(POSTER_ITEMS[3], 1.45, 2.15, false);
  pCorr2.position.set(9.86, 2.2, -5.1);
  pCorr2.rotation.y = -Math.PI / 2;
  scene.add(pCorr2);

  // --- KONTER GABUNGAN: LOKET TIKET & KONSESI (SISI KIRI) ---
  const combinedCounter = new THREE.Group();
  combinedCounter.position.set(-7.6, 0, 4.0);

  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.04, 6.8), woodMat);
  counterBase.position.y = 0.52;
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;
  combinedCounter.add(counterBase);

  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.08, 7.0),
    new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.25 })
  );
  counterTop.position.y = 1.06;
  combinedCounter.add(counterTop);

  const ticketGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 2.5), glassMat);
  ticketGlass.position.set(0.62, 1.6, 1.75);
  combinedCounter.add(ticketGlass);

  const ticketTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 2.6), brassMat);
  ticketTopTrim.position.set(0.62, 2.12, 1.75);
  combinedCounter.add(ticketTopTrim);

  // Panel LED hangat di depan konter (gaya bioskop modern)
  const frontGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.72, 6.5),
    new THREE.MeshStandardMaterial({
      color: "#fffbeb",
      emissive: "#fde68a",
      emissiveIntensity: 0.55,
      roughness: 0.3,
    })
  );
  frontGlow.position.set(0.84, 0.52, 0);
  combinedCounter.add(frontGlow);

  // --- HEADER MODERN "CONCESSIONS" & LAYAR MENU DIGITAL BIRU (SEPERTI REFERENSI) ---
  const fasciaGroup = new THREE.Group();
  fasciaGroup.position.set(-2.22, 0, 0); // menempel di dinding kiri di belakang konter

  const goldPanelTex = createGoldPanelTexture();
  goldPanelTex.repeat.set(3.2, 1);
  const fasciaPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 1.55, 10.6),
    new THREE.MeshStandardMaterial({
      map: goldPanelTex,
      bumpMap: goldPanelTex,
      bumpScale: 0.02,
      roughness: 0.45,
      metalness: 0.25,
    })
  );
  fasciaPanel.position.set(0, 4.18, 0);
  fasciaGroup.add(fasciaPanel);

  // Lis LED kuning hangat di atas dan bawah fascia
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: "#fef3c7",
    emissive: "#fbbf24",
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });
  const topLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 10.6), ledStripMat);
  topLed.position.set(0.04, 4.97, 0);
  const botLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 10.6), ledStripMat);
  botLed.position.set(0.04, 3.39, 0);
  fasciaGroup.add(topLed, botLed);

  // Lampu LED vertikal tipis tersebar elegan di panel atas
  const vLightPositions = [-4.2, -2.9, -1.6, -0.3, 1.0, 2.3, 3.6, 4.7];
  vLightPositions.forEach((vz, idx) => {
    const vl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.05), ledStripMat);
    vl.position.set(0.16, idx % 2 === 0 ? 4.48 : 3.92, vz);
    fasciaGroup.add(vl);
  });

  // Helper teks STATIS menempel rata di permukaan dinding (bukan Sprite yang ikut muter & terpotong!)
  function createStaticSignMesh(text, width, height, { font = "800 92px system-ui, sans-serif", color = "#fcd34d", bg = "transparent", border = null, glow = false } = {}) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = Math.max(128, Math.round(1024 * (height / width)));
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (bg !== "transparent") {
      ctx.fillStyle = bg;
      ctx.fillRect(4, 4, c.width - 8, c.height - 8);
    }
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, c.width - 10, c.height - 10);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (glow) {
      ctx.shadowColor = "rgba(251, 191, 36, 0.75)";
      ctx.shadowBlur = 18;
    }
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(text, c.width / 2, c.height / 2 + 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  }

  // Tulisan emas STATIS "CONCESSIONS" menempel rata di panel atas
  const concTitle = createStaticSignMesh("C O N C E S S I O N S", 5.2, 0.62, {
    font: "800 84px system-ui, sans-serif",
    color: "#fde047",
    glow: true,
  });
  concTitle.rotation.y = Math.PI / 2;
  concTitle.position.set(0.165, 3.84, 0.0);
  fasciaGroup.add(concTitle);

  // Deretan 4 layar menu digital biru menyala
  const menuBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.05, 8.6),
    new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.4 })
  );
  menuBack.position.set(0.04, 2.75, 0);
  fasciaGroup.add(menuBack);

  for (let i = 0; i < 4; i++) {
    const menuTex = createMenuBoardTexture(i);
    const menuScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.02, 0.88),
      new THREE.MeshBasicMaterial({ map: menuTex })
    );
    menuScreen.rotation.y = Math.PI / 2;
    menuScreen.position.set(0.13, 2.75, -3.15 + i * 2.1);
    fasciaGroup.add(menuScreen);
  }

  // Label STATIS ORDER 1 / ORDER 2 / PICK UP di bawah layar menu
  const orderTags = [
    { label: "ORDER 1", z: 2.15 },
    { label: "ORDER 2", z: 0.25 },
    { label: "PICK UP", z: -2.05 },
  ];
  for (const ot of orderTags) {
    const s = createStaticSignMesh(ot.label, 1.25, 0.26, {
      font: "800 112px system-ui, sans-serif",
      color: "#fde047",
      bg: "rgba(15, 23, 42, 0.85)",
      border: "rgba(250, 204, 21, 0.7)",
    });
    s.rotation.y = Math.PI / 2;
    s.position.set(0.15, 2.08, ot.z);
    fasciaGroup.add(s);
  }

  combinedCounter.add(fasciaGroup);

  // --- ETALASE KACA JAJANAN BIOSKOP DI ATAS / DEPAN STAND ---
  const showcase = new THREE.Group();
  showcase.position.set(0.32, 1.1, -0.35);

  const scMetalMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.8 });
  const scGlassMat = new THREE.MeshStandardMaterial({
    color: "#e0f2fe",
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.15,
  });

  // Alas & atap etalase
  const scBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 1.55), scMetalMat);
  scBase.position.y = 0.04;
  const scTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 1.55), scMetalMat);
  scTop.position.set(-0.04, 0.78, 0);
  const scShelf = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.025, 1.48), scGlassMat);
  scShelf.position.set(-0.02, 0.41, 0);
  const scFrontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 1.52), scGlassMat);
  scFrontGlass.position.set(0.32, 0.41, 0);
  const scSideL = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.72, 0.03), scGlassMat);
  scSideL.position.set(0, 0.41, 0.76);
  const scSideR = scSideL.clone();
  scSideR.position.z = -0.76;
  // Lampu kecil hangat di dalam etalase
  const scLightBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 1.38), ledStripMat);
  scLightBar.position.set(0.08, 0.74, 0);
  showcase.add(scBase, scTop, scShelf, scFrontGlass, scSideL, scSideR, scLightBar);

  // Jajanan rak bawah: Nachos, Hotdog, Kotak Cokelat
  const nachoTrayMat = new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.7 });
  const chipMat = new THREE.MeshStandardMaterial({ color: "#fbbf24", roughness: 0.75 });
  const bunMat = new THREE.MeshStandardMaterial({ color: "#d97706", roughness: 0.78 });
  const sausageMat = new THREE.MeshStandardMaterial({ color: "#991b1b", roughness: 0.45 });
  const chocoColors = ["#7c2d12", "#be123c", "#1d4ed8", "#15803d"];

  // 2 porsi Nachos + keju
  for (const nz of [-0.46, -0.14]) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.2), nachoTrayMat);
    tray.position.set(0.0, 0.105, nz);
    showcase.add(tray);
    for (let k = 0; k < 4; k++) {
      const chip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 3), chipMat);
      chip.position.set((k % 2 - 0.5) * 0.08, 0.15, nz + (k < 2 ? -0.04 : 0.04));
      chip.rotation.z = (k % 2 === 0 ? 0.5 : -0.5);
      showcase.add(chip);
    }
  }

  // 2 Hotdog
  for (const hz of [0.22, 0.5]) {
    const bun = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 10), bunMat);
    bun.rotation.z = Math.PI / 2;
    bun.position.set(0.0, 0.13, hz);
    const dog = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.17, 6, 10), sausageMat);
    dog.rotation.z = Math.PI / 2;
    dog.position.set(0.0, 0.16, hz);
    showcase.add(bun, dog);
  }

  // Jajanan rak atas: Donat warna-warni & kotak permen
  const donutFlavors = ["#ec4899", "#92400e", "#fde047"];
  donutFlavors.forEach((col, i) => {
    const d = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.03, 10, 16),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.42 })
    );
    d.rotation.x = Math.PI / 2;
    d.position.set(-0.02, 0.455, -0.48 + i * 0.22);
    showcase.add(d);
  });

  chocoColors.forEach((col, i) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.05, 0.12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
    );
    box.position.set(0.02, 0.45 + (i % 2) * 0.055, 0.18 + Math.floor(i / 2) * 0.2);
    showcase.add(box);
  });

  combinedCounter.add(showcase);

  // Botol minuman dingin dekoratif rapi di ujung kanan konter
  const bottleColors = ["#22c55e", "#ef4444", "#0284c7"];
  bottleColors.forEach((col, idx) => {
    const bt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.048, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.88 })
    );
    bt.position.set(0.32, 1.21, -2.85 - idx * 0.14);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.035, 10),
      new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.3 })
    );
    cap.position.set(0.32, 1.335, -2.85 - idx * 0.14);
    combinedCounter.add(bt, cap);
  });

  scene.add(combinedCounter);
  combinedCounter.updateWorldMatrix(true, true);
  interactions.registerCollider(counterBase, "combined_counter_base");

  // 1) NPC Petugas Tiket (seragam hitam wanita depan)
  const npcTicket = createAvatar("Petugas Tiket", "#14161c", "ticket_black_female");
  npcTicket.root.position.set(-9.0, 0, 5.7);
  npcTicket.root.rotation.y = Math.PI / 2;
  scene.add(npcTicket.root);
  npcs.push({ avatar: npcTicket, greeted: false });
  const ticketBubble = createDialogBubble("Ada yang bisa dibantu? Mau beli tiket studio mana?");
  ticketBubble.position.set(-8.8, 2.72, 5.7);
  ticketBubble.visible = false;
  scene.add(ticketBubble);
  npcBubbles.push({ sprite: ticketBubble, pos: new THREE.Vector3(-8.8, 0, 5.7), maxDist: 4.0 });

  // 2) NPC Penjaga Stand Popcorn & Soda (apron garis cokelat-putih + topi koki)
  const npcSnack = createAvatar("Penjaga Stand", "#f8fafc", "concession_apron");
  npcSnack.root.position.set(-9.0, 0, 2.65);
  npcSnack.root.rotation.y = Math.PI / 2;
  scene.add(npcSnack.root);
  npcs.push({ avatar: npcSnack, greeted: false });
  const snackBubble = createDialogBubble("Silakan popcorn hangat & soda segarnya!");
  snackBubble.position.set(-8.8, 2.92, 2.65);
  snackBubble.visible = false;
  scene.add(snackBubble);
  npcBubbles.push({ sprite: snackBubble, pos: new THREE.Vector3(-8.8, 0, 2.65), maxDist: 4.0 });

  // --- MESIN POPCORN & MESIN SODA DI BELAKANG PENJAGA STAND ---
  const backShelf = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.92, 3.2), woodMat);
  backShelf.position.set(-9.65, 0.46, 2.6);
  scene.add(backShelf);

  // Mesin Popcorn klasik
  const popMachine = new THREE.Group();
  popMachine.position.set(-9.65, 0.92, 3.35);
  const pmBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.72), new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.4 }));
  pmBase.position.y = 0.125;
  const pmGlass = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.66), glassMat);
  pmGlass.position.y = 0.57;
  const pmPile = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.54), new THREE.MeshStandardMaterial({ color: "#fde68a", roughness: 0.85 }));
  pmPile.position.y = 0.37;
  const pmRoof = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.78), new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.35 }));
  pmRoof.position.y = 0.98;
  const pmTrim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.8), brassMat);
  pmTrim.position.y = 0.9;
  popMachine.add(pmBase, pmGlass, pmPile, pmRoof, pmTrim);
  scene.add(popMachine);

  // Mesin Dispenser Soda
  const sodaMachine = new THREE.Group();
  sodaMachine.position.set(-9.65, 0.92, 1.9);
  const smBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.92, 0.86),
    new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.35, metalness: 0.65 })
  );
  smBody.position.y = 0.46;
  const smPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.38, 0.74),
    new THREE.MeshStandardMaterial({ color: "#0284c7", emissive: "#0369a1", emissiveIntensity: 0.55 })
  );
  smPanel.position.set(0.28, 0.66, 0);
  sodaMachine.add(smBody, smPanel);
  for (let i = -1; i <= 1; i++) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.14, 10), brassMat);
    nozzle.position.set(0.32, 0.38, i * 0.22);
    sodaMachine.add(nozzle);
  }
  scene.add(sodaMachine);

  const ticketMarker = createPropMesh("ticket");
  ticketMarker.position.set(-6.95, 1.15, 5.7);
  ticketMarker.scale.setScalar(1.6);
  scene.add(ticketMarker);
  interactions.registerInteractable({
    id: "ticket_booth",
    type: "ticket",
    label: "Beli Tiket Bioskop",
    object3D: ticketMarker,
    padding: 0.55,
  });

  const popcornProp = createPropMesh("popcorn");
  popcornProp.position.set(-6.95, 1.24, 2.25);
  popcornProp.scale.setScalar(1.38);
  scene.add(popcornProp);
  interactions.registerInteractable({
    id: "pickup_popcorn",
    type: "pickup",
    label: "Ambil Popcorn",
    object3D: popcornProp,
    padding: 0.35,
    data: { item: "popcorn" },
  });

  const sodaProp = createPropMesh("soda");
  sodaProp.position.set(-6.95, 1.24, 1.65);
  sodaProp.scale.setScalar(1.38);
  scene.add(sodaProp);
  interactions.registerInteractable({
    id: "pickup_soda",
    type: "pickup",
    label: "Ambil Minuman Soda",
    object3D: sodaProp,
    padding: 0.35,
    data: { item: "soda" },
  });

  // --- KURSI / SOFA LOUNGE REALISTIS DI SAMPING KANAN ---
  function addLoungeSofa(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const sofaTex = createFabricTexture("#7f1d1d");
    sofaTex.repeat.set(2, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: sofaTex,
      bumpMap: sofaTex,
      bumpScale: 0.025,
      roughness: 0.88,
    });
    applyOptionalExternalTexture(mat, EXTERNAL_PBR_TEXTURES.velvetFabric, 2, 1);
    const cushionMat = new THREE.MeshStandardMaterial({
      map: sofaTex,
      bumpMap: sofaTex,
      bumpScale: 0.02,
      color: "#991b1b",
      roughness: 0.86,
    });
    const pillowMat = new THREE.MeshStandardMaterial({ color: "#e5c17b", roughness: 0.78 });

    // Kaki kayu + ujung kuningan
    for (const lx of [-0.95, 0.95]) {
      for (const lz of [-0.3, 0.3]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.14, 10), woodMat);
        leg.position.set(lx, 0.07, lz);
        g.add(leg);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.025, 0.04, 10), brassMat);
        cap.position.set(lx, 0.02, lz);
        g.add(cap);
      }
    }

    // Rangka bawah
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.86), woodMat);
    frame.position.y = 0.2;
    frame.castShadow = true;
    frame.receiveShadow = true;
    g.add(frame);

    // 2 bantalan duduk terpisah
    for (const cx of [-0.48, 0.48]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.72), cushionMat);
      seat.position.set(cx, 0.37, 0.04);
      seat.castShadow = true;
      g.add(seat);
    }

    // Sandaran empuk & 2 bantalan punggung
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.68, 0.18), mat);
    back.position.set(0, 0.62, -0.34);
    back.castShadow = true;
    g.add(back);
    for (const cx of [-0.48, 0.48]) {
      const bCush = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.12), cushionMat);
      bCush.position.set(cx, 0.66, -0.2);
      bCush.rotation.x = -0.1;
      g.add(bCush);
    }

    // Sandaran tangan kiri & kanan
    for (const ax of [-1.02, 1.02]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.84), mat);
      arm.position.set(ax, 0.48, 0);
      arm.castShadow = true;
      g.add(arm);
    }

    // Bantal hias emas
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.1), pillowMat);
    p1.position.set(-0.74, 0.6, -0.06);
    p1.rotation.set(-0.2, 0.35, 0.12);
    g.add(p1);
    const p2 = p1.clone();
    p2.position.set(0.74, 0.6, -0.06);
    p2.rotation.set(-0.2, -0.35, -0.12);
    g.add(p2);

    scene.add(g);
    interactions.registerCollider(g, `sofa_${x}_${z}`);
  }
  addLoungeSofa(8.5, 2.6, -Math.PI / 2);
  addLoungeSofa(8.5, 5.6, -Math.PI / 2);

  // Meja samping marmer dengan lis kuningan
  const sideTableGroup = new THREE.Group();
  sideTableGroup.position.set(7.1, 0, 4.1);
  const sideTableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 28), lobbyFloorMat);
  sideTableTop.position.y = 0.48;
  sideTableTop.castShadow = true;
  const sideTableRim = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.022, 10, 28), brassMat);
  sideTableRim.rotation.x = Math.PI / 2;
  sideTableRim.position.y = 0.48;
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.46, 18), woodMat);
  tableLeg.position.y = 0.23;
  const tableFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 24), brassMat);
  tableFoot.position.y = 0.02;
  sideTableGroup.add(sideTableTop, sideTableRim, tableLeg, tableFoot);
  scene.add(sideTableGroup);
  interactions.registerCollider(sideTableTop, "lounge_side_table");

  const loungeLabel = createTextSprite("LOUNGE SAMPING", {
    fontSize: 26,
    bg: "rgba(15, 23, 42, 0.72)",
    borderColor: "#f5b942",
    scale: 0.005,
  });
  loungeLabel.position.set(8.2, 2.35, 4.1);
  scene.add(loungeLabel);

  const leafTex = createLeafTexture();
  function addPlant(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.22, 0.56, 24),
      new THREE.MeshStandardMaterial({ color: "#d6d3d1", roughness: 0.48 })
    );
    pot.position.y = 0.28;
    pot.castShadow = true;
    g.add(pot);

    const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.018, 8, 24), brassMat);
    potRim.rotation.x = Math.PI / 2;
    potRim.position.y = 0.55;
    g.add(potRim);

    // Tanah naik sedikit di atas permukaan atas pot (0.56) supaya TIDAK z-fighting / belang!
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.285, 0.285, 0.03, 22),
      new THREE.MeshStandardMaterial({ color: "#3d2516", roughness: 0.96 })
    );
    soil.position.y = 0.568;
    g.add(soil);

    const stemMat = new THREE.MeshStandardMaterial({ color: "#543a2c", roughness: 0.88 });
    const leafMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      roughness: 0.52,
      side: THREE.DoubleSide,
    });

    // Bentuk daun meruncing alami (ShapeGeometry, bukan kotak persegi!)
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.14, 0.12, 0.11, 0.32);
    leafShape.quadraticCurveTo(0.06, 0.46, 0, 0.54);
    leafShape.quadraticCurveTo(-0.06, 0.46, -0.11, 0.32);
    leafShape.quadraticCurveTo(-0.14, 0.12, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
    // Normalisasi UV agar tekstur tulang daun rapi di tengah
    const posAttr = leafGeo.attributes.position;
    const uvAttr = leafGeo.attributes.uv;
    for (let j = 0; j < posAttr.count; j++) {
      const lx = posAttr.getX(j);
      const ly = posAttr.getY(j);
      uvAttr.setXY(j, lx / 0.28 + 0.5, ly / 0.54);
    }

    // Gunakan grup cabang lokal per-daun agar mekar merata 360° tanpa menumpuk ke satu sisi!
    const leafCount = 10;
    for (let i = 0; i < leafCount; i++) {
      const ang = (i / leafCount) * Math.PI * 2 + (i % 2) * 0.15;
      const stemLen = 0.44 + (i % 3) * 0.15;

      const branch = new THREE.Group();
      branch.position.set(0, 0.56, 0);
      branch.rotation.y = ang;

      const stemPivot = new THREE.Group();
      stemPivot.rotation.x = 0.28 + (i % 3) * 0.12; // miring keluar ke arah +Z lokal

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.019, stemLen, 6), stemMat);
      stem.position.y = stemLen / 2;
      stemPivot.add(stem);

      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.y = stemLen - 0.02; // pangkal daun menempel tepat di ujung batang!
      leaf.rotation.x = 0.72 + (i % 2) * 0.18;
      leaf.scale.setScalar(0.82 + (i % 3) * 0.14);
      leaf.castShadow = true;
      stemPivot.add(leaf);

      branch.add(stemPivot);
      g.add(branch);
    }
    scene.add(g);
    interactions.registerCollider(pot, `plant_${x}_${z}`);
  }
  addPlant(-8.8, 8.6);
  addPlant(8.8, 8.6);
  addPlant(-8.8, -0.6);
  addPlant(8.8, -0.6);

  // --- DINDING PEMISAH KORIDOR & STUDIO 1 / STUDIO 2 ---
  addWall(-9.6, 2.6, -8.2, 4.8, 5.2, 0.35, wallMat, true, "s1_front_l");
  addWall(-2.6, 2.6, -8.2, 5.2, 5.2, 0.35, wallMat, true, "s1_front_r");
  addWall(-6.2, 3.85, -8.2, 2.0, 2.7, 0.35, wallMat, false);

  addWall(2.6, 2.6, -8.2, 5.2, 5.2, 0.35, wallMat, true, "s2_front_l");
  addWall(9.6, 2.6, -8.2, 4.8, 5.2, 0.35, wallMat, true, "s2_front_r");
  addWall(6.2, 3.85, -8.2, 2.0, 2.7, 0.35, wallMat, false);

  addWall(-12.0, 2.6, -15.1, 0.35, 5.2, 14.2, wallMat, true, "s1_outer");
  addWall(12.0, 2.6, -15.1, 0.35, 5.2, 14.2, wallMat, true, "s2_outer");
  addWall(0, 2.6, -15.1, 0.55, 5.2, 14.2, wallMat, true, "studio_divider");
  addWall(0, 2.6, -22.0, 24.4, 5.2, 0.35, wallMat, true, "studio_back");

  // --- PINTU SOLID & NPC PENARIK TIKET DI DEPAN STUDIO ---
  function addGuardedStudioDoor({ doorId, studioKey, x, z, labelText, npcColor }) {
    const sign = createTextSprite(labelText, {
      fontSize: 30,
      bg: "rgba(15, 23, 42, 0.88)",
      borderColor: "#f5b942",
      scale: 0.0055,
    });
    sign.position.set(x, 3.35, z + 0.32);
    scene.add(sign);

    const pivot = new THREE.Group();
    pivot.position.set(x - 0.98, 0, z);

    // Kusen kayu di sekeliling pintu
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.44), woodMat);
    frameL.position.set(x - 1.03, 1.3, z);
    const frameR = frameL.clone();
    frameR.position.x = x + 1.03;
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.44), woodMat);
    frameT.position.set(x, 2.55, z);
    scene.add(frameL, frameR, frameT);

    const doorPanelTex = createDoorPanelTexture();
    const doorMat = new THREE.MeshStandardMaterial({
      map: doorPanelTex,
      bumpMap: doorPanelTex,
      bumpScale: 0.03,
      roughness: 0.45,
      metalness: 0.1,
    });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.96, 2.48, 0.14), doorMat);
    leaf.position.set(0.98, 1.24, 0);
    leaf.castShadow = true;
    pivot.add(leaf);

    // Jendela bulat kecil (porthole) khas pintu studio bioskop
    const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 10, 20), brassMat);
    portRing.position.set(0.98, 1.72, 0.08);
    const portGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.165, 20),
      new THREE.MeshStandardMaterial({ color: "#bae6fd", emissive: "#0c4a6e", emissiveIntensity: 0.35, roughness: 0.15 })
    );
    portGlass.position.set(0.98, 1.72, 0.081);
    pivot.add(portRing, portGlass);

    // Plat dorong & handle kuningan
    const pushPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.02), brassMat);
    pushPlate.position.set(1.7, 1.15, 0.08);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 12), brassMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(1.66, 1.15, 0.13);
    pivot.add(pushPlate, handle);

    scene.add(pivot);

    // Daun pintu SELALU SOLID (baik saat tertutup maupun terbuka!)
    const collider = interactions.registerCollider(leaf, `collider_${doorId}`, true);

    // Gerbang tiket per-pemain tepat di ambang pintu (aktif jika pemain ini BELUM menyerahkan tiket!)
    const gateBox = new THREE.Box3(
      new THREE.Vector3(x - 1.0, 0, z - 0.22),
      new THREE.Vector3(x + 1.0, 2.5, z + 0.22)
    );
    world.studioGates[studioKey] = interactions.registerCollider(gateBox, `gate_${studioKey}`, true);

    // NPC Penjaga Pintu / Penarik Tiket di samping kanan pintu
    const npc = createAvatar(`Petugas ${labelText}`, npcColor, "usher_black_male");
    npc.root.position.set(x + 1.55, 0, z + 0.95);
    npc.root.rotation.y = 0; // Menghadap koridor/lobi
    npc.setHeldItem("ticket");
    scene.add(npc.root);
    npcs.push({ avatar: npc, greeted: false });
    const defaultMsg =
      studioKey === "studio_1"
        ? "Tunjukkan tiket Studio 1 ya, silakan masuk!"
        : "Ada tiket Studio 2? Serahkan di sini ya!";
    const gateBubble = createDialogBubble(defaultMsg);
    gateBubble.position.set(x + 1.55, 2.75, z + 0.95);
    gateBubble.visible = false;
    scene.add(gateBubble);
    const bubbleEntry = {
      sprite: gateBubble,
      pos: new THREE.Vector3(x + 1.55, 0, z + 0.95),
      maxDist: 4.0,
      forceShowUntil: 0,
    };
    npcBubbles.push(bubbleEntry);
    world.gateDialogs[studioKey] = { entry: bubbleEntry, defaultText: defaultMsg, timer: null, npc };
    interactions.registerCollider(npc.root, `collider_npc_${studioKey}`);

    // Hanya NPC ini yang bisa diinteraksikan untuk menyerahkan tiket & membuka pintu!
    interactions.registerInteractable({
      id: `npc_gate_${studioKey}`,
      type: "npc_ticket",
      label: `Serahkan Tiket (${labelText})`,
      object3D: npc.root,
      padding: 0.35,
      data: { studioKey, labelText },
    });

    world.doors[doorId] = {
      pivot,
      leaf,
      collider,
      isOpen: false,
      currentAngle: 0,
      targetAngle: 0,
    };
  }

  addGuardedStudioDoor({
    doorId: "door_studio_1",
    studioKey: "studio_1",
    x: -6.2,
    z: -8.2,
    labelText: "STUDIO 1",
    npcColor: "#9f1239",
  });
  addGuardedStudioDoor({
    doorId: "door_studio_2",
    studioKey: "studio_2",
    x: 6.2,
    z: -8.2,
    labelText: "STUDIO 2",
    npcColor: "#0e7490",
  });

  // --- KURSI BIOSKOP & LAYAR STUDIO (AWALNYA DIJEDA SEMUA) ---
  function buildStudio({
    centerX,
    screenId,
    title,
    seatColor,
    accent,
    rows,
    cols,
    rowSpacing,
    colSpacing,
    seatPrefix,
  }) {
    const sLight = new THREE.PointLight(accent, 9, 18, 1.5);
    sLight.position.set(centerX, 4.4, -13.5);
    scene.add(sLight);

    const videoUrl = STUDIO_VIDEOS[screenId]?.videoUrl || "";
    const screenData = createVideoOrCanvasScreen(title, accent, videoUrl);
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 4.8375),
      screenData.material
    );
    screenMesh.position.set(centerX, 2.75, -21.65);
    screenMesh.rotation.set(0, 0, 0);
    scene.add(screenMesh);

    const screenFrame = new THREE.Mesh(
      new THREE.BoxGeometry(8.95, 5.15, 0.12),
      new THREE.MeshStandardMaterial({ color: "#05070b", roughness: 0.6 })
    );
    screenFrame.position.set(centerX, 2.75, -21.74);
    screenFrame.rotation.set(0, 0, 0);
    scene.add(screenFrame);

    world.screens[screenId] = {
      title,
      updater: screenData.update,
      setSource: screenData.setSource,
      playing: false, // Semua film belum dimulai sampai diputar!
    };

    // Panel Kontrol Putar/Jeda Film
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.12, 0.35), brassMat);
    stand.position.set(centerX - 3.9, 0.56, -9.6);
    scene.add(stand);
    const btnMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.18, 0.08),
      new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.6 })
    );
    btnMesh.position.set(centerX - 3.9, 1.16, -9.46);
    scene.add(btnMesh);
    interactions.registerCollider(stand, `ctrl_${screenId}`);
    interactions.registerInteractable({
      id: `toggle_${screenId}`,
      type: "screen",
      label: `Putar/Jeda Film (${title})`,
      object3D: stand,
      padding: 0.25,
      data: { screenId },
    });

    const seatTex = createFabricTexture(seatColor);
    const seatMat = new THREE.MeshStandardMaterial({
      map: seatTex,
      bumpMap: seatTex,
      bumpScale: 0.025,
      roughness: 0.88,
    });
    const armMat = new THREE.MeshStandardMaterial({ color: "#1f2430", roughness: 0.4 });
    const startZ = -17.2;

    for (let r = 0; r < rows; r++) {
      const z = startZ + r * rowSpacing;
      const stepY = r * 0.22;
      const totalW = (cols - 1) * colSpacing;

      for (let c = 0; c < cols; c++) {
        const aisleOffset = c >= cols / 2 ? 0.5 : -0.5;
        const x = centerX - totalW / 2 + c * colSpacing + aisleOffset;
        const seatId = `${seatPrefix}_R${r + 1}C${c + 1}`;

        const chair = new THREE.Group();
        chair.position.set(x, stepY, z);

        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.62), seatMat);
        cushion.position.set(0, 0.42, 0);
        cushion.castShadow = true;
        chair.add(cushion);

        const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.16), seatMat);
        backrest.position.set(0, 0.84, 0.25);
        backrest.castShadow = true;
        chair.add(backrest);

        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.52), armMat);
        armL.position.set(-0.36, 0.62, 0.04);
        const armR = armL.clone();
        armR.position.x = 0.36;
        chair.add(armL, armR);

        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.38, 12), armMat);
        base.position.set(0, 0.19, 0.04);
        chair.add(base);

        scene.add(chair);
        chair.updateWorldMatrix(true, true);
        interactions.registerCollider(chair, `collider_${seatId}`);

        interactions.registerInteractable({
          id: seatId,
          type: "seat",
          label: `Duduk di Kursi ${r + 1}-${c + 1}`,
          object3D: chair,
          padding: 0.08,
          data: { seatId },
        });

        world.seats[seatId] = {
          sitPos: new THREE.Vector3(x, stepY + 0.08, z),
          standPos: new THREE.Vector3(x, 0, z + 0.9),
          lookYaw: 0,
          occupantId: null,
        };
      }
    }
  }

  buildStudio({
    centerX: -6.2,
    screenId: "screen_studio_1",
    title: "Na Willa",
    seatColor: "#991b1b",
    accent: "#e11d48",
    rows: 3,
    cols: 6,
    rowSpacing: 1.9,
    colSpacing: 1.05,
    seatPrefix: "S1",
  });

  buildStudio({
    centerX: 6.2,
    screenId: "screen_studio_2",
    title: "Last Christmas",
    seatColor: "#0e7490",
    accent: "#06b6d4",
    rows: 2,
    cols: 5,
    rowSpacing: 2.0,
    colSpacing: 1.15,
    seatPrefix: "S2",
  });


  world.setGateDialog = function (studioKey, text, ok) {
    const d = world.gateDialogs[studioKey];
    if (!d) return;
    const oldSprite = d.entry.sprite;
    const borderColor = ok ? "#22c55e" : "#ef4444";
    const nextSprite = createDialogBubble(text, 0.0044, borderColor);
    nextSprite.position.copy(oldSprite.position);
    scene.remove(oldSprite);
    scene.add(nextSprite);
    d.entry.sprite = nextSprite;
    d.entry.forceShowUntil = performance.now() + 3600;
    d.npc?.triggerReaction(ok ? "nod" : "shake", 1050);
    clearTimeout(d.timer);
    d.timer = setTimeout(() => {
      const resetSprite = createDialogBubble(d.defaultText, 0.0042, "#f5b942");
      resetSprite.position.copy(d.entry.sprite.position);
      scene.remove(d.entry.sprite);
      scene.add(resetSprite);
      d.entry.sprite = resetSprite;
      d.entry.forceShowUntil = 0;
    }, 3600);
  };

  function update(dt, timeSec, playerPos) {
    for (const d of Object.values(world.doors)) {
      d.targetAngle = d.isOpen ? -Math.PI * 0.56 : 0;
      d.currentAngle += (d.targetAngle - d.currentAngle) * Math.min(1, dt * 6);
      d.pivot.rotation.y = d.currentAngle;

      // Daun pintu SELALU SOLID (tidak tembus walau terbuka!)
      d.collider.active = true;
      interactions.updateColliderFromObject(d.collider, d.leaf);
    }

    for (const n of npcs) {
      if (playerPos) {
        const dx = playerPos.x - n.avatar.root.position.x;
        const dz = playerPos.z - n.avatar.root.position.z;
        const dist = Math.hypot(dx, dz);
        n.avatar.lookToward(playerPos, 4.6, dt);
        if (dist <= 3.6 && !n.greeted) {
          n.greeted = true;
          n.avatar.triggerReaction("wave", 1250);
        } else if (dist > 4.8) {
          n.greeted = false;
        }
      }
      n.avatar.updateAnimation("idle", timeSec);
    }
    if (playerPos) {
      for (const b of npcBubbles) {
        const dx = playerPos.x - b.pos.x;
        const dz = playerPos.z - b.pos.z;
        b.sprite.visible = performance.now() < (b.forceShowUntil || 0) || Math.hypot(dx, dz) <= b.maxDist;
      }
    }

    for (const s of Object.values(world.screens)) {
      s.updater(timeSec, s.playing);
    }
  }

  return {
    world,
    update,
  };
}
