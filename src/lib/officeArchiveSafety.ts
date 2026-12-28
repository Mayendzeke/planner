export type OfficePreviewKind = "word" | "powerpoint" | "workbook";
export type OfficePreviewInspection = { ok: true } | { ok: false; message: string };

export const MAX_OFFICE_PREVIEW_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_OFFICE_ARCHIVE_UNPACKED_BYTES = 48 * 1024 * 1024;
const MAX_OFFICE_ARCHIVE_ENTRY_BYTES = 20 * 1024 * 1024;
const MAX_OFFICE_ARCHIVE_ENTRIES = 2_000;
const MAX_OFFICE_CENTRAL_DIRECTORY_BYTES = 4 * 1024 * 1024;
const ZIP_EOCD_SIGNATURE = 0x06054b50;
const ZIP_CENTRAL_SIGNATURE = 0x02014b50;
const OLE_COMPOUND_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

function readU16(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

function invalid(message: string): OfficePreviewInspection {
  return { ok: false, message };
}

async function isLegacyPowerPoint(file: Blob): Promise<boolean> {
  if (file.size < OLE_COMPOUND_SIGNATURE.length) return false;
  const header = new Uint8Array(await file.slice(0, OLE_COMPOUND_SIGNATURE.length).arrayBuffer());
  return OLE_COMPOUND_SIGNATURE.every((value, index) => header[index] === value);
}

/**
 * Checks the ZIP central directory before any Office parser expands the archive.
 * Reads only the archive footer and central directory, never inflating file data.
 */
async function inspectZipArchive(file: Blob): Promise<OfficePreviewInspection> {
  if (file.size > MAX_OFFICE_PREVIEW_FILE_BYTES) {
    return invalid("This Office file is larger than the 25 MB in-app preview limit. Download the original file to open it in Word, PowerPoint or Excel.");
  }
  if (file.size < 22) {
    return invalid("This Office file is incomplete or is not a valid ZIP-based Office document. Download the original to check it.");
  }

  try {
    const footerLength = Math.min(file.size, 22 + 0xffff);
    const footerStart = file.size - footerLength;
    const footer = new Uint8Array(await file.slice(footerStart).arrayBuffer());
    let endRecord = -1;

    for (let offset = footer.length - 22; offset >= 0; offset--) {
      if (readU32(footer, offset) !== ZIP_EOCD_SIGNATURE) continue;
      const commentLength = readU16(footer, offset + 20);
      if (offset + 22 + commentLength === footer.length) {
        endRecord = offset;
        break;
      }
    }

    if (endRecord < 0) return invalid("The Office archive is missing its ZIP directory. Download the original file and try opening it in a compatible app.");

    const diskNumber = readU16(footer, endRecord + 4);
    const directoryDisk = readU16(footer, endRecord + 6);
    const entriesOnDisk = readU16(footer, endRecord + 8);
    const entryCount = readU16(footer, endRecord + 10);
    const directorySize = readU32(footer, endRecord + 12);
    const directoryOffset = readU32(footer, endRecord + 16);
    const endRecordAbsolute = footerStart + endRecord;

    if (diskNumber !== 0 || directoryDisk !== 0 || entriesOnDisk !== entryCount) {
      return invalid("Split Office archives are not supported for in-app previews. Download the original and open it in a desktop office app.");
    }
    if (entryCount === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) {
      return invalid("This ZIP64 Office file is too large for a safe browser preview. Download the original to open it in a desktop office app.");
    }
    if (entryCount === 0 || entryCount > MAX_OFFICE_ARCHIVE_ENTRIES) {
      return invalid("This Office file contains too many archive parts for a safe browser preview. Download the original to open it in a desktop office app.");
    }
    if (directorySize > MAX_OFFICE_CENTRAL_DIRECTORY_BYTES
      || directoryOffset + directorySize > endRecordAbsolute
      || directoryOffset + directorySize > file.size) {
      return invalid("The Office file has an invalid or oversized ZIP directory. Download the original and try opening it in a compatible app.");
    }

    const directory = new Uint8Array(await file.slice(directoryOffset, directoryOffset + directorySize).arrayBuffer());
    let cursor = 0;
    let totalUnpackedBytes = 0;
    let totalCompressedBytes = 0;

    for (let index = 0; index < entryCount; index++) {
      if (cursor + 46 > directory.length || readU32(directory, cursor) !== ZIP_CENTRAL_SIGNATURE) {
        return invalid("The Office file contains a damaged ZIP directory. Download the original and try opening it in a compatible app.");
      }

      const flags = readU16(directory, cursor + 8);
      const compressedSize = readU32(directory, cursor + 20);
      const unpackedSize = readU32(directory, cursor + 24);
      const nameLength = readU16(directory, cursor + 28);
      const extraLength = readU16(directory, cursor + 30);
      const commentLength = readU16(directory, cursor + 32);
      const entryLength = 46 + nameLength + extraLength + commentLength;

      if (cursor + entryLength > directory.length) {
        return invalid("The Office file contains a truncated ZIP directory. Download the original and try opening it in a compatible app.");
      }
      if (compressedSize === 0xffffffff || unpackedSize === 0xffffffff) {
        return invalid("This ZIP64 Office file cannot be safely previewed in the browser. Download the original to open it in a desktop office app.");
      }
      if ((flags & 0x0001) !== 0) {
        return invalid("Password-protected Office files cannot be previewed in Study Space. Download the original and open it with its password in a compatible app.");
      }

      const nameBytes = directory.subarray(cursor + 46, cursor + 46 + nameLength);
      const name = new TextDecoder(flags & 0x0800 ? "utf-8" : "windows-1252").decode(nameBytes).replace(/\\/g, "/");
      if (name.startsWith("/") || /^[a-z]:\//i.test(name) || name.split("/").some(part => part === "..")) {
        return invalid("The Office file contains an unsafe archive path and cannot be previewed. Download the original and check its contents.");
      }

      if (unpackedSize > MAX_OFFICE_ARCHIVE_ENTRY_BYTES) {
        return invalid("One part of this Office file is too large for a safe browser preview. Download the original to open it in a desktop office app.");
      }
      if (compressedSize === 0 && unpackedSize > 0) {
        return invalid("This Office file contains an invalid empty compressed part. Download the original and try opening it in a compatible app.");
      }
      if (unpackedSize > Math.max(1024 * 1024, compressedSize * 250)) {
        return invalid("This Office file has an unusually high compression ratio and cannot be safely previewed in the browser. Download the original and check it.");
      }

      totalUnpackedBytes += unpackedSize;
      totalCompressedBytes += compressedSize;
      if (totalUnpackedBytes > MAX_OFFICE_ARCHIVE_UNPACKED_BYTES) {
        return invalid("This Office file expands beyond the 48 MB safe preview limit. Download the original to open it in a desktop office app.");
      }
      if (totalCompressedBytes > file.size) {
        return invalid("The Office file has invalid compressed-size information. Download the original and try opening it in a compatible app.");
      }
      cursor += entryLength;
    }

    if (cursor !== directory.length) {
      return invalid("The Office file has trailing or malformed ZIP directory data. Download the original and try opening it in a compatible app.");
    }

    return { ok: true };
  } catch {
    return invalid("The Office file could not be checked safely. Download the original to open it in a compatible app.");
  }
}

export async function inspectOfficePreviewFile(
  file: Blob,
  kind: OfficePreviewKind,
): Promise<OfficePreviewInspection> {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return invalid("This file is empty. Download the original again and try opening it.");
  }
  if (file.size > MAX_OFFICE_PREVIEW_FILE_BYTES) {
    return invalid("This file is larger than the 25 MB in-app preview limit. Download the original to open it in a compatible app.");
  }

  if (kind === "powerpoint" && await isLegacyPowerPoint(file)) {
    return { ok: true };
  }

  return inspectZipArchive(file);
}
