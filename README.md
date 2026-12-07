# 掌门模拟

古代架空武侠门派经营模拟（数据驱动原型）。玩法见 [设计文档](docs/DESIGN.md)，字体、美术与控件见 [界面规范](docs/UI_GUIDE.md)。

## 运行

```bash
npm install
npm run dev      # 浏览器打开提示的地址
npm run sim -- 20 123   # 无界面模拟 20 年（种子 123），输出数值统计用于调平衡
npm run build    # 生成 dist/ 静态网页
```

开发模式下在地址后加 `/?portraits` 可查看工笔立绘。同人年龄对比、同种子男女对照和 40 px 头像下方是 24 人随机样张。点击「换一批」后，地址中的 `seed` 参数可用于重现同一批样张。

## 门户发布与续档

使用 dadadagame 通用发布工具读取本仓库的 `portal-release.json`。`npm run build:portal` 打包门派数据、插画、字体及授权文本，资源随入口加载对应版本。门户正式存档跨版本保留，后台预览按版本使用独立存档。原有本地存档可在旧游戏的「存档」中导出，然后从门户开派页的「导入存档」接续。

## 目录

- `src/data/` 数据表：武学 `skills.ts`、境界/身份/建筑/差事 `core.ts`、地区/事件/门派 `world.ts`、性格 `traits.ts`、物品 `items.ts`、姓名与敌人 `names.ts`
- `src/engine/` 纯逻辑：回合结算 `turn.ts`、历练事件 `expedition.ts`、战斗 `combat.ts`、武林大会 `tournament.ts`、江湖 AI `world.ts`、玩家操作与存档 `game.ts`
- `src/ui/` React 界面
- `src/sim/` 批量模拟脚本

加内容只需改 `src/data/` 里的表，例如在 `SKILLS` 里追加一门武学、在 `EVENTS` 里追加一个历练事件。

## 维护数据与导入 mod

修改 `src/data/` 后运行 `npm run export-data`，将数据表导出到 `public/data/`。网页启动和 `npm run sim` 均读取这套 JSON。发布静态站点时，将 `dist/data/` 与入口页一起部署。

在开山立派界面选择「导入 mod JSON」。下例修改一条已有武学，并追加丹药。

```json
{
  "version": 1,
  "tables": {
    "skills": {
      "SKILLS": [{ "id": "tuna", "name": "松风吐纳" }]
    },
    "items": {
      "ITEMS": [
        {
          "id": "songfengdan",
          "name": "松风丹",
          "kind": "丹药",
          "grade": 1,
          "desc": "心情 +3",
          "price": 80,
          "use": { "mood": 3 }
        }
      ]
    }
  }
}
```

- 表名、字段和可用值以 `public/data/` 为例。武学、物品、地区、事件、门派和奇遇用 `id` 匹配，性格、敌人用 `name`。同名或同 ID 覆盖提供的字段，新条目须提供必填字段。
- 立绘部件可按 `id` 覆盖或追加。工笔版以 160×200 为部件坐标，渲染时等比放入 200×250 画布。眉、眼、前发、发丝和垂发只绘左侧，另一侧会镜像生成。自定义眼睑时同步提供围合两条眼睑的 `aperture` 路径，供瞳孔裁切。自定义旧版立绘路径时，以当前 `public/data/portraits.json` 中的 ID 和坐标为准。衣色和冠饰材料取自表内的矿物色和材质名称。
- 条目内的对象和数组整项替换。例如改武学的 `scale` 时，请提供希望保留的全部系数。境界和日期等按位置使用的表以完整数组替换。建筑、身份、差事等引擎预设的键可改写参数。
- 导入时检查数据类型、范围和引用。mod 随开局存档保存，读取普通存档时使用默认资料。年鉴从当前版本结算的第一个年终开始记录。
- 普通历练事件的 `req` 支持地区 ID（`region`）、门风（`alignments`，例如 `["正", "中"]`）、属性下限（`attrs`）、境界序号下限（`realm`）和持有物品 ID（`item`）。
- 志向表 `aspirations.ASPIRATIONS` 按 ID 覆盖或追加。`years` 省略时不限期。`goal.kind` 决定完成条件，`attribute`、`traits` 用于分配权重。个人奇遇设 `personal: true`，达成志向的结束选项设 `fulfillsAspiration: true`。
- `npm test` 运行引擎与数据测试，`npm run build` 运行 TypeScript 检查并构建静态站点。

## 维护离线字库

浏览器从 `public/fonts/` 加载文楷与宋体的 WOFF2 子集。纸本及夜读主题共用字库。正文优先使用系统宋体，随附思源宋体供没有合适系统字体的平台使用。

修改姓名、文案或数据表后，先执行 `npm run export-data`，再用原版字体重建子集。脚本收集通用规范一级 3500 字、姓名库、公开数据以及游戏界面用字。一级字表取自 Unicode 17.0 Unihan 的 `kTGH`，许可证见 `scripts/UNICODE-LICENSE.txt`。 [Unicode 字表说明](https://www.unicode.org/reports/tr38/#kTGH)

```bash
python3 -m venv /tmp/zhangmen-font-tools
/tmp/zhangmen-font-tools/bin/python -m pip install 'fonttools[woff]==4.62.1'
npm run export-data
PYTHON=/tmp/zhangmen-font-tools/bin/python npm run subset-fonts -- /path/to/LXGWWenKai-Regular.ttf '/path/to/NotoSerifSC[wght].ttf'
```

字体来源为 [霞鹜文楷 v1.530](https://github.com/lxgw/LxgwWenKai/releases/tag/v1.530) 和 [Google Fonts 思源宋体](https://github.com/google/fonts/tree/main/ofl/notoserifsc)。两份 OFL 授权随子集保存在 `public/fonts/`。完整字体和生成工具仅在重建字库时使用。
