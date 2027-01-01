import {
  isDuplicateApiError,
  isDuplicateEmailError,
  isDuplicateStudentCodeError,
} from "@/shared/lib/http";

export const BATCH_DUPLICATE_EMAIL_MESSAGE =
  "ไม่สามารถนำเข้าข้อมูลนักศึกษาได้ เนื่องจากมีอีเมลที่ใช้งานอยู่ในระบบแล้ว กรุณาตรวจสอบและแก้ไขอีเมลที่ซ้ำก่อนลองใหม่อีกครั้ง";
export const BATCH_DUPLICATE_STUDENT_CODE_MESSAGE =
  "ไม่สามารถนำเข้าข้อมูลนักศึกษาได้ เนื่องจากมีรหัสนักศึกษาที่มีอยู่ในระบบแล้ว กรุณาตรวจสอบและแก้ไขรหัสนักศึกษาที่ซ้ำก่อนลองใหม่อีกครั้ง";
export const BATCH_DUPLICATE_DATA_MESSAGE =
  "ไม่สามารถนำเข้าข้อมูลนักศึกษาได้ เนื่องจากมีข้อมูลนักศึกษาซ้ำกับที่มีอยู่ในระบบแล้ว กรุณาตรวจสอบไฟล์และลองใหม่อีกครั้ง";

export function getStudentBatchErrorMessage(error: unknown): string | undefined {
  const duplicateEmail = isDuplicateEmailError(error);
  const duplicateStudentCode = isDuplicateStudentCodeError(error);
  if (duplicateEmail && duplicateStudentCode) {
    return BATCH_DUPLICATE_DATA_MESSAGE;
  }
  if (duplicateEmail) {
    return BATCH_DUPLICATE_EMAIL_MESSAGE;
  }
  if (duplicateStudentCode) {
    return BATCH_DUPLICATE_STUDENT_CODE_MESSAGE;
  }
  if (isDuplicateApiError(error)) {
    return BATCH_DUPLICATE_DATA_MESSAGE;
  }
  return undefined;
}
