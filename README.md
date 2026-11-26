# 掌门模拟

古代架空武侠门派经营模拟（数据驱动原型）。设计文档见 `docs/DESIGN.md`。

## 运行

```bash
npm install
npm run dev      # 浏览器打开提示的地址
npm run sim -- 20 123   # 无界面模拟 20 年（种子 123），输出数值统计用于调平衡
npm run build    # 生成 dist/ 静态网页
```

## 目录

- `src/data/`   数据表：武学 `skills.ts`、境界/身份/建筑/差事 `core.ts`、地区/事件/门派 `world.ts`、性格 `traits.ts`、物品 `items.ts`、姓名与敌人 `names.ts`
- `src/engine/` 纯逻辑：回合结算 `turn.ts`、历练事件 `expedition.ts`、战斗 `combat.ts`、武林大会 `tournament.ts`、江湖 AI `world.ts`、玩家操作与存档 `game.ts`
- `src/ui/`     React 界面
- `src/sim/`    批量模拟脚本

加内容只需改 `src/data/` 里的表，例如在 `SKILLS` 里追加一门武学、在 `EVENTS` 里追加一个历练事件。
