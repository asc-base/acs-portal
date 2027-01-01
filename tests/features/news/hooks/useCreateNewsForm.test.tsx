// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCreateNewsForm } from "@/features/news/hooks/useCreateNewsForm";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

let queryClient: QueryClient;

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  router.push.mockReset();
});

afterEach(() => {
  queryClient.clear();
  vi.restoreAllMocks();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function response() {
  return new Response(JSON.stringify({
    data: {
      id: 7,
      title: "News title",
      thumbnailURL: "https://example.test/card.png",
      detail: "News details",
      startDate: "2026-10-08T08:00:00.000Z",
      dueDate: null,
      category: null,
    },
    status: 200,
  }), { headers: { "content-type": "application/json" } });
}

describe("create news form controller", () => {
  it("crops images, preserves detail order/deletion, and sends the API multipart fields", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    const { result } = renderHook(() => useCreateNewsForm(), { wrapper });
    const card = new File(["card"], "card.png", { type: "image/png" });
    const thumbnail = new File(["thumbnail"], "thumbnail.png", { type: "image/png" });
    const firstDetail = new File(["first"], "first.png", { type: "image/png" });
    const secondDetail = new File(["second"], "second.png", { type: "image/png" });

    act(() => {
      result.current.setValue("title", "News title");
      result.current.setValue("detail", "News details");
      result.current.setValue("newsCategoryId", 1);
      result.current.setValue("startDate", "2026-10-08T15:00:00+07:00");
      result.current.setValue("dueDate", "2026-10-09T15:00:00+07:00");
    });
    act(() => result.current.addAssets([firstDetail, secondDetail]));
    act(() => result.current.moveAsset(0, 1));
    act(() => result.current.removeAsset(1));
    act(() => result.current.handleFileSelection(card));
    act(() => result.current.handleCropComplete(card, { x: 0, y: 100 }));
    act(() => result.current.handleFileSelection(thumbnail));
    act(() => result.current.handleCropComplete(thumbnail, { x: 100, y: 0 }));

    await act(async () => result.current.submit({ preventDefault: vi.fn(), persist: vi.fn() } as never));

    const body = (fetch.mock.calls[0][1] as RequestInit).body as FormData;
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/news",
      expect.objectContaining({ method: "POST", body }),
    );
    expect(Object.fromEntries(body.entries())).toMatchObject({
      title: "News title",
      detail: "News details",
      newsCategoryId: "1",
      eventStartAt: "2026-10-08T08:00:00.000Z",
      eventEndAt: "2026-10-09T08:00:00.000Z",
      cardImage: thumbnail,
      cardFocalPointX: "100",
      cardFocalPointY: "0",
    });
    expect(body.has("thumbnailImage")).toBe(false);
    expect(body.getAll("detailImages")).toEqual([secondDetail]);
    await waitFor(() => expect(result.current.confirmModal?.type).toBe("success"));
  });

  it("shows an inline thumbnail error when submitting without an image and clears it after cropping", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    const { result } = renderHook(() => useCreateNewsForm(), { wrapper });
    const card = new File(["card"], "card.png", { type: "image/png" });

    act(() => {
      result.current.setValue("title", "News title");
      result.current.setValue("detail", "News details");
      result.current.setValue("newsCategoryId", 1);
      result.current.setValue("startDate", "2026-10-08T15:00:00+07:00");
    });

    await act(async () => result.current.submit({ preventDefault: vi.fn(), persist: vi.fn() } as never));

    expect(result.current.errors.thumbnail?.message).toBe("กรุณาอัปโหลดรูปภาพ");
    expect(fetch).not.toHaveBeenCalled();

    act(() => result.current.handleCropComplete(card, { x: 50, y: 50 }));

    await waitFor(() => expect(result.current.errors.thumbnail).toBeUndefined());
    expect(result.current.watch("thumbnail")).toBe(card);
  });

  it("blocks submit when dueDate is before startDate and clears error once fixed", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    const { result } = renderHook(() => useCreateNewsForm(), { wrapper });
    const card = new File(["card"], "card.png", { type: "image/png" });

    act(() => {
      result.current.setValue("title", "News title");
      result.current.setValue("detail", "News details");
      result.current.setValue("newsCategoryId", 1);
      result.current.setValue("startDate", "2026-12-21T08:00:00.000Z");
      result.current.setValue("dueDate", "2026-12-14T08:00:00.000Z");
      result.current.handleCropComplete(card, { x: 50, y: 50 });
    });

    await act(async () => result.current.submit({ preventDefault: vi.fn(), persist: vi.fn() } as never));

    expect(result.current.errors.dueDate?.message).toBe("วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น");
    expect(fetch).not.toHaveBeenCalled();

    act(() => {
      result.current.setValue("startDate", "2026-12-10T08:00:00.000Z");
    });

    await waitFor(() => expect(result.current.errors.dueDate).toBeUndefined());
  });

  it("validates dueDate against startDate immediately even before thumbnail is uploaded", async () => {
    const { result } = renderHook(() => useCreateNewsForm(), { wrapper });

    act(() => {
      result.current.setValue("startDate", "2026-12-21T08:00:00.000Z");
      result.current.setValue("dueDate", "2026-12-14T08:00:00.000Z");
    });

    await waitFor(() =>
      expect(result.current.errors.dueDate?.message).toBe(
        "วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น",
      ),
    );

    act(() => {
      result.current.setValue("dueDate", "2026-12-21T08:00:00.000Z");
    });

    await waitFor(() => expect(result.current.errors.dueDate).toBeUndefined());
  });

  it("scrolls to the first invalid field in DOM order across image and text inputs", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    const { result } = renderHook(() => useCreateNewsForm(), { wrapper });
    const card = new File(["card"], "card.png", { type: "image/png" });

    const formElement = document.createElement("form");
    const thumbnailSection = document.createElement("div");
    thumbnailSection.dataset.errorField = "thumbnail";
    const thumbnailScroll = vi.fn();
    thumbnailSection.scrollIntoView = thumbnailScroll;

    const titleWrapper = document.createElement("div");
    titleWrapper.className = "MuiFormControl-root";
    const titleScroll = vi.fn();
    titleWrapper.scrollIntoView = titleScroll;
    const titleInput = document.createElement("input");
    titleInput.name = "title";
    const titleFocus = vi.fn();
    titleInput.focus = titleFocus;
    titleWrapper.appendChild(titleInput);

    formElement.appendChild(thumbnailSection);
    formElement.appendChild(titleWrapper);
    result.current.formRef.current = formElement;

    await act(async () => result.current.submit({ preventDefault: vi.fn(), persist: vi.fn() } as never));

    expect(thumbnailScroll).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
    expect(titleScroll).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();

    thumbnailScroll.mockClear();
    act(() => result.current.handleCropComplete(card, { x: 50, y: 50 }));

    await act(async () => result.current.submit({ preventDefault: vi.fn(), persist: vi.fn() } as never));

    expect(thumbnailScroll).not.toHaveBeenCalled();
    expect(titleScroll).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
    expect(titleFocus).toHaveBeenCalledWith({ preventScroll: true });
    expect(fetch).not.toHaveBeenCalled();
  });
});
