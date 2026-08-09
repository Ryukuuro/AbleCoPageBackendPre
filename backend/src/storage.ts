import axios from 'axios';

// Emergent Object Storage — persistent file storage that survives deploys.
const STORAGE_BASE = (process.env.INTEGRATION_PROXY_URL || '').trim() || 'https://integrations.emergentagent.com';
const STORAGE_URL = STORAGE_BASE.replace(/\/$/, '') + '/objstore/api/v1/storage';
const EMERGENT_KEY = process.env.EMERGENT_LLM_KEY;
export const APP_NAME = 'ableco';

let storageKey: string | null = null;
let available = false;

export function isStorageAvailable() {
  return available;
}

export async function initStorage(force = false): Promise<string | null> {
  if (storageKey && !force) return storageKey;
  if (!EMERGENT_KEY) return null;
  try {
    const resp = await axios.post(`${STORAGE_URL}/init`, { emergent_key: EMERGENT_KEY }, { timeout: 30000 });
    storageKey = resp.data.storage_key;
    available = true;
    return storageKey;
  } catch {
    available = false;
    return null;
  }
}

export async function putObject(path: string, data: Buffer, contentType: string): Promise<any> {
  let key = await initStorage();
  if (!key) throw new Error('storage-unavailable');
  const doPut = (k: string) =>
    axios.put(`${STORAGE_URL}/objects/${path}`, data, {
      headers: { 'X-Storage-Key': k, 'Content-Type': contentType },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 120000,
    });
  try {
    return (await doPut(key)).data;
  } catch (e: any) {
    if (e.response?.status === 404) {
      key = await initStorage(true);
      if (key) return (await doPut(key)).data;
    }
    throw e;
  }
}

export async function getObject(path: string): Promise<{ data: Buffer; contentType: string }> {
  let key = await initStorage();
  if (!key) throw new Error('storage-unavailable');
  const doGet = (k: string) =>
    axios.get(`${STORAGE_URL}/objects/${path}`, {
      headers: { 'X-Storage-Key': k },
      responseType: 'arraybuffer',
      timeout: 60000,
    });
  try {
    const r = await doGet(key);
    const contentType = typeof r.headers['content-type'] === 'string' ? r.headers['content-type'] : 'application/octet-stream';
    return { data: Buffer.from(r.data), contentType };
  } catch (e: any) {
    if (e.response?.status === 404) {
      const nk = await initStorage(true);
      if (nk) {
        const r = await doGet(nk);
        const contentType = typeof r.headers['content-type'] === 'string' ? r.headers['content-type'] : 'application/octet-stream';
        return { data: Buffer.from(r.data), contentType };
      }
    }
    throw e;
  }
}
