const sentences = [
  'Chia bài toán lớn thành từng bước nhỏ để bắt đầu viết lời giải.',
  'Mỗi lần kiểm thử là một cơ hội hiểu rõ hơn điều mình đang xây dựng.',
  'Dành thời gian đọc lại mã cũng là dành thời gian học.',
  'Một câu hỏi rõ ràng giúp bạn tiến gần hơn đến lời giải.',
];
// Explicit editorial fallback: no invented external quotation or attribution.
export function dailyEditorial(instant: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const date = `${part('year')}-${part('month')}-${part('day')}`;
  return sentences[
    Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000) % sentences.length
  ]!;
}
