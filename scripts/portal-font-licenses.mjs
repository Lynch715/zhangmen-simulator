import { readFile, writeFile } from 'node:fs/promises';

const fonts = new URL('../dist/fonts/', import.meta.url);
const licenses = await Promise.all(
  ['WenKai-OFL.txt', 'NotoSerifSC-OFL.txt'].map(async (name) => [name, await readFile(new URL(name, fonts), 'utf8')]),
);
await writeFile(new URL('licenses.json', fonts), JSON.stringify(Object.fromEntries(licenses), null, 2) + '\n');
