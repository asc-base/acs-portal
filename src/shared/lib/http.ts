export class HttpError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }

  isUnauthorized(): boolean {
    return this.status === 401;
  }
}

export class HttpHelper {
  constructor(
    private baseUrl: string = "",
    private defaultHeaders: HeadersInit = {},
    private defaultCache?: RequestCache,
  ) { }

  private joinUrl(path: string) {
    if (!this.baseUrl) return path;
    const slash = this.baseUrl.endsWith("/") || path.startsWith("/") ? "" : "/";
    const trimmed =
      this.baseUrl.endsWith("/") && path.startsWith("/") ? path.slice(1) : path;
    return `${this.baseUrl}${slash}${trimmed}`;
  }

  private isJsonLike(body: unknown) {
    return (
      body !== undefined &&
      !(body instanceof FormData) &&
      !(body instanceof Blob) &&
      !(body instanceof ArrayBuffer)
    );
  }

  private async parseResponse<T>(res: Response): Promise<T> {
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      return (await res.json()) as T;
    }
    // ถ้า BE ไม่ส่ง JSON กลับ (เช่น 204) ให้ส่ง null/undefined
    // หรือโยนข้อความดิบกลับไปถ้าจำเป็น
    const text = await res.text();
    return text as unknown as T;
  }

  private async request<Resp, Req = unknown>(
    url: string,
    options: Omit<RequestInit, "body"> & { body?: Req } = {},
  ): Promise<Resp> {
    const fullUrl = this.joinUrl(url);

    const headers: Record<string, string> = {
      ...this.defaultHeaders,
      ...(options.headers || {}),
    } as Record<string, string>;

    let body: BodyInit | undefined;
    if (this.isJsonLike(options.body)) {
      headers["Content-Type"] = headers["Content-Type"] || "application/json";
      body = JSON.stringify(options.body);
    } else {
      // FormData/Blob/ArrayBuffer → ห้ามตั้ง Content-Type เอง
      body = options.body as BodyInit | undefined;
      if (body instanceof FormData && "Content-Type" in headers) {
        delete headers["Content-Type"];
      }
    }

    // ใส่ timeout กันแฮงก์
    const ac = new AbortController();
    const timeout = setTimeout(() => ac.abort(), 20_000);

    const config: RequestInit = {
      credentials: "include", // สำคัญสำหรับคุกกี้
      ...options,
      cache: options.cache ?? this.defaultCache,
      headers,
      body,
      signal: ac.signal,
    };

    try {
      const res = await fetch(fullUrl, config);
      clearTimeout(timeout);

      if (!res.ok) {
        // พยายามอ่าน error body
        let details = "";
        let errorData = null;
        try {
          const ct = res.headers.get("content-type") || "";
          if (ct.includes("application/json")) {
            errorData = await res.json();
            details = JSON.stringify(errorData);
          } else {
            details = await res.text();
          }
        } catch {
          /* ignore */
        }

        // Create custom error with status and data
        const error = new HttpError(
          `HTTP ${res.status} ${res.statusText} @ ${fullUrl}${details ? ` | ${details}` : ""
          }`,
          res.status,
          errorData,
        );
        throw error;
      }

      return await this.parseResponse<Resp>(res);
    } catch (err) {
      if (err instanceof HttpError) {
        throw err; // Re-throw HttpError as-is to preserve status and data
      }
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error(`Request timeout @ ${fullUrl}`);
      }
      if (err instanceof Error) {
        throw new Error(`Failed to fetch ${fullUrl}: ${err.message}`);
      }
      throw new Error(`Failed to fetch ${fullUrl}: Unknown error`);
    }
  }

  get<Resp>(url: string, headers?: HeadersInit) {
    return this.request<Resp>(url, { method: "GET", headers });
  }

  post<Resp, Req = unknown>(url: string, body?: Req, headers?: HeadersInit) {
    return this.request<Resp, Req>(url, { method: "POST", body, headers });
  }

  put<Resp, Req = unknown>(url: string, body?: Req, headers?: HeadersInit) {
    return this.request<Resp, Req>(url, { method: "PUT", body, headers });
  }

  patch<Resp, Req = unknown>(url: string, body?: Req, headers?: HeadersInit) {
    return this.request<Resp, Req>(url, { method: "PATCH", body, headers });
  }

  delete<Resp>(url: string, headers?: HeadersInit) {
    return this.request<Resp>(url, { method: "DELETE", headers });
  }
}

export default HttpHelper;

export const DUPLICATE_EMAIL_MESSAGE = "อีเมลนี้มีอยู่ในระบบแล้ว กรุณาใช้อีเมลอื่น";
export const DUPLICATE_STUDENT_CODE_MESSAGE = "รหัสนักศึกษานี้มีอยู่ในระบบแล้ว กรุณาตรวจสอบอีกครั้ง";

type ApiErrorBody = {
  err?: unknown;
  field?: unknown;
  msg?: unknown;
  message?: unknown;
  data?: unknown;
};

function getApiErrorData(error: unknown): ApiErrorBody | undefined {
  if (!(error instanceof HttpError)) return undefined;
  if (!error.data || typeof error.data !== "object") return undefined;
  return error.data as ApiErrorBody;
}

function getApiErrorMessage(data: ApiErrorBody | undefined): string {
  const nested =
    data?.data && typeof data.data === "object"
      ? (data.data as { msg?: unknown; message?: unknown })
      : undefined;
  return [data?.msg, data?.message, nested?.msg, nested?.message]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .join(" ");
}

export function isDuplicateApiError(error: unknown): boolean {
  if (!(error instanceof HttpError)) return false;
  const data = getApiErrorData(error);
  return error.status === 409 || data?.err === "DUPLICATE_DATA_ERROR";
}

export function isDuplicateEmailError(error: unknown): boolean {
  if (!isDuplicateApiError(error)) return false;
  const data = getApiErrorData(error);
  if (typeof data?.field === "string") {
    const field = data.field.toLowerCase();
    return field === "email" || field.endsWith(".email");
  }
  const message = getApiErrorMessage(data).toLowerCase();
  if (message) {
    return message.includes("email") || message.includes("อีเมล");
  }
  return error instanceof HttpError && (error.status === 400 || error.status === 409);
}

export function isDuplicateStudentCodeError(error: unknown): boolean {
  if (!isDuplicateApiError(error)) return false;
  const data = getApiErrorData(error);
  if (typeof data?.field === "string") {
    const field = data.field.toLowerCase();
    return field === "studentcode" || field.endsWith(".studentcode");
  }
  const message = getApiErrorMessage(data).toLowerCase();
  return (
    message.includes("studentcode") ||
    message.includes("student code") ||
    message.includes("รหัสนักศึกษา")
  );
}
