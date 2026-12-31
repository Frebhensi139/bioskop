import "./style.css";
import * as THREE from "three";
import { GAME_CONFIG } from "./config.js";
import { createAvatar, createFirstPersonHands } from "./avatar.js";
import { buildCinemaWorld } from "./cinemaBuilder.js";
import { createInputController } from "./controls.js";
import { createInteractionSystem } from "./interactions.js";
import { createNetwork } from "./network.js";
import { playCrunchSfx, playDrinkSfx, playTicketDenySfx, playTicketOkSfx } from "./sound.js";

// --- FULLSCREEN & WAJIB LANDSCAPE DI MOBILE ---
const rotateWarning = document.getElementById("rotate-warning");

function isMobileOrTouchDevice() {
  return (
    window.matchMedia("(hover: none) and (pointer: coarse)").matches ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  );
}

function checkOrientation() {
  const isPortrait = window.innerHeight > window.innerWidth;
  if (isMobileOrTouchDevice() && isPortrait) rotateWarning?.classList.remove("hidden");
  else rotateWarning?.classList.add("hidden");
}

// --- SETUP RENDERER, SCENE, CAMERA & DUA TANGAN FIRST-PERSON ---
const canvas = document.getElementById("game-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const GRAPHICS_LEVELS = ["low", "medium", "high"];
const GRAPHICS_LABELS = { low: "Rendah", medium: "Sedang", high: "Tinggi" };
let graphicsQuality =
  localStorage.getItem("cinema_graphics") || (isMobileOrTouchDevice() ? "low" : "medium");

function applyGraphicsSettings(level) {
  graphicsQuality = GRAPHICS_LEVELS.includes(level) ? level : "medium";
  localStorage.setItem("cinema_graphics", graphicsQuality);
  const dpr = window.devicePixelRatio || 1;
  if (graphicsQuality === "low") {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
  } else if (graphicsQuality === "medium") {
    renderer.setPixelRatio(Math.min(dpr, 1.35));
    renderer.shadowMap.enabled = false;
  } else {
    renderer.setPixelRatio(Math.min(dpr, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  const btn = document.getElementById("btn-graphics");
  if (btn) btn.textContent = `Grafik: ${GRAPHICS_LABELS[graphicsQuality]}`;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 100);
scene.add(camera);
const fpHands = createFirstPersonHands();
camera.add(fpHands.root);

async function enterFullscreenLandscape() {
  const rootEl = document.documentElement;
  try {
    if (!document.fullscreenElement) {
      if (rootEl.requestFullscreen) await rootEl.requestFullscreen();
      else if (rootEl.webkitRequestFullscreen) await rootEl.webkitRequestFullscreen();
    }
    if (screen.orientation?.lock) await screen.orientation.lock("landscape");
  } catch {
    // Abaikan jika browser menolak lock orientation
  }
  onResize();
  checkOrientation();
}

async function toggleFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen?.();
  else await enterFullscreenLandscape();
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  checkOrientation();
}

window.addEventListener("resize", onResize);
window.addEventListener("orientationchange", () => setTimeout(onResize, 120));
onResize();
applyGraphicsSettings(graphicsQuality);

document.getElementById("btn-force-fullscreen")?.addEventListener("click", enterFullscreenLandscape);
document.getElementById("btn-lobby-fullscreen")?.addEventListener("click", toggleFullscreen);
document.getElementById("btn-fullscreen")?.addEventListener("click", toggleFullscreen);
document.getElementById("btn-graphics")?.addEventListener("click", () => {
  const next = GRAPHICS_LEVELS[(GRAPHICS_LEVELS.indexOf(graphicsQuality) + 1) % GRAPHICS_LEVELS.length];
  applyGraphicsSettings(next);
  showToast(`Kualitas Grafik: ${GRAPHICS_LABELS[next]}`);
});

// --- DUNIA & SISTEM HITBOX (WIREFRAME DEBUG DISEMBUNYIKAN) ---
const interactions = createInteractionSystem(scene, GAME_CONFIG.interactDistance);
interactions.setDebugVisible(false);
const cinema = buildCinemaWorld(scene, interactions);

// --- STATE GAME ---
let inGame = false;
let selfId = null;
let selfName = "Tamu";
let selectedColor = "#3b82f6";
let localPos = new THREE.Vector3(0, 0, 6.8);
let localSeatId = null;
let localLeftItem = "none";
let localRightItem = "none";
let localInventory = { tickets: [], snacks: { popcorn: 0, soda: 0 } };
let localStudioAccess = { studio_1: false, studio_2: false };
let currentTarget = null;
let lastSyncAt = 0;

// State popup loket tiket
let buyStudio = "studio_1";
let buyQty = 1;

const remotePlayers = new Map();
const allPlayersMeta = new Map();

// --- ELEMEN UI ---
const pregameLobby = document.getElementById("pregame-lobby");
const hud = document.getElementById("hud");
const lobbyStatus = document.getElementById("lobby-status");
const roomListEl = document.getElementById("room-list");
const interactPrompt = document.getElementById("interact-prompt");
const interactText = document.getElementById("interact-text");
const mobileActionBtn = document.getElementById("btn-mobile-action");
const consumeBtn = document.getElementById("btn-consume");
const toastEl = document.getElementById("toast");
const playersPanel = document.getElementById("players-panel");
const settingsPanel = document.getElementById("settings-panel");
const playersListEl = document.getElementById("players-list");
const chatPanel = document.getElementById("chat-panel");
const chatMessagesEl = document.getElementById("chat-messages");
const chatInput = document.getElementById("chat-input");
const ticketModal = document.getElementById("ticket-modal");
const ownersContainer = document.getElementById("ticket-owners-container");
const inventoryModal = document.getElementById("inventory-modal");

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2800);
}

function syncStudioGates() {
  if (cinema.world.studioGates.studio_1) {
    cinema.world.studioGates.studio_1.active = !localStudioAccess.studio_1;
  }
  if (cinema.world.studioGates.studio_2) {
    cinema.world.studioGates.studio_2.active = !localStudioAccess.studio_2;
  }
}

function updateHud() {
  document.getElementById("hud-area").textContent = cinema.world.getAreaName(localPos.x, localPos.z);
  const tCount = localInventory.tickets.length;
  document.getElementById("hud-ticket").textContent = tCount > 0 ? `${tCount} Tiket` : "Belum";
  const itemNames = { none: "Kosong", ticket: "Tiket", popcorn: "Popcorn", soda: "Soda" };
  const heldParts = [];
  if (localLeftItem !== "none") heldParts.push(itemNames[localLeftItem]);
  if (localRightItem !== "none") heldParts.push(itemNames[localRightItem]);
  document.getElementById("hud-item").textContent = heldParts.length ? heldParts.join("+") : "Kosong";
  if (consumeBtn) {
    if (localRightItem === "popcorn") {
      consumeBtn.textContent = "Makan";
      consumeBtn.classList.remove("hidden");
    } else if (localRightItem === "soda") {
      consumeBtn.textContent = "Minum";
      consumeBtn.classList.remove("hidden");
    } else {
      consumeBtn.classList.add("hidden");
    }
  }
  document.getElementById("hud-player-count").textContent = String(allPlayersMeta.size);
}

function renderPlayerList() {
  playersListEl.innerHTML = "";
  for (const p of allPlayersMeta.values()) {
    const li = document.createElement("li");
    li.innerHTML = `<span class="player-dot" style="background:${p.color}"></span>${p.name}${p.id === selfId ? " (Anda)" : ""}`;
    playersListEl.appendChild(li);
  }
  updateHud();
}

function renderOwnerInputs() {
  ownersContainer.innerHTML = "";
  for (let i = 0; i < buyQty; i++) {
    const row = document.createElement("div");
    row.className = "form-row";
    const label = document.createElement("label");
    label.textContent = i === 0 ? "Nama Pemilik Tiket 1 (Anda)" : `Nama Pemilik Tiket ${i + 1} (Teman)`;
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 18;
    input.className = "ticket-owner-input";
    input.value = i === 0 ? selfName : "";
    input.placeholder = i === 0 ? "Nama Anda" : `Nama teman #${i}`;
    row.append(label, input);
    ownersContainer.appendChild(row);
  }
}

function openTicketModal() {
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  renderOwnerInputs();
  ticketModal.classList.remove("hidden");
}

function renderInventory() {
  const itemNames = { none: "Kosong", ticket: "Tiket", popcorn: "Popcorn", soda: "Soda" };
  document.getElementById("inv-left-label").textContent = itemNames[localLeftItem] || "Kosong";
  document.getElementById("inv-right-label").textContent = itemNames[localRightItem] || "Kosong";

  const ticketsList = document.getElementById("inv-tickets-list");
  ticketsList.innerHTML = "";
  if (!localInventory.tickets.length) {
    ticketsList.innerHTML = '<div class="empty-state">Belum ada tiket. Beli dulu di Loket!</div>';
  } else {
    const friends = [...allPlayersMeta.values()].filter((p) => p.id !== selfId);
    for (const t of localInventory.tickets) {
      const card = document.createElement("div");
      card.className = "inv-item";
      card.innerHTML = `<div><strong>${t.studioLabel}</strong> — Atas Nama: <strong>${t.ownerName}</strong></div>`;
      const actions = document.createElement("div");
      actions.className = "inv-actions";

      const btnEquip = document.createElement("button");
      btnEquip.type = "button";
      btnEquip.className = "btn-mini";
      btnEquip.textContent = localLeftItem === "ticket" ? "Sedang Dipegang (Kiri)" : "Pegang Kiri";
      btnEquip.onclick = () => network.setHands("ticket", localRightItem);
      actions.appendChild(btnEquip);

      if (friends.length > 0) {
        const sel = document.createElement("select");
        for (const f of friends) {
          const opt = document.createElement("option");
          opt.value = f.id;
          opt.textContent = f.name;
          sel.appendChild(opt);
        }
        const btnGift = document.createElement("button");
        btnGift.type = "button";
        btnGift.className = "btn-mini gold";
        btnGift.textContent = "Gift";
        btnGift.onclick = () => network.giftTicket(t.id, sel.value);
        actions.append(sel, btnGift);
      } else {
        const note = document.createElement("small");
        note.style.color = "#94a3b8";
        note.textContent = "(Tidak ada teman di room)";
        actions.appendChild(note);
      }

      card.appendChild(actions);
      ticketsList.appendChild(card);
    }
  }

  const snacksList = document.getElementById("inv-snacks-list");
  snacksList.innerHTML = "";
  const popQty = localInventory.snacks.popcorn || 0;
  const sodaQty = localInventory.snacks.soda || 0;
  if (popQty === 0 && sodaQty === 0) {
    snacksList.innerHTML = '<div class="empty-state">Belum ada popcorn atau soda.</div>';
  } else {
    if (popQty > 0) {
      const row = document.createElement("div");
      row.className = "inv-item";
      row.innerHTML = `<div><strong>Popcorn</strong> (x${popQty})</div>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-mini";
      btn.textContent = localRightItem === "popcorn" ? "Sedang Dipegang (Kanan)" : "Pegang Kanan";
      btn.onclick = () => network.setHands(localLeftItem, "popcorn");
      row.appendChild(btn);
      snacksList.appendChild(row);
    }
    if (sodaQty > 0) {
      const row = document.createElement("div");
      row.className = "inv-item";
      row.innerHTML = `<div><strong>Minuman Soda</strong> (x${sodaQty})</div>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-mini";
      btn.textContent = localRightItem === "soda" ? "Sedang Dipegang (Kanan)" : "Pegang Kanan";
      btn.onclick = () => network.setHands(localLeftItem, "soda");
      row.appendChild(btn);
      snacksList.appendChild(row);
    }
  }
}

function appendChatMessage(msg) {
  const div = document.createElement("div");
  div.className = `chat-msg${msg.system ? " system" : ""}`;
  div.textContent = msg.system ? `[${msg.time}] ${msg.text}` : `[${msg.time}] ${msg.sender}: ${msg.text}`;
  chatMessagesEl.appendChild(div);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function addRemotePlayer(p) {
  if (p.id === selfId || remotePlayers.has(p.id)) return;
  const avatar = createAvatar(p.name, p.color);
  avatar.root.position.set(p.x, p.y, p.z);
  avatar.root.rotation.y = p.rotY || 0;
  avatar.setLeftItem(p.leftItem || "none");
  avatar.setHeldItem(p.rightItem || "none");
  scene.add(avatar.root);

  remotePlayers.set(p.id, {
    data: { ...p },
    avatar,
    targetPos: new THREE.Vector3(p.x, p.y, p.z),
    targetRotY: p.rotY || 0,
  });
}

function removeRemotePlayer(id) {
  const rp = remotePlayers.get(id);
  if (rp) {
    scene.remove(rp.avatar.root);
    remotePlayers.delete(id);
  }
  allPlayersMeta.delete(id);
  renderPlayerList();
  if (!inventoryModal.classList.contains("hidden")) renderInventory();
}

function clearAllRemotePlayers() {
  for (const rp of remotePlayers.values()) scene.remove(rp.avatar.root);
  remotePlayers.clear();
  allPlayersMeta.clear();
}

// --- KONEKSI MULTIPLAYER ---
const network = createNetwork({
  onConnect: (id) => {
    selfId = id;
    lobbyStatus.textContent = "Terhubung ke server multiplayer. Siap bermain!";
  },
  onDisconnect: () => {
    lobbyStatus.textContent = "Koneksi terputus dari server. Mencoba menyambung ulang...";
  },
  onError: () => {
    lobbyStatus.textContent = "Tidak dapat terhubung ke server. Pastikan server backend sedang berjalan.";
  },
  onRoomList: (list) => {
    roomListEl.innerHTML = "";
    if (!list.length) {
      roomListEl.innerHTML = '<div class="empty-state">Belum ada room aktif. Buat room baru untuk mulai!</div>';
      return;
    }
    for (const r of list) {
      const row = document.createElement("div");
      row.className = "room-item";
      row.innerHTML = `<div><strong>${r.name}</strong><br><small>Kode: ${r.id} • ${r.playerCount}/${r.maxPlayers} pemain</small></div>`;
      const btn = document.createElement("button");
      btn.className = "btn primary";
      btn.type = "button";
      btn.textContent = "Gabung";
      btn.onclick = () => network.joinRoom({ roomId: r.id, ...getPlayerFormInfo() });
      row.appendChild(btn);
      roomListEl.appendChild(row);
    }
  },
  onRoomError: (msg) => {
    lobbyStatus.textContent = msg;
    showToast(msg);
  },
  onRoomJoined: (state) => {
    clearAllRemotePlayers();
    selfId = state.selfId;
    document.getElementById("hud-room-code").textContent = state.roomId;

    const me = state.players[selfId];
    if (me) {
      selfName = me.name;
      localPos.set(me.x, me.y, me.z);
      controls.setAngles(0, -0.02);
      localLeftItem = me.leftItem || "none";
      localRightItem = me.rightItem || "none";
      localInventory = me.inventory || { tickets: [], snacks: { popcorn: 0, soda: 0 } };
      localStudioAccess = { studio_1: !!me.studioAccess?.studio_1, studio_2: !!me.studioAccess?.studio_2 };
      fpHands.setSleeveColor(me.color || selectedColor);
      fpHands.setItems(localLeftItem, localRightItem);
      syncStudioGates();
      localSeatId = null;
    }

    for (const p of Object.values(state.players)) {
      allPlayersMeta.set(p.id, { id: p.id, name: p.name, color: p.color });
      if (p.id !== selfId) addRemotePlayer(p);
    }
    renderPlayerList();

    for (const [doorId, isOpen] of Object.entries(state.doors || {})) {
      if (cinema.world.doors[doorId]) cinema.world.doors[doorId].isOpen = !!isOpen;
    }
    for (const seat of Object.values(cinema.world.seats)) seat.occupantId = null;
    for (const [seatId, occupantId] of Object.entries(state.seats || {})) {
      if (cinema.world.seats[seatId]) cinema.world.seats[seatId].occupantId = occupantId;
    }
    for (const [screenId, sState] of Object.entries(state.screens || {})) {
      if (cinema.world.screens[screenId]) cinema.world.screens[screenId].playing = !!sState.playing;
    }

    chatMessagesEl.innerHTML = "";
    (state.chat || []).forEach(appendChatMessage);

    inGame = true;
    pregameLobby.classList.add("hidden");
    hud.classList.remove("hidden");
    controls.setEnabled(true);
    showToast(`Selamat datang di ${state.roomName}!`);
  },
  onPlayerJoined: (p) => {
    allPlayersMeta.set(p.id, { id: p.id, name: p.name, color: p.color });
    addRemotePlayer(p);
    renderPlayerList();
    if (!inventoryModal.classList.contains("hidden")) renderInventory();
  },
  onPlayerLeft: (id) => removeRemotePlayer(id),
  onPlayerMoved: (data) => {
    const rp = remotePlayers.get(data.id);
    if (!rp) return;
    rp.targetPos.set(data.x, data.y, data.z);
    rp.targetRotY = data.rotY;
    rp.data.anim = data.anim;
  },
  onPlayerHandsUpdated: ({ id, leftItem, rightItem }) => {
    if (id === selfId) {
      localLeftItem = leftItem;
      localRightItem = rightItem;
      fpHands.setItems(localLeftItem, localRightItem);
      updateHud();
    } else {
      const rp = remotePlayers.get(id);
      if (rp) {
        rp.avatar.setLeftItem(leftItem);
        rp.avatar.setHeldItem(rightItem);
      }
    }
  },
  onInventoryUpdate: (inv) => {
    localInventory = {
      tickets: inv.tickets || [],
      snacks: inv.snacks || { popcorn: 0, soda: 0 },
    };
    localLeftItem = inv.leftItem || "none";
    localRightItem = inv.rightItem || "none";
    fpHands.setItems(localLeftItem, localRightItem);
    updateHud();
    if (!inventoryModal.classList.contains("hidden")) renderInventory();
  },
  onDoorUpdate: ({ doorId, isOpen }) => {
    if (cinema.world.doors[doorId]) cinema.world.doors[doorId].isOpen = !!isOpen;
  },
  onSeatUpdate: ({ seatId, occupantId }) => {
    const seat = cinema.world.seats[seatId];
    if (seat) seat.occupantId = occupantId;
  },
  onScreenUpdate: ({ screenId, playing }) => {
    if (cinema.world.screens[screenId]) {
      cinema.world.screens[screenId].playing = !!playing;
      showToast(playing ? "Film dimulai!" : "Film dijeda.");
    }
  },
  onGateReply: ({ studioKey, ok, text }) => {
    cinema.world.setGateDialog?.(studioKey, text, ok);
    if (ok) playTicketOkSfx();
    else playTicketDenySfx();
  },
  onAccessUpdate: ({ studioKey, allowed }) => {
    localStudioAccess[studioKey] = !!allowed;
    syncStudioGates();
  },
  onNotify: (msg) => showToast(msg),
  onChatMessage: (msg) => appendChatMessage(msg),
});

// --- KONTROL ---
function handleInteract() {
  if (!inGame || !currentTarget) return;

  if (currentTarget.type === "ticket") {
    openTicketModal();
  } else if (currentTarget.type === "pickup") {
    network.pickupSnack(currentTarget.data.item);
  } else if (currentTarget.type === "npc_ticket") {
    network.submitTicket(currentTarget.data.studioKey);
  } else if (currentTarget.type === "screen") {
    network.toggleScreen(currentTarget.data.screenId);
  } else if (currentTarget.type === "seat") {
    const seatId = currentTarget.data.seatId;
    const seat = cinema.world.seats[seatId];
    if (seat.occupantId && seat.occupantId !== selfId) {
      showToast("Kursi sudah ditempati pemain lain.");
      return;
    }
    localSeatId = seatId;
    localPos.copy(seat.sitPos);
    controls.setAngles(0, 0.02);
    network.sit(seatId);
    showToast("Duduk di kursi. Tekan F atau tombol Lepas untuk berdiri.");
  }
}


let isConsuming = false;
let localConsumeAnim = null;
let localConsumeEndAt = 0;
function handleConsume() {
  if (!inGame || isConsuming) return;
  if (localRightItem === "popcorn") {
    isConsuming = true;
    localConsumeAnim = "eat";
    localConsumeEndAt = performance.now() + 880;
    fpHands.triggerConsume("eat");
    playCrunchSfx();
    showToast("Kress... Popcorn enak!");
    setTimeout(() => {
      network.consumeSnack("popcorn");
      isConsuming = false;
    }, 820);
  } else if (localRightItem === "soda") {
    isConsuming = true;
    localConsumeAnim = "drink";
    localConsumeEndAt = performance.now() + 1180;
    fpHands.triggerConsume("drink");
    playDrinkSfx();
    showToast("Segar banget sodanya!");
    setTimeout(() => {
      network.consumeSnack("soda");
      isConsuming = false;
    }, 1100);
  }
}

consumeBtn?.addEventListener("click", handleConsume);

function handleStandOrDrop() {
  if (!inGame) return;
  if (localSeatId) {
    const seat = cinema.world.seats[localSeatId];
    if (seat) {
      localPos.copy(seat.standPos);
      localPos.y = 0;
    }
    localSeatId = null;
    network.stand();
    showToast("Anda berdiri dari kursi.");
  } else if (localLeftItem !== "none" || localRightItem !== "none") {
    network.setHands("none", "none");
    showToast("Item disimpan ke Tas.");
  }
}

const controls = createInputController(canvas, {
  onInteract: handleInteract,
  onStandOrDrop: handleStandOrDrop,
  onOpenChat: () => {
    chatPanel.classList.remove("hidden");
    chatInput.focus();
  },
});

window.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || !inGame) return;
  if (e.code === "KeyC") handleConsume();
  if (e.code === "KeyI") {
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    renderInventory();
    inventoryModal.classList.toggle("hidden");
  }
});

