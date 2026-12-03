// QA-08: chạy với AI giả lập (python3 ai-gia-lap.py ở cổng 8001). Kiểm: AI thành công trừ đúng lượt (ghi xuống DB thật,
// kể cả chat — trước đây giao dịch readOnly bỏ qua lệnh trừ); "LLM lỗi" kiểu ai-service (rỗng/fallback/không có total) không trừ.
// Gọi song song 5 lần không mất lần trừ nào.
const B = 'http://localhost:8080/api'; const fs = require('fs'); const path = require('path');
const out = []; const check = (n, ok, x = '') => out.push(`${ok ? 'OK  ' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
(async () => {
  const email = `qa08-${Date.now()}@viway.test`, pw = 'Qa08Test12345!';
  await fetch(B + '/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: 'Người Thử QA08', email, password: pw }) });
  const lg = await (await fetch(B + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw }) })).json();
  const tok = lg.token || lg.accessToken || lg.data?.accessToken;
  const call = async (m, u, b) => { const r = await fetch(B + u, { method: m, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, userId: '0' }, body: b ? JSON.stringify(b) : undefined }); return r.json().catch(() => null); };
  const used = async () => (await call('GET', '/ai-usage/me')).used;
  const mode = async () => (await (await fetch('http://127.0.0.1:8001/_mode', { method: 'POST' })).json()).mode;
  if (await mode() !== 'llm-loi') await mode();   // bắt đầu ở chế độ LLM lỗi
  let u = await used(); check('bắt đầu 0 lượt', u === 0, `used=${u}`);
  const r1 = await call('POST', '/ai-plans/suggest-shopping', { inventory: 'trứng' });
  const r2 = await call('POST', '/ai-plans/suggest-dishes', { ingredients: 'trứng' });
  const r3 = await call('POST', '/ai-coach/chat', { message: 'chào' });
  const r4 = await call('POST', '/ai-plans/log-food-natural', { text: 'abc', meal_time: 'BREAKFAST' });
  u = await used();
  check('LLM lỗi (danh sách rỗng / chat fallback / không có total) → không trừ lượt', u === 0, `used=${u}; success ${r1.success}/${r2.success}/${r3.success}/${r4.success}`);
  const e1 = await call('GET', '/daily-nutrition/entries'); const n1 = (e1.days || []).reduce((s, d) => s + d.entries.length, 0);
  check('LLM lỗi → không lưu bữa 0 kcal', n1 === 0, `${n1} bữa`);
  check('ghi bữa lỗi trả câu tiếng Việt', /AI chưa nhận ra món/.test(r4.message || ''), r4.message);
  await mode();   // → ok
  const s1 = await call('POST', '/ai-plans/suggest-shopping', { inventory: 'trứng' }); u = await used();
  check('gợi ý mua sắm thành công → trừ 1', s1.success && u === 1, `used=${u}`);
  const s2 = await call('POST', '/ai-plans/suggest-dishes', { ingredients: 'trứng' }); u = await used();
  check('gợi ý món thành công → trừ 1', s2.success && u === 2, `used=${u}`);
  const s3 = await call('POST', '/ai-coach/chat', { message: 'chào' }); u = await used();
  check('chat thành công → trừ 1 (ghi xuống DB thật)', s3.success && u === 3, `used=${u}`);
  const s4 = await call('POST', '/ai-plans/log-food-natural', { text: '1 bát phở bò', meal_time: 'BREAKFAST' }); u = await used();
  const e2 = await call('GET', '/daily-nutrition/entries'); const n2 = (e2.days || []).reduce((s, d) => s + d.entries.length, 0);
  check('ghi bữa bằng chữ thành công → lưu 1 bữa + trừ 1', s4.success && u === 4 && n2 === 1, `used=${u}, ${n2} bữa`);
  const par = await Promise.all(Array.from({ length: 5 }, () => call('POST', '/ai-plans/suggest-shopping', { inventory: 'trứng' })));
  u = await used();
  check('5 lần gọi song song thành công → trừ đủ 5 (không mất lần trừ)', par.every(p => p.success) && u === 9, `used=${u}`);
  const txt = out.join('\n') + `\n\n${out.filter(r => r.startsWith('OK')).length}/${out.length} đạt\n`;
  fs.writeFileSync(path.join(__dirname, 'sau', 'ket-qua-ai-gia-lap.txt'), txt); console.log(txt);
})().catch(e => { console.error(e); process.exit(1); });
