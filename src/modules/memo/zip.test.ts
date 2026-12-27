import { describe, expect, it } from 'vitest';
import { crc32, makeZip } from './zip';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('zip', () => {
  it('computes the known CRC-32', () => {
    expect(crc32(bytes('123456789')).toString(16)).toBe('cbf43926');
  });

  it('flags UTF-8 names and records the entry count and size', async () => {
    const data = new Uint8Array(await makeZip([{ name: '폴더/메모.md', data: bytes('본문') }]).arrayBuffer());
    const view = new DataView(data.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint16(6, true)).toBe(0x0800);
    expect(view.getUint16(data.length - 12, true)).toBe(1);
    expect(data.length).toBe(22 + 76 + 2 * bytes('폴더/메모.md').length + bytes('본문').length);
  });

  it('refuses to write what needs zip64', () => {
    const empty = { name: 'a', data: new Uint8Array() };
    expect(() => makeZip(Array(65_536).fill(empty))).toThrow('65,535');
    expect(() => makeZip([{ name: 'a', data: { length: 2 ** 32 } as Uint8Array<ArrayBuffer> }])).toThrow('4GB');
  });
});
