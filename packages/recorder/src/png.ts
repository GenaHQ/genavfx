import { zlibSync } from "fflate";

const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
	let crc = byte;
	for (let bit = 0; bit < 8; bit++)
		crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
	return crc;
});

function chunk(type: string, payload: Uint8Array) {
	const bytes = new Uint8Array(12 + payload.length);
	const view = new DataView(bytes.buffer);
	view.setUint32(0, payload.length);
	bytes.set(new TextEncoder().encode(type), 4);
	bytes.set(payload, 8);
	let crc = 0xffffffff;
	for (let i = 4; i < bytes.length - 4; i++)
		crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
	view.setUint32(bytes.length - 4, ~crc);
	return bytes;
}

// Canvas 2D rounds low-alpha RGB during premultiplication. Write RGBA8
// scanlines directly to preserve the selected alpha convention byte for byte.
/**
 * Build an 8-bit RGBA PNG Blob.
 * @param scanlines Rows from top to bottom, each a zero filter byte followed by `width * 4` color bytes.
 */
export function encodePng(
	width: number,
	height: number,
	scanlines: Uint8Array,
) {
	const header = new Uint8Array(13);
	const view = new DataView(header.buffer);
	view.setUint32(0, width);
	view.setUint32(4, height);
	header.set([8, 6], 8);
	return new Blob(
		[
			new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
			chunk("IHDR", header),
			chunk("IDAT", zlibSync(scanlines)),
			chunk("IEND", new Uint8Array(0)),
		],
		{ type: "image/png" },
	);
}
