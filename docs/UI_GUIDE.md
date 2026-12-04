# 《掌门模拟》界面规范 · 纸本卷宗版

> v2，取代暗松墨版。工程规则（按钮层级、确认框、键盘、窄屏、可访问性）沿用 v1，见第 6 节。

## 1. 定位

**整局游戏是一卷门派档案。** 开局的山门图是卷首，进入门派后仍在同一卷纸上：名册是卷宗，事件是信笺，账本是账簿，英灵殿是碑录。

- 古风不能只停在封面。每个页面都要用纸、墨、印、题签这些元素来构建，不能把后台组件换个颜色就算完成。
- 数据透明仍是核心，但要**分层**：主界面只显示结论（修炼 28/旬），公式和明细放在「细算」里展开，账本和年鉴保留完整表格。
- 人比数字重要：凡是出现弟子的地方，优先显示立绘和姓名，属性数值退到次要位置。

## 2. 色彩

默认主题为**纸本**（浅色），另提供**夜读**（暖墨深色）作为设置项。全部颜色走 CSS 变量，组件内不得写死色值。

主题选择位于开派设置和游戏内「存档」面板。偏好保存在浏览器设置中，读取或导出游戏存档时沿用本机主题。

| 变量                | 纸本      | 夜读      | 用法                         |
| ------------------- | --------- | --------- | ---------------------------- |
| `--paper`           | `#EFE6D2` | `#1A1714` | 页面底色，叠纸纹             |
| `--paper-sunk`      | `#E6DBC2` | `#14120F` | 凹面：输入框、进度槽、立绘框 |
| `--paper-raised`    | `#F5EEDD` | `#24201B` | 卡片、信笺、抽屉             |
| `--line`            | `#C9B993` | `#3A332A` | 细分隔线、表格横线           |
| `--line-strong`     | `#8A7A5C` | `#6B5E4A` | 卡片边框、控件边框           |
| `--ink`             | `#2B2622` | `#E9DFC9` | 正文                         |
| `--ink-2`           | `#5A4E3E` | `#C4B89F` | 说明文字                     |
| `--ink-3`           | `#645848` | `#9A8F7A` | 表头、元信息                 |
| `--cinnabar` 朱砂   | `#A8352A` | `#D9695A` | 印章、主操作、危险、缺口     |
| `--azurite` 石青    | `#2F5E6B` | `#7FA9B5` | 正派门风、信息、链接         |
| `--gamboge` 藤黄    | `#755814` | `#D2AE5E` | 重要指标、当前页、选中       |
| `--malachite` 苍绿  | `#46603A` | `#93B07F` | 收益、成功                   |
| `--ochre` 赭石      | `#8A4B2A` | `#D08A5E` | 警示（可执行但有风险）       |
| `--indigo-ink` 黛紫 | `#5B4A6B` | `#B5A2C8` | 高阶资质、高境界             |

- 不用纯白、纯黑和高饱和的蓝、绿、紫。马卡龙粉调（旧版 `#f0a193`、`#a6c4e1`、`#ceafe4`）全部废弃。
- 朱砂是最稀缺的颜色：每个视图里，实心朱砂块最多只有一个主操作加上印章。
- 以上色值已验算：纸本三种底色（纸、凹面、抬升面）和夜读三种底色上，所有文字色的对比度都不低于 4.5:1。印章用 `--paper` 作字色（纸本 5.3:1，夜读 5.2:1）。调整色值后必须重新验算。
- 状态不能只靠颜色区分，必须同时有文字或符号（见第 6 节）。

## 3. 字体

字体放在 `public/fonts/`，自托管、可离线，均为 OFL 授权。

