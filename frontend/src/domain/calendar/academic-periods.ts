// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
// Owner-provided timetable reference, not a conversion of imported source clocks.
export const ACADEMIC_PERIODS = [
  { number: 1, start: '07:30', end: '08:15' },
  { number: 2, start: '08:15', end: '09:00' },
  { number: 3, start: '09:00', end: '09:45' },
  { number: 4, start: '10:00', end: '10:45' },
  { number: 5, start: '10:45', end: '11:30' },
  { number: 6, start: '13:00', end: '13:45' },
  { number: 7, start: '13:45', end: '14:30' },
  { number: 8, start: '14:30', end: '15:15' },
  { number: 9, start: '15:30', end: '16:15' },
  { number: 10, start: '16:15', end: '17:00' },
] as const;
