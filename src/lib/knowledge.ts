// ข้อมูลแบรนด์ → ข้อความที่แนบเข้า prompt ตอนเจน (ใช้ทั้งเบราว์เซอร์และเซิร์ฟเวอร์)
export function knowledgeSources(items: { campaign_id: string | null; title: string; content: string }[], campaignId?: string | null): string[] {
  let room = 6000;
  const parts: string[] = [];
  for (const item of items) {
    if (item.campaign_id && item.campaign_id !== campaignId) continue;
    const text = `${item.title}: ${item.content}`.slice(0, room);
    if (!text) break;
    parts.push(text);
    room -= text.length;
  }
  if (!parts.length) return [];
  return [`ข้อมูลจริงของแบรนด์ ให้ใช้เมื่อเกี่ยวข้อง และห้ามแต่งราคา ตัวเลข ที่อยู่ หรือบริการที่ไม่มีในนี้:\n${parts.join('\n')}`];
}
