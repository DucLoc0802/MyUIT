'use client';
import { useState } from 'react';
import Link from 'next/link';
import { MapPin, Search } from 'lucide-react';
import { campusHref } from '@/shell/navigation/routes';
import { useConnectivity } from '@/shell/pwa/connectivity';
import { useCampusLocations } from './use-campus-locations';
import {
  searchCampusServices,
  serviceCategories,
  verifiedServiceRooms,
} from './services/service-registry';
import './styles/smart-campus.css';

export function CampusServices({
  embedded = false,
  onFocus,
}: {
  embedded?: boolean;
  onFocus?: (room: string) => void;
}) {
  const [query, setQuery] = useState(''),
    [category, setCategory] = useState('');
  const { state } = useConnectivity();
  const locations = useCampusLocations(state === 'online');
  const services = searchCampusServices(query, category);
  return (
    <section
      className="smart-campus campus-services"
      aria-labelledby={embedded ? undefined : 'services-title'}
      aria-label={embedded ? 'Danh mục dịch vụ sinh viên' : undefined}
    >
      {!embedded && (
        <header className="smart-campus-heading">
          <h1 id="services-title">Dịch vụ sinh viên</h1>
          <p>Tìm phòng ban và mở địa điểm trong bản đồ UIT.</p>
        </header>
      )}
      <div className="campus-service-filters">
        <label>
          <span>Tìm phòng ban hoặc địa điểm</span>
          <div className="campus-search-field">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên, viết tắt hoặc số phòng"
            />
          </div>
        </label>
        <label>
          <span>Nhóm dịch vụ</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Tất cả</option>
            {Object.entries(serviceCategories).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {locations.status === 'loading' && (
        <p role="status">Đang đối chiếu vị trí với bản đồ…</p>
      )}
      {locations.status === 'unavailable' && (
        <p className="campus-data-note">
          Mở vị trí trên Bản đồ 3D cần kết nối Internet.
        </p>
      )}
      {locations.status === 'error' && (
        <p role="alert">
          {locations.error}{' '}
          <button className="button secondary" onClick={locations.retry}>
            Thử lại
          </button>
        </p>
      )}
      <p className="campus-result-count" role="status">
        {services.length} dịch vụ
      </p>
      {!services.length && (
        <div className="campus-empty">
          <h2>Chưa có dịch vụ phù hợp</h2>
          <p>
            Thử tên phòng ban, “CTSV” hoặc “học phí”. Danh mục chỉ gồm địa điểm
            có trong dữ liệu hiện tại.
          </p>
          <button
            className="button secondary"
            onClick={() => {
              setQuery('');
              setCategory('');
            }}
          >
            Xóa bộ lọc
          </button>
        </div>
      )}
      <ul className="campus-service-list">
        {services.map((service) => {
          const rooms = verifiedServiceRooms(service, locations.rooms);
          return (
            <li key={service.id}>
              <div className="campus-service-description">
                <h2>{service.name}</h2>
                <span className="campus-service-category">
                  {serviceCategories[service.category]}
                </span>
                <p>{service.description}</p>
                {service.verificationStatus === 'ambiguous' &&
                  rooms.length > 0 && (
                    <p className="campus-data-note">
                      Có nhiều vị trí — hãy chọn phòng cần xem.
                    </p>
                  )}
                {locations.status === 'ready' &&
                  (!rooms.length ||
                    rooms.length !== service.locations.length) && (
                    <p className="campus-data-note">
                      Chưa xác minh đầy đủ vị trí trong bản đồ hiện tại.
                    </p>
                  )}
              </div>
              <div className="campus-service-locations">
                {rooms.map((room) => (
                  <Link
                    className="button secondary"
                    key={room.id}
                    href={campusHref(room.name)}
                    onClick={(event) => {
                      if (
                        !onFocus ||
                        event.ctrlKey ||
                        event.metaKey ||
                        event.shiftKey ||
                        event.altKey
                      )
                        return;
                      event.preventDefault();
                      onFocus(room.name);
                    }}
                    aria-label={`Xem ${service.name} tại ${room.name} trên bản đồ`}
                  >
                    <MapPin size={17} aria-hidden="true" />
                    <span>
                      <strong>{room.name}</strong>
                      <small>
                        Tòa {room.belongsTo} · tầng {room.floor}
                      </small>
                    </span>
                  </Link>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="campus-source-note">
        Vị trí được đối chiếu với dữ liệu UIT iMap đi kèm ứng dụng. Chưa xác
        minh giờ làm việc hoặc nơi tiếp nhận từng thủ tục. Mở phòng trên bản đồ
        để dùng công cụ dẫn đường iMap.
      </p>
    </section>
  );
}
