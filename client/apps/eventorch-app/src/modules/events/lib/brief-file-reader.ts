const DOCX_DOCUMENT_PATH = "word/document.xml";
const ZIP_LOCAL_FILE_HEADER = 0x04034b50;
const ZIP_CENTRAL_DIRECTORY_HEADER = 0x02014b50;
const ZIP_END_OF_CENTRAL_DIRECTORY = 0x06054b50;

export interface BriefFileContent {
  readonly name: string;
  readonly content: string;
}

export async function readBriefFile(file: File): Promise<BriefFileContent> {
  if (file.name.toLowerCase().endsWith(".docx")) {
    return { name: file.name, content: await readDocxText(file) };
  }

  return { name: file.name, content: await file.text() };
}

async function readDocxText(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const entry = findZipEntry(bytes, DOCX_DOCUMENT_PATH);
  if (!entry) {
    throw new Error("This DOCX file does not contain a readable document body.");
  }

  const xmlBytes = await entryBytes(bytes, entry);
  const xml = new TextDecoder().decode(xmlBytes);
  return wordXmlToText(xml);
}

function findZipEntry(bytes: Uint8Array, path: string): ZipEntry | null {
  const directoryOffset = centralDirectoryOffset(bytes);
  if (directoryOffset == null) {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = directoryOffset;
  while (offset + 46 <= bytes.length && view.getUint32(offset, true) === ZIP_CENTRAL_DIRECTORY_HEADER) {
    const compressionMethod = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const fileNameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);
    const nameStart = offset + 46;
    const name = new TextDecoder().decode(bytes.subarray(nameStart, nameStart + fileNameLength));

    if (name === path) {
      return { compressedSize, compressionMethod, localHeaderOffset, uncompressedSize };
    }

    offset = nameStart + fileNameLength + extraLength + commentLength;
  }

  return null;
}

function centralDirectoryOffset(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.length - 65_557);
  for (let offset = bytes.length - 22; offset >= minOffset; offset--) {
    if (view.getUint32(offset, true) === ZIP_END_OF_CENTRAL_DIRECTORY) {
      return view.getUint32(offset + 16, true);
    }
  }
  return null;
}

async function entryBytes(bytes: Uint8Array, entry: ZipEntry) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(entry.localHeaderOffset, true) !== ZIP_LOCAL_FILE_HEADER) {
    throw new Error("The DOCX file structure is not readable.");
  }

  const fileNameLength = view.getUint16(entry.localHeaderOffset + 26, true);
  const extraLength = view.getUint16(entry.localHeaderOffset + 28, true);
  const dataStart = entry.localHeaderOffset + 30 + fileNameLength + extraLength;
  const compressed = bytes.subarray(dataStart, dataStart + entry.compressedSize);

  if (entry.compressionMethod === 0) {
    return compressed;
  }
  if (entry.compressionMethod !== 8) {
    throw new Error("This DOCX compression method is not supported.");
  }

  const stream = new Blob([arrayBufferFrom(compressed)]).stream().pipeThrough(
    new DecompressionStream("deflate-raw" as CompressionFormat),
  );
  const decompressed = new Uint8Array(await new Response(stream).arrayBuffer());
  if (entry.uncompressedSize > 0 && decompressed.length !== entry.uncompressedSize) {
    throw new Error("The DOCX document body could not be fully extracted.");
  }
  return decompressed;
}

function arrayBufferFrom(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function wordXmlToText(xml: string) {
  return xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

interface ZipEntry {
  readonly compressedSize: number;
  readonly compressionMethod: number;
  readonly localHeaderOffset: number;
  readonly uncompressedSize: number;
}
