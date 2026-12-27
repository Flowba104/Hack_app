export interface ZipFile {
  name: string;
  data: Uint8Array<ArrayBuffer>;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

export function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Little-endian fields, given as [byte width, value]. */
function record(...fields: [2 | 4, number][]) {
  const bytes = new Uint8Array(fields.reduce((sum, [width]) => sum + width, 0));
  const view = new DataView(bytes.buffer);
  let at = 0;
  for (const [width, value] of fields) {
    if (width === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += width;
  }
  return bytes;
}

/** A ZIP without compression and without zip64. */
export function makeZip(files: ZipFile[], now = new Date()) {
  if (files.length > 0xffff) throw new Error('파일이 65,535개를 넘어 ZIP으로 만들 수 없습니다.');
  const encoder = new TextEncoder();
  const entries = files.map((file) => ({ name: encoder.encode(file.name), data: file.data }));
  // 30 + 46 header bytes and the name twice per file, then the 22-byte end record.
  const total = entries.reduce((sum, { name, data }) => sum + 76 + 2 * name.length + data.length, 22);
  if (total >= 0xffffffff) throw new Error('4GB를 넘어 ZIP으로 만들 수 없습니다.');

  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  let directorySize = 0;
  for (const { name, data } of entries) {
    // Shared by both headers: version 2.0, UTF-8 names (bit 11), stored, time, CRC, sizes.
    const common: [2 | 4, number][] = [
      [2, 20], [2, 0x0800], [2, 0], [2, time], [2, date],
      [4, crc32(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0],
    ];
    const local = record([4, 0x04034b50], ...common);
    const central = record([4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]);
    parts.push(local, name, data);
    directory.push(central, name);
    offset += local.length + name.length + data.length;
    directorySize += central.length + name.length;
  }
  const end = record(
    [4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length],
    [4, directorySize], [4, offset], [2, 0],
  );
  return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}
