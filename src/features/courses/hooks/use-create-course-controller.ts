import { useEffect, useState } from "react";
import { useFieldArray, useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import type { ConfirmModalProps } from "@/shared/components/modal/confirmModal";
import { useCreateCourse, useCourses } from "@/features/courses/client";
import {
  CreateCourseFormSchema,
  CreateCourseRequestSchema,
} from "@/features/courses/schema/course";
import { useFormApiError } from "@/features/courses/hooks/use-form-api-error";
import type { CreateCourseFormInput } from "@/features/courses/schema/course";

export function useCreateCourseController(curriculumID: number) {
  const router = useRouter();
  const createCourse = useCreateCourse();
  const coursesQuery = useCourses({
    curriculumID,
    orderBy: "courseCode",
    sortBy: "asc",
  });
  const { isError, errorMessage, handleError, clearError } = useFormApiError();
  const [confirmModal, setConfirmModal] = useState<ConfirmModalProps | null>(
    null,
  );
  const form = useForm<CreateCourseFormInput>({
    resolver: zodResolver(CreateCourseFormSchema),
    mode: "onChange",
    defaultValues: {
      typeCourseID: 0,
      courseCode: "",
      credits: "",
      courseNameEn: "",
      courseNameTh: "",
      detail: "",
      preCoursesID: [],
    },
  });
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "preCoursesID",
  });
  const watchedPreCourses = form.watch("preCoursesID");

  useEffect(() => {
    if (coursesQuery.isError) {
      handleError(coursesQuery.error, {
        defaultMessage: "ไม่สามารถโหลดข้อมูลรายวิชาได้",
      });
    }
  }, [coursesQuery.isError, coursesQuery.error, handleError]);

  const handleCancel = () => {
    if (form.formState.isDirty) {
      setConfirmModal({
        isOpen: true,
        type: "warning",
        onClose: () => setConfirmModal(null),
        onConfirm: () => router.back(),
      });
    } else {
      router.back();
    }
  };

  const onSubmit: SubmitHandler<CreateCourseFormInput> = async (data) => {
    clearError();
    try {
      const request = CreateCourseRequestSchema.parse({
        ...data,
        typeCourseID: Number(data.typeCourseID),
        preCoursesID: data.preCoursesID
          .map(({ id }) => id)
          .filter((id): id is number => id !== undefined && id !== 0),
        curriculumID,
      });
      await createCourse.mutateAsync(request);
      setConfirmModal({
        isOpen: true,
        type: "success",
        onClose: () => setConfirmModal(null),
        onConfirm: () =>
          router.push(
            `/admin/courses?page=1&pageSize=10&curriculumID=${curriculumID}`,
          ),
      });
    } catch (error) {
      handleError(error, {
        setError: form.setError,
        duplicateField: {
          name: "courseCode",
          message: "วิชานี้มีอยู่ในหลักสูตรนี้แล้ว",
        },
        defaultMessage: "เกิดข้อผิดพลาด ไม่สามารถเพิ่มรายวิชาได้ กรุณาลองใหม่อีกครั้ง",
      });
    }
  };

  return {
    form,
    courses: coursesQuery.data?.rows ?? [],
    watchedPreCourses,
    fields,
    append,
    remove,
    isError,
    errorMessage,
    isPending: createCourse.isPending,
    confirmModal,
    onSubmit,
    handleCancel,
    handleCloseAlert: clearError,
  };
}