| 对象                         | 字体                                                                | 尺寸             |
| ---------------------------- | ------------------------------------------------------------------- | ---------------- |
| 游戏名、门派名               | 霞鹜文楷 LXGW WenKai，回退 Kaiti SC、STKaiti、KaiTi                 | 40–80 px / 28 px |
| 页面题签、卡片标题、弟子姓名 | 霞鹜文楷                                                            | 22 / 18 / 18 px  |
| 事件正文、纪事、列传         | 霞鹜文楷                                                            | 16 px，行高 1.8  |
| 正文、表单、按钮、表格       | 思源宋体 Noto Serif SC，回退 Songti SC、Source Han Serif SC、SimSun | 15–16 px / 14 px |
| 数值                         | 与正文同字体，开启 `font-variant-numeric: tabular-nums`             | 同所在位置       |

- **不再使用系统黑体**，也不再用等宽字体显示数字。
- 文楷按「常用 3500 字 + 姓名库 + 数据表全部用字」做子集。`npm run export-data` 之后用脚本重新生成子集，生僻字回退到系统楷体。
- 宋体正文在 macOS 和 Windows 上优先用系统字体，自带的 Noto Serif SC 子集只作回退。
- 窄屏输入框不小于 16 px。最小字号 13 px。

## 4. 质感与形状

- **纸纹**：`public/art/paper.webp`，平铺在 `--paper` 上，透明度不高于 6%，不能影响文字对比度。夜读模式换成墨纹。
- **圆角**：0–2 px。不用胶囊形，按钮和标签都是方角或微圆角。
- **边框**：卡片 1 px `--line-strong`。卷宗、信笺、抽屉这类重要容器用**双线框**（外粗内细，间距 3 px），四角可加回纹角饰（CSS 伪元素加 SVG）。
- **阴影**：只用于抽屉和对话框这类浮层，一层柔和投影。卡片不加阴影。
- **进度条**：方角，高 4–6 px，`--paper-sunk` 作槽，`--ink` 实心填充。需要强调时用藤黄，缺口用朱砂。
- **分隔**：区块之间用留白加一条细横线，不用整块的填色背景。

## 5. 组件

| 组件   | 类                         | 规格                                                                                                               |
| ------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 题签   | `.title-slip`              | 页面标题。左侧竖条（2 px 朱砂）＋文楷标题＋可选的小号说明。替代旧版的粗体 h2。                                     |
| 印章   | `.seal`                    | 朱砂底、纸色字、方形，1–2 字竖排或 2×2。用于资质（凡品／良材／英才／奇才／天纵）、身份、门派称号、「过一旬」按钮。 |
| 腰牌   | `.tag`                     | 性格、状态标签。方角细框，`--ink-2` 字。正面性格用苍绿框，负面用赭石框，中性用默认框。                             |
| 卷宗卡 | `.dossier`                 | 弟子卡片：左侧立绘 96×120 与性格腰牌，右侧文楷姓名、年龄身份、资质印章、两项所长、境界与主修。双线框。             |
| 信笺   | `.letter`                  | 奇遇、门务、来书。左侧是当事人立绘与姓名，右侧起题签、来由与文楷正文。选项下列可见代价或条件。                     |
| 细算   | `<details class="reckon">` | 折叠公式和明细。摘要行显示结论，展开后显示「基础 18 × 属性 1.27 × …」。                                            |
| 账簿表 | `table.ledger`             | 只用在经营账本、年鉴、高手榜、培养账房视图。表头用宋体粗体，只有横线，没有竖线和斑马纹，数字右对齐。               |
| 立绘框 | `.portrait`                | 暖纸底，1 px `--line-strong` 框。尺寸：名单头像 40×50、卷宗 96×120、抽屉 180×225。已故者降饱和，加丧色深框。       |
| 志向   | `.aspiration-record`       | 卷宗与抽屉列目标、进度及期限，沿用方角进度条。已达成或逾期时用文字标记。总览用 `.aspiration-watch` 列临期弟子。    |

**按钮层级**沿用 v1 的五类（`primary`、原生、`quiet`、`warning`、`danger`），换皮如下：

