import { useScreenMode } from '@/contexts/screenModeContext';
import { cn } from '@/lib/utils';
import { Sun, Moon } from 'lucide-react';

export default function ToggleScreenModeButton({
  className = '',
}: {
  className?: string;
}) {
  const { screenMode, resolvedMode, toggleScreenMode } = useScreenMode();
  const Icon = resolvedMode === 'dark' ? Moon : Sun;

  const getTitle = () => {
    switch (screenMode) {
      case 'light':
        return 'Chuyển sang chế độ Tối';
      case 'dark':
        return 'Chuyển sang chế độ Theo hệ thống';
      case 'system':
      default:
        return 'Chuyển sang chế độ Sáng';
    }
  };

  return (
    <button
      id="toggle-screen-mode-button"
      onClick={toggleScreenMode}
      className={cn('btn-floating-bar', className)}
      title={getTitle()}
      aria-label={getTitle()}
    >
      <span className="gis-control-label">{resolvedMode === 'dark' ? 'Tối' : 'Sáng'}</span>
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
