import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { ProjectGalleryRequest } from "@/features/projects/schema/project";

export type ProjectGalleryItem =
  | { kind: "existing"; imageID: number; imageUrl: string; contentType: string | null }
  | { kind: "new"; file: File };

type ExistingProjectImage = { imageID: number; imageUrl: string; contentType: string | null; sortOrder: number };
type SetFocalPointValue = (
  name: "thumbnailFocalPointX" | "thumbnailFocalPointY",
  value: number,
  options?: { shouldDirty?: boolean },
) => void;

export function useProjectImages(
  setValue: SetFocalPointValue,
  initialGallery: ExistingProjectImage[] = [],
  maxGallery = 10,
  onGalleryChange?: (items: ProjectGalleryItem[]) => void,
) {
  const originalGallery = [...initialGallery].sort((a, b) => a.sortOrder - b.sortOrder);
  const createInitialGallery = (): ProjectGalleryItem[] =>
    originalGallery.map(({ imageID, imageUrl, contentType }) => ({
      kind: "existing",
      imageID,
      imageUrl,
      contentType,
    }));
  const [galleryItems, setGalleryItems] = useState<ProjectGalleryItem[]>(createInitialGallery);
  const galleryRef = useRef(galleryItems);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState(false);
  const [assetsError, setAssetsError] = useState(false);
  const [isCroping, setIsCroping] = useState(false);
  const [draggedItemIndex, setDraggedItemIndex] = useState<number | null>(null);
  const draggedIndexRef = useRef<number | null>(null);
  const [dragOverItemIndex, setDragOverItemIndex] = useState<number | null>(null);
  const [tempThumbFile, setTempThumbFile] = useState<File | null>(null);
  const selectedAssets = galleryItems.flatMap((item) => item.kind === "new" ? [item.file] : []);
  const hasGalleryChanges = galleryItems.some((item) => item.kind === "new")
    || JSON.stringify(galleryItems.map((item) => item.kind === "existing" ? item.imageID : null))
      !== JSON.stringify(originalGallery.map(({ imageID }) => imageID));

  const updateGallery = (updater: (previous: ProjectGalleryItem[]) => ProjectGalleryItem[]) => {
    const next = updater(galleryRef.current);
    galleryRef.current = next;
    setGalleryItems(next);
    onGalleryChange?.(next);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setTempThumbFile(file);
      setIsCroping(true);
    }
    event.target.value = "";
  };

  const handleCropComplete = (croppedFile: File, focalPoint?: { x: number; y: number }) => {
    setSelectedFile(croppedFile);
    if (focalPoint) {
      setValue("thumbnailFocalPointX", focalPoint.x, { shouldDirty: true });
      setValue("thumbnailFocalPointY", focalPoint.y, { shouldDirty: true });
    }
    setImageError(false);
    setIsCroping(false);
    setTempThumbFile(null);
  };

  const handleCropCancel = () => {
    setIsCroping(false);
    setTempThumbFile(null);
  };

  const handleAssetsChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;
    updateGallery((previous) => [
      ...previous,
      ...Array.from(files).slice(0, Math.max(0, maxGallery - previous.length)).map((file) => ({ kind: "new" as const, file })),
    ]);
    setAssetsError(false);
    event.target.value = "";
  };

  const removeAsset = (index: number) => updateGallery((previous) => previous.filter((_, itemIndex) => itemIndex !== index));
  const removeAllAssets = () => updateGallery(() => []);
  const resetGallery = () => updateGallery(createInitialGallery);
  const handleDragStart = (index: number) => {
    draggedIndexRef.current = index;
    setDraggedItemIndex(index);
  };
  const handleDragEnter = (index: number) => setDragOverItemIndex(index);
  const handleDragEnd = () => {
    draggedIndexRef.current = null;
    setDraggedItemIndex(null);
    setDragOverItemIndex(null);
  };
  const handleDrop = (index: number) => {
    const draggedIndex = draggedIndexRef.current;
    if (draggedIndex !== null && draggedIndex !== index) {
      updateGallery((previous) => {
        const next = [...previous];
        const [dragged] = next.splice(draggedIndex, 1);
        if (dragged) next.splice(index, 0, dragged);
        return next;
      });
    }
    handleDragEnd();
  };
  const moveAsset = (index: number, offset: -1 | 1) => {
    const destination = index + offset;
    if (destination < 0 || destination >= galleryRef.current.length) return;
    updateGallery((previous) => {
      const next = [...previous];
      const [item] = next.splice(index, 1);
      if (item) next.splice(destination, 0, item);
      return next;
    });
  };
  const galleryRequest = (): ProjectGalleryRequest => {
    const assets: File[] = [];
    const gallery = galleryItems.map((item) => {
      if (item.kind === "existing") return { imageID: item.imageID };
      const fileIndex = assets.push(item.file) - 1;
      return { fileIndex };
    });
    return { gallery, assets };
  };

  return {
    selectedFile,
    setSelectedFile,
    imageError,
    setImageError,
    assetsError,
    setAssetsError,
    isCroping,
    selectedAssets,
    galleryItems,
    hasGalleryChanges,
    draggedItemIndex,
    dragOverItemIndex,
    tempThumbFile,
    handleFileChange,
    handleCropComplete,
    handleCropCancel,
    handleAssetsChange,
    removeAsset,
    removeAllAssets,
    resetGallery,
    moveAsset,
    galleryRequest,
    handleDragStart,
    handleDragEnter,
    handleDragEnd,
    handleDrop,
  };
}
