"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Link } from "@/i18n/navigation";

type Variant = "owned" | "want";

type Props = {
  cardHref: string;
  open: boolean;
  variant?: Variant;
  /** Called when primary (return to card) is activated — clears overlay if already on card. */
  onReturnToCard?: () => void;
};

function launchFireworks(container: HTMLElement, variant: Variant) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const base = [
    "#FFCB05",
    "#3D7DCA",
    "#EE1515",
    "#FFFFFF",
    "#3DDC84",
    "#FF6B9D",
  ];
  const extras = variant === "want" ? ["#FF6B9D", "#FFE0EC"] : [];
  const colors = base.concat(extras);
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

export function SuccessOverlay({
  cardHref,
  open,
  variant = "owned",
  onReturnToCard,
}: Props) {
  const t = useTranslations();
  const rootRef = useRef<HTMLDivElement>(null);
  const isWant = variant === "want";
  const testId = isWant ? "want-success" : "own-success";
  const titleId = isWant ? "want-success-title" : "own-success-title";

  useEffect(() => {
    if (!open || !rootRef.current) return;
    const node = rootRef.current;
    launchFireworks(node, variant);
    return () => {
      node.querySelectorAll(".fw").forEach((el) => el.remove());
    };
  }, [open, variant]);

  if (!open) return null;

  return (
    <div
      className="success-overlay"
      data-fireworks
      data-testid={testId}
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={`success-msg${isWant ? " success-msg--wish" : ""}`}
        style={{ pointerEvents: "auto" }}
      >
        <h3 id={titleId}>
          {isWant ? t("want.successTitle") : t("own.successTitle")}
        </h3>
        <p className="page-sub" style={{ margin: "8px 0 0" }}>
          {isWant ? t("want.successSub") : t("own.successSub")}
        </p>
        <p className="success-actions">
          <Link
            href={cardHref}
            className="btn btn-primary"
            data-testid={isWant ? "want-success-return" : "own-success-return"}
            onClick={() => onReturnToCard?.()}
          >
            {isWant ? t("want.successReturn") : t("own.successReturn")}
          </Link>
          <Link
            href={isWant ? "/want" : "/binder"}
            className="btn btn-secondary"
            data-testid={isWant ? "want-success-list" : "own-success-binder"}
          >
            {isWant ? t("want.successList") : t("own.successBinder")}
          </Link>
        </p>
      </div>
    </div>
  );
}
