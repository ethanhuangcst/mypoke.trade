import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { OwnEdit } from "./OwnEdit";

const push = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push }),
}));

const cardDto = {
  id: "base1-4",
  name: "Charizard",
  localId: "4",
  setName: "Base Set",
  setCardCountOfficial: 102,
  imageUrl: "https://assets.tcgdex.net/en/base/base1/4/high.webp",
  priceUsd: 412,
  priceUpdatedAt: "2026-08-07T00:00:00.000Z",
  printLanguage: "en",
  rarity: "Rare Holo",
  description: "Spits fire.",
  hp: 120,
  types: ["Fire"],
  stage: "Stage2",
};

beforeEach(() => {
  push.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/api/cards/")) {
        return Response.json(cardDto);
      }
      return new Response(null, { status: 404 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderOwn(props: {
  initialCustomImageUrl?: string | null;
} = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={en}>
        <OwnEdit cardId="base1-4" {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("OwnEdit lightbox", () => {
  it("should_open_lightbox_with_official_art_when_thumbnail_activated", async () => {
    renderOwn();
    await waitFor(() => expect(screen.getByTestId("own-edit")).toBeTruthy());

    fireEvent.click(screen.getByTestId("own-photo-trigger"));
    expect(screen.getByTestId("image-lightbox")).toBeTruthy();
    expect(screen.getByTestId("image-lightbox-img").getAttribute("src")).toBe(
      cardDto.imageUrl,
    );
  });

  it("should_open_lightbox_with_custom_photo_when_uploaded_thumbnail_activated", async () => {
    const custom = "/uploads/copies/u1/photo.jpg";
    renderOwn({ initialCustomImageUrl: custom });
    await waitFor(() => expect(screen.getByTestId("own-edit")).toBeTruthy());

    fireEvent.click(screen.getByTestId("own-photo-trigger"));
    expect(screen.getByTestId("image-lightbox-img").getAttribute("src")).toBe(
      custom,
    );
  });

  it("should_close_lightbox_on_Escape_without_dismissing_own_edit", async () => {
    renderOwn();
    await waitFor(() => expect(screen.getByTestId("own-edit")).toBeTruthy());

    fireEvent.click(screen.getByTestId("own-photo-trigger"));
    expect(screen.getByTestId("image-lightbox")).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByTestId("image-lightbox")).toBeNull(),
    );
    expect(screen.getByTestId("own-edit")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });
});
