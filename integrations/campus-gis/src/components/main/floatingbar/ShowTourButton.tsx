import { useMode } from '@/contexts/modeContext';
import { cn } from '@/lib/utils';
import { Rotate3d } from 'lucide-react';

export default function ShowTourButton({
  className = '',
}: {
  className?: string;
}) {
  const { showTourspots, setShowTourspots } = useMode();

  return (
    <button
      id="tour-button"
      onClick={() => setShowTourspots(!showTourspots)}
      className={cn(
        'btn-floating-bar',
        showTourspots && 'btn-floating-bar-active',
        className,
      )}
      title="Bật/Tắt chế độ xem 360"
      aria-label="Xem 360°"
      aria-pressed={showTourspots}
    >
      <Rotate3d className="size-5" aria-hidden="true" />
      <span className="gis-control-label">Xem 360°</span>
    </button>
  );
}
