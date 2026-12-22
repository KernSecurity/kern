// Keccak-256 (Ethereum variant, pad 0x01) — Keccak-f[1600], rate 1088
const RC = [0x0000000000000001n,0x0000000000008082n,0x800000000000808an,0x8000000080008000n,0x000000000000808bn,0x0000000080000001n,0x8000000080008081n,0x8000000000008009n,0x000000000000008an,0x0000000000000088n,0x0000000080008009n,0x000000008000000an,0x000000008000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,0x8000000000008002n,0x8000000000000080n,0x000000000000800an,0x800000008000000an,0x8000000080008081n,0x8000000000008080n,0x0000000080000001n,0x8000000080008008n];
const RHO = [[0,36,3,41,18],[1,44,10,45,2],[62,6,43,15,61],[28,55,25,21,56],[27,20,39,8,14]];
const MASK = (1n << 64n) - 1n;
function rotl(x, n) { if (n === 0) return x; const b = BigInt(n); return ((x << b) | (x >> (64n - b))) & MASK; }
function keccakF(s) {
  for (let round = 0; round < 24; round++) {
    const C = [], D = [];
    for (let x = 0; x < 5; x++) C[x] = s[x] ^ s[x+5] ^ s[x+10] ^ s[x+15] ^ s[x+20];
    for (let x = 0; x < 5; x++) D[x] = C[(x+4)%5] ^ rotl(C[(x+1)%5], 1);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) s[x+5*y] ^= D[x];
    const B = new Array(25);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5*((2*x + 3*y) % 5)] = rotl(s[x+5*y], RHO[x][y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) s[x+5*y] = B[x+5*y] ^ ((~B[(x+1)%5 + 5*y]) & B[(x+2)%5 + 5*y]);
    s[0] ^= RC[round];
  }
}
function keccak256(data) {
  const rate = 136; // bytes
  const s = new Array(25).fill(0n);
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
  const padded = Buffer.alloc(Math.ceil((buf.length + 1) / rate) * rate);
  buf.copy(padded); padded[buf.length] = 0x01; padded[padded.length - 1] |= 0x80;
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) s[i] ^= padded.readBigUInt64LE(off + i * 8);
    keccakF(s);
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i++) out.writeBigUInt64LE(s[i], i * 8);
  return out.toString('hex');
}
if (require.main === module) {
  console.log('empty   :', keccak256(''));
  console.log('expect  : c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  console.log('Transfer:', '0x' + keccak256('Transfer(address,address,uint256)'));
  console.log('expect  : 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef');
  console.log('Approval:', '0x' + keccak256('Approval(address,address,uint256)'));
  console.log('expect  : 0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925');
  console.log('P2Apprvl:', '0x' + keccak256('Approval(address,address,address,uint160,uint48)'));
  console.log('P2 allow selector:', '0x' + keccak256('allowance(address,address,address)').slice(0, 8));
  console.log('ERC20 allowance selector:', '0x' + keccak256('allowance(address,address)').slice(0, 8), '(expect 0xdd62ed3e)');
  console.log('symbol selector:', '0x' + keccak256('symbol()').slice(0, 8), '(expect 0x95d89b41)');
}
module.exports = { keccak256 };
