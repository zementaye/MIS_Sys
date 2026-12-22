"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Flashlight, ScanLine, X } from "lucide-react";

/**
 * Button that opens the phone camera and reads one barcode / QR code.
 * Only what sits inside the on-screen frame is decoded, because device labels
 * often carry several barcodes side by side. Needs HTTPS (or localhost).
 */
export function BarcodeScanButton({
  onScan,
  label,
  disabled,
  className = "",
  children,
}: {
  onScan: (value: string) => void;
  label: string;
  disabled?: boolean;
  className?: string;
  /** Custom button content; className then supplies all the styling. */
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        aria-label={`Scan ${label} with camera`}
        className={
          children
            ? className
            : `flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-40 ${className}`
        }
      >
        {children ?? <ScanLine size={18} aria-hidden />}
      </button>
      {open && (
        <ScannerOverlay
          label={label}
          onClose={() => setOpen(false)}
          onScan={(value) => {
            setOpen(false);
            onScan(value);
          }}
        />
      )}
    </>
  );
}

export function ScannerOverlay({
  label,
  onScan,
  onClose,
  ignore,
  hint,
  footer,
}: {
  label: string;
  onScan: (value: string) => void;
  onClose: () => void;
  /** Codes already captured, so the previous label isn't read again. */
  ignore?: string[];
  hint?: string;
  footer?: React.ReactNode;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const ignoreRef = useRef(ignore);
  ignoreRef.current = ignore;

  const [error, setError] = useState("");
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stream: MediaStream | undefined;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser cannot open the camera. Use Chrome or Safari over https.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
      } catch {
        setError("Camera access was blocked. Allow the camera for this site in your browser settings.");
        return;
      }
      const video = videoRef.current;
      if (stopped || !video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      trackRef.current = stream.getVideoTracks()[0];
      const caps = trackRef.current.getCapabilities?.() as { torch?: boolean } | undefined;
      setHasTorch(!!caps?.torch);
      video.srcObject = stream;

      try {
        await video.play();
        const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
        // Serve the decoder from our own site rather than a public CDN.
        prepareZXingModule({
          overrides: {
            locateFile: (path: string, prefix: string) =>
              path.endsWith(".wasm") ? "/zxing_reader.wasm" : prefix + path,
          },
        });
        const detector = new BarcodeDetector({
          formats: ["code_128", "code_39", "code_93", "codabar", "ean_13", "ean_8", "upc_a", "itf", "qr_code", "data_matrix"],
        });
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        let last = "";

        const tick = async () => {
          if (stopped) return;
          const frame = frameRef.current;
          if (ctx && frame && video.videoWidth) {
            // Map the on-screen frame back to video pixels (object-fit: cover).
            const v = video.getBoundingClientRect();
            const f = frame.getBoundingClientRect();
            const scale = Math.max(v.width / video.videoWidth, v.height / video.videoHeight);
            const sx = (f.left - v.left - (v.width - video.videoWidth * scale) / 2) / scale;
            const sy = (f.top - v.top - (v.height - video.videoHeight * scale) / 2) / scale;
            canvas.width = Math.round(f.width / scale);
            canvas.height = Math.round(f.height / scale);
            ctx.drawImage(video, sx, sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
            const value = (await detector.detect(canvas))[0]?.rawValue.trim() ?? "";
            if (stopped) return;
            // Two matching reads in a row, to avoid accepting a misread.
            if (value && value === last && !ignoreRef.current?.includes(value)) {
              navigator.vibrate?.(80);
              onScanRef.current(value);
              // A single scan closes the overlay; a sequence keeps it open,
              // so pause while the phone moves to the next label.
              last = "";
              timer = setTimeout(run, 900);
              return;
            }
            if (value) last = value;
          }
          timer = setTimeout(run, 120);
        };
        const run = () => {
          tick().catch(() => {
            if (!stopped) setError("The barcode reader failed to load. Check your connection and try again.");
          });
        };
        run();
      } catch {
        if (!stopped) setError("The barcode reader could not start. Close this and try again.");
      }
    }

    start();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function toggleTorch() {
    try {
      await trackRef.current?.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] });
      setTorchOn(!torchOn);
    } catch {
      setHasTorch(false);
    }
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Scan ${label}`} className="fixed inset-0 z-50 bg-black">
      <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          ref={frameRef}
          className="h-40 w-[85%] max-w-md rounded-2xl border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
        />
      </div>
      <p className="absolute inset-x-0 bottom-10 px-6 text-center text-sm text-white">
        {error || hint || `Line up the ${label} barcode inside the frame`}
      </p>
      {footer && <div className="absolute inset-x-0 bottom-24 flex justify-center gap-3 px-6">{footer}</div>}
      <div className="absolute inset-x-0 top-0 flex justify-between p-4">
        <button type="button" onClick={onClose} aria-label="Close scanner" className="rounded-full bg-black/60 p-3 text-white">
          <X size={22} aria-hidden />
        </button>
        {hasTorch && (
          <button
            type="button"
            onClick={toggleTorch}
            aria-label="Toggle flashlight"
            aria-pressed={torchOn}
            className={`rounded-full p-3 ${torchOn ? "bg-white text-black" : "bg-black/60 text-white"}`}
          >
            <Flashlight size={22} aria-hidden />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
