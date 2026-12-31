import * as THREE from "three";
import {
  createTextSprite,
  createPopcornBucketTexture,
  createSodaCupTexture,
} from "./textures.js";

let _popcornBucketTex = null;
let _sodaCupTex = null;
function getPopcornTex() {
  if (!_popcornBucketTex) _popcornBucketTex = createPopcornBucketTexture();
  return _popcornBucketTex;
}
function getSodaTex() {
  if (!_sodaCupTex) _sodaCupTex = createSodaCupTexture();
  return _sodaCupTex;
}

/**
 * Membuat model 3D prop item bioskop yang lebih realistis (Tiket, Popcorn, Soda).
 */
export function createPropMesh(type) {
  const group = new THREE.Group();

  if (type === "popcorn") {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.082, 0.25, 24, 1, false),
      new THREE.MeshStandardMaterial({
        map: getPopcornTex(),
        roughness: 0.55,
      })
    );
    cup.castShadow = true;
    group.add(cup);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.01, 10, 24),
      new THREE.MeshStandardMaterial({ color: "#f5b942", roughness: 0.35, metalness: 0.5 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.125;
    group.add(rim);

    // Tumpukan kernel popcorn mengembang dengan variasi mentega & krem
    const butterMat = new THREE.MeshStandardMaterial({ color: "#fcd34d", roughness: 0.78 });
    const creamMat = new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.85 });
    for (let i = 0; i < 16; i++) {
      const mat = i % 3 === 0 ? butterMat : creamMat;
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.032 + (i % 3) * 0.008, 1), mat);
      const ring = i < 9 ? 0.068 : 0.035;
      const ang = (i / (i < 9 ? 9 : 7)) * Math.PI * 2 + (i * 0.4);
      const y = i < 9 ? 0.135 + (i % 2) * 0.018 : 0.17 + (i % 2) * 0.016;
      puff.position.set(Math.cos(ang) * ring, y, Math.sin(ang) * ring);
      puff.scale.set(1.15, 0.88, 1.0);
      puff.rotation.set(i * 0.6, i * 0.9, 0);
      group.add(puff);
    }
    const centerPuff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.042, 1), butterMat);
    centerPuff.position.set(0, 0.185, 0);
    group.add(centerPuff);
  } else if (type === "soda") {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.064, 0.26, 24),
      new THREE.MeshStandardMaterial({
        map: getSodaTex(),
        roughness: 0.26,
        metalness: 0.08,
      })
    );
    cup.castShadow = true;
    group.add(cup);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.091, 0.008, 10, 24),
      new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.25 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.13;
    group.add(rim);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({
        color: "#e0f2fe",
        transparent: true,
        opacity: 0.58,
        roughness: 0.12,
        metalness: 0.1,
      })
    );
    lid.position.y = 0.13;
    lid.scale.y = 0.55;
    group.add(lid);

    // Sedotan bengkok mulus menyatu (TubeGeometry tanpa putus)
    const strawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.11, 0.0),
      new THREE.Vector3(0.0, 0.21, 0.0),
      new THREE.Vector3(0.008, 0.255, 0.0),
      new THREE.Vector3(0.048, 0.285, 0.0),
    ]);
    const straw = new THREE.Mesh(
      new THREE.TubeGeometry(strawCurve, 18, 0.0085, 10, false),
      new THREE.MeshStandardMaterial({ color: "#ef4444", roughness: 0.32 })
    );
    group.add(straw);
  } else if (type === "ticket") {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.009, 0.092),
      new THREE.MeshStandardMaterial({
        color: "#f5b942",
        emissive: "#b45309",
        emissiveIntensity: 0.25,
        roughness: 0.32,
        metalness: 0.25,
      })
    );
    group.add(card);
    const stub = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.011, 0.094),
      new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.45 })
    );
    stub.position.x = 0.062;
    group.add(stub);
  }

  return group;
}

/**
 * Tekstur apron bergaris cokelat-putih untuk petugas stand popcorn & soda.
 */
function createStripedApronTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#5c3317";
  for (let x = 0; x < 128; x += 16) {
    ctx.fillRect(x, 0, 8, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dua tangan first-person realistis (viewmodel):
 * - Tangan KIRI  : memegang Tiket (atau mencubit popcorn saat animasi makan!)
 * - Tangan KANAN : memegang Popcorn / Soda
 */
export function createFirstPersonHands() {
  const root = new THREE.Group();
  const sleeveMat = new THREE.MeshStandardMaterial({ color: "#3b82f6", roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: "#ecc09d", roughness: 0.55 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.65 });

  function makeHandSide(sideSign) {
    const group = new THREE.Group();
    group.position.set(sideSign * 0.36, -0.34, -0.62);
    group.visible = false;

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.28, 8, 14), sleeveMat);
    arm.rotation.x = Math.PI * 0.42;
    arm.rotation.z = sideSign * 0.22;
    arm.position.set(sideSign * 0.08, -0.1, 0.14);
    group.add(arm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.032, 14), cuffMat);
    cuff.rotation.x = Math.PI * 0.42;
    cuff.rotation.z = sideSign * 0.22;
    cuff.position.set(sideSign * 0.03, -0.04, 0.04);
    group.add(cuff);

    // Tangan & pergelangan halus menyatu (tidak kotak / tidak kaku)
    const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.07, 8, 12), skinMat);
    wrist.rotation.x = Math.PI * 0.44;
    wrist.position.set(sideSign * 0.006, -0.025, 0.005);
    group.add(wrist);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 14), skinMat);
    palm.scale.set(0.92, 0.68, 1.18);
    palm.position.set(0, -0.018, -0.045);
    group.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.036, 6, 10), skinMat);
    thumb.position.set(-sideSign * 0.042, -0.005, -0.042);
    thumb.rotation.x = Math.PI * 0.36;
    thumb.rotation.z = sideSign * 0.45;
    group.add(thumb);

    const anchor = new THREE.Group();
    anchor.position.set(-sideSign * 0.02, 0.08, -0.05);
    group.add(anchor);

    return { group, anchor, type: "none", mesh: null };
  }

  const left = makeHandSide(-1);
  const right = makeHandSide(1);
  root.add(left.group, right.group);

  // Partikel/butiran popcorn yang diambil tangan saat makan
  const grabbedKernel = new THREE.Group();
  const kernelMat = new THREE.MeshStandardMaterial({ color: "#fcd34d", roughness: 0.72 });
  const k1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.024, 1), kernelMat);
  const k2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.019, 1), new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.8 }));
  k2.position.set(0.02, 0.012, -0.01);
  grabbedKernel.add(k1, k2);
  grabbedKernel.visible = false;
  root.add(grabbedKernel);

  // Remah popcorn jatuh saat makan
  const crumbs = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.009, 0), kernelMat);
    c.visible = false;
    root.add(c);
    crumbs.push({ mesh: c, vel: new THREE.Vector3(), life: 0 });
  }

  function spawnCrumbs() {
    for (const c of crumbs) {
      c.mesh.visible = true;
      c.mesh.position.set(
        0.04 + (Math.random() - 0.5) * 0.14,
        -0.06 + (Math.random() - 0.5) * 0.06,
        -0.32
      );
      c.vel.set((Math.random() - 0.5) * 0.35, 0.1 + Math.random() * 0.2, (Math.random() - 0.5) * 0.1);
      c.life = 0.55;
    }
  }

  function setSideItem(side, type, isLeft) {
    if (type === side.type) return;
    side.type = type;
    if (side.mesh) {
      side.anchor.remove(side.mesh);
      side.mesh = null;
    }
    if (!type || type === "none") {
      side.group.visible = false;
      return;
    }
    side.group.visible = true;
    side.mesh = createPropMesh(type);
    if (type === "ticket") {
      side.mesh.scale.setScalar(1.38);
      side.mesh.rotation.set(0.95, isLeft ? 0.25 : -0.25, isLeft ? -0.1 : 0.1);
      side.anchor.position.set(isLeft ? 0.03 : -0.03, 0.05, -0.04);
    } else {
      side.mesh.scale.setScalar(1.06);
      side.mesh.rotation.set(0, isLeft ? 0.35 : -0.35, 0);
      side.anchor.position.set(isLeft ? 0.02 : -0.02, 0.1, -0.05);
    }
    side.anchor.add(side.mesh);
  }

  function setItems(leftItem, rightItem) {
    setSideItem(left, leftItem || "none", true);
    setSideItem(right, rightItem || "none", false);
  }

  function setSleeveColor(hex) {
    sleeveMat.color.set(hex);
  }

  let consumeUntil = 0;
  let consumeMode = "drink";
  let consumeDuration = 820;
  let crumbsFired = false;

  function triggerConsume(mode = "drink") {
    consumeMode = mode === "eat" ? "eat" : "drink";
    consumeDuration = consumeMode === "eat" ? 900 : 1150;
    consumeUntil = performance.now() + consumeDuration;
    crumbsFired = false;
  }

  function update(timeSec, isWalking, dt = 0.016) {
    const bob = isWalking ? Math.sin(timeSec * 8.5) * 0.02 : Math.sin(timeSec * 2.1) * 0.005;
    const sway = isWalking ? Math.cos(timeSec * 4.25) * 0.014 : 0;

    if (left.group.visible) {
      left.group.position.set(-0.36 + sway, -0.34 - bob * 0.6, -0.62);
    }

    // Update remah popcorn jatuh
    for (const c of crumbs) {
      if (c.life > 0) {
        c.life -= dt;
        c.vel.y -= 1.8 * dt;
        c.mesh.position.addScaledVector(c.vel, dt);
        c.mesh.rotation.x += dt * 7;
        c.mesh.rotation.z += dt * 5;
        if (c.life <= 0) c.mesh.visible = false;
      }
    }

    if (right.group.visible) {
      const remaining = consumeUntil - performance.now();
      if (remaining > 0) {
        const progress = 1 - remaining / consumeDuration;
        if (consumeMode === "eat") {
          // Tahap 1: ember mendekat, Tahap 2: butiran popcorn diangkat ke mulut + remah jatuh
          const lift = Math.sin(progress * Math.PI);
          const chew = progress > 0.45 ? Math.sin((progress - 0.45) * Math.PI * 6) * 0.018 : 0;
          right.group.position.set(
            0.36 - lift * 0.14,
            -0.34 + lift * 0.08 + chew,
            -0.62 + lift * 0.16
          );
          right.group.rotation.set(lift * 0.16, 0, lift * 0.08);

          // Animasi kernel popcorn diangkat dari ember menuju mulut
          grabbedKernel.visible = progress > 0.15 && progress < 0.72;
          const kp = Math.max(0, Math.min(1, (progress - 0.15) / 0.52));
          grabbedKernel.position.set(
            0.22 - kp * 0.19,
            -0.16 + Math.sin(kp * Math.PI) * 0.24,
            -0.46 + kp * 0.22
          );
          grabbedKernel.rotation.set(kp * 4, kp * 3, 0);

          if (!crumbsFired && progress > 0.56) {
            crumbsFired = true;
            spawnCrumbs();
          }
        } else {
          // Minum soda lewat sedotan: gelas TETAP TEGAK, naik ke tengah-depan wajah
          // dengan sedikit miring ke arah mulut agar ujung sedotan tepat di bibir!
          grabbedKernel.visible = false;
          // Fase: 0..0.28 naik, 0.28..0.75 nyeruput (hold + bob halus), 0.75..1.0 turun
          let hold = 0;
          if (progress < 0.28) {
            const t = progress / 0.28;
            hold = t * t * (3 - 2 * t);
          } else if (progress <= 0.75) {
            hold = 1;
          } else {
            const t = (1 - progress) / 0.25;
            hold = t * t * (3 - 2 * t);
          }
          const isSipping = progress >= 0.28 && progress <= 0.75;
          const sipBob = isSipping ? Math.sin(((progress - 0.28) / 0.47) * Math.PI * 4) * 0.012 : 0;

          right.group.position.set(
            0.36 - hold * 0.30,
            -0.34 + hold * 0.14 + sipBob,
            -0.62 + hold * 0.22
          );
          // Rotasi X sedikit negatif (-0.12) agar mulut sedotan miring ke arah pemain (bukan terbalik!)
          // Rotasi Y sedikit memutar sehingga ujung sedotan mengarah ke bibir
          right.group.rotation.set(-hold * 0.11, -hold * 0.35, hold * 0.08);
        }
      } else {
        grabbedKernel.visible = false;
        right.group.position.set(0.36 + sway, -0.34 + bob, -0.62);
        right.group.rotation.set(0, 0, 0);
      }
    } else {
      grabbedKernel.visible = false;
    }
  }

  return { root, setItems, setSleeveColor, triggerConsume, update };
}

