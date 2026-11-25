import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { campusHref } from '@/shell/navigation/routes';

export function RoomBadge({
  room,
  mappedRoom,
  offline = false,
}: {
  room: string;
  mappedRoom?: string;
  offline?: boolean;
}) {
  if (!room)
    return (
      <span className="calendar-room-missing">Chưa có thông tin phòng</span>
    );
  const content = (
    <>
      <MapPin size={17} aria-hidden="true" />
      <span>{room}</span>
    </>
  );
  if (mappedRoom)
    return (
      <Link
        prefetch={false}
        className="calendar-room-badge"
        href={campusHref(mappedRoom)}
        aria-label={`Xem phòng ${room} trên bản đồ`}
      >
        {content}
      </Link>
    );
  return (
    <span className="calendar-room-badge">
      {content}
      {offline && <small>Bản đồ cần mạng</small>}
    </span>
  );
}
