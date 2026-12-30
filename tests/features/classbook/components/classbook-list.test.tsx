// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassBookListComponents from "@/features/classbook/components/admin/classbook.list.component";
import ClassBookLandingPage from "@/features/classbook/components/public/classbook.landingpage";
import type { IClassBook } from "@/features/classbook/domain/classbook";

const { router, searchParams } = vi.hoisted(() => ({
  router: { push: vi.fn(), back: vi.fn(), refresh: vi.fn() },
  searchParams: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/admin/classbook",
  useSearchParams: () => searchParams,
}));

const classbook: IClassBook = {
  id: 42,
  classof: "68",
  firstYearAcademic: "2025",
  thumbnailURL: "https://example.test/classbook.png",
  thumbnailContentType: null,
  curriculumID: 3,
  curriculum: {
    id: 3,
    year: "2025",
    title: "Applied Computer Science",
    documentURL: "https://example.test/curriculum.pdf",
    description: "Undergraduate curriculum",
    thumbnailURL: "https://example.test/curriculum.png",
  },
};

function renderWithQueryClient(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

beforeEach(() => {
  router.push.mockClear();
  router.back.mockClear();
  router.refresh.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ClassBookListComponents", () => {
  it("renders classbooks and pagination when pageSize is provided", () => {
    renderWithQueryClient(
      <ClassBookListComponents
        classbooks={[classbook]}
        totalRecords={24}
        pageSize={12}
        page={1}
        sortBy="desc"
        search=""
      />,
    );

    expect(screen.getByText("รุ่น 68")).toBeTruthy();
    expect(screen.getByText("ปีการศึกษา 2025")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(router.push).toHaveBeenCalledWith("/admin/classbook?page=2");
  });

  it("renders classbooks and hides pagination when pageSize is null", () => {
    renderWithQueryClient(
      <ClassBookListComponents
        classbooks={[classbook]}
        totalRecords={24}
        pageSize={null}
        page={1}
        sortBy="desc"
        search=""
      />,
    );

    expect(screen.getByText("รุ่น 68")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });

  it("hides pagination when pageSize is zero", () => {
    renderWithQueryClient(
      <ClassBookListComponents
        classbooks={[classbook]}
        totalRecords={24}
        pageSize={0}
        page={1}
        sortBy="desc"
        search=""
      />,
    );

    expect(screen.getByText("รุ่น 68")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });

  it("renders empty state without pagination when list is empty", () => {
    renderWithQueryClient(
      <ClassBookListComponents
        classbooks={[]}
        totalRecords={0}
        pageSize={null}
        page={1}
        sortBy="desc"
        search=""
      />,
    );

    expect(screen.getByText("ไม่พบข้อมูลรุ่นการศึกษาในขณะนี้")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });
});

describe("ClassBookLandingPage", () => {
  it("renders public classbook cards linked to their student list", () => {
    render(<ClassBookLandingPage classBooks={[classbook]} />);

    const link = screen.getByRole("link", {
      name: /รุ่นที่ 68 ปีการศึกษา 2025/,
    });
    expect(link.getAttribute("href")).toBe(
      "/students?page=1&pageSize=12&classBookID=42",
    );
  });

  it("renders empty state when there are no classbooks", () => {
    render(<ClassBookLandingPage classBooks={[]} />);

    expect(screen.getByText("ไม่พบข้อมูลรุ่นในขณะนี้")).toBeTruthy();
  });
});
