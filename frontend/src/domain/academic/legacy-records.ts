export interface LegacyAcademicRecord {
  id: string;
  courseCode: string;
  courseName: string;
  credits: string;
  grade: string | null;
  semester: string;
}
export const legacyAttemptId = (id: string) => `legacy:${id}`;
