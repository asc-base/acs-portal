import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HttpError,
  HttpHelper,
  isDuplicateApiError,
  isDuplicateEmailError,
  isDuplicateStudentCodeError,
} from "@/shared/lib/http";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("HttpHelper", () => {
  it("sends JSON with credentials and merges request headers", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('{"saved":true}', {
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const http = new HttpHelper("https://api.example", {
      Authorization: "Bearer default",
      "X-Default": "yes",
    });

    await expect(
      http.post<{ saved: boolean }, { name: string }>(
        "/items",
        { name: "Ada" },
        { Authorization: "Bearer caller", "X-Request": "one" },
      ),
    ).resolves.toEqual({ saved: true });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example/items",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Ada" }),
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer caller",
          "X-Default": "yes",
          "X-Request": "one",
        },
      }),
    );
  });

  it("sends FormData without setting its Content-Type", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    const form = new FormData();
    form.set("name", "Ada");
    const http = new HttpHelper("https://api.example", {
      "Content-Type": "application/json",
    });

    await http.post("/upload", form);

    const [, init] = fetchMock.mock.calls[0]!;
    expect(init?.body).toBe(form);
    expect(init?.headers).not.toHaveProperty("Content-Type");
    expect(init?.credentials).toBe("include");
  });

  it("preserves HTTP error status and JSON data", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      async () =>
        new Response('{"message":"invalid"}', {
        status: 422,
        headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const http = new HttpHelper("https://api.example");

    const error = await http.get("/items").catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({
      status: 422,
      data: { message: "invalid" },
    });
  });

  it("turns an aborted request into a timeout error", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const http = new HttpHelper("https://api.example");

    const rejection = expect(http.get("/slow")).rejects.toThrow(
      "Request timeout @ https://api.example/slow",
    );
    await vi.advanceTimersByTimeAsync(20_000);

    await rejection;
  });
});

describe("duplicate error helpers", () => {
  it("detects 409 DUPLICATE_DATA_ERROR for duplicate student email from msg", () => {
    const error = new HttpError("HTTP 409 Conflict @ /api/v1/students", 409, {
      status: 409,
      data: null,
      msg: "A student with this email already exists",
      err: "DUPLICATE_DATA_ERROR",
    });

    expect(isDuplicateApiError(error)).toBe(true);
    expect(isDuplicateEmailError(error)).toBe(true);
    expect(isDuplicateStudentCodeError(error)).toBe(false);
  });

  it("distinguishes duplicate student code errors from duplicate email errors", () => {
    const error = new HttpError("HTTP 409 Conflict @ /api/v1/students/batch", 409, {
      status: 409,
      data: { message: "Student codes already exist: 64000000001" },
      msg: "ok",
      err: "DUPLICATE_DATA_ERROR",
    });

    expect(isDuplicateApiError(error)).toBe(true);
    expect(isDuplicateStudentCodeError(error)).toBe(true);
    expect(isDuplicateEmailError(error)).toBe(false);
  });

  it("supports explicit field matching and legacy 400 DUPLICATE_DATA_ERROR without message", () => {
    const fieldEmail = new HttpError("Bad Request", 400, {
      err: "DUPLICATE_DATA_ERROR",
      field: "email",
    });
    const fieldStudentCode = new HttpError("Bad Request", 400, {
      err: "DUPLICATE_DATA_ERROR",
      field: "studentCode",
    });
    const legacyEmail = new HttpError("Bad Request", 400, {
      err: "DUPLICATE_DATA_ERROR",
    });
    const serverError = new HttpError("Internal Server Error", 500, {
      err: "GENERIC_ERROR",
    });

    expect(isDuplicateEmailError(fieldEmail)).toBe(true);
    expect(isDuplicateEmailError(fieldStudentCode)).toBe(false);
    expect(isDuplicateStudentCodeError(fieldStudentCode)).toBe(true);
    expect(isDuplicateEmailError(legacyEmail)).toBe(true);
    expect(isDuplicateEmailError(serverError)).toBe(false);
    expect(isDuplicateApiError(new Error("network"))).toBe(false);
  });
});
