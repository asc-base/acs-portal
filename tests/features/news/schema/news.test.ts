import { describe, expect, it } from "vitest";
import { CreateNewsSchema, FocalPointSchema, UpdateNewsSchema } from "@/features/news/schema/news";

const image = new File(["image"], "cover.png", { type: "image/png" });
const createInput = {
  title: "News title",
  detail: "News details",
  newsCategoryId: 1,
  startDate: "2026-10-08T08:00:00.000Z",
  thumbnail: image,
};
const updateInput = {
  title: "News title",
  newsCategoryId: 1,
  startDate: createInput.startDate,
  thumbnail: "https://example.test/cover.png",
};

describe("CreateNewsSchema", () => {
  it("accepts a required cover with optional end date and images omitted", () => {
    expect(CreateNewsSchema.parse(createInput)).toEqual(createInput);
  });

  it("accepts an end date, a separate thumbnail, and ten detail images", () => {
    const input = {
      ...createInput,
      dueDate: "2026-10-09T08:00:00.000Z",
      thumbnailImage: image,
      additionalImages: Array.from({ length: 10 }, () => image),
    };
    expect(CreateNewsSchema.parse(input)).toEqual(input);
  });

  it("allows a cleared optional end date and rejects invalid picker values", () => {
    expect(CreateNewsSchema.safeParse({ ...createInput, dueDate: "" }).success).toBe(true);
    expect(CreateNewsSchema.safeParse({ ...createInput, dueDate: "Invalid Date" }).success).toBe(false);
  });

  it("rejects an end date earlier than start date and accepts same-day end dates", () => {
    const earlier = CreateNewsSchema.safeParse({
      ...createInput,
      startDate: "2026-12-21T08:00:00.000Z",
      dueDate: "2026-12-14T08:00:00.000Z",
    });
    expect(earlier.success).toBe(false);
    expect(
      earlier.error?.issues.find((issue) => issue.path[0] === "dueDate")?.message,
    ).toBe("วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น");

    const sameDay = CreateNewsSchema.safeParse({
      ...createInput,
      startDate: "2026-12-21T08:00:00.000Z",
      dueDate: "2026-12-21T01:00:00.000Z",
    });
    expect(sameDay.success).toBe(true);
  });

  it("still reports dueDate range errors even before thumbnail is uploaded", () => {
    const result = CreateNewsSchema.safeParse({
      ...createInput,
      thumbnail: undefined,
      startDate: "2026-12-21T08:00:00.000Z",
      dueDate: "2026-12-14T08:00:00.000Z",
    });
    expect(result.success).toBe(false);
    expect(
      result.error?.issues.find((issue) => issue.path[0] === "dueDate")?.message,
    ).toBe("วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น");
  });

  it.each([undefined, null])("shows the required image message for %s", (thumbnail) => {
    const result = CreateNewsSchema.safeParse({ ...createInput, thumbnail });
    expect(result.error?.issues.find((issue) => issue.path[0] === "thumbnail")?.message)
      .toBe("กรุณาอัปโหลดรูปภาพ");
  });

  it("rejects non-image thumbnail files on create", () => {
    const nonImage = new File(["text"], "doc.txt", { type: "text/plain" });
    const result = CreateNewsSchema.safeParse({ ...createInput, thumbnail: nonImage });
    expect(result.error?.issues.find((issue) => issue.path[0] === "thumbnail")?.message)
      .toBe("รองรับเฉพาะไฟล์รูปภาพเท่านั้น");
  });

  it.each([
    ["missing title", { title: undefined }, "title"],
    ["empty title", { title: "" }, "title"],
    ["missing detail", { detail: undefined }, "detail"],
    ["empty detail", { detail: "" }, "detail"],
    ["unselected category", { newsCategoryId: 0 }, "newsCategoryId"],
    ["string category", { newsCategoryId: "1" }, "newsCategoryId"],
    ["missing start date", { startDate: undefined }, "startDate"],
    ["empty start date", { startDate: "" }, "startDate"],
    ["invalid start date", { startDate: "not-a-date" }, "startDate"],
    ["missing cover", { thumbnail: undefined }, "thumbnail"],
    ["cover URL instead of file", { thumbnail: "cover.png" }, "thumbnail"],
    [
      "invalid optional thumbnail",
      { thumbnailImage: "cover.png" },
      "thumbnailImage",
    ],
    [
      "eleven detail images",
      { additionalImages: Array.from({ length: 11 }, () => image) },
      "additionalImages",
    ],
  ])("rejects %s at the relevant field", (_, change, field) => {
    const result = CreateNewsSchema.safeParse({ ...createInput, ...change });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(
        true,
      );
    }
  });
});

