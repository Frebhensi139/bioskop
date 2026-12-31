require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { Server } = require("socket.io");

const PORT = Number(process.env.PORT) || 3001;

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const app = express();
app.use(cors({ origin: (_origin, callback) => callback(null, true) }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins.includes("*") ? "*" : true,
    methods: ["GET", "POST"],
  },
});

const rooms = new Map();
const doorTimers = new Map();
let ticketSeq = 1;

function createInitialRoomState(roomId, hostId, roomName) {
  return {
    id: roomId,
    name: roomName || `Bioskop ${roomId}`,
    hostId,
    createdAt: Date.now(),
    players: {},
    doors: {
      door_studio_1: false,
      door_studio_2: false,
    },
    seats: {},
    screens: {
      screen_studio_1: { playing: false, title: "SENJA DI JAKARTA", startedAt: Date.now() },
      screen_studio_2: { playing: false, title: "ORBIT TERAKHIR", startedAt: Date.now() },
    },
    chat: [],
  };
}

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? generateRoomCode() : code;
}

function getPublicRoomList() {
  const list = [];
  for (const room of rooms.values()) {
    const playerCount = Object.keys(room.players).length;
    if (playerCount > 0) {
      list.push({ id: room.id, name: room.name, playerCount, maxPlayers: 16 });
    }
  }
  return list.sort((a, b) => b.playerCount - a.playerCount);
}

function broadcastRoomList() {
  io.emit("room:list", getPublicRoomList());
}

function sendInventory(socketId, p) {
  io.to(socketId).emit("player:inventoryUpdate", {
    tickets: p.inventory.tickets,
    snacks: p.inventory.snacks,
    leftItem: p.leftItem,
    rightItem: p.rightItem,
    hasTicket: p.inventory.tickets.length > 0,
  });
}

function removePlayerFromCurrentRoom(socket) {
  const roomId = socket.data.roomId;
  if (!roomId) return;

  const room = rooms.get(roomId);
  if (room) {
    for (const [seatId, occupantId] of Object.entries(room.seats)) {
      if (occupantId === socket.id) {
        delete room.seats[seatId];
        io.to(roomId).emit("cinema:seatUpdate", { seatId, occupantId: null });
      }
    }

    const leavingPlayer = room.players[socket.id];
    delete room.players[socket.id];
    socket.to(roomId).emit("player:left", socket.id);

    if (leavingPlayer) {
      const sysMsg = {
        id: Date.now() + Math.random(),
        sender: "Sistem",
        text: `${leavingPlayer.name} meninggalkan bioskop.`,
        system: true,
        time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      };
      room.chat.push(sysMsg);
      if (room.chat.length > 40) room.chat.shift();
      io.to(roomId).emit("chat:message", sysMsg);
    }

    if (Object.keys(room.players).length === 0) {
      rooms.delete(roomId);
    } else if (room.hostId === socket.id) {
      room.hostId = Object.keys(room.players)[0];
    }
  }

  socket.leave(roomId);
  socket.data.roomId = null;
  broadcastRoomList();
}

function joinRoomInternal(socket, roomId, playerInfo) {
  removePlayerFromCurrentRoom(socket);

  const room = rooms.get(roomId);
  if (!room) {
    socket.emit("room:error", "Room tidak ditemukan.");
    return;
  }
  if (Object.keys(room.players).length >= 16) {
    socket.emit("room:error", "Room sudah penuh (maksimal 16 pemain).");
    return;
  }

  const safeName = String(playerInfo?.name || "Tamu").trim().slice(0, 18) || "Tamu";
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(playerInfo?.color || "")
    ? playerInfo.color
    : "#3b82f6";

  const playerState = {
    id: socket.id,
    name: safeName,
    color: safeColor,
    x: (Math.random() - 0.5) * 2.4,
    y: 0,
    z: 6.5 + (Math.random() - 0.5) * 1.4,
    rotY: Math.PI,
    anim: "idle",
    seatId: null,
    // Dua tangan: kiri untuk tiket, kanan untuk popcorn/soda
    leftItem: "none", // "none" | "ticket"
    rightItem: "none", // "none" | "popcorn" | "soda"
    inventory: {
      tickets: [], // { id, studioKey, studioLabel, ownerName }
      snacks: { popcorn: 0, soda: 0 },
    },
    studioAccess: {
      studio_1: false,
      studio_2: false,
    },
  };

  room.players[socket.id] = playerState;
  socket.join(roomId);
  socket.data.roomId = roomId;

  socket.emit("room:joined", {
    roomId: room.id,
    roomName: room.name,
    selfId: socket.id,
    players: room.players,
    doors: room.doors,
    seats: room.seats,
    screens: room.screens,
    chat: room.chat,
  });

  socket.to(roomId).emit("player:joined", playerState);

  const sysMsg = {
    id: Date.now() + Math.random(),
    sender: "Sistem",
    text: `${safeName} bergabung ke lobi bioskop.`,
    system: true,
    time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
  };
  room.chat.push(sysMsg);
  if (room.chat.length > 40) room.chat.shift();
  io.to(roomId).emit("chat:message", sysMsg);

  broadcastRoomList();
}

