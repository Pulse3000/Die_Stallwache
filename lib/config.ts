/**
 * Zentrale Konfiguration von Stallblick.
 *
 * Kameras liefern lokal RTSP-Streams. Im Stall-Netz laeuft eine Bridge
 * (go2rtc ODER MediaMTX, siehe /bridge), die selbst nie oeffentlich ist. Von
 * aussen kommt die Stallwache ueber den Fernzugriff (lib/fern.ts: Tailscale
 * Funnel -> fern-proxy.py mit Token). Die App spricht nie direkt mit den
 * Kameras, keine Zugangsdaten im Frontend.
 * Tuya-faehige Kameras (siehe CameraConfig.tuyaFaehig) laufen ohne Fernzugriff
 * primaer ueber die Tuya-Cloud, mit der Bridge nur als Fallback. Ist der
 * Fernzugriff aktiviert, werden alle Dashboard-Kameras darueber abgespielt.
 *
 * Bridge-Wahl (siehe /bridge/README.md fuer die Entscheidungshilfe):
 *   go2rtc   (Default) – eigene JSON-API fuer WebRTC, integriertes
 *            Snapshot-Endpoint. Guter Default, viele Kameraprotokolle.
 *   mediamtx – Standard-WHEP/WHIP fuer WebRTC, ein einzelnes Binary, sehr
 *              aktiv gepflegte Community. Kein eingebautes JPEG-Snapshot –
 *              die Vorschau greift dafuer kurzzeitig auf HLS zurueck.
 *
 * Umgebungsvariablen (siehe .env.example):
 *   NEXT_PUBLIC_BRIDGE_URL     Basis-URL der Bridge, im Normalfall LEER
 *                              (docs/fernzugriff-spezifikation.md §2)
 *   NEXT_PUBLIC_GO2RTC_URL     Alt-Name (Alias), falls schon gesetzt
 *   NEXT_PUBLIC_BRIDGE_TYPE    "go2rtc" (Default) | "mediamtx"
 *   NEXT_PUBLIC_STREAM_NAME    Stream/Pfad der Stallwache  (Default: "stallwache")
 *   NEXT_PUBLIC_STREAM_NAME_2  Stream/Pfad der Futterwache (Default: "futterwache")
 *   NEXT_PUBLIC_STREAM_NAME_3  Stream/Pfad der Abkalbebox  (Default: "abkalbebox")
 *   NEXT_PUBLIC_STREAM_NAME_4  Stream/Pfad der Weidewache  (Default: "weidewache")
 *   NEXT_PUBLIC_STREAM_NAME_5  Stream/Pfad der Stallwache LELA (Default: "stallwache_lela")
 *   NEXT_PUBLIC_STALLWACHE_TUYA  "1" = Hauptkamera ueber die Tuya-Cloud
 *                                (Betrieb ganz ohne Bridge moeglich)
 *
 * Die Abkalbebox hiess frueher "Stallbox"; die alten Variablennamen
 * (NEXT_PUBLIC_STALLBOX_TUYA, TUYA_DEVICE_ID_STALLBOX) gelten weiter als
 * Alias, damit bestehende Deployments nicht beim Umbenennen ausfallen.
 */

export type BridgeType = "go2rtc" | "mediamtx";

export const BRIDGE_TYPE: BridgeType =
  process.env.NEXT_PUBLIC_BRIDGE_TYPE?.trim().toLowerCase() === "mediamtx"
    ? "mediamtx"
    : "go2rtc";

/**
 * Direkte Basis-URL der Bridge, ohne abschliessenden Slash. Im Normalfall
 * leer (docs/fernzugriff-spezifikation.md §2): go2rtc ist nicht oeffentlich.
 */
export const BRIDGE_URL = (
  process.env.NEXT_PUBLIC_BRIDGE_URL?.trim() ||
  process.env.NEXT_PUBLIC_GO2RTC_URL?.trim() ||
  ""
).replace(/\/+$/, "");

/** Rueckwaertskompatibler Alias – frueherer Name der Bridge-Basis-URL. */
export const GO2RTC_URL = BRIDGE_URL;

export const isConfigured = BRIDGE_URL.length > 0;

/** MediaMTX hat kein eingebautes JPEG-Snapshot-Endpoint. */
export const snapshotSupported = BRIDGE_TYPE === "go2rtc";

export type CameraId =
  | "stallwache"
  | "futterwache"
  | "abkalbebox"
  | "weidewache"
  | "stallwache_lela";

/**
 * Kamera-State laut State-Modell: online | offline | laedt | instabil |
 * ungeprueft. „ungeprueft" = Vorschau ohne Bildbeweis (ohne Bridge kein
 * Einzelbild): zaehlt weder als online noch als offline
 * (docs/vorschau-status-spezifikation.md).
 */
export type CameraState = "online" | "offline" | "laedt" | "instabil" | "ungeprueft";

export interface CameraConfig {
  id: CameraId;
  /** Anzeigename in der UI. */
  name: string;
  /** Name des Streams (go2rtc) bzw. Pfads (MediaMTX). */
  streamName: string;
  /** Reduzierte Metadaten fuer die Vorschau-Karte. */
  ort: string;
  /**
   * Kann diese Kamera als Hauptbild ueber die Tuya-Cloud laufen?
   * Wenn true, holt der Player zuerst eine HLS-URL von `tuyaEndpoint`
   * und faellt bei 503/Fehler automatisch auf die Bridge zurueck.
   */
  tuyaFaehig: boolean;
  /** API-Route, die serverseitig eine kurzlebige Tuya-HLS-URL fuer diese Kamera allokiert. */
  tuyaEndpoint: string;
}

