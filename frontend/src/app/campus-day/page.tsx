import { DateTime } from 'luxon';
import { redirect } from 'next/navigation';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const { date } = await searchParams;
  const requested = Array.isArray(date) ? date[0] : date;
  if (
    requested &&
    /^\d{4}-\d{2}-\d{2}$/.test(requested) &&
    DateTime.fromISO(requested).isValid
  )
    redirect(`/calendar?date=${requested}`);
  redirect('/calendar');
}
