/* eekBeek — password-protected .xlsx (Office "Agile" encryption: AES-256-CBC, SHA-512, 100,000 spins),
   the same format Excel uses for File → Protect Workbook → Encrypt with Password.
   Also contains a small OLE/CFB container writer+reader and a ZIP reader for restoring backups.
   Uses only the browser's built-in Web Crypto API. */
(function (root) {
  'use strict';
  const subtle = (root.crypto || globalThis.crypto).subtle;
  const te = new TextEncoder();
  const ENDOFCHAIN = 0xFFFFFFFE, FREESECT = 0xFFFFFFFF, FATSECT = 0xFFFFFFFD, NOSTREAM = 0xFFFFFFFF;

  const concat = (...arrs) => { const n = arrs.reduce((s, a) => s + a.length, 0); const o = new Uint8Array(n); let p = 0; for (const a of arrs) { o.set(a, p); p += a.length; } return o; };
  const u32le = n => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n >>> 0, true); return b; };
  const rnd = n => (root.crypto || globalThis.crypto).getRandomValues(new Uint8Array(n));
  const sha512 = async d => new Uint8Array(await subtle.digest('SHA-512', d));
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const utf16 = s => { const o = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); o[i * 2] = c & 255; o[i * 2 + 1] = c >> 8; } return o; };
  const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const BK = {
    vhi: new Uint8Array([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79]),
    vhv: new Uint8Array([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e]),
    kv:  new Uint8Array([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6]),
    hk:  new Uint8Array([0x5f, 0xb2, 0xad, 0x01, 0x0c, 0xb9, 0xe1, 0xf6]),
    hv:  new Uint8Array([0xa0, 0x67, 0x7f, 0x02, 0xb2, 0x2c, 0x84, 0x33]),
  };

  // AES-CBC with no padding (WebCrypto always pads, so trim / fake the pad block)
  async function aesEnc(key, iv, data) {
    const k = await subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt']);
    return new Uint8Array(await subtle.encrypt({name: 'AES-CBC', iv}, k, data)).slice(0, data.length);
  }
  async function aesDec(key, iv, data) {
    const k = await subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt', 'decrypt']);
    const last = data.slice(data.length - 16), pad = new Uint8Array(16).fill(16);
    const extra = new Uint8Array(await subtle.encrypt({name: 'AES-CBC', iv: last}, k, pad)).slice(0, 16);
    return new Uint8Array(await subtle.decrypt({name: 'AES-CBC', iv}, k, concat(data, extra)));
  }
  const pad16 = d => d.length % 16 ? concat(d, new Uint8Array(16 - d.length % 16)) : d;

  async function iterHash(password, salt, spin) {
    let h = await sha512(concat(salt, utf16(password)));
    const buf = new Uint8Array(68), dv = new DataView(buf.buffer);
    for (let i = 0; i < spin; i++) { dv.setUint32(0, i, true); buf.set(h, 4); h = await sha512(buf); }
    return h;
  }
  const keyFor = async (h, bk, n) => (await sha512(concat(h, bk))).slice(0, n);
  const ivFor = async (salt, blockKey) => (await sha512(concat(salt, blockKey))).slice(0, 16);

  async function encrypt(zip, password, spin = 100000) {
    const pwSalt = rnd(16), kdSalt = rnd(16), secret = rnd(32), vhi = rnd(16);
    const H = await iterHash(password, pwSalt, spin);
    const encVHI = await aesEnc(await keyFor(H, BK.vhi, 32), pwSalt, vhi);
    const encVHV = await aesEnc(await keyFor(H, BK.vhv, 32), pwSalt, await sha512(vhi));
    const encKV = await aesEnc(await keyFor(H, BK.kv, 32), pwSalt, secret);
    const segs = [];
    for (let i = 0, off = 0; off < zip.length; i++, off += 4096)
      segs.push(await aesEnc(secret, await ivFor(kdSalt, u32le(i)), pad16(zip.subarray(off, off + 4096))));
    const size = new Uint8Array(8); new DataView(size.buffer).setUint32(0, zip.length, true);
    const pkg = concat(size, ...segs);
    const hmacKey = rnd(64);
    const encHK = await aesEnc(secret, await ivFor(kdSalt, BK.hk), hmacKey);
    const hk = await subtle.importKey('raw', hmacKey, {name: 'HMAC', hash: 'SHA-512'}, false, ['sign']);
    const hmac = new Uint8Array(await subtle.sign('HMAC', hk, pkg));
    const encHV = await aesEnc(secret, await ivFor(kdSalt, BK.hv), hmac);
    const common = 'blockSize="16" keyBits="256" hashSize="64" cipherAlgorithm="AES" cipherChaining="ChainingModeCBC" hashAlgorithm="SHA512"';
    const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<encryption xmlns="http://schemas.microsoft.com/office/2006/encryption" xmlns:p="http://schemas.microsoft.com/office/2006/keyEncryptor/password" xmlns:c="http://schemas.microsoft.com/office/2006/keyEncryptor/certificate">'
      + `<keyData saltSize="16" ${common} saltValue="${b64(kdSalt)}"/>`
      + `<dataIntegrity encryptedHmacKey="${b64(encHK)}" encryptedHmacValue="${b64(encHV)}"/>`
      + '<keyEncryptors><keyEncryptor uri="http://schemas.microsoft.com/office/2006/keyEncryptor/password">'
      + `<p:encryptedKey spinCount="${spin}" saltSize="16" ${common} saltValue="${b64(pwSalt)}" encryptedVerifierHashInput="${b64(encVHI)}" encryptedVerifierHashValue="${b64(encVHV)}" encryptedKeyValue="${b64(encKV)}"/>`
      + '</keyEncryptor></keyEncryptors></encryption>';
    const info = concat(new Uint8Array([4, 0, 4, 0, 0x40, 0, 0, 0]), te.encode(xml));
    return cfbWrite([{name: 'EncryptionInfo', data: info}, {name: 'EncryptedPackage', data: pkg}]);
  }

  const attrs = s => { const o = {}; s.replace(/([\w:]+)="([^"]*)"/g, (m, k, v) => { o[k] = v; }); return o; };
  async function decrypt(file, password) {
    const cfb = cfbRead(file);
    const info = cfb.get('EncryptionInfo'), pkg = cfb.get('EncryptedPackage');
    if (!info || !pkg) throw new Error('Not a password-protected Office file');
    const iv = new DataView(info.buffer, info.byteOffset);
    if (!(iv.getUint16(0, true) === 4 && iv.getUint16(2, true) === 4)) throw new Error('Unsupported encryption type');
    const xml = new TextDecoder().decode(info.subarray(8));
    const kd = attrs((xml.match(/<keyData\b([^>]*)>/) || [])[1] || '');
    const ek = attrs((xml.match(/<(?:\w+:)?encryptedKey\b([^>]*)>/) || [])[1] || '');
    if (ek.hashAlgorithm !== 'SHA512' || ek.cipherAlgorithm !== 'AES') throw new Error('Unsupported encryption settings');
    const salt = unb64(ek.saltValue), nKey = (+ek.keyBits || 256) / 8;
    const H = await iterHash(password, salt, +ek.spinCount);
    const vhi = await aesDec(await keyFor(H, BK.vhi, nKey), salt, unb64(ek.encryptedVerifierHashInput));
    const vhv = await aesDec(await keyFor(H, BK.vhv, nKey), salt, unb64(ek.encryptedVerifierHashValue));
    const calc = await sha512(vhi.slice(0, +ek.saltSize || 16));
    if (!eq(calc, vhv.slice(0, 64))) throw new Error('Wrong password');
    const secret = (await aesDec(await keyFor(H, BK.kv, nKey), salt, unb64(ek.encryptedKeyValue))).slice(0, nKey);
    const kdSalt = unb64(kd.saltValue), dv = new DataView(pkg.buffer, pkg.byteOffset);
    const size = dv.getUint32(0, true) + dv.getUint32(4, true) * 2 ** 32;
    const out = [];
    for (let i = 0, off = 8; off < pkg.length; i++, off += 4096)
      out.push(await aesDec(secret, await ivFor(kdSalt, u32le(i)), pkg.subarray(off, Math.min(off + 4096, pkg.length))));
    return concat(...out).slice(0, size);
  }

  /* ---------- OLE Compound File (version 3, 512-byte sectors) ---------- */
  function cfbWrite(streams) {
    const SS = 512, MSS = 64, CUT = 4096;
    streams = streams.map(s => Object.assign({}, s));
    const mini = streams.filter(s => s.data.length < CUT), big = streams.filter(s => s.data.length >= CUT);
    const miniFat = [], chunks = []; let ms = 0;
    for (const s of mini) {
      const n = Math.max(1, Math.ceil(s.data.length / MSS)); s.start = ms;
      for (let i = 0; i < n; i++) miniFat.push(i < n - 1 ? ms + i + 1 : ENDOFCHAIN);
      const b = new Uint8Array(n * MSS); b.set(s.data); chunks.push(b); ms += n;
    }
    const miniStream = concat(...chunks);
    const nDir = Math.ceil((1 + streams.length) / 4), nMiniFat = Math.ceil(miniFat.length * 4 / SS), nMini = Math.ceil(miniStream.length / SS);
    const bigN = big.map(s => Math.ceil(s.data.length / SS));
    const content = nDir + nMiniFat + nMini + bigN.reduce((a, b) => a + b, 0);
    let nFat = 1; while (nFat * (SS / 4) < content + nFat) nFat++;
    if (nFat > 109) throw new Error('Backup too large');
    const fat = new Uint32Array(nFat * SS / 4).fill(FREESECT);
    let sec = 0; for (let i = 0; i < nFat; i++) fat[sec++] = FATSECT;
    const chain = n => { if (!n) return ENDOFCHAIN; const st = sec; for (let i = 0; i < n; i++) { fat[sec] = i < n - 1 ? sec + 1 : ENDOFCHAIN; sec++; } return st; };
    const dirStart = chain(nDir), miniFatStart = chain(nMiniFat), miniStart = chain(nMini);
    big.forEach((s, i) => { s.start = chain(bigN[i]); });
    const out = new Uint8Array(SS * (1 + sec)), dv = new DataView(out.buffer), off = s => SS * (1 + s);
    out.set([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1], 0);
    dv.setUint16(24, 0x3E, true); dv.setUint16(26, 3, true); dv.setUint16(28, 0xFFFE, true); dv.setUint16(30, 9, true); dv.setUint16(32, 6, true);
    dv.setUint32(44, nFat, true); dv.setUint32(48, dirStart, true); dv.setUint32(56, CUT, true);
    dv.setUint32(60, nMiniFat ? miniFatStart : ENDOFCHAIN, true); dv.setUint32(64, nMiniFat, true); dv.setUint32(68, ENDOFCHAIN, true);
    for (let i = 0; i < 109; i++) dv.setUint32(76 + i * 4, i < nFat ? i : FREESECT, true);
    fat.forEach((v, i) => dv.setUint32(off(0) + i * 4, v, true));
    for (let i = 0; i < nMiniFat * SS / 4; i++) dv.setUint32(off(miniFatStart) + i * 4, i < miniFat.length ? miniFat[i] : FREESECT, true);
    if (nMini) out.set(miniStream, off(miniStart));
    big.forEach(s => out.set(s.data, off(s.start)));
    // directory: balanced red-black tree of the root's children (sorted by name length, then upper-case name)
    const sorted = streams.slice().sort((a, b) => a.name.length - b.name.length || (a.name.toUpperCase() < b.name.toUpperCase() ? -1 : 1));
    const ents = [{name: 'Root Entry', type: 5, start: nMini ? miniStart : ENDOFCHAIN, size: miniStream.length, left: NOSTREAM, right: NOSTREAM, child: NOSTREAM, color: 1}];
    sorted.forEach(s => ents.push({name: s.name, type: 2, start: s.start, size: s.data.length, left: NOSTREAM, right: NOSTREAM, child: NOSTREAM, color: 1}));
    const perfect = (n => (n & (n + 1)) === 0)(sorted.length), maxDepth = Math.floor(Math.log2(sorted.length));
    const build = (lo, hi, depth) => {
      if (lo > hi) return NOSTREAM; const mid = (lo + hi) >> 1, e = ents[mid + 1];
      e.left = build(lo, mid - 1, depth + 1); e.right = build(mid + 1, hi, depth + 1);
      e.color = (!perfect && depth === maxDepth) ? 0 : 1; return mid + 1;
    };
    ents[0].child = build(0, sorted.length - 1, 0);
    for (let i = 0; i < nDir * 4; i++) {
      const o = off(dirStart) + i * 128, e = ents[i];
      if (!e) { dv.setUint32(o + 68, NOSTREAM, true); dv.setUint32(o + 72, NOSTREAM, true); dv.setUint32(o + 76, NOSTREAM, true); continue; }
      out.set(utf16(e.name), o); dv.setUint16(o + 64, (e.name.length + 1) * 2, true);
      out[o + 66] = e.type; out[o + 67] = e.color;
      dv.setUint32(o + 68, e.left, true); dv.setUint32(o + 72, e.right, true); dv.setUint32(o + 76, e.child, true);
      dv.setUint32(o + 116, e.start, true); dv.setUint32(o + 120, e.size, true);
    }
    return out;
  }
  function cfbRead(buf) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    if (!eq(u.subarray(0, 8), [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1])) throw new Error('Not an Office container');
    const SS = 1 << dv.getUint16(30, true), MSS = 1 << dv.getUint16(32, true), nFat = dv.getUint32(44, true);
    const dirStart = dv.getUint32(48, true), cut = dv.getUint32(56, true), mfStart = dv.getUint32(60, true);
    let difat = dv.getUint32(68, true);
    const off = s => SS * (s + 1);
    const fatSecs = []; for (let i = 0; i < Math.min(nFat, 109); i++) fatSecs.push(dv.getUint32(76 + i * 4, true));
    while (fatSecs.length < nFat && difat < ENDOFCHAIN - 1) {
      for (let i = 0; i < SS / 4 - 1 && fatSecs.length < nFat; i++) fatSecs.push(dv.getUint32(off(difat) + i * 4, true));
      difat = dv.getUint32(off(difat) + SS - 4, true);
    }
    const fat = []; for (const s of fatSecs) for (let i = 0; i < SS / 4; i++) fat.push(dv.getUint32(off(s) + i * 4, true));
    const chain = st => { const parts = []; let s = st, g = 0; while (s < 0xFFFFFFFA && g++ < 1e6) { parts.push(u.subarray(off(s), off(s) + SS)); s = fat[s]; } return concat(...parts); };
    const dir = chain(dirStart), ddv = new DataView(dir.buffer, dir.byteOffset), ents = [];
    for (let o = 0; o + 128 <= dir.length; o += 128) {
      const nl = ddv.getUint16(o + 64, true); let name = '';
      for (let i = 0; i < Math.max(0, nl / 2 - 1); i++) name += String.fromCharCode(ddv.getUint16(o + i * 2, true));
      ents.push({name, type: dir[o + 66], start: ddv.getUint32(o + 116, true), size: ddv.getUint32(o + 120, true)});
    }
    const rootE = ents[0], miniStream = rootE && rootE.size ? chain(rootE.start) : new Uint8Array(0);
    const mf = mfStart < 0xFFFFFFFA ? chain(mfStart) : new Uint8Array(0), mdv = new DataView(mf.buffer, mf.byteOffset, mf.byteLength);
    return {
      names: ents.filter(e => e.type === 2).map(e => e.name),
      get(name) {
        const e = ents.find(x => x.type === 2 && x.name === name); if (!e) return null;
        if (e.size >= cut) return chain(e.start).slice(0, e.size);
        const parts = []; let s = e.start, g = 0;
        while (s < 0xFFFFFFFA && g++ < 1e6) { parts.push(miniStream.subarray(s * MSS, s * MSS + MSS)); s = mdv.getUint32(s * 4, true); }
        return concat(...parts).slice(0, e.size);
      },
    };
  }

  /* ---------- ZIP reader (stored or deflated entries) ---------- */
  async function unzip(buf) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Not a ZIP/XLSX file');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
    const td = new TextDecoder();
    for (let i = 0; i < n; i++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = td.decode(u.subarray(p + 46, p + 46 + nl));
      const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u.subarray(ds, ds + csize);
      files[name] = {method, raw};
      p += 46 + nl + xl + cl;
    }
    return {
      names: Object.keys(files),
      async text(name) {
        const f = files[name]; if (!f) return null;
        if (f.method === 0) return td.decode(f.raw);
        if (f.method === 8) { const ds = new DecompressionStream('deflate-raw'); const r = new Response(new Blob([f.raw]).stream().pipeThrough(ds)); return td.decode(new Uint8Array(await r.arrayBuffer())); }
        throw new Error('Unsupported compression');
      },
    };
  }

  const api = {encrypt, decrypt, cfbWrite, cfbRead, unzip, b64, unb64, isCFB: u => u.length > 8 && u[0] === 0xD0 && u[1] === 0xCF && u[2] === 0x11 && u[3] === 0xE0};
  root.OfficeCrypto = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