/**
 * Avatar 3D smooth & rapi (model klasik bioskop) dengan dukungan seragam NPC:
 * - default (pemain)
 * - ticket_black_female : seragam hitam elegan + lis emas + sanggul rapi
 * - concession_apron    : kemeja putih + apron garis cokelat-putih + topi koki putih
 * - usher_black_male    : kemeja hitam berkerah + name tag emas + rambut pendek rapi
 */
export function createAvatar(name, jacketColor = "#3b82f6", uniform = "player") {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: "#f1c29b", roughness: 0.6 });
  const isTicketLady = uniform === "ticket_black_female";
  const isConcession = uniform === "concession_apron";
  const isUsher = uniform === "usher_black_male";

  const shirtColor = isTicketLady || isUsher ? "#14161c" : isConcession ? "#f8fafc" : jacketColor;
  const jacketMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isTicketLady || isUsher ? "#0f1116" : isConcession ? "#3b2314" : "#1e293b",
    roughness: 0.72,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: "#1c1816", roughness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.3, metalness: 0.75 });

  // Tubuh / Jaket smooth klasik
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.42, 10, 18), jacketMat);
  torso.position.y = 1.02;
  torso.castShadow = true;
  root.add(torso);

  // Detail seragam khusus NPC
  if (isTicketLady || isUsher) {
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.038, 0.02), goldMat);
    badge.position.set(0.1, 1.17, 0.23);
    root.add(badge);
    if (isTicketLady) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.38, 16), pantsMat);
      skirt.position.y = 0.7;
      root.add(skirt);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.03), goldMat);
      collar.position.set(0, 1.32, 0.2);
      root.add(collar);
    }
  } else if (isConcession) {
    const apronTex = createStripedApronTexture();
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.62, 0.05),
      new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.7 })
    );
    apron.position.set(0, 0.9, 0.23);
    root.add(apron);
  }

  // Pivot kepala agar bisa menoleh, mengangguk, menggeleng, dan berkedip natural
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.56, 0);
  root.add(headPivot);

  if (isConcession) {
    const hatBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.11, 16),
      new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.6 })
    );
    hatBase.position.y = 0.23;
    headPivot.add(hatBase);
    const hatTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 12),
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.65 })
    );
    hatTop.position.y = 0.32;
    hatTop.scale.set(1.05, 0.65, 1.05);
    headPivot.add(hatTop);
  }

  // Kepala bulat halus
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 20), skinMat);
  head.castShadow = true;
  headPivot.add(head);

  // Rambut
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hair.position.set(0, 0.03, -0.01);
  headPivot.add(hair);

  // Sanggul untuk petugas tiket wanita
  if (isTicketLady) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), hairMat);
    bun.position.set(0, 0.1, -0.2);
    headPivot.add(bun);
  }

  // Mata klasik simpel & ramah (bisa berkedip)
  const eyeMat = new THREE.MeshBasicMaterial({ color: "#111827" });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
  leftEye.position.set(-0.075, 0.01, 0.185);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.075;
  headPivot.add(leftEye, rightEye);

  // Lengan kiri & kanan
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.36, 8, 12);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 1.24, 0);
  const leftArm = new THREE.Mesh(armGeo, jacketMat);
  leftArm.position.y = -0.18;
  leftArmPivot.add(leftArm);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 1.24, 0);
  const rightArm = new THREE.Mesh(armGeo, jacketMat);
  rightArm.position.y = -0.18;
  rightArmPivot.add(rightArm);
  root.add(rightArmPivot);

  const leftHandAnchor = new THREE.Group();
  leftHandAnchor.position.set(0, -0.42, 0.12);
  leftArmPivot.add(leftHandAnchor);

  const handAnchor = new THREE.Group();
  handAnchor.position.set(0, -0.42, 0.12);
  rightArmPivot.add(handAnchor);

  // Kaki kiri & kanan
  const legGeo = new THREE.CapsuleGeometry(0.09, 0.42, 8, 12);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.12, 0.62, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.25;
  leftLegPivot.add(leftLeg);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.12, 0.62, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.25;
  rightLegPivot.add(rightLeg);
  root.add(rightLegPivot);

  // Label nama di atas kepala
  const label = createTextSprite(name, { fontSize: 28, scale: 0.0044 });
  label.position.y = isConcession ? 2.22 : 2.02;
  root.add(label);

  let currentItemType = "none";
  let currentItemMesh = null;

  function setHeldItem(itemType) {
    if (itemType === currentItemType) return;
    currentItemType = itemType;
    if (currentItemMesh) {
      handAnchor.remove(currentItemMesh);
      currentItemMesh = null;
    }
    if (itemType !== "none") {
      currentItemMesh = createPropMesh(itemType);
      handAnchor.add(currentItemMesh);
    }
  }

  let currentLeftType = "none";
  let currentLeftMesh = null;
  function setLeftItem(itemType) {
    if (itemType === currentLeftType) return;
    currentLeftType = itemType;
    if (currentLeftMesh) {
      leftHandAnchor.remove(currentLeftMesh);
      currentLeftMesh = null;
    }
    if (itemType && itemType !== "none") {
      currentLeftMesh = createPropMesh(itemType);
      leftHandAnchor.add(currentLeftMesh);
    }
  }

  const blinkOffset = Math.random() * 4.2;
  const breathOffset = Math.random() * Math.PI * 2;
  let reactionType = null;
  let reactionUntil = 0;
  let reactionStart = 0;
  let targetHeadYaw = 0;
  let targetHeadPitch = 0;

  function triggerReaction(type, durationMs = 1000) {
    reactionType = type;
    reactionStart = performance.now();
    reactionUntil = reactionStart + durationMs;
  }

  function lookToward(targetPos, maxDist = 4.6, dt = 0.016) {
    if (!targetPos) {
      targetHeadYaw = 0;
      targetHeadPitch = 0;
    } else {
      const dx = targetPos.x - root.position.x;
      const dz = targetPos.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= maxDist && dist > 0.2) {
        const worldAngle = Math.atan2(dx, dz);
        let rel = worldAngle - root.rotation.y;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        targetHeadYaw = Math.max(-0.85, Math.min(0.85, rel));
        targetHeadPitch = 0.05;
      } else {
        targetHeadYaw = 0;
        targetHeadPitch = 0;
      }
    }
    const lerpSpeed = Math.min(1, dt * 6.5);
    headPivot.rotation.y += (targetHeadYaw - headPivot.rotation.y) * lerpSpeed;
  }

  function updateAnimation(anim, timeSec) {
    const breath = Math.sin(timeSec * 2.1 + breathOffset);
    const now = performance.now();
    const isReacting = reactionType && now < reactionUntil;
    if (!isReacting) reactionType = null;

    const blinkCycle = (timeSec + blinkOffset) % 4.2;
    const eyeScaleY = blinkCycle > 4.06 ? 0.12 : 1.0;
    leftEye.scale.y = eyeScaleY;
    rightEye.scale.y = eyeScaleY;

    if (anim === "walk") {
      const swing = Math.sin(timeSec * 8.5) * 0.48;
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      leftArmPivot.rotation.x = -swing * 0.7;
      leftArmPivot.rotation.z = 0;
      rightArmPivot.rotation.x = currentItemType !== "none" ? -0.55 : swing * 0.7;
      rightArmPivot.rotation.z = 0;
      torso.position.y = 1.02 + Math.abs(Math.sin(timeSec * 8.5)) * 0.035;
      headPivot.position.y = 1.56 + Math.abs(Math.sin(timeSec * 8.5)) * 0.025;
      headPivot.rotation.x = 0;
    } else if (anim === "eat" || anim === "drink") {
      const chew = Math.sin(timeSec * 14);
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
      torso.position.y = 1.02 + breath * 0.01;
      headPivot.position.y = 1.56 + breath * 0.01;
      if (anim === "eat") {
        rightArmPivot.rotation.x = -0.78;
        leftArmPivot.rotation.x = -1.62 + chew * 0.18;
        leftArmPivot.rotation.z = -0.25;
        headPivot.rotation.x = 0.08 + chew * 0.05;
      } else {
        rightArmPivot.rotation.x = -1.85;
        rightArmPivot.rotation.z = 0.16;
        leftArmPivot.rotation.x = currentLeftType !== "none" ? -0.55 : 0;
        headPivot.rotation.x = -0.14 + chew * 0.03;
      }
    } else if (anim === "sit") {
      leftLegPivot.rotation.x = -Math.PI / 2;
      rightLegPivot.rotation.x = -Math.PI / 2;
      leftArmPivot.rotation.x = -0.35;
      leftArmPivot.rotation.z = 0;
      rightArmPivot.rotation.x = currentItemType !== "none" ? -0.75 : -0.35;
      rightArmPivot.rotation.z = 0;
      torso.position.y = 1.02 + breath * 0.008;
      headPivot.position.y = 1.56 + breath * 0.006;
      headPivot.rotation.x = 0;
    } else {
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
      torso.position.y = 1.02 + breath * 0.013;
      headPivot.position.y = 1.56 + breath * 0.012;

      const idleArmL = (currentLeftType !== "none" ? -0.6 : 0) + breath * 0.035;
      const idleArmR = (currentItemType !== "none" ? -0.6 : 0) - breath * 0.035;
      leftArmPivot.rotation.x = idleArmL;
      leftArmPivot.rotation.z = -0.05 + breath * 0.02;
      rightArmPivot.rotation.x = idleArmR;
      rightArmPivot.rotation.z = 0.05 - breath * 0.02;
      headPivot.rotation.x = targetHeadPitch + breath * 0.02;
      headPivot.rotation.z = Math.sin(timeSec * 0.9 + breathOffset) * 0.025;

      if (isReacting) {
        const elapsed = (now - reactionStart) / 1000;
        const duration = Math.max(0.2, (reactionUntil - reactionStart) / 1000);
        const progress = elapsed / duration;
        const env = Math.sin(progress * Math.PI);
        if (reactionType === "wave") {
          rightArmPivot.rotation.x = -2.35 * env + idleArmR * (1 - env);
          rightArmPivot.rotation.z = 0.35 + Math.sin(elapsed * 14) * 0.28 * env;
        } else if (reactionType === "nod") {
          headPivot.rotation.x = Math.sin(elapsed * 11) * 0.24 * env;
        } else if (reactionType === "shake") {
          headPivot.rotation.y += Math.sin(elapsed * 18) * 0.28 * env;
        }
      }
    }
  }

  return {
    root,
    setHeldItem,
    setLeftItem,
    updateAnimation,
    triggerReaction,
    lookToward,
  };
}