- `primary`：朱砂实心、纸色字。「过一旬」用印章样式，按下时有 120 ms 的盖印缩放动效（遵循 `prefers-reduced-motion`）。
- 原生按钮：纸色底，`--line-strong` 细框，`--ink` 字。
- `quiet`：无框，`--ink-2` 字，悬停时出现下划线。
- `warning`：赭石框加赭石字。`danger`：朱砂框加朱砂字（实心朱砂只留给主操作）。

## 6. 工程规则（沿用 v1）

- 常规按钮高度至少 40 px，高密度操作 `small` 32 px，行内操作 24 px，触屏 44 px。使用语义控件。
- 下拉框使用原生 `select` 的键盘与选项语义。控件表面与支持自定义的选项面板均使用对应主题的纸色和墨色。
- 存档面板与按钮左缘对齐。Esc 关闭最上方的界面，存档面板关闭后焦点回到存档按钮。
- 悬停改变填色和边框，按下内收，键盘焦点为 2 px 藤黄外框。禁用用原生 `disabled`。
- 二次确认统一用对话框：打开时聚焦「取消」，Esc 取消，确认按钮写明操作。
- 财务告警和错误要有可读文字，收益和缺口带正负号。境界、身份、分级同时显示名称和数值。
- 桌面使用左侧导航，760 px 及以下改为横向滚动导航。580 px 及以下卡片变单列。宽表独立横向滚动。
- 文字对比度达到 WCAG AA：正文 4.5:1，大字 3:1。纸纹和插画不得降低对比度。

## 7. 页面框架

### 7.1 顶栏

- 1024 px 及以上单行排列。较长门派名在空间不足时省略，悬停可查看全名。

- 左侧：门派名（文楷 28 px）＋称号印章。
- 中间：**时节题签**「天元元年 · 正月上旬」，文楷 20 px，是顶栏最醒目的元素。
- 右侧：资源一行，银两、粮食、药材、精铁、声望。数值用宋体等宽数字，桌面 18 px，580 px 及以下 16 px。月净额用小字，带正负号和颜色。
- 最右：「过一旬」印章按钮，「过一月」「过一季」用常规按钮，「过季暂停」用复选框。

### 7.2 导航

分三组，每组有组名（文楷小号加细线）：

| 组   | 页面                                     |
| ---- | ---------------------------------------- |
| 门内 | 总览、弟子、招徒、藏经阁、建筑、仓库坊市 |
| 江湖 | 江湖、武林大会、战事、奇遇               |
| 典籍 | 纪事、年鉴、经营账本、英灵殿             |

- 当前页：左侧 3 px 朱砂竖条，文字用 `--ink` 加粗，不用整块填色。
- 键盘 1–9 切换的规则改为按新顺序前九项。

### 7.3 页眉插画

藏经阁、江湖、武林大会、英灵殿使用 `.page-banner`，横幅高 120–160 px，标题以纸色题签压在插画左下，保持文字对比度。窄屏裁取画面主体。

### 7.4 弟子页

- 默认是**卷宗视图**。卷宗卡用双线框和 96×120 立绘，姓名打开详情，卡片底部直接改派差事。宽屏使用紧凑网格，580 px 及以下单列。卡片用「长于」列出最高的两项属性，完整六维在账房的属性名册和详情中查看。
- 「账房」保留下旬预估、近 3 旬实绩和属性名册。卷宗和账房共用身份、境界和差事筛选，批量分派仍针对门派全员。浏览器记住卷宗或账房偏好。
- 详情抽屉顶部用 180×225 立绘、姓名题签、资质印章和性格腰牌，接着是六维、武学和操作，**公式全部放进「细算」**。底部 `.disciple-biography` 用文楷按时间从早到晚排列列传（history）。
- 卷宗在差事上方并列显示志向与剩余期限，抽屉补充可采取的行动。总览「志向将近到期」按剩余旬数排列，可直接打开对应弟子的抽屉。

## 8. 美术资产

