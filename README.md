# 掌门模拟

古代架空武侠门派经营模拟（数据驱动原型）。玩法见 [设计文档](docs/DESIGN.md)，字体、美术与控件见 [界面规范](docs/UI_GUIDE.md)。

## 运行

```bash
npm install
npm run dev      # 浏览器打开提示的地址
npm run sim -- 20 123   # 无界面模拟 20 年（种子 123），输出数值统计用于调平衡
npm run build    # 生成 dist/ 静态网页
```

## 目录

- `src/data/` 数据表：武学 `skills.ts`、境界/身份/建筑/差事 `core.ts`、地区/事件/门派 `world.ts`、性格 `traits.ts`、物品 `items.ts`、姓名与敌人 `names.ts`
- `src/engine/` 纯逻辑：回合结算 `turn.ts`、历练事件 `expedition.ts`、战斗 `combat.ts`、武林大会 `tournament.ts`、江湖 AI `world.ts`、玩家操作与存档 `game.ts`
- `src/ui/` React 界面
- `src/sim/` 批量模拟脚本

加内容只需改 `src/data/` 里的表，例如在 `SKILLS` 里追加一门武学、在 `EVENTS` 里追加一个历练事件。

## 维护数据与导入 mod

修改 `src/data/` 后运行 `npm run export-data`，将 7 张表导出到 `public/data/`。网页启动和 `npm run sim` 均读取这套 JSON。发布静态站点时，将 `dist/data/` 与入口页一起部署。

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
- 条目内的对象和数组整项替换。例如改武学的 `scale` 时，请提供希望保留的全部系数。境界和日期等按位置使用的表以完整数组替换。建筑、身份、差事等引擎预设的键可改写参数。
- 导入时检查数据类型、范围和引用。mod 随开局存档保存，读取普通存档时使用默认资料。年鉴从当前版本结算的第一个年终开始记录。
- 普通历练事件的 `req` 支持地区 ID（`region`）、门风（`alignments`，例如 `["正", "中"]`）、属性下限（`attrs`）、境界序号下限（`realm`）和持有物品 ID（`item`）。
- `npm test` 运行引擎与数据测试，`npm run build` 运行 TypeScript 检查并构建静态站点。
