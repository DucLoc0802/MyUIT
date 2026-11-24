import { type Page } from '@playwright/test';
import { localDate, shiftDate, type Goal } from '../src/domain/learning-goals/goals';
import {
  calculatePlan,
  defaultPreferences,
  type SemesterPlan,
} from '../src/domain/academic/semester-plan.rules.ts';
import { type CatalogCourse } from '../src/features/course-catalog/course-catalog.presentation';
import { type PlannerSection } from '../src/domain/registration-plans/registration-planner';

// Browser-only synthetic responses. These are never persisted or official UIT data.
export async function mockThemeWorkspace(page: Page) {
  const today = localDate();
  const writes: string[] = [];
  const goal: Goal = {
    id: 'theme-goal',
    title: 'Mục tiêu kiểm thử giao diện',
    description: 'Dữ liệu tổng hợp dùng kiểm tra màu sắc.',
    startDate: shiftDate(today, -8),
    endDate: shiftDate(today, 14),
    status: 'active',
    color: 'blue',
    reminder: true,
    entries: [null, 1, 3, 4, 7, 8, 10].map((rating, i) => ({
      date: shiftDate(today, i - 7),
      checkedIn: true,
      note: 'Ghi chú kiểm thử được giữ độc lập.',
      rating,
    })),
    statistics: {
      asOfDate: today,
      currentStreak: 7,
      totalStudyDays: 7,
      remainingDays: 15,
    },
  };
  const plan: SemesterPlan = {
    version: 1,
    semesterCount: 4,
    target: 8,
    attempts: [1, 2].map((semester) => ({
      id: `theme-attempt-${semester}`,
      courseCode: `THEME00${semester}`,
      courseName: 'Môn học kiểm thử giao diện',
      semester,
      credits: 3,
      lectureCredits: null,
      practiceCredits: null,
      actual: semester === 1 ? 7.5 : null,
      expected: semester === 2 ? 8 : null,
      kind: 'numeric',
      result: 'unknown',
      attemptType: 'initial',
      catalogCode: null,
      programId: null,
    })),
  };
  const workspace = {
    revision: 1,
    plan,
    preferences: defaultPreferences(),
    calculation: calculatePlan(plan),
  };
  const selection = {
    universityId: 'uit',
    majorId: 'theme-major',
    admissionYear: 2024,
    trainingModeId: 'regular',
    specializationId: '',
    programId: 'theme-program',
    currentSemesterId: 'year-3-term-1',
  };
  const course: CatalogCourse = {
    code: 'THEME001',
    name: 'Môn học kiểm thử giao diện',
    description:
      'Nội dung tổng hợp cho kiểm thử giao diện, không phải chương trình chính thức.',
    credits: 3,
    classifications: [
      {
        programId: 'theme-program',
        knowledgeGroup: 'Nhóm kiểm thử',
        requirementType: 'required',
      },
    ],
    requirements: [],
  };
  const sections: PlannerSection[] = ['LT', 'HT1'].map((format, i) => ({
    code: `THEME001.R11${i ? '.1' : ''}`,
    courseCode: 'THEME001',
    name: course.name,
    format,
    theoryCode: i ? 'THEME001.R11' : '',
    lecturer: 'Giảng viên kiểm thử',
    credits: i ? '1' : '3',
    semester: '1',
    academicYear: '2026',
    startDate: shiftDate(today, -7),
    endDate: shiftDate(today, 28),
    weekInterval: 1,
    scheduleStatus: 'fixed',
    meetings: [
      {
        weekday: i ? 4 : 2,
        start: '07:30',
        end: '09:45',
        location: 'Phòng kiểm thử',
        periods: [1, 2, 3],
      },
    ],
    issues: [],
  }));
  const monday = shiftDate(
    today,
    -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7),
  );
  const occurrences = sections.map((s, i) => ({
    id: `theme-occurrence-${i}`,
    code: s.code,
    date: shiftDate(monday, i ? 3 : 1),
    start: '07:30',
    end: '09:45',
    location: 'Phòng kiểm thử',
    meetingIndex: 0,
  }));
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    const p = url.pathname.replace('/api/v1', '');
    if (request.method() !== 'GET') writes.push(`${request.method()} ${p}`);
    let data: unknown;
    if (p === '/auth/session')
      data = {
        user: {
          id: 'theme-user',
          email: 'theme@example.com',
          displayName: 'Kiểm thử giao diện',
          timezone: 'Asia/Ho_Chi_Minh',
          academicProfile: selection,
        },
        csrfToken: 'synthetic-theme-csrf',
      };
    else if (p === '/goals') data = [goal];
    else if (p === '/goals/theme-goal') data = goal;
    else if (p === '/events')
      data = {
        items: [
          {
            id: 'theme-event',
            title: 'Hoạt động kiểm thử giao diện',
            date: today,
            start: '08:00',
            end: '09:30',
            category: 'personal',
            location: 'Phòng kiểm thử',
          },
        ],
        cancelledOccurrences: [],
        conflicts: [],
      };
    else if (p === '/users/me/workspace') data = workspace;
    else if (p === '/academic/records') data = [];
    else if (p === '/academic/options')
      data = {
        university: { id: 'uit', name: 'UIT' },
        trainingModes: [{ id: 'regular', name: 'Chính quy' }],
        majors: [
          {
            id: 'theme-major',
            name: 'Ngành kiểm thử giao diện',
            verifiedCohorts: [2024],
          },
        ],
        specializations: [],
        programs: [
          {
            id: 'theme-program',
            universityId: 'uit',
            majorId: 'theme-major',
            admissionYear: 2024,
            trainingModeId: 'regular',
            specializationId: null,
            label: 'Chương trình kiểm thử giao diện',
            curriculumVersion: 'Kiểm thử',
            coverage: 'Kiểm thử',
            creditRequirements: [],
          },
        ],
        today,
        timezone: 'Asia/Ho_Chi_Minh',
        admissionYears: [2024],
      };
    else if (p === '/academic/profile')
      data = {
        profile: selection,
        selection,
        revision: 'theme-revision',
        needsReconciliation: false,
      };
    else if (p === '/academic/curriculum')
      data = { courses: [course], program: null, unresolvedCodes: [] };
    else if (p === '/courses/options')
      data = {
        recommendedProgramId: null,
        programs: [
          {
            id: 'theme-program',
            major: 'Ngành kiểm thử giao diện',
            curriculumVersion: 'Kiểm thử',
            knowledgeGroups: ['Nhóm kiểm thử'],
          },
        ],
      };
    else if (p === '/courses/THEME001') data = course;
    else if (p === '/courses')
      data = {
        items: [course],
        total: 1,
        catalogCount: 1,
        page: 1,
        pageSize: 20,
        contextRequired: false,
      };
    else if (p === '/timetable-imports/latest')
      data = {
        id: 'theme-import',
        fileName: 'synthetic-theme.xlsx',
        sections,
        selectedCodes: [],
      };
    else if (p === '/timetable-imports/theme-import/schedule')
      data = { occurrences };
    else if (p === '/timetable-imports/theme-import/preview')
      data = {
        occurrences,
        conflicts: [],
        unresolved: [],
        missingTheory: [],
        conflictCheckComplete: true,
        sectionValidation: { valid: true, issues: [] },
      };
    else if (p === '/registration-plans') data = [];
    else if (p === '/users/me/export') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ synthetic: true, themeIndependent: true }),
      });
      return;
    } else
      throw new Error(
        `Unexpected synthetic theme request: ${request.method()} ${p}`,
      );
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(data),
    });
  });
  return { writes, goal, plan };
}
