"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  RESOLUTION_CONSTRAINTS,
  cameraFailure,
  capturePhotoFromVideo,
  enumerateVideoDevices,
  extractTrackCapabilities,
  stopMediaStream,
  waitForVideoFrame,
  type CameraCapabilitiesInfo,
  type CameraControlPatch,
  type CameraDeviceInfo,
  type CameraFailure,
  type NegotiatedResolution,
  type ResolutionPreset,
} from "@/lib/camera-utils";

const PREFERRED_CAMERA_KEY = "photobooth-preferred-camera";
const PREFERRED_RES_KEY = "photobooth-preferred-resolution";

export interface StartCameraOptions {
  deviceId?: string;
  facingMode?: "user" | "environment";
  resolution?: ResolutionPreset;
  frameRate?: number;
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const readiness = useRef<AbortController | null>(null);
  const removeVideoResize = useRef<(() => void) | null>(null);
  const capturing = useRef(false);

  const [status, setStatus] = useState<
    "off" | "requesting" | "ready" | "error"
  >("off");
  const [error, setError] = useState<CameraFailure | null>(null);
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string>("");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [resolutionPreset, setResolutionPreset] =
    useState<ResolutionPreset>("auto");
  const [negotiatedResolution, setNegotiatedResolution] =
    useState<NegotiatedResolution | null>(null);
  const [capabilities, setCapabilities] = useState<CameraCapabilitiesInfo>({
    torchSupported: false,
    torchEnabled: false,
    focusModes: [],
    whiteBalanceModes: [],
  });

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      try {
        const savedRes = localStorage.getItem(PREFERRED_RES_KEY);
        if (savedRes && Object.hasOwn(RESOLUTION_CONSTRAINTS, savedRes)) {
          setResolutionPreset(savedRes as ResolutionPreset);
        }
        const savedCam = localStorage.getItem(PREFERRED_CAMERA_KEY);
        if (savedCam) setActiveDeviceId(savedCam);
      } catch {
        /* Storage optional */
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  const refreshDevices = useCallback(async () => {
    const list = await enumerateVideoDevices();
    setDevices(list);
    return list;
  }, []);

  const stopCamera = useCallback(() => {
    generation.current += 1;
    readiness.current?.abort();
    readiness.current = null;
    removeVideoResize.current?.();
    removeVideoResize.current = null;
    const stream = streamRef.current;
    streamRef.current = null;
    stream?.getTracks().forEach((track) => {
      track.onended = null;
    });
    stopMediaStream(stream);
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
    capturing.current = false;
    setNegotiatedResolution(null);
    setCapabilities({
      torchSupported: false,
      torchEnabled: false,
      focusModes: [],
      whiteBalanceModes: [],
    });
    setStatus("off");
    setError(null);
  }, []);

  const startCamera = useCallback(
    async function start(options?: StartCameraOptions, recover = true) {
      stopCamera();
      const id = generation.current;
      const controller = new AbortController();
      readiness.current = controller;
      setStatus("requesting");

      const targetFacing = options?.facingMode ?? facingMode;
      const targetPreset = options?.resolution ?? resolutionPreset;
      const targetDeviceId =
        options?.deviceId !== undefined ? options.deviceId : activeDeviceId;
      const dims = RESOLUTION_CONSTRAINTS[targetPreset];

      if (options?.facingMode) setFacingMode(options.facingMode);
      if (options?.resolution) {
        setResolutionPreset(options.resolution);
        try {
          localStorage.setItem(PREFERRED_RES_KEY, options.resolution);
        } catch {
          /* optional */
        }
      }

      const buildConstraints = (deviceId?: string): MediaTrackConstraints => {
        const base: MediaTrackConstraints = {
          width: { ideal: dims.width },
          height: { ideal: dims.height },
        };
        if (options?.frameRate) {
          base.frameRate = { ideal: options.frameRate };
        }
        if (deviceId) {
          base.deviceId = { exact: deviceId };
        } else {
          base.facingMode = targetFacing;
        }
        return base;
      };

      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new Error("Camera unavailable");

        let stream: MediaStream | undefined;
        const candidates = [
          ...(targetDeviceId ? [buildConstraints(targetDeviceId)] : []),
          buildConstraints(),
          { facingMode: { ideal: targetFacing } },
        ];
        for (const [index, constraints] of candidates.entries()) {
          controller.signal.throwIfAborted();
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: constraints });
            break;
          } catch (error) {
            const canRetry = error instanceof DOMException &&
              ["NotFoundError", "OverconstrainedError"].includes(error.name);
            if (!canRetry || index === candidates.length - 1) throw error;
          }
        }
        if (!stream) throw new Error("Camera unavailable");

