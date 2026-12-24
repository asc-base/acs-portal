import { useRef, useState } from "react";
import {
  useFieldArray,
  useForm,
  type SubmitErrorHandler,
  type SubmitHandler,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import type { ConfirmModalProps } from "@/shared/components/modal/confirmModal";
import { useCreateProject } from "@/features/projects/client";
import { CreateProjectFormSchema, projectFormToCreateRequest } from "@/features/projects/schema/project";
import type { CreateProjectFormInput, ProjectGalleryRequest } from "@/features/projects/schema/project";
import { useProjectImages } from "@/features/projects/hooks/use-project-images";

function getErrorAtPath(errors: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (current, key) =>
      current && typeof current === "object"
        ? (current as Record<string, unknown>)[key]
        : undefined,
    errors,
  );
}

export function useCreateProjectController() {
  const router = useRouter();
  const createProject = useCreateProject();
  const formRef = useRef<HTMLFormElement>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [isError, setIsError] = useState(false);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalProps | null>(null);
  const form = useForm<CreateProjectFormInput>({
    resolver: zodResolver(CreateProjectFormSchema),
    shouldFocusError: false,
    defaultValues: {
      title: "",
      detail: "",
      youtubeURL: "",
      githubURL: "",
      documentURL: "",
      presentationURL: "",
      figmaURL: "",
      projectCourses: [{ value: 0 }],
      projectTypes: [{ value: 0 }],
      projectCategories: [{ value: 0 }],
      projectFields: [],
      techStacks: [{ value: "" }],
      students: [{ userID: 0 }],
      advisors: [{ userID: 0 }],
      coAdvisors: [],
      assets: [],
    },
    mode: "onChange",
  });
  const projectImages = useProjectImages(form.setValue, [], 10, (items) => {
    const assets = items.flatMap((item) => (item.kind === "new" ? [item.file] : []));
    form.setValue("assets", assets, { shouldDirty: true, shouldValidate: true });
  });
  const selectedFile = form.watch("thumbnailFile");
  const imageError = form.formState.errors.thumbnailFile?.message;
  const assetsFieldError = form.formState.errors.assets;
  const assetsError =
    assetsFieldError?.message ??
    (Array.isArray(assetsFieldError)
      ? assetsFieldError.find((item) => item?.message)?.message
      : undefined);
  const projectCourses = useFieldArray({ control: form.control, name: "projectCourses" });
  const projectTypes = useFieldArray({ control: form.control, name: "projectTypes" });
  const projectCategories = useFieldArray({ control: form.control, name: "projectCategories" });
  const projectFields = useFieldArray({ control: form.control, name: "projectFields" });
  const techStacks = useFieldArray({ control: form.control, name: "techStacks" });
  const students = useFieldArray({ control: form.control, name: "students" });
  const advisors = useFieldArray({ control: form.control, name: "advisors" });
  const coAdvisors = useFieldArray({ control: form.control, name: "coAdvisors" });

  const handleCropComplete = (croppedFile: File, focalPoint?: { x: number; y: number }) => {
    projectImages.handleCropComplete(croppedFile, focalPoint);
    form.setValue("thumbnailFile", croppedFile, { shouldDirty: true, shouldValidate: true });
  };

  const cancelForm = () => {
    if (form.formState.isDirty || selectedFile || projectImages.galleryItems.length > 0) {
      setConfirmModal({
        isOpen: true,
        type: "warning",
        onClose: () => setConfirmModal(null),
        onConfirm: () => router.push("/admin/projects"),
      });
    } else {
      router.push("/admin/projects");
    }
  };

  const onInvalid: SubmitErrorHandler<CreateProjectFormInput> = (errors) => {
    const matched = Array.from(
      formRef.current?.querySelectorAll<HTMLElement>("[data-error-field], [name]") ?? [],
    ).find((element) => {
      const field = element.dataset.errorField ?? element.getAttribute("name");
      if (!field) return false;
      const error = getErrorAtPath(errors, field);
      return Array.isArray(error) ? error.some(Boolean) : Boolean(error);
    });
    if (!matched) return;

    const target = matched.dataset.errorField
      ? matched
      : (matched.closest<HTMLElement>(".MuiFormControl-root") ?? matched);
    target.scrollIntoView?.({ behavior: "smooth", block: "center" });

    const focusable = matched.dataset.errorField
      ? null
      : matched.getAttribute("aria-hidden") === "true"
        ? target.querySelector<HTMLElement>('[role="combobox"]')
        : matched;
    focusable?.focus({ preventScroll: true });
  };

  const onSubmit: SubmitHandler<CreateProjectFormInput> = async ({
    thumbnailFile,
    assets,
    ...data
  }) => {
    const gallery: ProjectGalleryRequest = {
      gallery: assets.map((_, fileIndex) => ({ fileIndex })),
      assets,
    };

    try {
      await createProject.mutateAsync({
        payload: projectFormToCreateRequest(data, gallery),
        files: {
          thumbnailFile,
          assets: gallery.assets,
        },
      });
      setConfirmModal({
        isOpen: true,
        type: "success",
        onClose: () => setConfirmModal(null),
        onConfirm: () => router.push("/admin/projects"),
      });
    } catch (error) {
      console.error(error);
      setErrorMsg("ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
      setIsError(true);
    }
  };

  return {
    ...projectImages,
    selectedFile,
    imageError,
    assetsError,
    handleCropComplete,
    formRef,
    form,
    control: form.control,
    handleSubmit: form.handleSubmit,
    isDirty: form.formState.isDirty,
    projectCoursesFields: projectCourses.fields,
    appendProjectCourses: projectCourses.append,
    removeProjectCourses: projectCourses.remove,
    projectTypesFields: projectTypes.fields,
    appendProjectTypes: projectTypes.append,
    removeProjectTypes: projectTypes.remove,
    projectCategoriesFields: projectCategories.fields,
    appendProjectCategories: projectCategories.append,
    removeProjectCategories: projectCategories.remove,
    projectFieldsFields: projectFields.fields,
    appendProjectFields: projectFields.append,
    removeProjectFields: projectFields.remove,
    techStacksFields: techStacks.fields,
    appendTechStacks: techStacks.append,
    removeTechStacks: techStacks.remove,
    studentsFields: students.fields,
    appendStudents: students.append,
    removeStudents: students.remove,
    advisorsFields: advisors.fields,
    appendAdvisors: advisors.append,
    removeAdvisors: advisors.remove,
    coAdvisorsFields: coAdvisors.fields,
    appendCoAdvisors: coAdvisors.append,
    removeCoAdvisors: coAdvisors.remove,
    errorMsg,
    isError,
    setIsError,
    confirmModal,
    cancelForm,
    onInvalid,
    onSubmit,
    isPending: createProject.isPending,
  };
}
