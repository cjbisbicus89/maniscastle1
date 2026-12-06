const http = require('http');
const data = JSON.stringify({ email: 'cjbisbicus@gmail.com', password: 'manis.1989' });
const options = {
  hostname: '127.0.0.1', port: 3000, path: '/auth/login', method: 'POST',
  headers: { 
    'Content-Type': 'application/json',
    'Content-Length': data.length,
    'Origin': 'http://localhost:3001'
  }
};
const req = http.request(options, (res) => {
  console.log('STATUS:', res.statusCode);
  console.log('HEADERS:', JSON.stringify(res.headers, null, 2));
  res.on('data', (d) => {
    console.log('BODY:', d.toString());
  });
});
req.on('error', (e) => console.error('ERROR:', e.message));
req.write(data);
req.end();
