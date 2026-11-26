import { mkdir, writeFile } from 'node:fs/promises';
import { DATA_TABLES } from '../src/engine/gameData';
import { validateGameData } from '../src/engine/dataSchema';

validateGameData(DATA_TABLES);
const directory = new URL('../public/data/', import.meta.url);
await mkdir(directory, { recursive: true });
for (const [name, data] of Object.entries(DATA_TABLES)) {
  await writeFile(new URL(name + '.json', directory), JSON.stringify(data, null, 2) + '\n');
}
console.log(`已导出 ${Object.keys(DATA_TABLES).length} 张 JSON 数据文件至 public/data/`);