所有插画沿用山门图的题材、色盘和笔触：水墨、暖纸、茶褐与墨色、少量旧金，不出现文字、印章和水印。存为压缩 WebP，放在 `public/art/`。

### 8.1 山门图（已有）

`public/art/mountain-gate.webp`，1024 × 1536。提示词：

```text
Use case: stylized-concept. Create a portrait Chinese wuxia game opening-screen illustration, no UI. An ancient timber sect mountain gate on a cliff path, ink-wash brushwork on subtly textured warm paper. Behind it are dramatic layered Chinese mountains and low rolling mist, a few pine branches, sparse muted antique gold light against charcoal ink and tea-brown tones. Editorial illustration with confident large brush shapes and attractive soft atmospheric depth. Put the gate in the middle-lower area near center so it stays visible in portrait and in a landscape center crop; use deeper dark ink forms around far edges. No lettering, seals, title, interface, symbols, watermark or people. Finished high quality contemporary Chinese ink painting. Portrait 2:3.
```

### 8.2 页眉横幅（新增）

1536 × 384，主体放在右侧三分之二，左下留出压标题的淡墨空白。共用的提示词前缀：

```text
Use case: game page header banner, no UI. Wide Chinese ink-wash illustration on subtly textured warm paper, charcoal ink and tea-brown tones with sparse muted antique gold, confident large brush shapes, soft mist. Keep the lower-left third quiet and pale for a title overlay. No lettering, seals, interface, symbols or watermark. Wide 4:1.
```

| 文件                     | 主题补充                                                 |
| ------------------------ | -------------------------------------------------------- |
| `banner-library.webp`    | 藏经阁内景，木架上一排排书卷和竹简，一盏油灯，窗外有竹影 |
| `banner-jianghu.webp`    | 远山层叠，一条官道穿过渡口和茶寮，远处有两三个骑者的剪影 |
| `banner-tournament.webp` | 山顶的石砌擂台，四周旌旗，云海翻涌，台上没有人           |
| `banner-graveyard.webp`  | 松林中的祠堂和一排石碑，香烟袅袅，有落叶                 |

以下为内置 ImageGen 实际使用的完整提示词。成稿按 1536×384 裁切并压缩为 WebP。

**`banner-library.webp`**

```text
Use case: game page header banner, no UI. Wide Chinese ink-wash illustration on subtly textured warm paper, charcoal ink and tea-brown tones with sparse muted antique gold, confident large brush shapes, soft mist. Keep the lower-left third quiet and pale for a title overlay. No lettering, seals, interface, symbols or watermark. Wide 4:1.

Scene: the interior of an old mountain sect library. Staggered timber shelves in the middle-right carry stacks of thread-bound books and rolled bamboo slips. An open scroll and a single oil lamp rest on a low desk at right. A pale wash of window light leaves the lower left open. No people and no writing on the books or scrolls.

Composition: a continuous panoramic painted scene for a 1536 by 384 banner. Concentrate the key silhouettes in the central horizontal band and the right two-thirds so the scene survives a shallow header crop. The edges are fully painted to the edge, with no frame or bars. Use restrained sepia, luminous ivory mist and dry charcoal brushwork with a few warm ochre accents.
```

**`banner-jianghu.webp`**

```text
Use case: game page header banner, no UI. Wide Chinese ink-wash illustration on subtly textured warm paper, charcoal ink and tea-brown tones with sparse muted antique gold, confident large brush shapes, soft mist. Keep the lower-left third quiet and pale for a title overlay. No lettering, seals, interface, symbols or watermark. Wide 4:1.

Scene: a mountain road reaches a quiet river ferry crossing and a small timber tea shed. Two or three tiny travelers stand where the road bends near the shed on the right. Layered distant ridges, a narrow ferry boat and reeds dissolve into warm pale mist across the left. No words or marks on the shed.

Composition: a continuous panoramic painted scene for a 1536 by 384 banner. Concentrate the key silhouettes in the central horizontal band and the right two-thirds so the scene survives a shallow header crop. The edges are fully painted to the edge, with no frame or bars. Use restrained sepia, luminous ivory mist and dry charcoal brushwork with a few warm ochre accents.
```

