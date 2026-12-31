/**
 * Konfigurasi OPSIONAL aset realisme dari internet (CC0 PBR texture & model 3D .GLB).
 * File ini terpisah dari config.js agar konfigurasi poster, video, dan suara Anda tetap aman.
 *
 * Rekomendasi situs gratis model karakter .GLB:
 * - Quaternius (low-poly/stylized rapi & ringan untuk browser): https://quaternius.com/
 * - Mixamo (karakter manusia realistis + animasi): https://www.mixamo.com/
 * - Sketchfab (filter: Downloadable + glTF/GLB + Free): https://sketchfab.com/
 * - Tekstur PBR gratis: https://polyhaven.com/textures atau https://ambientcg.com/
 *
 * Cara pakai model karakter .GLB:
 * 1) Taruh file .glb di folder: client/public/asset/models/
 * 2) Isi path di EXTERNAL_CHARACTER_MODELS di bawah, misalnya:
 *      npcTicketGlb: "/asset/models/petugas_tiket.glb"
 * 3) Jika dikosongkan (""), game otomatis memakai model bawaan yang sudah dirapikan.
 */
export const EXTERNAL_PBR_TEXTURES = {
  marbleFloor: "/asset/texture/Marble020_1K-JPG/Marble020_1K-JPG_Color.jpg",
  walnutWood: "/asset/texture/Wood026_1K-JPG/Wood026_1K-JPG_Color.jpg",
  acousticWall: "/asset/texture/Fabric063_1K-JPG/Fabric063_1K-JPG_Color.jpg",
  plasterWall: "/asset/texture/plastered_wall_03_diff_1k-20261229-145636.jpg",
  velvetFabric: "/asset/texture/quatrefoil_jacquard_fabric_diff_1k-20261229-150750.jpg",
  cinemaCarpet: "/asset/texture/Fabric026_1K-JPG/Fabric026_1K-JPG_Color.jpg",
};