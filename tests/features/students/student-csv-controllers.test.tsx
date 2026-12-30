// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BATCH_DUPLICATE_EMAIL_MESSAGE,
  BATCH_DUPLICATE_STUDENT_CODE_MESSAGE,
} from "@/features/students/hooks/student-batch-error";
import { useStudentCsvUploadController } from "@/features/students/hooks/use-student-csv-upload-controller";
import { useStudentCsvPreviewController } from "@/features/students/hooks/use-student-csv-preview-controller";
import { useImportStudentStore } from "@/features/students/store/preview-data";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), refresh: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const validStudent = {
  studentCode: "64000000001",
  email: "student@example.com",
  firstNameTh: "สมชาย",
  lastNameTh: "ใจดี",
};
let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function mockBatch(handler: () => Promise<Response>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(() => handler());
}

function envelope(data: unknown, status = 200) {
  return new Response(JSON.stringify({ status, data, msg: "ok", err: null }), {
    status: status >= 400 ? status : 200,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  router.push.mockClear();
  router.refresh.mockClear();
  useImportStudentStore.persist.clearStorage();
  useImportStudentStore.setState({ importData: [] });
  localStorage.clear();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  queryClient.clear();
  useImportStudentStore.persist.clearStorage();
  useImportStudentStore.setState({ importData: [] });
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("student CSV upload controller", () => {
  it("maps CSV columns into persisted preview rows and keeps student codes as strings", async () => {
    const { result } = renderHook(() => useStudentCsvUploadController(3), { wrapper });
    const file = new File(
      [
        "studentCode,email,firstNameTh,lastNameTh,firstNameEn,lastNameEn,nickName\n" +
          "06400000001,student@example.com,สมชาย,ใจดี,Somchai,Jaidee,ชาย",
      ],
      "students.csv",
      { type: "text/csv" },
    );

    await act(async () => result.current.handleUpload(file));

    expect(useImportStudentStore.getState().importData).toEqual([
      {
        studentCode: "06400000001",
        email: "student@example.com",
        firstNameTh: "สมชาย",
        lastNameTh: "ใจดี",
        firstNameEn: "Somchai",
        lastNameEn: "Jaidee",
        nickName: "ชาย",
      },
    ]);
    expect(router.push).toHaveBeenCalledWith("/admin/students/preview?classBookID=3");
  });

  it("keeps spreadsheet upload progress and reopens the file picker after a failure", async () => {
    const fetch = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(envelope({ message: "failed" }, 500))
      .mockResolvedValueOnce(envelope(null));
    const { result } = renderHook(() => useStudentCsvUploadController(3), { wrapper });
    const file = new File(["sheet"], "students.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    await act(async () => result.current.handleUpload(file));
    expect(result.current.uploadStatus).toBe("error");
    expect(fetch).toHaveBeenCalledOnce();

    act(() => result.current.retryUpload());
    expect(result.current.isUploadModalOpen).toBe(true);
    expect(result.current.uploadStatus).toBeNull();

    await act(async () => result.current.handleUpload(file));
    expect(result.current.uploadStatus).toBe("success");
    expect(fetch).toHaveBeenCalledTimes(2);
    act(() => result.current.confirmUpload());
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it("exposes duplicate email error description when direct file upload conflicts", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 409,
          data: null,
          msg: "A student with this email already exists",
          err: "DUPLICATE_DATA_ERROR",
        }),
        { status: 409, headers: { "content-type": "application/json" } },
      ),
    );
    const { result } = renderHook(() => useStudentCsvUploadController(3), { wrapper });
    const file = new File(["sheet"], "students.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    await act(async () => result.current.handleUpload(file));

    expect(result.current.uploadStatus).toBe("error");
    expect(result.current.uploadErrorDescription).toBe(BATCH_DUPLICATE_EMAIL_MESSAGE);
  });
});

describe("student CSV preview controller", () => {
  it("exposes row validation errors and duplicate codes, then updates persisted editable rows", async () => {
    useImportStudentStore.getState().setImportData([
      validStudent,
      { ...validStudent, studentCode: "bad", email: "invalid" },
      {
        ...validStudent,
        studentCode: ` ${validStudent.studentCode} `,
        email: "duplicate-code@example.com",
        firstNameTh: "คนซ้ำ",
      },
    ]);
    const { result } = renderHook(() => useStudentCsvPreviewController(3), { wrapper });

    expect(result.current.duplicateIds).toEqual([validStudent.studentCode]);
    expect(result.current.rowErrors).toContain("แถว 3: รหัสนักศึกษาต้องมี 11 หลัก");
    expect(result.current.rowErrors).toContain("แถว 3: รูปแบบอีเมลไม่ถูกต้อง");

    act(() => result.current.updateStudentRow(1, "studentCode", "64000000002"));
    act(() => result.current.updateStudentRow(2, "studentCode", " 64000000003 "));

    expect(useImportStudentStore.getState().importData[1]?.studentCode).toBe("64000000002");
    expect(result.current.duplicateIds).toEqual([]);
    const fetch = vi.spyOn(globalThis, "fetch");
    await act(async () => result.current.onSubmit());
    expect(result.current.alert.message).toContain("แถว 3: รูปแบบอีเมลไม่ถูกต้อง");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("treats a null batch result as success and prevents overlapping submissions", async () => {
    useImportStudentStore.getState().setImportData([validStudent]);
    let finishFirst!: (response: Response) => void;
    const fetch = mockBatch(
      () => new Promise<Response>((resolve) => (finishFirst = resolve)),
    );
    const { result } = renderHook(() => useStudentCsvPreviewController(3), { wrapper });

    let firstSubmit!: Promise<void>;
    act(() => {
      firstSubmit = result.current.onSubmit();
      void result.current.onSubmit();
    });
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(result.current.isSubmitDisabled).toBe(true);
    await act(async () => {
      finishFirst(envelope(null));
      await firstSubmit;
    });
    expect(result.current.confirmModal?.type).toBe("success");
    expect(useImportStudentStore.getState().importData).toEqual([]);
  });

  it("keeps preview data after an error so the user can retry", async () => {
    useImportStudentStore.getState().setImportData([validStudent]);
    const fetch = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(envelope({ message: "failed" }, 500))
      .mockResolvedValueOnce(envelope(null));
    const { result } = renderHook(() => useStudentCsvPreviewController(3), { wrapper });

    await act(async () => result.current.onSubmit());
    await waitFor(() => expect(result.current.isImportErrorOpen).toBe(true));
    expect(useImportStudentStore.getState().importData).toEqual([validStudent]);

    act(() => result.current.closeImportError());
    expect(result.current.isImportErrorOpen).toBe(false);
    await act(async () => result.current.onSubmit());
    await waitFor(() => expect(result.current.confirmModal?.type).toBe("success"));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("detects duplicate emails within CSV preview rows and blocks submission until resolved", async () => {
    useImportStudentStore.getState().setImportData([
      validStudent,
      {
        ...validStudent,
        studentCode: "64000000002",
        email: " STUDENT@EXAMPLE.COM ",
        firstNameTh: "คนที่สอง",
      },
    ]);
    const { result } = renderHook(() => useStudentCsvPreviewController(3), { wrapper });

    expect(result.current.duplicateEmails).toEqual(["student@example.com"]);
    expect(result.current.isSubmitDisabled).toBe(true);
    expect(result.current.alert.open).toBe(true);
    expect(result.current.alert.message).toContain("อีเมลซ้ำ");

    const fetch = vi.spyOn(globalThis, "fetch");
    await act(async () => result.current.onSubmit());
    expect(fetch).not.toHaveBeenCalled();

    act(() => result.current.updateStudentRow(1, "email", "second@example.com"));
    expect(result.current.duplicateEmails).toEqual([]);
    expect(result.current.isSubmitDisabled).toBe(false);
  });

  it("opens the CSV import error modal with specific message when backend rejects duplicate student code", async () => {
    useImportStudentStore.getState().setImportData([validStudent]);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      envelope({ message: "Student codes already exist: 64000000001" }, 409),
    );
    const { result } = renderHook(() => useStudentCsvPreviewController(3), { wrapper });

    await act(async () => result.current.onSubmit());

    await waitFor(() => expect(result.current.isImportErrorOpen).toBe(true));
    expect(result.current.importErrorMessage).toBe(BATCH_DUPLICATE_STUDENT_CODE_MESSAGE);
    expect(result.current.confirmModal?.type).not.toBe("success");
    expect(useImportStudentStore.getState().importData).toEqual([validStudent]);
  });

  it("opens the CSV import error modal with specific message when backend rejects duplicate email", async () => {
    useImportStudentStore.getState().setImportData([validStudent]);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 409,
          data: null,
          msg: "A student with this email already exists",
          err: "DUPLICATE_DATA_ERROR",
        }),
        { status: 409, headers: { "content-type": "application/json" } },
      ),
    );
    const { result } = renderHook(() => useStudentCsvPreviewController(3), { wrapper });

    await act(async () => result.current.onSubmit());

    await waitFor(() => expect(result.current.isImportErrorOpen).toBe(true));
    expect(result.current.importErrorMessage).toBe(BATCH_DUPLICATE_EMAIL_MESSAGE);
    expect(result.current.confirmModal?.type).not.toBe("success");
    expect(useImportStudentStore.getState().importData).toEqual([validStudent]);
  });
});