describe("UpdateNewsSchema", () => {
  it("accepts existing image URLs and an omitted optional end date/thumbnail", () => {
    expect(UpdateNewsSchema.parse(updateInput)).toEqual(updateInput);
  });

  it("accepts replacement files and an empty end date used to clear it", () => {
    const input = {
      ...updateInput,
      dueDate: "",
      thumbnail: image,
      thumbnailImage: image,
    };
    expect(UpdateNewsSchema.parse(input)).toEqual(input);
  });

  it("rejects invalid optional end date values", () => {
    expect(UpdateNewsSchema.safeParse({ ...updateInput, dueDate: "Invalid Date" }).success).toBe(false);
  });

  it("rejects an end date earlier than start date and accepts same-day end dates", () => {
    const earlier = UpdateNewsSchema.safeParse({
      ...updateInput,
      startDate: "2026-12-21T08:00:00.000Z",
      dueDate: "2026-12-14T08:00:00.000Z",
    });
    expect(earlier.success).toBe(false);
    expect(
      earlier.error?.issues.find((issue) => issue.path[0] === "dueDate")?.message,
    ).toBe("วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น");

    const sameDay = UpdateNewsSchema.safeParse({
      ...updateInput,
      startDate: "2026-12-21T08:00:00.000Z",
      dueDate: "2026-12-21T01:00:00.000Z",
    });
    expect(sameDay.success).toBe(true);
  });

  it.each([
    ["missing title", { title: undefined }, "title"],
    ["missing category", { newsCategoryId: undefined }, "newsCategoryId"],
    ["empty start date", { startDate: "" }, "startDate"],
    ["invalid start date", { startDate: "not-a-date" }, "startDate"],
    ["missing cover", { thumbnail: undefined }, "thumbnail"],
    ["blank cover URL", { thumbnail: "  " }, "thumbnail"],
    [
      "blank optional thumbnail URL",
      { thumbnailImage: "  " },
      "thumbnailImage",
    ],
  ])("rejects %s at the relevant field", (_, change, field) => {
    const result = UpdateNewsSchema.safeParse({ ...updateInput, ...change });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(
        true,
      );
    }
  });
});

describe("retired tag payloads", () => {
  it("rejects tagID on both create and update", () => {
    expect(CreateNewsSchema.safeParse({ ...createInput, tagID: 16 }).success).toBe(false);
    expect(UpdateNewsSchema.safeParse({ ...updateInput, tagID: 16 }).success).toBe(false);
  });
});

describe("news focal points", () => {
  it("accepts omitted values and the inclusive zero/100 boundaries", () => {
    expect(FocalPointSchema.parse({})).toEqual({});
    const points = {
      cardFocalPointX: 0,
      cardFocalPointY: 100,
      thumbnailFocalPointX: 100,
      thumbnailFocalPointY: 0,
    };
    expect(CreateNewsSchema.parse({ ...createInput, ...points })).toMatchObject(
      points,
    );
    expect(UpdateNewsSchema.parse({ ...updateInput, ...points })).toMatchObject(
      points,
    );
  });

  it.each(Object.keys(FocalPointSchema.shape))(
    "rejects out-of-range %s in both forms",
    (field) => {
      for (const value of [-1, 101]) {
        expect(
          CreateNewsSchema.safeParse({ ...createInput, [field]: value })
            .success,
        ).toBe(false);
        expect(
          UpdateNewsSchema.safeParse({ ...updateInput, [field]: value })
            .success,
        ).toBe(false);
      }
    },
  );
});