// --- EVENT MODAL LOKET TIKET ---
document.querySelectorAll(".studio-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".studio-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    buyStudio = btn.dataset.studio;
  });
});

document.querySelectorAll(".qty-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".qty-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    buyQty = Number(btn.dataset.qty) || 1;
    renderOwnerInputs();
  });
});

document.getElementById("btn-close-ticket")?.addEventListener("click", () => {
  ticketModal.classList.add("hidden");
});

document.getElementById("btn-confirm-buy-ticket")?.addEventListener("click", () => {
  const inputs = [...document.querySelectorAll(".ticket-owner-input")];
  const owners = inputs.map((inp, idx) => inp.value.trim() || (idx === 0 ? selfName : `Teman ${idx}`));
  network.buyTickets(buyStudio, owners);
  ticketModal.classList.add("hidden");
});

// --- EVENT MODAL INVENTORY ---
document.getElementById("btn-toggle-inventory")?.addEventListener("click", () => {
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  playersPanel.classList.add("hidden");
  settingsPanel.classList.add("hidden");
  renderInventory();
  inventoryModal.classList.toggle("hidden");
});
document.getElementById("btn-close-inventory")?.addEventListener("click", () => {
  inventoryModal.classList.add("hidden");
});
document.getElementById("btn-clear-left")?.addEventListener("click", () => {
  network.setHands("none", localRightItem);
});
document.getElementById("btn-clear-right")?.addEventListener("click", () => {
  network.setHands(localLeftItem, "none");
});

