# 《掌门模拟》界面规范

视觉以暗松墨底、宣纸色文字和旧金强调组成。开局展示山门，进入门派后以清晰的经营数据和操作为主。字体、颜色、控件尺寸及响应式规则由 `src/index.css` 维护。

## 字体

| 对象                           | 字体                   | 尺寸              |
| ------------------------------ | ---------------------- | ----------------- |
| 游戏名                         | 宋体，粗体             | 40–80 px          |
| 门派名和页面标题               | 宋体，粗体             | 24 px             |
| 卡片小标题                     | 宋体，粗体             | 18 px             |
| 正文和表单标签                 | 系统黑体，正文常规字重 | 16 px             |
| 表格正文和按钮                 | 系统黑体，按钮半粗体   | 14 px             |
| 表头、次要说明、标签及紧凑按钮 | 系统黑体               | 13 px             |
| 资源及净额                     | 等宽数字和系统黑体回退 | 16 px，窄屏 14 px |

宋体依次使用 Songti SC、Noto Serif SC、Source Han Serif SC、SimSun、STSong 和系统衬线字体。正文使用系统字体，并为中文提供苹方、微软雅黑和 Noto Sans CJK SC 回退。界面无需联网下载字体。表格开启等宽数字特性，资源栏和净额用 `.digits`。正文行高 1.55，标题行高 1.35。窄屏文字输入框和下拉框至少 16 px，保留浏览器缩放。

## 美术与布局

| 角色                   | 色值                                       | 用法                                               |
| ---------------------- | ------------------------------------------ | -------------------------------------------------- |
| 底色和凹面             | `#121713`、`#151c17`                       | 页面、导航、输入框、战报正文                       |
| 主面与抬升面           | `#1b221d`、`#242d26`                       | 卡片、表头和常规按钮                               |
| 分隔与控件边框         | `#37453a`、`#637166`                       | 表线、卡片、输入框边界                             |
| 文字                   | `#f0e8d7`、`#c0bbab`、`#a4aa9c`            | 正文、说明与次要数据                               |
| 旧金                   | `#e2bd7d`                                  | 主操作、当前页、重要指标                           |
| 赭红、松绿、青蓝、紫灰 | `#f0a193`、`#a5c99e`、`#a6c4e1`、`#ceafe4` | 分别用于危险或缺口、收益、正向门风及境界或资质分级 |

- 山门图用于开局。采用墨笔山势、古松、木石山门、暖纸和少量旧金光，主体置于画面中央偏下，适配宽窄裁切。标题和说明由 HTML 渲染。新增图可沿用以上题材、色盘和笔触，储存为压缩 WebP。
- 卡片使用 8 px 圆角、单线边框、12–16 px 内边距。投影用于浮层。先用间距、字号和字重区分层级，金色用于需要辨识的状态和操作。
- 桌面使用左侧导航，760 px 及以下改为横向滚动导航。580 px 及以下普通双列、三列卡片变单列，四列指标保留双列。宽表独立横滚，读数和操作留在原列。
- 财务告警和错误有可读文字，收益和缺口带正负号。境界、身份、数值分级同时保留名称、值或阈值说明。

## 按钮与控件

| 类型   | 类            | 用法                                             |
| ------ | ------------- | ------------------------------------------------ |
| 主要   | `primary`     | 开山立派、过一旬、创武、正常建造等当前动作       |
| 常规   | 原生 `button` | 平级选择、普通交易、过一月和过一季               |
| 弱操作 | `quiet`       | 导航、关闭、详情、辅助导入导出                   |
| 警示   | `warning`     | 仍可执行但有容易量化的风险，例如升级预计影响发薪 |
| 危险   | `danger`      | 重开、逐出师门、宣战、转卖秘籍                   |

- 常规按钮高度至少 40 px。高密度操作用 `small` 32 px，表头、姓名和纪事详情可用 `inline-action` 24 px。触屏按钮至少 44 px。使用真实按钮、链接、单选框、复选框等语义控件。
- 悬停变化填色和边框，按下内收，键盘焦点为浅金外框。禁用用原生 `disabled` 和灰背景，选中用当前状态或控件的选中标记。文案尽量使用具体动词。
- 有现成二次确认的操作用统一对话框。打开时聚焦「取消」，Esc 取消，确认按钮写清操作。信息与失败提示用不同颜色和文案。
- 新界面从上述样式中选用组件和类。内联样式用于条形图进度等数据值；色彩使用 CSS 变量。

## 山门图来源

内置 ImageGen 生成。成品为 `public/art/mountain-gate.webp`，1024 × 1536。生成提示词如下。

```text
Use case: stylized-concept. Create a portrait Chinese wuxia game opening-screen illustration, no UI. An ancient timber sect mountain gate on a cliff path, ink-wash brushwork on subtly textured warm paper. Behind it are dramatic layered Chinese mountains and low rolling mist, a few pine branches, sparse muted antique gold light against charcoal ink and tea-brown tones. Editorial illustration with confident large brush shapes and attractive soft atmospheric depth. Put the gate in the middle-lower area near center so it stays visible in portrait and in a landscape center crop; use deeper dark ink forms around far edges. No lettering, seals, title, interface, symbols, watermark or people. Finished high quality contemporary Chinese ink painting. Portrait 2:3.
```
