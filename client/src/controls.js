/**
 * Sistem kontrol responsif untuk Desktop (WASD + Mouse Pointer Lock / Drag)
 * dan Mobile Landscape (Virtual Joystick + Tombol Maju + Touch Look + Tombol Interaksi).
 */
export function createInputController(canvas, callbacks = {}) {
  const keys = new Set();
  let yaw = 0;
  let pitch = -0.02;
  let enabled = false;

  const joyVec = { x: 0, y: 0 };
  let mobileForwardHeld = false;
  let isDraggingDesktop = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  function clampPitch(v) {
    return Math.max(-1.05, Math.min(1.05, v));
  }

  function onKeyDown(e) {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    keys.add(e.code);
    if (!enabled) return;

    if (e.code === "KeyE") callbacks.onInteract?.();
    if (e.code === "KeyF") callbacks.onStandOrDrop?.();
    if (e.code === "KeyT") {
      e.preventDefault();
      callbacks.onOpenChat?.();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onMouseMove(e) {
    if (!enabled) return;
    if (document.pointerLockElement === canvas) {
      yaw -= e.movementX * 0.0024;
      pitch = clampPitch(pitch - e.movementY * 0.0022);
    } else if (isDraggingDesktop) {
      yaw -= (e.clientX - lastMouseX) * 0.004;
      pitch = clampPitch(pitch - (e.clientY - lastMouseY) * 0.0035);
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    }
  }

  function onMouseDown(e) {
    if (!enabled) return;
    if (e.button === 0 && e.target === canvas) {
      isDraggingDesktop = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      // Pointer lock opsional pada desktop agar kontrol FPS mulus
      if (canvas.requestPointerLock && window.innerWidth > 900) {
        try {
          canvas.requestPointerLock();
        } catch {
          // Abaikan jika browser menolak pointer lock
        }
      }
    }
  }

  function onMouseUp() {
    isDraggingDesktop = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);

  // Mobile Tombol Maju (Tahan untuk jalan lurus ke depan)
  const forwardBtn = document.getElementById("btn-mobile-forward");
  if (forwardBtn) {
    const startFwd = (e) => {
      e.preventDefault();
      if (!enabled) return;
      mobileForwardHeld = true;
      forwardBtn.classList.add("active");
    };
    const endFwd = (e) => {
      e.preventDefault();
      mobileForwardHeld = false;
      forwardBtn.classList.remove("active");
    };
    forwardBtn.addEventListener("touchstart", startFwd, { passive: false });
    forwardBtn.addEventListener("touchend", endFwd, { passive: false });
    forwardBtn.addEventListener("touchcancel", endFwd, { passive: false });
    forwardBtn.addEventListener("mousedown", startFwd);
    forwardBtn.addEventListener("mouseup", endFwd);
    forwardBtn.addEventListener("mouseleave", endFwd);
  }

  // Mobile Virtual Joystick
  const joyZone = document.getElementById("joystick-zone");
  const joyKnob = document.getElementById("joystick-knob");
  let joyTouchId = null;
  let joyCenter = { x: 0, y: 0 };
  const maxRadius = 32;

  if (joyZone && joyKnob) {
    joyZone.addEventListener(
      "touchstart",
      (e) => {
        if (!enabled) return;
        const touch = e.changedTouches[0];
        joyTouchId = touch.identifier;
        const rect = joyZone.getBoundingClientRect();
        joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      },
      { passive: true }
    );

    joyZone.addEventListener(
      "touchmove",
      (e) => {
        if (!enabled || joyTouchId === null) return;
        for (const touch of e.changedTouches) {
          if (touch.identifier === joyTouchId) {
            let dx = touch.clientX - joyCenter.x;
            let dy = touch.clientY - joyCenter.y;
            const dist = Math.hypot(dx, dy);
            if (dist > maxRadius) {
              dx = (dx / dist) * maxRadius;
              dy = (dy / dist) * maxRadius;
            }
            joyVec.x = dx / maxRadius;
            joyVec.y = dy / maxRadius;
            joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
          }
        }
      },
      { passive: true }
    );

    const resetJoy = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === joyTouchId) {
          joyTouchId = null;
          joyVec.x = 0;
          joyVec.y = 0;
          joyKnob.style.transform = "translate(0px, 0px)";
        }
      }
    };
    joyZone.addEventListener("touchend", resetJoy);
    joyZone.addEventListener("touchcancel", resetJoy);
  }

  // Mobile Touch Look Pad (kanan layar)
  const lookZone = document.getElementById("look-zone");
  let lookTouchId = null;
  let lastTouchX = 0;
  let lastTouchY = 0;

  if (lookZone) {
    lookZone.addEventListener(
      "touchstart",
      (e) => {
        if (!enabled) return;
        const touch = e.changedTouches[0];
        lookTouchId = touch.identifier;
        lastTouchX = touch.clientX;
        lastTouchY = touch.clientY;
      },
      { passive: true }
    );

    lookZone.addEventListener(
      "touchmove",
      (e) => {
        if (!enabled || lookTouchId === null) return;
        for (const touch of e.changedTouches) {
          if (touch.identifier === lookTouchId) {
            yaw -= (touch.clientX - lastTouchX) * 0.0052;
            pitch = clampPitch(pitch - (touch.clientY - lastTouchY) * 0.0042);
            lastTouchX = touch.clientX;
            lastTouchY = touch.clientY;
          }
        }
      },
      { passive: true }
    );

    const endLook = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === lookTouchId) lookTouchId = null;
      }
    };
    lookZone.addEventListener("touchend", endLook);
    lookZone.addEventListener("touchcancel", endLook);
  }

  // Tombol aksi mobile
  document.getElementById("btn-mobile-action")?.addEventListener("click", () => {
    if (enabled) callbacks.onInteract?.();
  });
  document.getElementById("btn-mobile-stand")?.addEventListener("click", () => {
    if (enabled) callbacks.onStandOrDrop?.();
  });
  // Tombol kontekstual ala Roblox juga bisa langsung di-tap!
  document.getElementById("interact-prompt")?.addEventListener("click", () => {
    if (enabled) callbacks.onInteract?.();
  });

  function getMoveInput() {
    let forward = 0;
    let right = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) forward += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) forward -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) right += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) right -= 1;

    forward -= joyVec.y;
    right += joyVec.x;

    const len = Math.hypot(forward, right);
    if (len > 1) {
      forward /= len;
      right /= len;
    }
    return { forward, right };
  }

  return {
    setEnabled(val) {
      enabled = val;
      if (!val) {
        if (document.pointerLockElement === canvas) {
          document.exitPointerLock?.();
        }
      }
    },
    getYaw: () => yaw,
    getPitch: () => pitch,
    setAngles(newYaw, newPitch) {
      yaw = newYaw;
      pitch = clampPitch(newPitch);
    },
    getMoveInput,
  };
}
