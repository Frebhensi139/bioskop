/**
 * KONFIGURASI UTAMA GAME
 * Ganti bagian yang diberi komentar "GANTI DI SINI" sesuai kebutuhan Anda.
 */

const autoServerUrl =
  typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:3001`
    : "http://localhost:3001";

export const SERVER_URL = import.meta.env.VITE_SERVER_URL || autoServerUrl;

export const GAME_CONFIG = {
  playerSpeed: 4.8,
  playerHeight: 1.65,
  playerRadius: 0.36,
  interactDistance: 2.8,
  debugHitboxes: false,
  networkSyncInterval: 60,
  // Durasi animasi & potongan SFX makan/minum (ms)
  consumeDurationMs: 720,
};

/**
 * KONFIGURASI SFX MAKAN & MINUM
 * Taruh file audio (.mp3 / .wav) hasil unduhan di folder: client/public/assets/audio/
 * Jika file belum ada, game otomatis memakai suara bawaan (Web Audio API) tanpa error.
 */
export const SFX_CONFIG = {
  // GANTI DI SINI jika nama file berbeda:
  drinkUrl: "/asset/sound/drinking-slurping.mp3", // suara minum (myinstants drinking-slurping)
  eatUrl: "/asset/sound/Pop corn eating sound effect [a23chLulUp4].mp3", // suara makan (dipotong otomatis sesuai consumeDurationMs)
};

/**
 * KONFIGURASI FILM STUDIO 1 & STUDIO 2
 * - Studio 1 (LINK): isi URL langsung file video (.mp4 / .webm), contoh: "https://contoh.com/film1.mp4"
 *   Catatan: Link halaman YouTube tidak bisa dipakai langsung oleh WebGL VideoTexture.
 * - Studio 2 (FILE LOKAL): taruh file di client/public/assets/videos/studio2.mp4
 *   lalu isi: "/assets/videos/studio2.mp4"
 */
export const STUDIO_VIDEOS = {
  screen_studio_1: {
    title: "NA WILLA",
    videoUrl: "https://drive.google.com/uc?export=download&id=1YsjSsmfON8DA18Bhg04lcuOzEv-_JExe",
  },
  screen_studio_2: {
    title: "LAST CHRISTMAS",
    videoUrl: "https://drive.google.com/uc?export=download&id=1H0qczhq4U3zrznotrW2KvnvRN3HVOAPU",
  },
};


/**
 * DAFTAR POSTER & BANNER
 * Taruh file gambar (.jpg / .png / .webp) di folder: client/public/assets/posters/
 * Lalu isi properti `imageUrl`, misalnya: "/assets/posters/senja.jpg"
 * Ukuran bingkai 3D otomatis menyesuaikan rasio asli gambar agar tidak gepeng!
 */
export const POSTER_ITEMS = [
  {
    id: "poster_senja",
    title: "Na Willa",
    subtitle: "NOW SHOWING • STUDIO 1",
    accent: "#e11d48",
    bgTop: "#1e1b4b",
    bgBottom: "#9f1239",
    ratio: 2 / 3,
    imageUrl: "/asset/gambar/Gemini_Generated_Image (2).jpeg", // GANTI DI SINI: "/assets/posters/senja.jpg"
  },
  {
    id: "poster_orbit",
    title: "Last Christmas",
    subtitle: "NOW SHOWING • STUDIO 2",
    accent: "#06b6d4",
    bgTop: "#082f49",
    bgBottom: "#0f172a",
    ratio: 2 / 3,
    imageUrl: "/asset/gambar/Gemini_Generated_Image (1).jpeg", // GANTI DI SINI: "/assets/posters/orbit.jpg"
  },
  {
    id: "poster_kopi",
    title: "Love Actually",
    subtitle: "COMING SOON",
    accent: "#f59e0b",
    bgTop: "#451a03",
    bgBottom: "#1c1917",
    ratio: 2 / 3,
    imageUrl: "/asset/gambar/Gemini_Generated_Image (7).jpeg", // GANTI DI SINI: "/assets/posters/kopi.jpg"
  },
  {
    id: "poster_nada",
    title: "Evil Dead Rise",
    subtitle: "PREMIERE JUMAT",
    accent: "#a855f7",
    bgTop: "#2e1065",
    bgBottom: "#09090b",
    ratio: 2 / 3,
    imageUrl: "/asset/gambar/Gemini_Generated_Image (3).jpeg", // GANTI DI SINI: "/assets/posters/nada.jpg"
  },
];

export const BANNER_ITEM = {
  id: "banner_main",
  title: "LUMIÈRE CINEMA 3D",
  subtitle: "BELI TIKET • AMBIL POPCORN • KUMPUL DI LOBI • MASUK STUDIO 1 & 2",
  accent: "#f5b942",
  bgTop: "#1f1024",
  bgBottom: "#090d16",
  ratio: 16 / 5,
  imageUrl: "/asset/gambar/Gemini_Generated_Image (6).jpeg", // GANTI DI SINI: "/assets/posters/banner-lobi.jpg"
};