/**
 * Die drei LSC-Kameras haengen in der Tuya-Cloud und laufen standardmaessig
 * darueber (mit Bridge-Fallback). Zum Erzwingen der Bridge die jeweilige
 * Variable auf 0 setzen.
 */
const FUTTERWACHE_TUYA = process.env.NEXT_PUBLIC_FUTTERWACHE_TUYA?.trim() !== "0";
const ABKALBEBOX_TUYA =
  (process.env.NEXT_PUBLIC_ABKALBEBOX_TUYA ?? process.env.NEXT_PUBLIC_STALLBOX_TUYA)
    ?.trim() !== "0";
const WEIDEWACHE_TUYA = process.env.NEXT_PUBLIC_WEIDEWACHE_TUYA?.trim() !== "0";

/**
 * Die Stallwache ist die Hauptkamera im Abkalbebereich und lief historisch nur
 * ueber die Bridge. Tuya ist deshalb hier bewusst **opt-in**: Ein Hof mit
 * bestehender Bridge behaelt sein Verhalten unveraendert (kein zusaetzlicher
 * Tuya-Versuch beim Verbindungsaufbau), waehrend ein Hof mit Tuya-Kamera die
 * komplette Kalbeueberwachung ganz ohne Bridge betreiben kann.
 *
 * Aktivieren: NEXT_PUBLIC_STALLWACHE_TUYA=1 (plus TUYA_DEVICE_ID_STALLWACHE
 * serverseitig). Ist zusaetzlich eine Bridge gesetzt, dient sie als Fallback.
 */
/** Fernzugriff zum Stall-Rechner (lib/fern.ts, Tailscale Funnel) aktiv? */
export const STALLWACHE_FERN =
  process.env.NEXT_PUBLIC_STALLWACHE_FERN?.trim() === "1";

const STALLWACHE_TUYA =
  process.env.NEXT_PUBLIC_STALLWACHE_TUYA?.trim() === "1" ||
  // Fernzugriff auf die Tapo ohne Tailscale-App (lib/fern.ts): gleicher
  // Endpoint /api/stallwache/stream, HLS statt WebRTC.
  STALLWACHE_FERN;

/** Stallwache = Hauptkamera (Default), weitere Kameras als Zweitkameras. */
export const CAMERAS: readonly CameraConfig[] = [
  {
    id: "stallwache",
    name: "Stallwache",
    streamName: process.env.NEXT_PUBLIC_STREAM_NAME?.trim() || "stallwache",
    ort: "Abkalbebereich",
    tuyaFaehig: STALLWACHE_TUYA,
    tuyaEndpoint: "/api/stallwache/stream",
  },
  {
    id: "futterwache",
    name: "Futterwache",
    streamName: process.env.NEXT_PUBLIC_STREAM_NAME_2?.trim() || "futterwache",
    ort: "Futtertisch",
    tuyaFaehig: FUTTERWACHE_TUYA,
    tuyaEndpoint: "/api/futterwache/stream",
  },
  {
    id: "abkalbebox",
    name: "Abkalbebox",
    streamName: process.env.NEXT_PUBLIC_STREAM_NAME_3?.trim() || "abkalbebox",
    ort: "Abkalbebucht",
    tuyaFaehig: ABKALBEBOX_TUYA,
    tuyaEndpoint: "/api/abkalbebox/stream",
  },
  {
    id: "weidewache",
    name: "Eingang Melkstand",
    streamName: process.env.NEXT_PUBLIC_STREAM_NAME_4?.trim() || "weidewache",
    ort: "Melkstand Eingang",
    tuyaFaehig: WEIDEWACHE_TUYA,
    tuyaEndpoint: "/api/weidewache/stream",
  },
  {
    id: "stallwache_lela",
    name: "Stallwache LELA",
    streamName: process.env.NEXT_PUBLIC_STREAM_NAME_5?.trim() || "stallwache_lela",
    ort: "Stall (PTZ)",
    tuyaFaehig: false,
    tuyaEndpoint: "",
  },
];

export function cameraById(id: CameraId): CameraConfig {
  return CAMERAS.find((c) => c.id === id) ?? CAMERAS[0];
}

/**
 * WebRTC-Signaling-Endpoint der Bridge (niedrige Latenz, nur Hauptkamera).
 * go2rtc:   eigene JSON-API (POST { type, sdp } -> { type, sdp })
 * MediaMTX: WHEP-Standard (POST rohes SDP -> rohes SDP, Content-Type application/sdp)
 */
export function webrtcUrl(streamName: string): string {
  return BRIDGE_TYPE === "mediamtx"
    ? `${BRIDGE_URL}/${encodeURIComponent(streamName)}/whep`
    : `${BRIDGE_URL}/api/webrtc?src=${encodeURIComponent(streamName)}`;
}

/** HLS-Playlist der Bridge (robuster Fallback fuer die Hauptkamera). */
export function hlsUrl(streamName: string): string {
  return BRIDGE_TYPE === "mediamtx"
    ? `${BRIDGE_URL}/${encodeURIComponent(streamName)}/index.m3u8`
    : `${BRIDGE_URL}/api/stream.m3u8?src=${encodeURIComponent(streamName)}`;
}

/** HLS-Stream ueber den serverseitig geschuetzten Fernzugriff. */
export function fernHlsUrl(cameraId: CameraId): string {
  return `/api/stallwache/fern/stream.m3u8?src=${encodeURIComponent(cameraId)}`;
}

/**
 * Einzelbild (Snapshot) – Grundlage der ressourcenschonenden Vorschau.
 * Nur bei go2rtc verfuegbar; bei MediaMTX siehe `snapshotSupported`.
 */
export function snapshotUrl(streamName: string): string {
  return `${BRIDGE_URL}/api/frame.jpeg?src=${encodeURIComponent(streamName)}`;
}
