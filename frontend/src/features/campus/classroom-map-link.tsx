import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { campusHref } from '@/shell/navigation/routes';
export function ClassroomMapLink({ room }: { room: string }) {
  if (!room.trim())
    return <p className="field-help">Chưa có phòng học để xem trên bản đồ.</p>;
  return (
    <Link
      href={campusHref(room)}
      className="button secondary"
      style={{ width: 'fit-content' }}
    >
      <MapPin size={16} />
      Xem phòng trên bản đồ
    </Link>
  );
}
