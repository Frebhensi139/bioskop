import * as THREE from "three";

const textureLoader = new THREE.TextureLoader();

/**
 * Tekstur karpet bioskop halus & berpola geometris ringan.
 */
export function createCarpetTexture(primary = "#2a1220", accent = "#5c1f35", gold = "#c79a42") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.strokeRect(x + 8, y + 8, 48, 48);
    }
  }

  ctx.strokeStyle = gold;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 12);
      ctx.lineTo(x + 52, y + 32);
      ctx.lineTo(x + 32, y + 52);
      ctx.lineTo(x + 12, y + 32);
      ctx.closePath();
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  addMicroGrain(ctx, 256, 256, 0.08, 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur marmer Calacatta / Carrara lobi yang realistis (tanpa pola lingkaran aneh).
 */
export function createMarbleTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  // Dasar batu marmer putih hangat
  const baseGrad = ctx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, "#ede9e1");
  baseGrad.addColorStop(0.5, "#e5dfd5");
  baseGrad.addColorStop(1, "#ebe6dc");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Awan mineral lembut di bawah permukaan
  for (let i = 0; i < 36; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 40 + Math.random() * 95;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const warm = Math.random() > 0.45;
    g.addColorStop(0, warm ? "rgba(182, 173, 160, 0.11)" : "rgba(138, 134, 128, 0.09)");
    g.addColorStop(1, "rgba(235, 230, 220, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Urat marmer diagonal tipis bercabang (natural random-walk)
  function drawVein(startX, startY, angle, len, width, alpha) {
    let x = startX;
    let y = startY;
    let a = angle;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 18;
    const stepLen = len / steps;
    for (let s = 0; s < steps; s++) {
      a += (Math.random() - 0.5) * 0.42;
      x += Math.cos(a) * stepLen;
      y += Math.sin(a) * stepLen;
      ctx.lineTo(x, y);
      if (width > 1.0 && Math.random() < 0.16) {
        drawVein(x, y, a + (Math.random() - 0.5) * 0.9, len * 0.35, width * 0.55, alpha * 0.65);
      }
    }
    ctx.strokeStyle = `rgba(116, 110, 102, ${alpha})`;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < 9; i++) {
    drawVein(
      Math.random() * size,
      Math.random() * size,
      0.55 + (Math.random() - 0.5) * 0.55,
      140 + Math.random() * 220,
      1.2 + Math.random() * 2.2,
      0.08 + Math.random() * 0.12
    );
  }

  addMicroGrain(ctx, size, size, 0.03, 1);

  // Garis nat keramik marmer rapi (grid 2x2)
  ctx.strokeStyle = "rgba(110, 102, 92, 0.32)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
  ctx.stroke();
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur poster/banner prosedural beresolusi tinggi dengan rasio tepat.
 */
function createProceduralPosterCanvas(item, isBanner = false) {
  const canvas = document.createElement("canvas");
  if (isBanner) {
    canvas.width = 1024;
    canvas.height = Math.round(1024 / (item.ratio || 16 / 5));
  } else {
    canvas.width = 512;
    canvas.height = Math.round(512 / (item.ratio || 2 / 3));
  }
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, isBanner ? w : 0, h);
  grad.addColorStop(0, item.bgTop || "#1e1b4b");
  grad.addColorStop(1, item.bgBottom || "#0f172a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Ornamen lingkaran sinematik lembut
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.38, 10, w * 0.5, h * 0.38, Math.max(w, h) * 0.45);
  glow.addColorStop(0, item.accent || "#f5b942");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Garis tepi elegan
  ctx.strokeStyle = item.accent || "#f5b942";
  ctx.lineWidth = isBanner ? 6 : 8;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Ilustrasi film minimalis
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.arc(w * 0.5, isBanner ? h * 0.5 : h * 0.4, isBanner ? h * 0.28 : w * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  if (isBanner) {
    ctx.font = "800 58px system-ui, sans-serif";
    ctx.fillText(item.title, w / 2, h * 0.47);
    ctx.fillStyle = item.accent || "#f5b942";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.fillText(item.subtitle, w / 2, h * 0.72);
  } else {
    ctx.font = "800 44px system-ui, sans-serif";
    const words = item.title.split(" ");
    words.forEach((word, i) => {
      ctx.fillText(word, w / 2, h * 0.62 + i * 52);
    });
    ctx.fillStyle = item.accent || "#f5b942";
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.fillText(item.subtitle, w / 2, h * 0.88);
  }

  return canvas;
}

/**
 * Menghitung ukuran bidang 3D agar rasio asli gambar SELALU terjaga (fit contain, tidak gepeng).
 */
export function fitAspectSize(naturalRatio, maxWidth, maxHeight) {
  const boxRatio = maxWidth / maxHeight;
  if (naturalRatio > boxRatio) {
    return { width: maxWidth, height: maxWidth / naturalRatio };
  }
  return { width: maxHeight * naturalRatio, height: maxHeight };
}

/**
 * Membuat display poster/banner lengkap dengan bingkai yang otomatis menyesuaikan rasio asli gambar.
 * Jika `item.imageUrl` diisi, gambar asli akan dimuat dan plane/bingkai disesuaikan dengan naturalWidth / naturalHeight.
 */
export function createAspectCorrectDisplay(item, maxWidth, maxHeight, isBanner = false) {
  const group = new THREE.Group();
  const frameDepth = 0.06;
  const border = isBanner ? 0.1 : 0.08;

  const fallbackCanvas = createProceduralPosterCanvas(item, isBanner);
  const initialTex = new THREE.CanvasTexture(fallbackCanvas);
  initialTex.colorSpace = THREE.SRGBColorSpace;
  initialTex.anisotropy = 4;

  const initialRatio = fallbackCanvas.width / fallbackCanvas.height;
  const fitted = fitAspectSize(initialRatio, maxWidth, maxHeight);

  const frameGeo = new THREE.BoxGeometry(1, 1, frameDepth);
  const frameMat = new THREE.MeshStandardMaterial({
    color: "#1f2430",
    roughness: 0.35,
    metalness: 0.65,
  });
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.scale.set(fitted.width + border * 2, fitted.height + border * 2, 1);
  frameMesh.castShadow = true;
  group.add(frameMesh);

  const artGeo = new THREE.PlaneGeometry(1, 1);
  const artMat = new THREE.MeshStandardMaterial({
    map: initialTex,
    emissive: new THREE.Color("#ffffff"),
    emissiveMap: initialTex,
    emissiveIntensity: 0.28,
    roughness: 0.45,
  });
  const artMesh = new THREE.Mesh(artGeo, artMat);
  artMesh.scale.set(fitted.width, fitted.height, 1);
  artMesh.position.z = frameDepth / 2 + 0.005;
  group.add(artMesh);

  // Muat gambar kustom dari client/public/assets/posters/ jika pengguna mengisinya
  if (item.imageUrl) {
    textureLoader.load(
      item.imageUrl,
      (loadedTex) => {
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.anisotropy = 4;
        const img = loadedTex.image;
        if (img && img.width > 0 && img.height > 0) {
          const realRatio = img.width / img.height;
          const size = fitAspectSize(realRatio, maxWidth, maxHeight);
          artMesh.scale.set(size.width, size.height, 1);
          frameMesh.scale.set(size.width + border * 2, size.height + border * 2, 1);
        }
        artMat.map = loadedTex;
        artMat.emissiveMap = loadedTex;
        artMat.needsUpdate = true;
      },
      undefined,
      () => {
        console.warn(`[Poster] Gagal memuat ${item.imageUrl}, menggunakan poster bawaan.`);
      }
    );
  }

  return group;
}

/**
 * Layar film dinamis berbasis canvas (mudah diganti ke VideoTexture MP4 jika diinginkan).
 */
export function createAnimatedScreenTexture(title, accent = "#e11d48") {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 360; // 16:9 tepat
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  let lastDrawTime = -1;
  let lastPlayingState = null;

  function draw(timeSec, isPlaying) {
    // Optimasi FPS: hanya gambar ulang saat status berubah atau tiap ~0.16 detik saat film diputar
    if (isPlaying === lastPlayingState && (!isPlaying || timeSec - lastDrawTime < 0.16)) {
      return;
    }
    lastDrawTime = timeSec;
    lastPlayingState = isPlaying;
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    if (isPlaying) {
      grad.addColorStop(0, "#090d16");
      grad.addColorStop(0.5, accent);
      grad.addColorStop(1, "#0b1120");
    } else {
      grad.addColorStop(0, "#0f172a");
      grad.addColorStop(1, "#1e293b");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (isPlaying) {
      // Animasi abstrak sinematik
      for (let i = 0; i < 6; i++) {
        const x = canvas.width * (0.15 + 0.7 * ((Math.sin(timeSec * 0.4 + i * 1.4) + 1) / 2));
        const y = canvas.height * (0.2 + 0.6 * ((Math.cos(timeSec * 0.35 + i * 1.1) + 1) / 2));
        const r = 40 + 25 * Math.sin(timeSec + i);
        ctx.fillStyle = `rgba(255,255,255,${0.08 + (i % 2) * 0.06})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, canvas.height - 62, canvas.width, 62);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.font = "700 22px system-ui, sans-serif";
      ctx.fillText(`▶ SEDANG DIPUTAR: ${title}`, 24, canvas.height - 24);
    } else {
      ctx.textAlign = "center";
      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 34px system-ui, sans-serif";
      ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 10);
      ctx.fillStyle = "#f5b942";
      ctx.font = "600 18px system-ui, sans-serif";
      ctx.fillText("FILM DIJEDA — Gunakan Panel Kontrol Studio untuk Putar", canvas.width / 2, canvas.height / 2 + 28);
    }

    tex.needsUpdate = true;
  }

  draw(0, false);
  return { texture: tex, update: draw };
}

/**
 * Label teks melayang (sprite) untuk papan nama, nama pemain, dan petunjuk studio.
 */
export function createTextSprite(text, options = {}) {
  const fontSize = options.fontSize || 34;
  const paddingX = options.paddingX || 26;
  const paddingY = options.paddingY || 14;
  const bg = options.bg || "rgba(10, 14, 24, 0.78)";
  const color = options.color || "#ffffff";
  const borderColor = options.borderColor || "rgba(245, 185, 66, 0.65)";

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  const textWidth = ctx.measureText(text).width;

  canvas.width = Math.ceil(textWidth + paddingX * 2);
  canvas.height = Math.ceil(fontSize + paddingY * 2);

  ctx.fillStyle = bg;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: options.depthTest !== false });
  const sprite = new THREE.Sprite(mat);
  const scale = options.scale || 0.0055;
  sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
  return sprite;
}

/**
 * Balon dialog (speech bubble) di atas NPC sesuai peran masing-masing.
 */
export function createDialogBubble(text, scale = 0.0042, borderColor = "#f5b942") {
  const fontSize = 24;
  const maxWidth = 360;
  const padX = 22;
  const padY = 14;
  const temp = document.createElement("canvas").getContext("2d");
  temp.font = `600 ${fontSize}px system-ui, sans-serif`;

  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (temp.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const lineH = fontSize + 8;
  const contentW = Math.max(...lines.map((l) => temp.measureText(l).width), 120);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(contentW + padX * 2);
  canvas.height = Math.ceil(lines.length * lineH + padY * 2 + 16);
  const ctx = canvas.getContext("2d");

  const bw = canvas.width - 6;
  const bh = canvas.height - 20;
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(3, 3, bw, bh, 18);
  ctx.fill();
  ctx.stroke();

  // Ekor balon dialog
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - 12, bh + 1);
  ctx.lineTo(canvas.width / 2 + 12, bh + 1);
  ctx.lineTo(canvas.width / 2, canvas.height - 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#111827";
  ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => {
    ctx.fillText(l, canvas.width / 2, padY + lineH * i + lineH / 2 + 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
  return sprite;
}

/**
 * Layar film pintar:
 * - Jika `videoUrl` diisi (link langsung .mp4/.webm atau path lokal "/assets/videos/studio2.mp4"),
 *   layar akan memutar video sungguhan dengan Three.js VideoTexture!
 * - Jika `videoUrl` kosong atau gagal dimuat, otomatis jatuh ke layar animasi canvas bawaan.
 */
export function createVideoOrCanvasScreen(title, accent = "#e11d48", videoUrl = "") {
  const canvasScreen = createAnimatedScreenTexture(title, accent);
  const material = new THREE.MeshBasicMaterial({ map: canvasScreen.texture });

  const video = document.createElement("video");
  video.autoplay = false;
  video.loop = true;
  video.playsInline = true;
  video.preload = "metadata";

  const videoTex = new THREE.VideoTexture(video);
  videoTex.colorSpace = THREE.SRGBColorSpace;

  let activeUrl = "";
  let videoReady = false;
  let lastPlaying = false;

  video.addEventListener("canplay", () => {
    videoReady = true;
    if (!lastPlaying) {
      video.pause();
      material.map = canvasScreen.texture;
      material.needsUpdate = true;
    }
  });
  video.addEventListener("error", () => {
    console.warn(`[Studio Video] Gagal memuat ${activeUrl}, memakai layar bawaan.`);
    videoReady = false;
    material.map = canvasScreen.texture;
    material.needsUpdate = true;
  });

  function setSource(newUrl, isBlob = false) {
    activeUrl = (newUrl || "").trim();
    videoReady = false;
    lastPlaying = false;
    video.autoplay = false;
    video.pause();
    video.currentTime = 0;
    if (!activeUrl) {
      video.removeAttribute("src");
      video.load();
      material.map = canvasScreen.texture;
      material.needsUpdate = true;
      return;
    }
    if (isBlob || activeUrl.startsWith("blob:") || activeUrl.startsWith("/")) {
      video.removeAttribute("crossorigin");
    } else {
      video.crossOrigin = "anonymous";
    }
    video.src = activeUrl;
    video.load();
  }

  if (videoUrl) setSource(videoUrl, false);

  function update(timeSec, isPlaying) {
    if (videoReady) {
      if (isPlaying !== lastPlaying) {
        lastPlaying = isPlaying;
        if (isPlaying) {
          material.map = videoTex;
          material.needsUpdate = true;
          video.play().catch(() => {});
        } else {
          video.pause();
          material.map = canvasScreen.texture;
          material.needsUpdate = true;
        }
      }
      return;
    }
    canvasScreen.update(timeSec, isPlaying);
  }

  return { material, update, setSource };
}

/**
 * Helper noise halus untuk tekstur PBR prosedural (ringan & cepat di HP).
 */
function addMicroGrain(ctx, w, h, alpha = 0.045, step = 2) {
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const v = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
      ctx.fillRect(x, y, step, step);
    }
  }
}

/**
 * Tekstur kayu walnut realistis (serat kayu halus + sambungan papan).
 */
export function createWoodTexture(base = "#4b2c1d", grain = "#2b160d") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    ctx.strokeStyle = grain;
    ctx.globalAlpha = 0.14 + Math.random() * 0.18;
    ctx.lineWidth = 1 + Math.random() * 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (Math.random() - 0.5) * 8, 170, y + (Math.random() - 0.5) * 8, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = 2;
  for (let y = 64; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  addMicroGrain(ctx, 256, 256, 0.05, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur panel dinding akustik bioskop (slat vertikal + kain bertekstur).
 */
export function createAcousticWallTexture(base = "#1e1a22", groove = "#0f0c12") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 32) {
    const grad = ctx.createLinearGradient(x, 0, x + 32, 0);
    grad.addColorStop(0, groove);
    grad.addColorStop(0.18, base);
    grad.addColorStop(0.82, "#29222d");
    grad.addColorStop(1, groove);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 32, 256);
  }
  addMicroGrain(ctx, 256, 256, 0.06, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur kain beludru halus untuk kursi studio & sofa lounge.
 */
export function createFabricTexture(base = "#8f1d1d") {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.045)";
    ctx.fillRect(0, y, 128, 2);
  }
  addMicroGrain(ctx, 128, 128, 0.08, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur plester dinding lobi yang hangat & halus (bukan warna polos rata).
 */
export function createPlasterTexture(base = "#2d2228") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 18 + Math.random() * 34;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? "rgba(255,235,215,0.04)" : "rgba(0,0,0,0.05)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  addMicroGrain(ctx, 256, 256, 0.045, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


/**
 * Tekstur ember popcorn klasik bioskop (garis merah-krem + pita emas).
 */
export function createPopcornBucketTexture() {
  const w = 512, h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const stripes = 14;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#b91c1c" : "#fef3c7";
    ctx.fillRect(i * sw, 0, sw + 1, h);
  }

  // Bayangan vertikal halus agar tampak melengkung
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "rgba(0,0,0,0.08)");
  shade.addColorStop(0.5, "rgba(255,255,255,0.06)");
  shade.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  // Pita emas & teks label
  ctx.fillStyle = "#1f1212";
  ctx.fillRect(0, h * 0.34, w, h * 0.32);
  ctx.fillStyle = "#f5b942";
  ctx.fillRect(0, h * 0.34, w, 6);
  ctx.fillRect(0, h * 0.66 - 6, w, 6);

  ctx.fillStyle = "#fef3c7";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 32px system-ui, sans-serif";
  ctx.fillText("POPCORN", w * 0.25, h * 0.49);
  ctx.fillText("POPCORN", w * 0.75, h * 0.49);
  ctx.fillStyle = "#f5b942";
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText("FRESH BUTTER • CINEMA", w * 0.25, h * 0.59);
  ctx.fillText("FRESH BUTTER • CINEMA", w * 0.75, h * 0.59);

  addMicroGrain(ctx, w, h, 0.04, 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur gelas soda bioskop modern.
 */
export function createSodaCupTexture() {
  const w = 512, h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#0284c7");
  g.addColorStop(0.55, "#0369a1");
  g.addColorStop(1, "#0c4a6e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Aksen gelombang dinamis
  ctx.fillStyle = "rgba(56, 189, 248, 0.32)";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.6);
  ctx.bezierCurveTo(w * 0.25, h * 0.35, w * 0.75, h * 0.85, w, h * 0.55);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Pita label
  ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
  ctx.fillRect(0, h * 0.36, w, h * 0.26);
  ctx.fillStyle = "#f5b942";
  ctx.fillRect(0, h * 0.36, w, 4);
  ctx.fillRect(0, h * 0.62 - 4, w, 4);

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 32px system-ui, sans-serif";
  ctx.fillText("ICE SODA", w * 0.25, h * 0.49);
  ctx.fillText("ICE SODA", w * 0.75, h * 0.49);

  // Embun halus di permukaan gelas
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur daun tanaman hias lobi.
 */
export function createLeafTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, "#14532d");
  g.addColorStop(0.5, "#15803d");
  g.addColorStop(1, "#166534");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "rgba(187, 247, 208, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();

  for (let y = 16; y < size; y += 18) {
    ctx.beginPath();
    ctx.moveTo(size / 2, y);
    ctx.lineTo(size * 0.14, y - 10);
    ctx.moveTo(size / 2, y);
    ctx.lineTo(size * 0.86, y - 10);
    ctx.stroke();
  }

  addMicroGrain(ctx, size, size, 0.04, 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur pintu kayu panel studio bioskop.
 */
export function createDoorPanelTexture() {
  const w = 256, h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#4b1b1b";
  ctx.fillRect(0, 0, w, h);

  // Serat kayu vertikal halus
  for (let x = 0; x < w; x += 2) {
    ctx.fillStyle = `rgba(28, 8, 8, ${0.06 + Math.random() * 0.12})`;
    ctx.fillRect(x, 0, 1 + Math.random(), h);
  }

  // Bingkai panel atas & bawah
  ctx.strokeStyle = "#2b0d0d";
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 34, w - 48, 190);
  ctx.strokeRect(24, 256, w - 48, 222);

  ctx.strokeStyle = "rgba(212, 164, 74, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 40, w - 60, 178);
  ctx.strokeRect(30, 262, w - 60, 210);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper aman untuk memuat tekstur PBR eksternal (internet / lokal) jika diisi.
 * Jika URL kosong atau gagal/CORS, otomatis fallback ke tekstur prosedural bawaan.
 */
export function applyOptionalExternalTexture(material, url, repeatX = 1, repeatY = 1) {
  if (!url) return;
  textureLoader.setCrossOrigin("anonymous");
  textureLoader.load(
    url,
    (loaded) => {
      loaded.wrapS = THREE.RepeatWrapping;
      loaded.wrapT = THREE.RepeatWrapping;
      loaded.repeat.set(repeatX, repeatY);
      loaded.colorSpace = THREE.SRGBColorSpace;
      material.map = loaded;
      material.bumpMap = loaded;
      material.needsUpdate = true;
    },
    undefined,
    () => {
      // Abaikan error & tetap pakai tekstur prosedural
    }
  );
}


/**
 * Tekstur panel dinding emas/cokelat modern dengan garis grid (gaya atas konter bioskop modern).
 */
export function createGoldPanelTexture() {
  const w = 512, h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#7c6540");
  grad.addColorStop(0.5, "#6b5535");
  grad.addColorStop(1, "#544128");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Grid panel arsitektural rapi (2 baris offset)
  ctx.strokeStyle = "rgba(25, 18, 10, 0.55)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
  ctx.stroke();

  for (let x = 0; x <= w; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x, h / 2);
    ctx.stroke();
  }
  for (let x = 64; x <= w; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, h / 2); ctx.lineTo(x, h);
    ctx.stroke();
  }

  addMicroGrain(ctx, w, h, 0.04, 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tekstur layar menu digital biru menyala di atas konter konsesi (seperti bioskop modern).
 */
export function createMenuBoardTexture(variant = 0) {
  const w = 512, h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#0284c7");
  bg.addColorStop(0.5, "#0369a1");
  bg.addColorStop(1, "#075985");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Highlight diagonal halus
  ctx.fillStyle = "rgba(186, 230, 253, 0.14)";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w * 0.55, 0);
  ctx.lineTo(w * 0.25, h); ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  const items = [
    [
      { tag: "COMBO A", name: "Popcorn + Soda", price: "45K", color: "#f5b942" },
      { tag: "COMBO B", name: "2 Popcorn + 2 Soda", price: "80K", color: "#38bdf8" },
    ],
    [
      { tag: "POPCORN", name: "Caramel / Salt", price: "35K", color: "#fbbf24" },
      { tag: "ICE SODA", name: "Cola / Lemon", price: "22K", color: "#60a5fa" },
    ],
    [
      { tag: "NACHOS", name: "Cheese Dip", price: "38K", color: "#f59e0b" },
      { tag: "HOTDOG", name: "Beef Sausage", price: "32K", color: "#f87171" },
    ],
  ];
  const pair = items[variant % items.length];

  pair.forEach((it, idx) => {
    const cx = idx === 0 ? w * 0.26 : w * 0.74;
    // Kartu item
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(cx - 108, 22, 216, 212);
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 108, 22, 216, 212);

    // Header label
    ctx.fillStyle = it.color;
    ctx.fillRect(cx - 94, 34, 188, 32);
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 20px system-ui, sans-serif";
    ctx.fillText(it.tag, cx, 50);

    // Ikon gelas / snack ilustratif sederhana
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.roundRect(cx - 32, 82, 64, 68, 8);
    ctx.fill();
    ctx.fillStyle = it.color;
    ctx.fillRect(cx - 26, 94, 52, 46);

    // Nama & harga
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillText(it.name, cx, 174);
    ctx.fillStyle = "#fde68a";
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText(`Rp ${it.price}`, cx, 210);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