**`banner-tournament.webp`**

```text
Use case: game page header banner, no UI. Wide Chinese ink-wash illustration on subtly textured warm paper, charcoal ink and tea-brown tones with sparse muted antique gold, confident large brush shapes, soft mist. Keep the lower-left third quiet and pale for a title overlay. No lettering, seals, interface, symbols or watermark. Wide 4:1.

Scene: an empty stone dueling platform on a mountaintop. Place the broad weathered slab, low stone parapet and several plain cloth pennants in the middle-right. Layered peaks float over a pale sea of clouds on the left. No people, weapons, marks or letters on the pennants.

Composition: a continuous panoramic painted scene for a 1536 by 384 banner. Concentrate the key silhouettes in the central horizontal band and the right two-thirds so the scene survives a shallow header crop. The edges are fully painted to the edge, with no frame or bars. Use restrained sepia, luminous ivory mist and dry charcoal brushwork with a few warm ochre accents.
```

**`banner-graveyard.webp`**

```text
Use case: game page header banner, no UI. Wide Chinese ink-wash illustration on subtly textured warm paper, charcoal ink and tea-brown tones with sparse muted antique gold, confident large brush shapes, soft mist. Keep the lower-left third quiet and pale for a title overlay. No lettering, seals, interface, symbols or watermark. Wide 4:1.

Scene: an old ancestral hall among pines. Bare weathered stone memorial tablets and a small incense vessel stand on the right, with fine pale smoke drifting through muted gold light. The pine shadows and hall roof draw a horizontal rhythm against open mist. No people and no incised writing on the tablets.

Composition: a continuous panoramic painted scene for a 1536 by 384 banner. Concentrate the key silhouettes in the central horizontal band and the right two-thirds so the scene survives a shallow header crop. The edges are fully painted to the edge, with no frame or bars. Use restrained sepia, luminous ivory mist and dry charcoal brushwork with a few warm ochre accents.
```

### 8.3 纸纹

`paper.webp`，512 × 512，可无缝平铺，暖米色纸纤维，低对比度。

内置 ImageGen 提示词如下。

```text
Use case: seamless 2D background texture for a Chinese wuxia archival paper interface. A square flat scan of warm light beige xuan paper with uniformly scattered fine subtle cellulose fibers and delicate natural grain. Very low contrast, visually consistent from edge to edge, designed to tile in both directions behind text. Matte even lighting. No vignette, borders, stains, creases, lighting gradients, visible objects, text, logos or symbols. Square, 512 by 512 if supported.
```

### 8.4 立绘

规则见 `docs/TASKS_古风与立绘.md` 中的「T3 修订」。工笔线描按 160×200 的参考坐标绘制，等比放入 200×250 的画布。正面五官按中轴对称，用清晰的墨线、浅肤色、矿物衣色和素纸底。绝顶及以上加一圈淡墨细线。已故者改用灰阶色盘及丧色深边。纸本与夜读共用画像色盘。

- 工笔半身像将头部等比放大约 15%，肩线上提，外露颈段约缩短四成。上眼睑沿眼裂裁住瞳孔，男性默认平眉，仅阴狠性格压眉。40–59 岁用半长法令纹，透明度 0.35，60 岁起用完整法令纹，加眼袋、鱼尾纹和最多两道抬头纹。
- `.portrait--avatar` 在 40×50 中裁取头肩、加粗笔线，省略发丝、皱纹、腮红和下眼睑。
- `.portrait-gallery` 是开发模式的立绘样张页，含同人年龄对比、同种子男女对照和 40 px 头像。随机样张在桌面六列、窄屏两列，换一批后仍覆盖各年龄、身份和状态。