// --- EVENT UI PRE-GAME LOBBY & HUD ---
function getPlayerFormInfo() {
  return {
    name: document.getElementById("player-name").value.trim() || `Tamu${Math.floor(Math.random() * 90 + 10)}`,
    color: selectedColor,
  };
}

document.querySelectorAll(".color-dot").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".color-dot").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedColor = btn.dataset.color;
  });
});

document.getElementById("btn-create-room").addEventListener("click", () => {
  network.createRoom({ roomName: document.getElementById("room-name").value.trim(), ...getPlayerFormInfo() });
});

document.getElementById("btn-join-code").addEventListener("click", () => {
  const code = document.getElementById("room-code").value.trim().toUpperCase();
  if (!code) return showToast("Masukkan kode room terlebih dahulu.");
  network.joinRoom({ roomId: code, ...getPlayerFormInfo() });
});

document.getElementById("btn-refresh-rooms").addEventListener("click", () => network.refreshRooms());
document.getElementById("btn-toggle-players").addEventListener("click", () => {
  settingsPanel?.classList.add("hidden");
  playersPanel.classList.toggle("hidden");
});
document.getElementById("btn-toggle-settings")?.addEventListener("click", () => {
  playersPanel.classList.add("hidden");
  settingsPanel?.classList.toggle("hidden");
});
document.getElementById("btn-toggle-chat").addEventListener("click", () => chatPanel.classList.toggle("hidden"));

