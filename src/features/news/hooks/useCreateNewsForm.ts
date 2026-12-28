"use client";

import { useRef, useEffect, useState } from "react";
import { useForm, type SubmitErrorHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import dayjs from "dayjs";
import { useRouter } from "next/navigation";
import { CreateNewsInputs, CreateNewsSchema } from "@/features/news/schema/news";
import { useCreateNews } from "@/features/news/client";
import type { ConfirmModalProps } from "@/shared/components/modal/confirmModal";

function getErrorAtPath(errors: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (current, key) =>
      current && typeof current === "object"
        ? (current as Record<string, unknown>)[key]
        : undefined,
    errors,
  );
}

export function useCreateNewsForm() {
  const router = useRouter();
  const mutation = useCreateNews();
  const formRef = useRef<HTMLFormElement>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalProps | null>(null);
  const [croppingFile, setCroppingFile] = useState<File | null>(null);
  const [selectedAssets, setSelectedAssets] = useState<File[]>([]);
  const [draggedItemIndex, setDraggedItemIndex] = useState<number | null>(null);
  const [dragOverItemIndex, setDragOverItemIndex] = useState<number | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    trigger,
    getFieldState,
    formState: { isDirty, errors },
  } = useForm<CreateNewsInputs>({
    resolver: zodResolver(CreateNewsSchema),
    shouldFocusError: false,
    defaultValues: {
      title: "",
      startDate: "",
      dueDate: "",
      newsCategoryId: 0,
      detail: "",
      thumbnail: undefined,
      cardFocalPointX: 50,
      cardFocalPointY: 50,
      additionalImages: [],
    },
  });

  const startDate = watch("startDate");
  const dueDate = watch("dueDate");
  const prevDatesRef = useRef({ startDate, dueDate });

  useEffect(() => {
    const prev = prevDatesRef.current;
    if (prev.startDate === startDate && prev.dueDate === dueDate) return;
    prevDatesRef.current = { startDate, dueDate };
    if (dueDate || getFieldState("dueDate").invalid) {
      void trigger("dueDate");
    }
  }, [startDate, dueDate, getFieldState, trigger]);

  const onInvalid: SubmitErrorHandler<CreateNewsInputs> = (errors) => {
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
      ? matched.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([type="file"]):not([aria-hidden="true"]):not([disabled]), [role="spinbutton"]',
      )
      : matched.getAttribute("aria-hidden") === "true"
        ? target.querySelector<HTMLElement>('[role="combobox"]')
        : matched;
    focusable?.focus({ preventScroll: true });
  };

  const submit = handleSubmit(async (data) => {
    try {
      await mutation.mutateAsync({
        ...data,
        startDate: dayjs(data.startDate).toISOString(),
        dueDate: data.dueDate ? dayjs(data.dueDate).toISOString() : undefined,
        additionalImages: selectedAssets,
      });
    } catch {
      return;
    }
    setConfirmModal({
      isOpen: true,
      type: "success",
      onClose: () => setConfirmModal(null),
      onConfirm: () => {
        setConfirmModal(null);
        router.push("/admin/news?page=1&pageSize=9&category=&title=");
      },
    });
  }, onInvalid);

  const handleCropComplete = (
    file: File,
    focalPoint?: { x: number; y: number },
  ) => {
    setValue("thumbnail", file, { shouldDirty: true, shouldValidate: true });
    if (focalPoint) {
      setValue("cardFocalPointX", focalPoint.x, { shouldDirty: true });
      setValue("cardFocalPointY", focalPoint.y, { shouldDirty: true });
    }
    setCroppingFile(null);
  };

  const removeAssets = () => {
    setSelectedAssets([]);
    setValue("additionalImages", [], { shouldDirty: true, shouldValidate: true });
  };

  const handleDrop = (index: number) => {
    if (
      draggedItemIndex !== null &&
      draggedItemIndex !== index &&
      selectedAssets[draggedItemIndex] &&
      selectedAssets[index]
    ) {
      const assets = [...selectedAssets];
      assets.splice(index, 0, assets.splice(draggedItemIndex, 1)[0]);
      setSelectedAssets(assets);
      setValue("additionalImages", assets, { shouldDirty: true });
    }
    setDraggedItemIndex(null);
    setDragOverItemIndex(null);
  };

  const handleCancel = () => {
    const leave = () => {
      reset();
      router.push("/admin/news?page=1&pageSize=9&category=&title=");
    };
    if (isDirty) {
      setConfirmModal({
        isOpen: true,
        type: "warning",
        onClose: () => setConfirmModal(null),
        onConfirm: () => {
          setConfirmModal(null);
          leave();
        },
      });
    } else {
      leave();
    }
  };

  return {
    formRef,
    control,
    setValue,
    watch,
    errors,
    submit,
    confirmModal,
    croppingFile,
    selectedAssets,
    draggedItemIndex,
    dragOverItemIndex,
    isError: mutation.isError,
    clearError: mutation.reset,
    handleFileSelection: (file: File) => {
      setCroppingFile(file);
    },
    cancelCrop: () => setCroppingFile(null),
    handleCropComplete,
    addAssets: (files: File[]) => {
      const assets = [...selectedAssets, ...files].slice(0, 10);
      setSelectedAssets(assets);
      setValue("additionalImages", assets, { shouldDirty: true, shouldValidate: true });
    },
    removeAsset: (index: number) => {
      const assets = selectedAssets.filter((_, current) => current !== index);
      setSelectedAssets(assets);
      setValue("additionalImages", assets, { shouldDirty: true, shouldValidate: true });
    },
    removeAssets,
    moveAsset: (from: number, to: number) => {
      if (from === to || !selectedAssets[from] || !selectedAssets[to]) return;
      setDraggedItemIndex(from);
      setDragOverItemIndex(to);
      const assets = [...selectedAssets];
      assets.splice(to, 0, assets.splice(from, 1)[0]);
      setSelectedAssets(assets);
      setValue("additionalImages", assets, { shouldDirty: true });
      setDraggedItemIndex(null);
      setDragOverItemIndex(null);
    },
    handleDragStart: (index: number) => setDraggedItemIndex(index),
    handleDragEnter: (index: number) => setDragOverItemIndex(index),
    handleDragEnd: () => {
      setDraggedItemIndex(null);
      setDragOverItemIndex(null);
    },
    handleDrop,
    handleCancel,
  };
}
