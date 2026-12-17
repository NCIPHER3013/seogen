// ดึงข้อความจาก PDF ในเบราว์เซอร์ ไฟล์ไม่ถูกอัปโหลดไปไหน (โหลดไลบรารีเมื่อใช้จริงเท่านั้น)
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export async function pdfText(file: File, limit = 20000): Promise<string> {
  if (file.size > 15 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 15 MB');
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    let text = '';
    for (let n = 1; n <= Math.min(doc.numPages, 50) && text.length < limit; n++) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      text += items.map((i: any) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join('') + '\n';
    }
    text = text.normalize('NFC').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) throw new Error('ไม่พบข้อความใน PDF นี้ (อาจเป็นภาพสแกน)');
    return text.slice(0, limit);
  } catch (e: any) {
    if (e?.name === 'PasswordException') throw new Error('PDF นี้ตั้งรหัสผ่านไว้');
    if (e?.name === 'InvalidPDFException') throw new Error('ไฟล์นี้ไม่ใช่ PDF หรือเสียหาย');
    throw e;
  } finally {
    await task.destroy();
  }
}
