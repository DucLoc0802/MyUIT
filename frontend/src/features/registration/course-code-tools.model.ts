import type { PlannerSection } from '../../domain/registration-plans/registration-planner.ts';

export function exportCodes(codes: string[]) {
  return [...new Set(codes.map((code) => code.trim()).filter(Boolean))].join(
    ',',
  );
}
export function matchCodes(input: string, sections: PlannerSection[]) {
  if (input.length > 20000) throw new Error('Danh sách tối đa 20.000 ký tự.');
  const codes = [
    ...new Set(
      input
        .split(/[,\r\n]+/)
        .map((c) => c.trim())
        .filter(Boolean),
    ),
  ];
  if (codes.length > 200)
    throw new Error('Mỗi lần đối chiếu tối đa 200 mã lớp.');
  const index = new Map(sections.map((s) => [s.code, s]));
  return {
    codes,
    matched: codes.filter((code) => index.has(code)),
    unknown: codes.filter((code) => !index.has(code)),
    unavailable: codes.filter(
      (code) => index.get(code)?.scheduleStatus === 'needs_review',
    ),
  };
}

// Returned as inert text only. The product never evaluates or injects this output.
export function registrationScript(codes: string[]) {
  const list = exportCodes(codes).split(',').filter(Boolean).join('\n');
  return `(() => {
  "use strict";
  var monDangKy = ${JSON.stringify(list)};
  // Công cụ do người dùng tự chạy. Chỉ thử chọn checkbox, không gửi đăng ký.
  // Chưa xác minh tương thích UIT Portal hiện tại. Cần kiểm tra và tuân thủ quy định của trường.
  const codes = [...new Set(monDangKy.split(/\\r?\\n/).map(code => code.trim()).filter(Boolean))];
  const tables = [...document.querySelectorAll("table")];
  if (!tables.length) {
    console.warn("Không tìm thấy bảng lớp. Chưa chọn lớp nào.");
    return;
  }
  const rows = [...new Set(tables.flatMap(table => [...table.querySelectorAll("tr")]))];
  const result = { selected: [], alreadyChecked: [], notFound: [], needsReview: [] };
  for (const code of codes) {
    const matches = rows.filter(row => [...row.cells].some(cell => cell.textContent.trim() === code));
    if (!matches.length) { result.notFound.push(code); continue; }
    if (matches.length !== 1) { result.needsReview.push({ code, reason: "Nhiều dòng trùng mã; cần chọn thủ công." }); continue; }
    const boxes = [...matches[0].querySelectorAll('input[type="checkbox"]')];
    if (boxes.length !== 1) { result.needsReview.push({ code, reason: "Thiếu hoặc có nhiều checkbox." }); continue; }
    const box = boxes[0];
    if (box.checked) { result.alreadyChecked.push(code); continue; }
    if (box.disabled || box.matches(":disabled") || box.getAttribute("aria-disabled") === "true") {
      result.needsReview.push({ code, reason: "Checkbox không khả dụng." }); continue;
    }
    box.click();
    if (box.checked) result.selected.push(code);
    else result.needsReview.push({ code, reason: "Trang không giữ trạng thái chọn; cần kiểm tra thủ công." });
  }
  console.log("Kết quả chọn checkbox (không phải kết quả đăng ký):", result);
  console.info("Hãy kiểm tra kết quả trước khi thao tác tiếp. Công cụ không bảo đảm đăng ký thành công.");
  return result;
})();`;
}
