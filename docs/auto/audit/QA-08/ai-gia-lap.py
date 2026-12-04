# AI giả lập cho kiểm tra QA-08 (chỉ chạy local, cổng 8001). MODE=ok: trả kết quả thật; MODE=llm-loi: giống ai-service khi LLM lỗi
# (danh sách rỗng, chat fallback=true, log-food-natural không có total).
import json, os, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
MODE = {'v': sys.argv[1] if len(sys.argv) > 1 else 'ok'}
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        n = int(self.headers.get('Content-Length') or 0); self.rfile.read(n)
        if self.path == '/_mode':
            MODE['v'] = 'llm-loi' if MODE['v'] == 'ok' else 'ok'; body = {'mode': MODE['v']}
        elif MODE['v'] == 'ok':
            body = {'/suggest-shopping': {'success': True, 'items': [{'name': 'Rau cải ngọt', 'reason': 'Thêm chất xơ'}]},
                    '/suggest-dishes': {'success': True, 'dishes': [{'name': 'Trứng chiên cà chua', 'ingredients': ['trứng'], 'est_calories': 250, 'how_to': 'Chiên'}]},
                    '/chat': {'success': True, 'response': 'Chào bạn!', 'fallback': False},
                    '/log-food-natural': {'total': {'calories': 450, 'protein_g': 25, 'carb_g': 55, 'fat_g': 12}, 'items': [{'name': 'Phở bò'}]}}.get(self.path, {})
        else:
            body = {'/suggest-shopping': {'success': True, 'items': []}, '/suggest-dishes': {'success': True, 'dishes': []},
                    '/chat': {'success': True, 'response': 'Xin lỗi…', 'fallback': True},
                    '/log-food-natural': {'meal_time': 'BREAKFAST', 'source_text': 'abc'}}.get(self.path, {})
        raw = json.dumps(body).encode(); self.send_response(200)
        self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(raw))); self.end_headers(); self.wfile.write(raw)
HTTPServer(('127.0.0.1', 8001), H).serve_forever()
