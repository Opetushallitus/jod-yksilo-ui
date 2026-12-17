import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';

import { fetchWithTimeout } from '@/api/fetch.server';

import { features } from './features';

const CACHE_TTL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 3000;

const s3 = new S3Client();

let loaded: Promise<void> | undefined;
let expiresAt = 0;

const readFeatures = async (): Promise<Record<string, boolean>> => {
  if (process.env.FEATURES_BUCKET) {
    const { Body } = await s3.send(
      new GetObjectCommand({ Bucket: process.env.FEATURES_BUCKET, Key: 'yksilo/config/features.json' }),
      { abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
    );
    return JSON.parse((await Body?.transformToString()) ?? '');
  }
  if (process.env.SITE_URL) {
    const response = await fetchWithTimeout(`${process.env.SITE_URL}/yksilo/config/features.json`, REQUEST_TIMEOUT_MS);
    if (!response.ok) {
      throw new Error(response.statusText);
    }
    return response.json();
  }
  // Dev and preview have no site to ask; the repo file is what the dev server serves to the browser too.
  return JSON.parse(await readFile(join(process.cwd(), 'config', 'features.json'), 'utf-8'));
};

/** Fills the flags for server rendering; a failed refresh keeps the last good ones. */
export const loadServerFeatures = () => {
  if (!loaded || Date.now() >= expiresAt) {
    expiresAt = Date.now() + CACHE_TTL_MS;
    loaded = readFeatures().then(
      (result) => void Object.assign(features, result),
      () => {},
    );
  }
  return loaded;
};
