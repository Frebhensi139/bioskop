import * as THREE from "three";

/**
 * Sistem Hitbox & Kolisi Akurat berbasis THREE.Box3 (AABB).
 * Setiap objek interaktif & kolider dihitung dengan updateWorldMatrix(true, true)
 * sehingga posisi hitbox SELALU 100% sesuai posisi asli objek di dunia 3D.
 */
export function createInteractionSystem(scene, maxDistance = 2.8) {
  const interactables = [];
  const colliders = [];
  let debugVisible = false;

  const debugGroup = new THREE.Group();
  debugGroup.visible = false;
  scene.add(debugGroup);

  function addBoxHelper(box, colorHex) {
    const helper = new THREE.Box3Helper(box, colorHex);
    debugGroup.add(helper);
    return helper;
  }

  function registerCollider(objectOrBox, id = "wall", active = true) {
    let box;
    if (objectOrBox instanceof THREE.Box3) {
      box = objectOrBox.clone();
    } else {
      // Wajib perbarui world matrix parent & anak agar tidak tertinggal di (0,0,0)!
      objectOrBox.updateWorldMatrix(true, true);
      box = new THREE.Box3().setFromObject(objectOrBox);
    }
    const helper = addBoxHelper(box, 0xff3b30);
    helper.visible = active;
    const entry = { id, box, helper, active };
    colliders.push(entry);
    return entry;
  }

  function updateColliderFromObject(entry, object3D) {
    object3D.updateWorldMatrix(true, true);
    entry.box.setFromObject(object3D);
    entry.helper.box = entry.box;
    entry.helper.visible = entry.active;
  }

  function registerInteractable({ id, type, label, object3D, padding = 0.04, data = {} }) {
    object3D.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(object3D).expandByScalar(padding);
    const helper = addBoxHelper(box, 0x22c55e);
    const entry = { id, type, label, object3D, box, helper, data };
    interactables.push(entry);
    return entry;
  }

  function refreshInteractable(entry, padding = 0.04) {
    entry.object3D.updateWorldMatrix(true, true);
    entry.box.setFromObject(entry.object3D).expandByScalar(padding);
    entry.helper.box = entry.box;
  }

  /**
   * Resolusi tabrakan silinder pemain (x, z, radius) terhadap semua Box3 kolider aktif.
   */
  function resolvePlayerCollision(pos, radius, playerHeight = 1.65) {
    const pBox = new THREE.Box3();
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.active) continue;

      if (pos.y >= c.box.max.y - 0.1 || pos.y + playerHeight <= c.box.min.y + 0.05) {
        continue;
      }

      pBox.min.set(pos.x - radius, pos.y, pos.z - radius);
      pBox.max.set(pos.x + radius, pos.y + playerHeight, pos.z + radius);

      if (pBox.intersectsBox(c.box)) {
        const overlapLeft = pBox.max.x - c.box.min.x;
        const overlapRight = c.box.max.x - pBox.min.x;
        const overlapFront = pBox.max.z - c.box.min.z;
        const overlapBack = c.box.max.z - pBox.min.z;
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapFront, overlapBack);

        if (minOverlap === overlapLeft) pos.x -= overlapLeft;
        else if (minOverlap === overlapRight) pos.x += overlapRight;
        else if (minOverlap === overlapFront) pos.z -= overlapFront;
        else pos.z += overlapBack;
      }
    }
  }

  const ray = new THREE.Ray();
  const dir = new THREE.Vector3();
  const hitPoint = new THREE.Vector3();

  function findTarget(camera) {
    camera.getWorldDirection(dir);
    ray.set(camera.position, dir);

    let bestRayEntry = null;
    let bestRayDist = maxDistance;

    let bestNearEntry = null;
    let bestNearScore = Infinity;

    for (const item of interactables) {
      const hit = ray.intersectBox(item.box, hitPoint);
      if (hit) {
        const dist = camera.position.distanceTo(hit);
        if (dist <= bestRayDist) {
          bestRayDist = dist;
          bestRayEntry = item;
        }
      }

      const surfDist = item.box.distanceToPoint(camera.position);
      if (surfDist <= maxDistance * 0.78) {
        const center = item.box.getCenter(new THREE.Vector3());
        const toItem = center.sub(camera.position).normalize();
        const dot = dir.dot(toItem);
        if (dot > 0.76) {
          const score = surfDist * (1.25 - dot);
          if (score < bestNearScore) {
            bestNearScore = score;
            bestNearEntry = item;
          }
        }
      }
    }

    return bestRayEntry || bestNearEntry;
  }

  function setDebugVisible(visible) {
    debugVisible = visible;
    debugGroup.visible = visible;
  }

  return {
    registerCollider,
    updateColliderFromObject,
    registerInteractable,
    refreshInteractable,
    resolvePlayerCollision,
    findTarget,
    setDebugVisible,
    isDebugVisible: () => debugVisible,
  };
}