document.getElementById("btn-leave-room").addEventListener("click", () => {
  network.leaveRoom();
  clearAllRemotePlayers();
  inGame = false;
  localSeatId = null;
  localLeftItem = "none";
  localRightItem = "none";
  localInventory = { tickets: [], snacks: { popcorn: 0, soda: 0 } };
  fpHands.setItems("none", "none");
  ticketModal.classList.add("hidden");
  inventoryModal.classList.add("hidden");
  settingsPanel?.classList.add("hidden");
  controls.setEnabled(false);
  hud.classList.add("hidden");
  pregameLobby.classList.remove("hidden");
  network.refreshRooms();
});

document.getElementById("chat-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (text) {
    network.sendChat(text);
    chatInput.value = "";
  }
});

// --- GAME LOOP ---
const clock = new THREE.Clock();
const forwardVec = new THREE.Vector3();
const rightVec = new THREE.Vector3();
const moveDir = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  cinema.update(dt, elapsed, inGame ? localPos : null);

  if (inGame) {
    const yaw = controls.getYaw();
    const pitch = controls.getPitch();
    let anim = localSeatId ? "sit" : "idle";

    if (!localSeatId) {
      localPos.y = 0; // Pastikan tinggi pemain selalu normal di lantai saat berdiri
      const input = controls.getMoveInput();
      if (Math.abs(input.forward) > 0.01 || Math.abs(input.right) > 0.01) {
        forwardVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw));
        moveDir
          .copy(forwardVec)
          .multiplyScalar(input.forward)
          .addScaledVector(rightVec, input.right);
        localPos.addScaledVector(moveDir, GAME_CONFIG.playerSpeed * dt);
        interactions.resolvePlayerCollision(localPos, GAME_CONFIG.playerRadius, GAME_CONFIG.playerHeight);
        anim = "walk";
      }
    }

    if (performance.now() < localConsumeEndAt && localConsumeAnim) {
      anim = localConsumeAnim;
    } else {
      localConsumeAnim = null;
    }

    let headNod = 0;
    if (localConsumeAnim === "eat") headNod = Math.sin(elapsed * 18) * 0.015;
    else if (localConsumeAnim === "drink") headNod = 0.02 + Math.sin(elapsed * 10) * 0.006;

    const eyeY = localSeatId ? localPos.y + 1.56 : localPos.y + GAME_CONFIG.playerHeight;
    camera.position.set(localPos.x, eyeY + (localConsumeAnim === "eat" ? Math.sin(elapsed * 18) * 0.008 : 0), localPos.z);
    camera.rotation.order = "YXZ";
    camera.rotation.y = yaw;
    camera.rotation.x = pitch + headNod;
    camera.rotation.z = 0;

    fpHands.update(elapsed, anim === "walk", dt);
    currentTarget = interactions.findTarget(camera);
    if (currentTarget && !localSeatId) {
      interactPrompt.classList.remove("hidden");
      interactText.textContent = currentTarget.label;
      mobileActionBtn?.classList.add("ready");
    } else {
      interactPrompt.classList.add("hidden");
      mobileActionBtn?.classList.remove("ready");
    }

    const now = performance.now();
    if (now - lastSyncAt >= GAME_CONFIG.networkSyncInterval) {
      lastSyncAt = now;
      network.sendMove({
        x: localPos.x,
        y: localPos.y,
        z: localPos.z,
        rotY: yaw + Math.PI,
        anim,
      });
    }
    updateHud();
  } else {
    camera.position.set(Math.sin(elapsed * 0.16) * 5.2, 3.4, 8.0);
    camera.lookAt(0, 1.8, -1.5);
    camera.rotation.z = 0;
  }

  for (const rp of remotePlayers.values()) {
    rp.avatar.root.position.lerp(rp.targetPos, Math.min(1, dt * 10));
    rp.avatar.root.rotation.y += (rp.targetRotY - rp.avatar.root.rotation.y) * Math.min(1, dt * 10);
    rp.avatar.updateAnimation(rp.data.anim || "idle", elapsed);
  }

  renderer.render(scene, camera);
}

