import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [wenkai, noto] = process.argv.slice(2);
if (!wenkai || !noto) {
  console.error('用法：npm run subset-fonts -- <LXGWWenKai-Regular.ttf> <NotoSerifSC[wght].ttf>');
  process.exit(1);
}

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const charset = new Set<string>();
const collect = (content: string) => {
  for (const ch of content.matchAll(/[\p{Script=Han}\p{P}\p{S}]/gu)) charset.add(ch[0]);
};

const common = read('scripts/common-hanzi.txt').match(/\p{Script=Han}/gu) ?? [];
if (new Set(common).size !== 3500) throw new Error('一级常用汉字表应有 3500 个字');
for (const ch of common) charset.add(ch);
for (let c = 32; c <= 126; c++) charset.add(String.fromCharCode(c));
collect(read('index.html'));
collect(read('src/data/names.ts'));
for (const file of readdirSync(join(root, 'public/data'))) {
  if (file.endsWith('.json')) collect(read(`public/data/${file}`));
}
for (const file of readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })) {
  if (/\.(ts|tsx)$/.test(file) && !file.split(/[/\\]/).includes('__tests__')) collect(read(`src/${file}`));
}

const destination = join(root, 'public/fonts');
mkdirSync(destination, { recursive: true });
const prepare = String.raw`
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

source, destination, family = sys.argv[1:]
characters = sys.stdin.read()
font = TTFont(source, recalcTimestamp=False)
codepoints = font.getBestCmap()
options = subset.Options()
options.name_IDs = ["*"]
options.name_legacy = True
options.name_languages = ["*"]
options.hinting = False
subsetter = subset.Subsetter(options=options)
subsetter.populate(text=characters)
subsetter.subset(font)
# Rename web subsets while retaining original license and copyright name records.
for name in font["name"].names:
    if name.nameID in (1, 3, 4, 6, 16, 21, 25):
        value = family.replace(" ", "") if name.nameID in (6, 25) else family
        name.string = value.encode(name.getEncoding())
font.flavor = "woff2"
font.save(destination)
missing = "".join(c for c in characters if ord(c) not in codepoints and "\u3400" <= c <= "\u9fff")
print(f"{family} · {len(font.getBestCmap())} 字符，缺少的基本区汉字 {missing or '无'}")
`;

for (const [source, name, family] of [
  [wenkai, 'wenkai.woff2', 'Zhangmen Kai'],
  [noto, 'noto-serif-sc.woff2', 'Zhangmen Song'],
]) {
  const result = spawnSync(process.env.PYTHON ?? 'python3', ['-c', prepare, source, join(destination, name), family], {
    input: [...charset].sort().join(''),
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    console.error(result.stderr || result.error?.message || '字体子集生成失败');
    process.exit(result.status || 1);
  }
  process.stdout.write(result.stdout);
}
