'use client';
import { useSyncExternalStore } from 'react';
import {
  glassEnabled,
  setGlassEnabled,
  subscribeGlass,
} from '@/shell/glass-workspace/glass-preference';
export function GlassSettings() {
  const enabled = useSyncExternalStore(
    subscribeGlass,
    glassEnabled,
    () => true,
  );
  return (
    <section className="panel" style={{ padding: 20 }}>
      <h2>Không gian bản đồ</h2>
      <label className="toggle-row">
        <span>
          Giao diện cửa sổ thử nghiệm
          <small>
            Mở công cụ trên bản đồ. Tắt để dùng các trang học tập riêng; bản
            nháp trong phiên vẫn được giữ.
          </small>
        </span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setGlassEnabled(e.target.checked)}
        />
      </label>
      <p className="field-help">
        Chế độ giảm chuyển động trong cài đặt cũng tắt hiệu ứng kính mờ.
      </p>
    </section>
  );
}
