"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

type Props = {
  src: string;
  alt?: string;
  open: boolean;
  onClose: () => void;
};

export function ImageLightbox({ src, alt = "", open, onClose }: Props) {
  const t = useTranslations("card");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.documentElement.style.overflow = prev;
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="image-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={t("lightboxLabel")}
      data-testid="image-lightbox"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        ref={closeRef}
        type="button"
        className="image-lightbox__close"
        data-testid="image-lightbox-close"
        data-lightbox-close
        onClick={onClose}
      >
        {t("close")}
      </button>
      <figure className="image-lightbox__figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} data-testid="image-lightbox-img" />
      </figure>
    </div>
  );
}
