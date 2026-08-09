"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Link } from "@/i18n/navigation";

type Variant = "owned" | "want" | "previous";

type Props = {
  cardHref: string;
  open: boolean;
  variant?: Variant;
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
  const extras =
    variant === "want"
      ? ["#FF6B9D", "#FFE0EC"]
      : variant === "previous"
        ? ["#8B7CFF", "#EBE6FF"]
        : [];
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

  const meta =
    variant === "want"
      ? {
          testId: "want-success",
          titleId: "want-success-title",
          titleKey: "want.successTitle" as const,
          subKey: "want.successSub" as const,
          returnKey: "want.successReturn" as const,
          listKey: "want.successList" as const,
          listHref: "/want" as const,
          returnTestId: "want-success-return",
          listTestId: "want-success-list",
          msgClass: "success-msg success-msg--wish",
        }
      : variant === "previous"
        ? {
            testId: "previous-success",
            titleId: "previous-success-title",
            titleKey: "previous.successTitle" as const,
            subKey: "previous.successSub" as const,
            returnKey: "previous.successReturn" as const,
            listKey: "previous.successList" as const,
            listHref: "/binder?tab=previous" as const,
            returnTestId: "previous-success-return",
            listTestId: "previous-success-list",
            msgClass: "success-msg success-msg--history",
          }
        : {
            testId: "own-success",
            titleId: "own-success-title",
            titleKey: "own.successTitle" as const,
            subKey: "own.successSub" as const,
            returnKey: "own.successReturn" as const,
            listKey: "own.successBinder" as const,
            listHref: "/binder" as const,
            returnTestId: "own-success-return",
            listTestId: "own-success-binder",
            msgClass: "success-msg",
          };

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
      data-testid={meta.testId}
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={meta.titleId}
    >
      <div className={meta.msgClass} style={{ pointerEvents: "auto" }}>
        <h3 id={meta.titleId}>{t(meta.titleKey)}</h3>
        <p className="page-sub" style={{ margin: "8px 0 0" }}>
          {t(meta.subKey)}
        </p>
        <p className="success-actions">
          <Link
            href={cardHref}
            className="btn btn-primary"
            data-testid={meta.returnTestId}
            onClick={() => onReturnToCard?.()}
          >
            {t(meta.returnKey)}
          </Link>
          <Link
            href={meta.listHref}
            className="btn btn-secondary"
            data-testid={meta.listTestId}
          >
            {t(meta.listKey)}
          </Link>
        </p>
      </div>
    </div>
  );
}
