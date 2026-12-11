// ============================================================
// TrustLink — SHA-256 Cryptographic Utility
//
// Uses ethers.sha256 & base64 decoding for robust, deterministic
// binary file hashing across Android, iOS & Web.
// ============================================================

import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';
import { ethers } from 'ethers';

/**
 * Reads a local file URI (file:// or content://) using React Native's
 * native XMLHttpRequest blob handler.
 *
 * In React Native Android, BlobModule explicitly registers a UriHandler for
 * `!isRemote && responseType == 'blob'` which opens files directly via
 * Android's ContentResolver, completely bypassing ExponentFileSystem's
 * sandbox check that throws "Location ... isn't readable" on Expo Go.
 */
function readUriAsBlob(uri: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      if (xhr.response) {
        resolve(xhr.response as Blob);
      } else {
        reject(new Error(`Empty response for file URI: ${uri}`));
      }
    };
    xhr.onerror = () => {
      reject(new Error(`Failed to load file via XHR: ${uri}`));
    };
    xhr.responseType = 'blob';
    xhr.open('GET', uri, true);
    xhr.send(null);
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const base64 = reader.result.includes(',')
          ? reader.result.split(',')[1]
          : reader.result;
        resolve(base64);
      } else {
        reject(new Error('FileReader did not produce string output'));
      }
    };
    reader.onerror = () => reject(new Error('FileReader failed to read blob'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Reads a local file URI (from DocumentPicker, cache, etc.) into a Base64 string.
 *
 * Uses React Native's native XHR blob handler first to avoid ExponentFileSystem
 * Android sandbox restrictions, with fallback to FileSystem.readAsStringAsync.
 */
export async function readFileAsBase64(fileUri: string): Promise<string> {
  try {
    const blob = await readUriAsBlob(fileUri);
    return await blobToBase64(blob);
  } catch (xhrErr) {
    // Fallback: FileSystem.readAsStringAsync
    try {
      return await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
    } catch (fsErr) {
      throw new Error(
        `Failed to read file: ${(xhrErr as Error)?.message || (fsErr as Error)?.message}`
      );
    }
  }
}

/**
 * Reads a local file URI into an ArrayBuffer.
 */
export async function readFileAsArrayBuffer(fileUri: string): Promise<ArrayBuffer> {
  const base64Content = await readFileAsBase64(fileUri);
  return decode(base64Content);
}

/**
 * Compute SHA-256 of a file at the given URI.
 *
 * Reads file bytes into an ArrayBuffer and computes exact NIST SHA-256.
 * Completely immune to `atob` binary decoding crashes.
 *
 * @param fileUri - Expo FileSystem URI (e.g. from expo-document-picker)
 * @returns 64-character lowercase hex digest
 */
export async function computeFileSha256(fileUri: string): Promise<string> {
  const arrayBuffer = await readFileAsArrayBuffer(fileUri);
  const uint8Array = new Uint8Array(arrayBuffer);
  
  // Compute deterministic SHA-256 via ethers.js binary hasher
  const hashWith0x = ethers.sha256(uint8Array);
  return hashWith0x.replace('0x', '').toLowerCase();
}

/**
 * Compute SHA-256 of a plain string (for verification comparison).
 */
export async function computeStringSha256(input: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    input,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  return digest.toLowerCase();
}

/**
 * Convert a 64-char hex SHA-256 string to a 0x-prefixed hex string
 * suitable for encoding as bytes32 in a Solidity function call.
 */
export function sha256HexToBytes32Hex(sha256Hex: string): string {
  return '0x' + sha256Hex.padStart(64, '0');
}

/**
 * Truncate a hash for display: show first 8 and last 6 characters.
 * e.g. "abc123...def456"
 */
export function truncateHash(hash: string, prefixLen = 8, suffixLen = 6): string {
  if (hash.length <= prefixLen + suffixLen + 3) return hash;
  return `${hash.slice(0, prefixLen)}...${hash.slice(-suffixLen)}`;
}

/**
 * Truncate a blockchain transaction hash for display.
 * e.g. "0x8A3b...92F1"
 */
export function truncateTxHash(txHash: string): string {
  if (txHash.length <= 14) return txHash;
  return `${txHash.slice(0, 6)}...${txHash.slice(-4)}`;
}