function openDoorTemporarily(roomId, doorId) {
  const room = rooms.get(roomId);
  if (!room || !(doorId in room.doors)) return;

  room.doors[doorId] = true;
  io.to(roomId).emit("cinema:doorUpdate", { doorId, isOpen: true });

  const key = `${roomId}:${doorId}`;
  clearTimeout(doorTimers.get(key));
  doorTimers.set(
    key,
    setTimeout(() => {
      const r = rooms.get(roomId);
      if (r && doorId in r.doors) {
        r.doors[doorId] = false;
        io.to(roomId).emit("cinema:doorUpdate", { doorId, isOpen: false });
      }
      doorTimers.delete(key);
    }, 5500)
  );
}

io.on("connection", (socket) => {
  socket.emit("room:list", getPublicRoomList());

  socket.on("room:getList", () => socket.emit("room:list", getPublicRoomList()));

  socket.on("room:create", (payload) => {
    const code = generateRoomCode();
    const roomName = String(payload?.roomName || `Studio Bersama ${code}`).trim().slice(0, 28);
    rooms.set(code, createInitialRoomState(code, socket.id, roomName));
    joinRoomInternal(socket, code, payload);
  });

  socket.on("room:join", (payload) => {
    const code = String(payload?.roomId || "").trim().toUpperCase();
    joinRoomInternal(socket, code, payload);
  });

  socket.on("room:leave", () => removePlayerFromCurrentRoom(socket));

  socket.on("player:move", (data) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;

    const p = room.players[socket.id];
    p.x = Number.isFinite(data.x) ? Math.max(-24, Math.min(24, data.x)) : p.x;
    p.y = Number.isFinite(data.y) ? Math.max(-1, Math.min(4, data.y)) : p.y;
    p.z = Number.isFinite(data.z) ? Math.max(-28, Math.min(14, data.z)) : p.z;
    p.rotY = Number.isFinite(data.rotY) ? data.rotY : p.rotY;
    p.anim = ["idle", "walk", "sit"].includes(data.anim) ? data.anim : "idle";

    socket.to(roomId).emit("player:moved", {
      id: socket.id,
      x: p.x,
      y: p.y,
      z: p.z,
      rotY: p.rotY,
      anim: p.anim,
    });
  });

  // Mengatur item yang dipegang di tangan kiri (tiket) & kanan (popcorn/soda)
  socket.on("player:hands", ({ leftItem, rightItem }) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;
    const p = room.players[socket.id];

    if (leftItem === "none" || (leftItem === "ticket" && p.inventory.tickets.length > 0)) {
      p.leftItem = leftItem;
    }
    if (
      rightItem === "none" ||
      (rightItem === "popcorn" && p.inventory.snacks.popcorn > 0) ||
      (rightItem === "soda" && p.inventory.snacks.soda > 0)
    ) {
      p.rightItem = rightItem;
    }

    io.to(roomId).emit("player:handsUpdated", {
      id: socket.id,
      leftItem: p.leftItem,
      rightItem: p.rightItem,
    });
    sendInventory(socket.id, p);
  });

  // Ambil snack (popcorn / soda) -> masuk inventory & langsung dipegang di tangan kanan
  socket.on("cinema:pickupSnack", (snackType) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;
    if (snackType !== "popcorn" && snackType !== "soda") return;

    const p = room.players[socket.id];
    p.inventory.snacks[snackType] = Math.min(5, (p.inventory.snacks[snackType] || 0) + 1);
    p.rightItem = snackType;

    io.to(roomId).emit("player:handsUpdated", {
      id: socket.id,
      leftItem: p.leftItem,
      rightItem: p.rightItem,
    });
    sendInventory(socket.id, p);
    socket.emit("cinema:notify", `${snackType === "popcorn" ? "Popcorn" : "Minuman Soda"} masuk ke Tas & dipegang di tangan kanan.`);
  });

  // Beli 1 atau lebih tiket untuk Studio 1 atau Studio 2 lengkap dengan nama pemilik!
  socket.on("cinema:buyTickets", ({ studioKey, owners }) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;
    if (studioKey !== "studio_1" && studioKey !== "studio_2") return;

    const list = Array.isArray(owners) ? owners.slice(0, 4) : [];
    if (!list.length) return;

    const p = room.players[socket.id];
    const studioLabel = studioKey === "studio_1" ? "Studio 1" : "Studio 2";

    list.forEach((rawName) => {
      const ownerName = String(rawName || p.name).trim().slice(0, 18) || p.name;
      p.inventory.tickets.push({
        id: `TKT-${ticketSeq++}`,
        studioKey,
        studioLabel,
        ownerName,
      });
    });

    p.leftItem = "ticket";
    io.to(roomId).emit("player:handsUpdated", {
      id: socket.id,
      leftItem: p.leftItem,
      rightItem: p.rightItem,
    });
    sendInventory(socket.id, p);
    socket.emit("cinema:notify", `Berhasil beli ${list.length} tiket untuk ${studioLabel}!`);
  });

  // Gift 1 tiket dari inventory ke teman di room yang sama
  socket.on("cinema:giftTicket", ({ ticketId, targetId }) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id] || !room.players[targetId]) return;
    if (targetId === socket.id) return;

    const sender = room.players[socket.id];
    const receiver = room.players[targetId];
    const idx = sender.inventory.tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) {
      socket.emit("cinema:notify", "Tiket tidak ditemukan di inventory Anda.");
      return;
    }

    const [ticket] = sender.inventory.tickets.splice(idx, 1);
    receiver.inventory.tickets.push(ticket);

    if (sender.inventory.tickets.length === 0 && sender.leftItem === "ticket") {
      sender.leftItem = "none";
      io.to(roomId).emit("player:handsUpdated", {
        id: sender.id,
        leftItem: sender.leftItem,
        rightItem: sender.rightItem,
      });
    }
    receiver.leftItem = "ticket";
    io.to(roomId).emit("player:handsUpdated", {
      id: receiver.id,
      leftItem: receiver.leftItem,
      rightItem: receiver.rightItem,
    });

    sendInventory(sender.id, sender);
    sendInventory(receiver.id, receiver);

    socket.emit("cinema:notify", `Tiket ${ticket.studioLabel} (${ticket.ownerName}) dikirim ke ${receiver.name}!`);
    io.to(receiver.id).emit("cinema:notify", `${sender.name} mengirim hadiah tiket ${ticket.studioLabel} (${ticket.ownerName})!`);
  });

  // Serahkan tiket di depan pintu Studio: WAJIB cocok dengan studioKey!
  socket.on("cinema:submitTicket", (studioKey) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;
    if (studioKey !== "studio_1" && studioKey !== "studio_2") return;

    const p = room.players[socket.id];
    const doorId = studioKey === "studio_1" ? "door_studio_1" : "door_studio_2";
    const studioLabel = studioKey === "studio_1" ? "Studio 1" : "Studio 2";

    if (p.studioAccess[studioKey]) {
      openDoorTemporarily(roomId, doorId);
      socket.emit("cinema:gateReply", {
        studioKey,
        ok: true,
        text: `Tiket sudah dicek. Silakan masuk ke ${studioLabel}!`,
      });
      return;
    }

    const matchIdx = p.inventory.tickets.findIndex((t) => t.studioKey === studioKey);
    if (matchIdx === -1) {
      const hasOther = p.inventory.tickets.length > 0;
      const msg = hasOther
        ? `Maaf, tiket tidak cocok! Ini pintu ${studioLabel}.`
        : `Maaf, belum punya tiket! Beli dulu di Loket.`;
      socket.emit("cinema:gateReply", { studioKey, ok: false, text: msg });
      return;
    }

    p.inventory.tickets.splice(matchIdx, 1);
    if (p.inventory.tickets.length === 0 && p.leftItem === "ticket") {
      p.leftItem = "none";
      io.to(roomId).emit("player:handsUpdated", {
        id: p.id,
        leftItem: p.leftItem,
        rightItem: p.rightItem,
      });
    }
    p.studioAccess[studioKey] = true;

    sendInventory(socket.id, p);
    socket.emit("cinema:accessUpdate", { studioKey, allowed: true });
    socket.emit("cinema:gateReply", { studioKey, ok: true, text: `Tiket cocok! Silakan masuk ke ${studioLabel}.` });
    openDoorTemporarily(roomId, doorId);
  });


  // Makan popcorn / minum soda (mengurangi stok di Tas)
  socket.on("cinema:consumeSnack", (snackType) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;
    if (snackType !== "popcorn" && snackType !== "soda") return;

    const p = room.players[socket.id];
    const current = p.inventory.snacks[snackType] || 0;
    if (current <= 0) return;

    p.inventory.snacks[snackType] = current - 1;
    if (p.inventory.snacks[snackType] === 0 && p.rightItem === snackType) {
      p.rightItem = "none";
      io.to(roomId).emit("player:handsUpdated", {
        id: p.id,
        leftItem: p.leftItem,
        rightItem: p.rightItem,
      });
    }
    sendInventory(socket.id, p);
  });

  socket.on("cinema:sit", (seatId) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;

    const currentOccupant = room.seats[seatId];
    if (currentOccupant && currentOccupant !== socket.id) {
      socket.emit("cinema:notify", "Kursi ini sudah ditempati pemain lain.");
      return;
    }

    const prevSeat = room.players[socket.id].seatId;
    if (prevSeat && prevSeat !== seatId) {
      delete room.seats[prevSeat];
      io.to(roomId).emit("cinema:seatUpdate", { seatId: prevSeat, occupantId: null });
    }

    room.seats[seatId] = socket.id;
    room.players[socket.id].seatId = seatId;
    room.players[socket.id].anim = "sit";
    io.to(roomId).emit("cinema:seatUpdate", { seatId, occupantId: socket.id });
  });

  socket.on("cinema:stand", () => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;

    const seatId = room.players[socket.id].seatId;
    if (seatId) {
      delete room.seats[seatId];
      room.players[socket.id].seatId = null;
      room.players[socket.id].anim = "idle";
      io.to(roomId).emit("cinema:seatUpdate", { seatId, occupantId: null });
    }
  });

  socket.on("cinema:toggleScreen", (screenId) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.screens[screenId]) return;

    room.screens[screenId].playing = !room.screens[screenId].playing;
    io.to(roomId).emit("cinema:screenUpdate", { screenId, ...room.screens[screenId] });
  });

  socket.on("chat:send", (text) => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || !room.players[socket.id]) return;

    const clean = String(text || "").trim().slice(0, 180);
    if (!clean) return;

    const msg = {
      id: Date.now() + Math.random(),
      sender: room.players[socket.id].name,
      color: room.players[socket.id].color,
      text: clean,
      system: false,
      time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    };
    room.chat.push(msg);
    if (room.chat.length > 40) room.chat.shift();
    io.to(roomId).emit("chat:message", msg);
  });

  socket.on("disconnect", () => removePlayerFromCurrentRoom(socket));
});

app.get("/health", (_req, res) => res.json({ status: "ok", activeRooms: rooms.size }));

const clientDist = path.join(__dirname, "..", "client", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[Lumiere Cinema Server] Berjalan di http://0.0.0.0:${PORT}`);
});
