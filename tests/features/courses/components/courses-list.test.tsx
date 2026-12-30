// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CoursesLandingpage from "@/features/courses/components/admin/courses.landingpage";
import CourseListComponents from "@/features/courses/components/public/course.list.components";
import { FilterList } from "@/features/projects/components/filterlist";
import type { ICourse } from "@/features/courses/domain/course";

const { router, pathname, searchParams } = vi.hoisted(() => ({
  router: { push: vi.fn(), back: vi.fn(), refresh: vi.fn() },
  pathname: { current: "/admin/courses" },
  searchParams: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => pathname.current,
  useSearchParams: () => searchParams,
}));

vi.mock("@/features/courses/components/admin/curriculum.info.component", () => ({
  CurriculumInfoComponent: () => null,
}));

const curriculum = {
  id: 1,
  year: "2026",
  title: "Computer Science",
  documentURL: "https://example.test/curriculum.pdf",
  description: "Undergraduate curriculum",
  thumbnailURL: "https://example.test/curriculum.png",
};

const typeCourse = {
  id: 1,
  type: "วิชาแกน",
  description: "Core course",
};

const course: ICourse = {
  id: 7,
  courseCode: "CS101",
  courseNameTh: "การเขียนโปรแกรมเบื้องต้น 1",
  courseNameEn: "Introduction to Programming (1)",
  credits: "3 (3-0-6)",
  detail: "An introductory course",
  typeCourse,
  curriculum,
  prerequisites: [],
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
  pathname.current = "/admin/courses";
  router.push.mockClear();
  router.back.mockClear();
  router.refresh.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CoursesLandingpage and CourseTableComponents", () => {
  it("renders courses and pagination when pageSize is provided", () => {
    renderWithQueryClient(
      <CoursesLandingpage
        courses={[course]}
        totalRecords={14}
        pageSize={7}
        page={1}
        curriculumID={1}
        typeCourses={[typeCourse]}
        search=""
        orderBy="courseCode"
        sortBy="asc"
        curriculum={curriculum}
      />,
    );

    expect(screen.getByText("CS101")).toBeTruthy();
    expect(screen.getByText("การเขียนโปรแกรมเบื้องต้น 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(router.push).toHaveBeenCalledWith("/admin/courses?page=2", {
      scroll: false,
    });
  });

  it("renders courses and hides pagination when pageSize is null", () => {
    renderWithQueryClient(
      <CoursesLandingpage
        courses={[course]}
        totalRecords={14}
        pageSize={null}
        page={1}
        curriculumID={1}
        typeCourses={[typeCourse]}
        search=""
        orderBy="courseCode"
        sortBy="asc"
        curriculum={curriculum}
      />,
    );

    expect(screen.getByText("CS101")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });

  it("hides pagination when pageSize is zero", () => {
    renderWithQueryClient(
      <CoursesLandingpage
        courses={[course]}
        totalRecords={14}
        pageSize={0}
        page={1}
        curriculumID={1}
        typeCourses={[typeCourse]}
        search=""
        orderBy="courseCode"
        sortBy="asc"
        curriculum={curriculum}
      />,
    );

    expect(screen.getByText("CS101")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });

  it("renders empty state without pagination when courses are empty", () => {
    renderWithQueryClient(
      <CoursesLandingpage
        courses={[]}
        totalRecords={0}
        pageSize={null}
        page={1}
        curriculumID={1}
        typeCourses={[typeCourse]}
        search=""
        orderBy="courseCode"
        sortBy="asc"
        curriculum={curriculum}
      />,
    );

    expect(screen.getByText("ไม่พบข้อมูลรายวิชาในขณะนี้")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /go to page/i })).toBeNull();
  });
});

describe("public project course filter and public course list", () => {
  it("renders course filter options and updates URL params when selected", () => {
    pathname.current = "/project";
    render(
      <FilterList
        categories={[]}
        fields={[]}
        types={[]}
        courses={[course]}
        classBooks={[]}
      />,
    );

    const checkbox = screen.getByLabelText("การเขียนโปรแกรมเบื้องต้น 1");
    fireEvent.click(checkbox);
    expect(router.push).toHaveBeenCalledWith("/project?courses=7&page=1", {
      scroll: false,
    });
  });

  it("omits the course filter section cleanly when courses are empty", () => {
    pathname.current = "/project";
    render(
      <FilterList
        categories={[]}
        fields={[]}
        types={[]}
        courses={[]}
        classBooks={[]}
      />,
    );

    expect(screen.queryByText("ค้นหาตามรายวิชา")).toBeNull();
  });

  it("renders empty state on public course list when API returns no courses", () => {
    render(
      <CourseListComponents
        course={[]}
        totalRecords={0}
        typeCourseName="วิชาแกน"
      />,
    );

    expect(screen.getByText("ไม่พบรายวิชา")).toBeTruthy();
  });
});
