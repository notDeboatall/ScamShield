"use client";

import { useEffect, useRef, useState } from "react";
import { decodeQrFromVideo } from "@/lib/qr";
import { MESSAGES } from "@/lib/i18n";
import type { Language } from "@/lib/types";
import { AlertTriangleIcon, CloseIcon } from "./Icons";

interface CameraModalProps {
  language: Language;
  onDecoded: (text: string) => void;
  onClose: () => void;
  onUploadInstead: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function CameraModal({
  language,
  onDecoded,
  onClose,
  onUploadInstead,
}: CameraModalProps) {
  const t = MESSAGES[language];
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (active) setDenied(true);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const tick = () => {
          if (!active) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c) {
            const decoded = decodeQrFromVideo(v, c);
            if (decoded) {
              onDecoded(decoded);
              return;
            }
          }
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      } catch {
        if (active) setDenied(true);
      }
    }

    void start();

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, [onDecoded]);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14163A]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-card fade-in w-full max-w-[480px] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="camera-dialog-title" className="h2-title">
            {t.cameraTitle}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t.cameraClose}
            className="focus-ring inline-flex items-center justify-center min-w-[48px] min-h-[48px] -mt-2 -mr-2 rounded-[6px] border-0 bg-transparent text-[var(--navy)] cursor-pointer hover:bg-[#f1f1f8]"
          >
            <CloseIcon width={20} height={20} />
          </button>
        </div>

        {denied ? (
          <div className="space-y-4" role="alert">
            <div className="flex items-start gap-3">
              <AlertTriangleIcon width={20} height={20} className="text-[var(--warn)] shrink-0 mt-1" />
              <div className="space-y-1">
                <h3 className="h3-title">{t.cameraDeniedTitle}</h3>
                <p className="text-[16px] text-[var(--ink)] m-0">{t.cameraDeniedBody}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onUploadInstead}
                className="btn-base btn-primary"
              >
                {t.uploadQr}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="btn-base btn-secondary"
              >
                {t.cameraClose}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-[8px] border border-[var(--line)] bg-[#14163A] aspect-[4/3]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
            <p className="secondary-text m-0">{t.cameraHint}</p>
          </div>
        )}
      </div>
    </div>
  );
}
