const fs = require('fs');
const path = require('path');

const testDir = path.resolve(__dirname, 'data/test');
const files = fs.readdirSync(testDir).filter(f => f.endsWith('.hwpx'));
const targetFile = files[0];
const filePath = path.resolve(testDir, targetFile);
const fileBuf = fs.readFileSync(filePath);
console.log('파일:', targetFile, '크기:', fileBuf.length);

const boundary = '----TestBoundary' + Date.now();

const parts = [
  Buffer.from('--' + boundary + '\r\n', 'utf8'),
  Buffer.from('Content-Disposition: form-data; name="file"; filename="' + targetFile.replace(/"/g, '') + '"\r\n', 'utf8'),
  Buffer.from('Content-Type: application/octet-stream\r\n\r\n', 'utf8'),
  fileBuf,
  Buffer.from('\r\n--' + boundary + '--\r\n', 'utf8')
];
const formDataBuf = Buffer.concat(parts);
console.log('formData 크기:', formDataBuf.length);

fetch('http://localhost:3000/api/hwpx/convert', {
  method: 'POST',
  body: formDataBuf,
  headers: {
    'Content-Type': 'multipart/form-data; boundary=' + boundary
  }
}).then(async resp => {
  console.log('HTTP 상태:', resp.status);
  const buf = await resp.arrayBuffer();
  console.log('응답 크기:', buf.byteLength, 'bytes');
  if (buf.byteLength > 0) {
    const text = new TextDecoder().decode(buf.slice(0, Math.min(500, buf.byteLength)));
    console.log('응답:', text);
  }
  return resp.status;
}).catch(e => {
  console.error('에러:', e.message);
  return 0;
});