        if (id !== generation.current || !videoRef.current) {
          stopMediaStream(stream);
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        video.defaultMuted = true;
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        const videoTrack = stream.getVideoTracks()[0];

        stream.getVideoTracks().forEach((track) => {
          track.onended = () => {
            if (id !== generation.current) return;
            if (recover && !document.hidden) {
              void start({
                deviceId: "",
                facingMode: targetFacing,
                resolution: targetPreset,
                frameRate: options?.frameRate,
              }, false);
              return;
            }
            stopCamera();
            if (document.hidden) return;
            setError("busy");
            setStatus("error");
          };
        });

        await Promise.all([
          video.play(),
          waitForVideoFrame(video, controller.signal),
        ]);
        if (id !== generation.current) return;

        const settings =
          typeof videoTrack?.getSettings === "function"
            ? videoTrack.getSettings()
            : undefined;
        const actualDeviceId = settings?.deviceId ?? targetDeviceId;
        if (actualDeviceId) {
          setActiveDeviceId(actualDeviceId);
          try {
            localStorage.setItem(PREFERRED_CAMERA_KEY, actualDeviceId);
          } catch {
            /* optional */
          }
        }

        if (settings?.facingMode === "user" || settings?.facingMode === "environment") {
          setFacingMode(settings.facingMode);
        }
        const updateVideoSize = () => {
          if (streamRef.current !== stream) return;
          setNegotiatedResolution({
            width: video.videoWidth || settings?.width || 0,
            height: video.videoHeight || settings?.height || 0,
            frameRate: settings?.frameRate ? Math.round(settings.frameRate) : undefined,
          });
        };
        updateVideoSize();
        video.addEventListener("resize", updateVideoSize);
        removeVideoResize.current = () => video.removeEventListener("resize", updateVideoSize);
        setCapabilities(extractTrackCapabilities(videoTrack));
        void refreshDevices();
        setStatus("ready");
      } catch (cause) {
        if (id !== generation.current) return;
        const failure = streamRef.current ? "readiness" : cameraFailure(cause);
        stopCamera();
        setError(failure);
        setStatus("error");
      }
    },
    [activeDeviceId, facingMode, refreshDevices, resolutionPreset, stopCamera],
  );

  const switchFacingMode = useCallback(async (frameRate?: number) => {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    setActiveDeviceId("");
    await startCamera({ facingMode: nextFacing, deviceId: "", frameRate });
  }, [facingMode, startCamera]);

  const selectDevice = useCallback(
    async (deviceId: string, frameRate?: number) => {
      setActiveDeviceId(deviceId);
      await startCamera({ deviceId, frameRate });
    },
    [startCamera],
  );

  const applyTrackControl = useCallback(
    async (patch: CameraControlPatch) => {
      const track = streamRef.current?.getVideoTracks()[0];
      if (!track || typeof track.applyConstraints !== "function") return false;
      try {
        await track.applyConstraints({
          advanced: [patch as MediaTrackConstraintSet],
        });
        if (track !== streamRef.current?.getVideoTracks()[0]) return false;
        setCapabilities(extractTrackCapabilities(track));
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  const capturePhoto = useCallback(
    (mirror: boolean) => {
      if (capturing.current || status !== "ready" || !videoRef.current)
        return null;
      capturing.current = true;
      try {
        return capturePhotoFromVideo(videoRef.current, mirror);
      } catch {
        setError("capture");
        return null;
      } finally {
        capturing.current = false;
      }
    },
    [status],
  );

  const getVideoElement = useCallback(() => videoRef.current, []);
  const getStream = useCallback(() => streamRef.current, []);

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.addEventListener
    )
      return;
    const onDeviceChange = () => {
      void refreshDevices();
    };
    navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener(
        "devicechange",
        onDeviceChange,
      );
    };
  }, [refreshDevices]);

  useEffect(() => {
    const leave = () => {
      if (document.hidden) stopCamera();
    };
    const pagehide = () => stopCamera();
    document.addEventListener("visibilitychange", leave);
    window.addEventListener("pagehide", pagehide);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      window.removeEventListener("pagehide", pagehide);
      stopCamera();
    };
  }, [stopCamera]);

  return [
    videoRef,
    {
      status,
      error,
      devices,
      activeDeviceId,
      facingMode,
      resolutionPreset,
      negotiatedResolution,
      capabilities,
      startCamera,
      stopCamera,
      capturePhoto,
      switchFacingMode,
      selectDevice,
      applyTrackControl,
      refreshDevices,
      getVideoElement,
      getStream,
    },
  ] as const;
}
