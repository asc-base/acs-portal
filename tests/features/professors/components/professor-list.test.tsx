// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProfessorLandingpage from "@/features/professors/components/admin/professors.landingpage";
import type { IProfessor } from "@/features/professors/domain/professor";

const { router, searchParams } = vi.hoisted(() => ({
  router: { push: vi.fn(), refresh: vi.fn() },
  searchParams: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/admin/professors",
  useSearchParams: () => searchParams,
}));

const professor: IProfessor = {
  id: 9,
  email: "somchai@example.test",
  firstNameTh: "สมชาย",
  lastNameTh: "ใจดี",
  prefix: {
    id: 1,
    sequence: 1,
    nameTh: "อาจารย์",
    nameEn: "Lecturer",
    shortNameTh: "อ.",
    shortNameEn: "Lect.",
  },
  professor: {
    id: 31,
    profRoom: "A201",
    phone: "0812345678",
    expertFields: [],
    educations: [],
    research_profile: null,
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
  router.refresh.mockClear();
});

afterEach(() => vi.restoreAllMocks());

describe("ProfessorLandingpage", () => {
  it("renders professors and pagination when pageSize is provided", () => {
    renderWithQueryClient(
      <ProfessorLandingpage
        professor={[professor]}
        totalRecords={20}
        pageSize={10}
        page={1}
      />,
    );

    expect(screen.getByText("สมชาย ใจดี")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(router.push).toHaveBeenCalledWith("/admin/professors?page=2", {
      scroll: false,
    });
  });

  it("renders professors and hides pagination when pageSize is null", () => {
    renderWithQueryClient(
      <ProfessorLandingpage
        professor={[professor]}
        totalRecords={20}
        pageSize={null}
        page={1}
      />,
    );

    expect(screen.getByText("สมชาย ใจดี")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });

  it("hides pagination when pageSize is zero", () => {
    renderWithQueryClient(
      <ProfessorLandingpage
        professor={[professor]}
        totalRecords={20}
        pageSize={0}
        page={1}
      />,
    );

    expect(screen.getByText("สมชาย ใจดี")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });

  it("renders empty state without pagination when list is empty", () => {
    renderWithQueryClient(
      <ProfessorLandingpage
        professor={[]}
        totalRecords={0}
        pageSize={null}
        page={1}
      />,
    );

    expect(screen.getByText("ไม่พบข้อมูลอาจารย์ในขณะนี้")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });
});
