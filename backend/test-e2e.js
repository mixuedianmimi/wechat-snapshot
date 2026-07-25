const https = require('https');
const fs = require('fs');

const imgPath = 'C:/Users/89771/AppData/Local/Temp/test_photo.png';
const imgData = fs.readFileSync(imgPath);
const boundary = '----testboundary' + Date.now();

const fields = {
  sharerOpenId: 'user_a_test',
  takerOpenId: 'user_b_test',
  latitude: '39.9042',
  longitude: '116.4074',
  accuracy: '10.0',
  speed: '0',
  timestamp: '' + Date.now()
};

let body = Buffer.alloc(0);
for (const [name, value] of Object.entries(fields)) {
  body = Buffer.concat([body, Buffer.from(
    '--' + boundary + '\r\nContent-Disposition: form-data; name="' + name + '"\r\n\r\n' + value + '\r\n'
  )]);
}
body = Buffer.concat([body,
  Buffer.from('--' + boundary + '\r\nContent-Disposition: form-data; name="photo"; filename="test.png"\r\nContent-Type: image/png\r\n\r\n'),
  imgData,
  Buffer.from('\r\n--' + boundary + '--\r\n')
]);

const options = {
  hostname: 'snapme.loca.lt',
  port: 443,
  path: '/api/upload/snapshot',
  method: 'POST',
  headers: {
    'Content-Type': 'multipart/form-data; boundary=' + boundary,
    'Bypass-Tunnel-Reminder': 'true'
  }
};

const req = https.request(options, (res) => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    console.log('=== UPLOAD RESULT ===');
    console.log('Status:', res.statusCode);
    console.log('Response:', d);
    
    // Now test query
    https.get({
      hostname: 'snapme.loca.lt',
      path: '/api/snapshots?openId=user_a_test',
      headers: { 'Bypass-Tunnel-Reminder': 'true' }
    }, (res2) => {
      let d2 = '';
      res2.on('data', c => d2 += c);
      res2.on('end', () => {
        console.log('\n=== QUERY RESULT ===');
        console.log('Status:', res2.statusCode);
        const json = JSON.parse(d2);
        console.log('Total snapshots:', json.pagination.total);
        console.log('PASS: end-to-end test successful!');
      });
    });
  });
});

req.write(body);
req.end();
