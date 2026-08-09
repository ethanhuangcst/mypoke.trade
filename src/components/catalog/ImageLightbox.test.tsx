import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { ImageLightbox } from "./ImageLightbox";

afterEach(() => {
  cleanup();
});

function renderLightbox(
  props: Partial<{ open: boolean; onClose: () => void }> = {},
) {
  const onClose = props.onClose ?? vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ImageLightbox
        src="https://example.com/card.webp"
        alt="Charizard"
        open={props.open ?? true}
        onClose={onClose}
      />
    </NextIntlClientProvider>,
  );
  return { onClose };
}

describe("ImageLightbox", () => {
  it("should_render_close_control_and_image_when_open", () => {
    renderLightbox({ open: true });
    expect(screen.getByTestId("image-lightbox")).toBeTruthy();
    expect(screen.getByTestId("image-lightbox-close").textContent).toBe(
      "Close",
    );
    expect(screen.getByTestId("image-lightbox-img").getAttribute("src")).toBe(
      "https://example.com/card.webp",
    );
  });

  it("should_call_onClose_when_close_clicked", () => {
    const { onClose } = renderLightbox({ open: true });
    fireEvent.click(screen.getByTestId("image-lightbox-close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("should_call_onClose_when_Escape_pressed", () => {
    const { onClose } = renderLightbox({ open: true });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("should_render_nothing_when_closed", () => {
    renderLightbox({ open: false });
    expect(screen.queryByTestId("image-lightbox")).toBeNull();
  });
});
