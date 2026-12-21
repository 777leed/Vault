"""Start Vault on a fixed loopback origin with the Python standard library."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser
import os

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js':'text/javascript',
                      '.webmanifest':'application/manifest+json', '.ttf':'font/ttf'}
    def end_headers(self):
        self.send_header('Cache-Control','no-cache')
        self.send_header('X-Content-Type-Options','nosniff')
        super().end_headers()
    def list_directory(self, path):
        self.send_error(404)

if __name__ == '__main__':
    os.chdir(Path(__file__).resolve().parent / 'dist')
    address = ('127.0.0.1', 48731)
    url = 'http://127.0.0.1:48731/'
    try:
        server = ThreadingHTTPServer(address, Handler)
    except OSError as error:
        sys.exit(f'Could not start Vault. Close any previous Vault launcher and retry. {error}')
    with server:
        print(f'Vault is running at {url}\nPress Ctrl+C to stop.', flush=True)
        if '--no-browser' not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
