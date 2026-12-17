"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw } from "lucide-react";

interface Props {
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
}

interface FaceDetectorLike {
  detect: (image: ImageBitmapSource) => Promise<{ boundingBox: DOMRectReadOnly }[]>;
}

const SIZE = 720;

/**
 * Takes a selfie with the camera, inside a circle that shows where the face should be. The picture is cropped to that circle's square,
 * and refused when it is too dark or (where the browser can tell) when no face is found. Choosing an old picture is not offered,
 * unless the camera cannot be used at all.
 */
export default function SelfieCapture({ file, onChange, error }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const fallback = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const [noCamera, setNoCamera] = useState(false);
  const [shown, setShown] = useState<{ file: File; url: string } | null>(null);
  // The picture is shown from a local address made when the file changes and let go of when it is replaced.
  if ((shown?.file ?? null) !== file) {
    if (shown) URL.revokeObjectURL(shown.url);
    setShown(file ? { file, url: URL.createObjectURL(file) } : null);
  }
  const preview = shown?.url;

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setLive(false);
  }, []);

  useEffect(() => stop, [stop]);

  const start = async () => {
    setProblem(undefined);
    if (!navigator.mediaDevices?.getUserMedia) {
      setNoCamera(true);
      return;
    }
    setStarting(true);
    try {
      const opened = navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      // A permission box that is never answered must not leave the button stuck.
      const s = await Promise.race([opened, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 15000))]);
      stream.current = s;
      setLive(true);
      // The video element exists once `live` is set, so it is attached on the next frame.
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      });
    } catch {
      setNoCamera(true);
      setProblem("We could not open the camera. Allow camera access in your browser, or take the picture with your phone's camera below.");
    } finally {
      setStarting(false);
    }
  };

  const accept = async (canvas: HTMLCanvasElement): Promise<string | undefined> => {
    // Too dark a picture cannot be matched to an ID.
    const data = canvas.getContext("2d")?.getImageData(0, 0, 64, 64 * (canvas.height / canvas.width)).data;
    if (data) {
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      if (sum / (data.length / 4) < 45) return "The picture is too dark. Move to a brighter place and try again.";
    }
    const Detector = (window as unknown as { FaceDetector?: new (o?: { fastMode: boolean; maxDetectedFaces: number }) => FaceDetectorLike }).FaceDetector;
    if (Detector) {
      try {
        const faces = await new Detector({ fastMode: true, maxDetectedFaces: 2 }).detect(canvas);
        if (faces.length === 0) return "We could not see a face. Look straight at the camera with your whole face inside the circle.";
        if (faces.length > 1) return "Only you should be in the picture.";
        const box = faces[0].boundingBox;
        if (box.width < canvas.width * 0.3) return "Move closer so your face fills the circle.";
      } catch {
        // The browser could not check. The picture is still sent, and a person checks it.
      }
    }
    return undefined;
  };

  const capture = async () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const side = Math.min(v.videoWidth, v.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    canvas.getContext("2d")?.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    const issue = await accept(canvas);
    if (issue) return setProblem(issue);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) return setProblem("The picture could not be saved. Try again.");
    setProblem(undefined);
    onChange(new File([blob], "selfie.jpg", { type: "image/jpeg" }));
    stop();
  };

  const retake = () => {
    onChange(null);
    setProblem(undefined);
    void start();
  };

  const fromPhone = (e: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (chosen) onChange(chosen);
  };

  const ring = file ? "ring-primary-500" : live ? "ring-primary-400" : "ring-neutral-200";

  return (
    <div className="text-center">
      <div className={`relative mx-auto aspect-square w-64 max-w-full overflow-hidden rounded-full bg-neutral-100 ring-4 ${ring} ${error ? "ring-rose-400" : ""}`}>
        {file && preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Your selfie" className="h-full w-full scale-x-[-1] object-cover" />
        ) : live ? (
          <video ref={video} playsInline muted className="h-full w-full scale-x-[-1] object-cover" aria-label="Camera preview" />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 text-neutral-400">
            <Camera className="h-12 w-12" aria-hidden />
            <span className="px-8 text-xs">Your face will show here</span>
          </span>
        )}
        {live && <span aria-hidden className="pointer-events-none absolute inset-3 animate-pulse rounded-full border-2 border-dashed border-white/80" />}
      </div>

      <p className="mx-auto mt-4 max-w-xs text-sm text-neutral-600" aria-live="polite">
        {file ? "Looks good. You can retake it if you like." : live ? "Fit your whole face inside the circle, look straight at the camera, and keep it well lit." : "We match your selfie to your ID, so take it now with your camera."}
      </p>

      <div className="mt-4 flex flex-col items-center gap-2">
        {file ? (
          <button type="button" onClick={retake} className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-5 py-2.5 text-sm font-semibold hover:bg-neutral-50">
            <RefreshCw className="h-4 w-4" aria-hidden /> Retake
          </button>
        ) : live ? (
          <button type="button" onClick={capture} aria-label="Take the picture" className="flex h-16 w-16 items-center justify-center rounded-full bg-white p-1 ring-4 ring-primary-600 active:scale-95">
            <span className="h-full w-full rounded-full bg-primary-600" />
          </button>
        ) : (
          <button type="button" onClick={start} disabled={starting} className="inline-flex items-center gap-1.5 rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
            <Camera className="h-4 w-4" aria-hidden /> {starting ? "Opening the camera…" : "Open the camera"}
          </button>
        )}
        {noCamera && !file && (
          <>
            <button type="button" onClick={() => fallback.current?.click()} className="text-sm font-semibold text-primary-700 hover:underline">Use my phone&apos;s camera app instead</button>
            <input ref={fallback} type="file" accept="image/*" capture="user" onChange={fromPhone} className="sr-only" tabIndex={-1} />
          </>
        )}
      </div>

      {problem && <p role="alert" className="mx-auto mt-3 max-w-xs text-sm text-rose-600">{problem}</p>}
      {error && !problem && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
    </div>
  );
}
