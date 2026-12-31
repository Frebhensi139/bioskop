import { io } from "socket.io-client";
import { SERVER_URL } from "./config.js";

export function createNetwork(handlers) {
  const socket = io(SERVER_URL, {
    transports: ["websocket", "polling"],
    reconnectionAttempts: 10,
  });

  socket.on("connect", () => handlers.onConnect?.(socket.id));
  socket.on("disconnect", () => handlers.onDisconnect?.());
  socket.on("connect_error", (err) => handlers.onError?.(err.message));

  socket.on("room:list", (list) => handlers.onRoomList?.(list));
  socket.on("room:error", (msg) => handlers.onRoomError?.(msg));
  socket.on("room:joined", (state) => handlers.onRoomJoined?.(state));

  socket.on("player:joined", (p) => handlers.onPlayerJoined?.(p));
  socket.on("player:left", (id) => handlers.onPlayerLeft?.(id));
  socket.on("player:moved", (data) => handlers.onPlayerMoved?.(data));
  socket.on("player:handsUpdated", (data) => handlers.onPlayerHandsUpdated?.(data));
  socket.on("player:inventoryUpdate", (inv) => handlers.onInventoryUpdate?.(inv));

  socket.on("cinema:doorUpdate", (data) => handlers.onDoorUpdate?.(data));
  socket.on("cinema:seatUpdate", (data) => handlers.onSeatUpdate?.(data));
  socket.on("cinema:screenUpdate", (data) => handlers.onScreenUpdate?.(data));
  socket.on("cinema:accessUpdate", (data) => handlers.onAccessUpdate?.(data));
  socket.on("cinema:gateReply", (data) => handlers.onGateReply?.(data));
  socket.on("cinema:notify", (msg) => handlers.onNotify?.(msg));

  socket.on("chat:message", (msg) => handlers.onChatMessage?.(msg));

  return {
    socket,
    refreshRooms: () => socket.emit("room:getList"),
    createRoom: (payload) => socket.emit("room:create", payload),
    joinRoom: (payload) => socket.emit("room:join", payload),
    leaveRoom: () => socket.emit("room:leave"),
    sendMove: (state) => socket.emit("player:move", state),
    setHands: (leftItem, rightItem) => socket.emit("player:hands", { leftItem, rightItem }),
    pickupSnack: (snackType) => socket.emit("cinema:pickupSnack", snackType),
    consumeSnack: (snackType) => socket.emit("cinema:consumeSnack", snackType),
    buyTickets: (studioKey, owners) => socket.emit("cinema:buyTickets", { studioKey, owners }),
    giftTicket: (ticketId, targetId) => socket.emit("cinema:giftTicket", { ticketId, targetId }),
    submitTicket: (studioKey) => socket.emit("cinema:submitTicket", studioKey),
    sit: (seatId) => socket.emit("cinema:sit", seatId),
    stand: () => socket.emit("cinema:stand"),
    toggleScreen: (screenId) => socket.emit("cinema:toggleScreen", screenId),
    sendChat: (text) => socket.emit("chat:send", text),
  };
}
