// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
// 45-minute display reference plus owner-confirmed 5/10-minute breaks.
// Portal source clocks can differ and are never converted to these boundaries.
export const ACADEMIC_PERIODS = [
  { number: 1, start: '07:30', end: '08:15' },
  { number: 2, start: '08:20', end: '09:05' },
  { number: 3, start: '09:10', end: '09:55' },
  { number: 4, start: '10:05', end: '10:50' },
  { number: 5, start: '10:55', end: '11:40' },
  { number: 6, start: '13:00', end: '13:45' },
  { number: 7, start: '13:50', end: '14:35' },
  { number: 8, start: '14:40', end: '15:25' },
  { number: 9, start: '15:35', end: '16:20' },
  { number: 10, start: '16:25', end: '17:10' },
] as const;
