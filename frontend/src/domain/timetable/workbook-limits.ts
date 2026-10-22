// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
// ZIP central-directory bounds checked before ExcelJS allocates workbook objects.
export const MAX_WORKBOOK_BYTES = 2 * 1024 * 1024;
export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
export function validateWorkbookArchive(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > MAX_WORKBOOK_BYTES)
    throw new Error('Chọn tệp .xlsx tối đa 2 MB.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const invalid = () =>
    new Error('Không đọc được Excel .xlsx. Tệp có thể hỏng hoặc được bảo vệ.');
  if (bytes.length < 22 || view.getUint32(0, true) !== 0x04034b50)
    throw invalid();
  let end = bytes.length - 22;
  while (
    end >= Math.max(0, bytes.length - 65557) &&
    view.getUint32(end, true) !== 0x06054b50
  )
    end--;
  if (end < Math.max(0, bytes.length - 65557)) throw invalid();
  if (end + 22 + view.getUint16(end + 20, true) !== bytes.length)
    throw invalid();
  const entries = view.getUint16(end + 10, true);
  if (
    view.getUint16(end + 4, true) ||
    view.getUint16(end + 6, true) ||
    !entries ||
    entries > 2048
  )
    throw new Error(
      'Tệp có quá nhiều thành phần hoặc dùng cấu trúc ZIP chưa hỗ trợ.',
    );
  let offset = view.getUint32(end + 16, true),
    expanded = 0;
  if (offset + view.getUint32(end + 12, true) !== end) throw invalid();
  for (let i = 0; i < entries; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50)
      throw invalid();
    if (view.getUint16(offset + 8, true) & 1)
      throw new Error(
        'Tệp Excel được mã hóa; vui lòng chọn tệp không có mật khẩu.',
      );
    expanded += view.getUint32(offset + 24, true);
    if (expanded > 32 * 1024 * 1024)
      throw new Error('Dữ liệu Excel sau giải nén vượt giới hạn 32 MB.');
    offset +=
      46 +
      view.getUint16(offset + 28, true) +
      view.getUint16(offset + 30, true) +
      view.getUint16(offset + 32, true);
  }
  if (offset !== end) throw invalid();
}
