import { test } from 'node:test';
import assert from 'node:assert/strict';
import sourceRooms from '../../../../../assets/campus/rooms.json' with { type: 'json' };
import {
  campusServices,
  searchCampusServices,
  verifiedServiceRooms,
} from './service-registry.ts';
import { campusRoom, parseCampusRooms } from '../campus-locations.ts';
const rooms = parseCampusRooms(sourceRooms);
test('service references match actual IDs, labels, floor and description in supplied GIS', () => {
  for (const service of campusServices)
    assert.equal(
      verifiedServiceRooms(service, rooms).length,
      service.locations.length,
    );
  assert.equal(verifiedServiceRooms(campusServices[0]!, rooms)[0]?.id, 34);
  assert.equal(campusRoom('B4.10', rooms)?.id, 138);
});
test('documented aliases support Vietnamese and unaccented search without fake destinations', () => {
  assert.equal(searchCampusServices('CTSV')[0]?.id, 'student-affairs');
  assert.equal(searchCampusServices('hoc phi')[0]?.id, 'finance');
  assert.equal(
    searchCampusServices('phong dao tao')[0]?.id,
    'undergraduate-training',
  );
  assert.deepEqual(searchCampusServices('phòng KHÔNG-TỒN-TẠI'), []);
  assert.equal(campusRoom('B99.99', rooms), null);
});
test('finance remains ambiguous and preserves both source rooms', () => {
  const service = campusServices.find((s) => s.id === 'finance')!;
  assert.equal(service.verificationStatus, 'ambiguous');
  assert.deepEqual(
    verifiedServiceRooms(service, rooms).map((r) => r.name),
    ['A111', 'A113'],
  );
});
test('invalid or unverified references cannot produce a navigation destination', () => {
  const service = campusServices[0]!;
  assert.deepEqual(verifiedServiceRooms(service, []), []);
  assert.deepEqual(
    verifiedServiceRooms(
      { ...service, verificationStatus: 'unverified' },
      rooms,
    ),
    [],
  );
  assert.deepEqual(
    verifiedServiceRooms(
      { ...service, locations: [{ ...service.locations[0]!, roomId: 138 }] },
      rooms,
    ),
    [],
  );
  assert.deepEqual(
    verifiedServiceRooms(
      { ...service, sourceDescription: 'Changed department' },
      rooms,
    ),
    [],
  );
});