animate();


// --- MUAT FILM KUSTOM (GOOGLE DRIVE / FILE LOKAL) DI PRE-GAME LOBBY ---
const movieTargetSelect = document.getElementById("movie-target-studio");
const movieDriveInput = document.getElementById("movie-drive-url");
const movieApplyBtn = document.getElementById("btn-apply-movie-link");
const movieFileInput = document.getElementById("movie-file-input");
const movieStatusEl = document.getElementById("movie-upload-status");
const activeMovieBlobUrls = {};

function normalizeMovieUrl(raw) {
  const url = (raw || "").trim();
  const match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (match && match[1]) {
    return `https://drive.google.com/uc?export=download&id=${match[1]}`;
  }
  const openMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (url.includes("drive.google.com") && openMatch && openMatch[1]) {
    return `https://drive.google.com/uc?export=download&id=${openMatch[1]}`;
  }
  return url;
}

movieApplyBtn?.addEventListener("click", () => {
  const screenId = movieTargetSelect?.value || "screen_studio_1";
  const raw = movieDriveInput?.value?.trim() || "";
  if (!raw) {
    if (movieStatusEl) movieStatusEl.textContent = "Tempel link Google Drive atau .mp4 dulu ya.";
    return;
  }
  const finalUrl = normalizeMovieUrl(raw);
  if (cinema.world.screens[screenId]) { cinema.world.screens[screenId].playing = false; cinema.world.screens[screenId].setSource?.(finalUrl, false); }
  const label = screenId === "screen_studio_1" ? "Studio 1" : "Studio 2";
  if (movieStatusEl) {
    movieStatusEl.textContent = `Link dipasang untuk ${label}. (Pastikan akses Drive: Siapa saja yang memiliki link.)`;
  }
  showToast(`Film link dipasang untuk ${label}!`);
});

movieFileInput?.addEventListener("change", () => {
  const file = movieFileInput.files?.[0];
  if (!file) return;
  const screenId = movieTargetSelect?.value || "screen_studio_1";
  if (activeMovieBlobUrls[screenId]) {
    URL.revokeObjectURL(activeMovieBlobUrls[screenId]);
  }
  const blobUrl = URL.createObjectURL(file);
  activeMovieBlobUrls[screenId] = blobUrl;
  if (cinema.world.screens[screenId]) { cinema.world.screens[screenId].playing = false; cinema.world.screens[screenId].setSource?.(blobUrl, true); }
  const label = screenId === "screen_studio_1" ? "Studio 1" : "Studio 2";
  if (movieStatusEl) {
    movieStatusEl.textContent = `File lokal "${file.name}" siap diputar di ${label} (tidak diupload ke server).`;
  }
  showToast(`Film "${file.name}" siap di ${label}!`);
});
