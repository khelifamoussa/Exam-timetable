"""Serve the branch locally with a synthetic availability response for the anonymous page audit."""
import http.server, json, re, time
from pathlib import Path
class Audit(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path.split('?')[0] not in ['/portal.js','/index.html','/']:
   return super().do_GET()
  path='portal.js' if self.path.startswith('/portal.js') else 'index.html'
  s=Path(path).read_text()
  s=re.sub(r'const service=.*',"const service='',publishKey=''",s)
  s=re.sub('<link rel="preconnect"[^>]*>','',s)
  self.send_response(200)
  self.send_header('Content-Type',('text/javascript' if path=='portal.js' else 'text/html')+'; charset=utf-8')
  self.end_headers()
  self.wfile.write(s.encode())
 def do_POST(self):
  if self.path!='/functions/v1/ee-january-27':return self.send_error(404)
  self.rfile.read(int(self.headers.get('Content-Length',0)))
  self.send_response(200)
  self.send_header('Content-Type','application/json')
  self.end_headers()
  self.wfile.write(json.dumps(dict(now=int(time.time()*1000),result=dict(rev=1,status='published',schedulePublished=True,approved=False,next=None))).encode())
http.server.ThreadingHTTPServer(('127.0.0.1',8766),Audit).serve_forever()
