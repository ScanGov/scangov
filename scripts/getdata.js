import * as fs from 'fs';
import * as path from 'path';

// Build-time fetch of a JSON file from the ScanGov data repo (status.json,
// profilelinks.json, standards/audits.json). The dev server can read a local
// checkout instead.
//
// Fetch each file once, not once per data file per job. The sharded deploy
// used to make about 20 requests to github.com for the same three files, so a
// short GitHub outage failed the deploy (run after #570, 2026-12-27: 503 on
// status.json in one shard after four tries). Now the prepare job downloads
// them once (saveDataFiles, from scripts/prepare-data.js) and every build job
// reads the saved copies; within one process a file is fetched at most once.
// A dropped connection still gets a few retries, and the error is thrown from a
// plain async function so it is reported as a build error.
export const DATA_REPO = 'https://github.com/ScanGov/data/raw/refs/heads/main/';
export const DATA_FILES = ['status.json', 'profilelinks.json', 'standards/audits.json'];
export const SAVED_DIR = 'scripts/data/remote/';

const ATTEMPTS = 4;
const PAUSE_MS = [2000, 5000, 10000];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const inFlight = new Map();

export async function getData(url, local = false) {
  const fileLoc = url.replace(DATA_REPO, '');
  if (local && fs.existsSync('../data/' + fileLoc)) {
    return JSON.parse(fs.readFileSync('../data/' + fileLoc, 'utf8'));
  }
  // Build jobs (SKIP_DATA_PREP) read the copy the prepare job saved.
  const saved = SAVED_DIR + fileLoc;
  if (process.env.SKIP_DATA_PREP && fs.existsSync(saved)) {
    return JSON.parse(fs.readFileSync(saved, 'utf8'));
  }
  if (!inFlight.has(url)) {
    const request = fetchWithRetry(url);
    // A failed fetch is not kept, so a later caller can try again.
    request.catch(() => inFlight.delete(url));
    inFlight.set(url, request);
  }
  // Each caller gets its own copy, since some data files change what they read.
  return structuredClone(await inFlight.get(url));
}

// The prepare step: download each data repo file once and save it for the build jobs.
export async function saveDataFiles() {
  for (const file of DATA_FILES) {
    const json = await getData(DATA_REPO + file);
    fs.mkdirSync(path.dirname(SAVED_DIR + file), { recursive: true });
    fs.writeFileSync(SAVED_DIR + file, JSON.stringify(json));
  }
}

async function fetchWithRetry(url) {
  let lastError;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`Response status: ${response.status}`);
      const json = await response.json();
      console.log('got ' + url + (attempt > 1 ? ` (attempt ${attempt})` : ''));
      return json;
    } catch (error) {
      lastError = error;
      if (attempt < ATTEMPTS) {
        console.warn(`getData: ${url} failed (${error.message}); retrying in ${PAUSE_MS[attempt - 1] / 1000}s`);
        await sleep(PAUSE_MS[attempt - 1]);
      }
    }
  }
  throw new Error(`Fetch error: ${lastError.message} (${url}, ${ATTEMPTS} attempts)`);
}
