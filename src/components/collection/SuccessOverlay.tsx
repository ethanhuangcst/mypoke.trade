"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Link } from "@/i18n/navigation";

type Props = {
  cardHref: string;
  open: boolean;
};

function launchFireworks(container: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = [
    "#FFCB05",
    "#3D7DCA",
    "#EE1515",
    "#FFFFFF",
    "#3DDC84",
    "#FF6B9D",
  ];
  for (let i = 0; i < 28; i++) {
    const el = document.createElement("span");
    el.className = "fw";
    el.setAttribute("aria-hidden", "true");
    const angle = (Math.PI * 2 * i) / 28;
    const dist = 80 + Math.random() * 120;
    el.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    el.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    el.style.left = "50%";
    el.style.top = "42%";
    el.style.background = colors[i % colors.length]!;
    el.style.animationDelay = `${Math.random() * 0.15}s`;
    container.appendChild(el);
  }
}

export function SuccessOverlay({ cardHref, open }: Props) {
  const t = useTranslations();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !rootRef.current) return;
    const node = rootRef.current;
    launchFireworks(node);
    return () => {
      node.querySelectorAll(".fw").forEach((el) => el.remove());
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="success-overlay"
      data-fireworks
      data-testid="own-success"
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="own-success-title"
    >
      <div className="success-msg" style={{ pointerEvents: "auto" }}>
        <h3 id="own-success-title">{t("own.successTitle")}</h3>
        <p className="page-sub" style={{ margin: "8px 0 0" }}>
          {t("own.successSub")}
        </p>
        <p className="success-actions">
          <Link
            href={cardHref}
            className="btn btn-primary"
            data-testid="own-success-return"
          >
            {t("own.successReturn")}
          </Link>
          <Link
            href="/binder"
            className="btn btn-secondary"
            data-testid="own-success-binder"
          >
            {t("own.successBinder")}
          </Link>
        </p>
      </div>
    </div>
  );
}
