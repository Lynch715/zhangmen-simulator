import type { EventCondition } from '../engine/types';
import type { EventDef } from './world';

export type DecisionOutcome = EventDef['out'] & {
  manual?: string;
  deathRisk?: number;
  grainPriceMonths?: number;
  sectInjury?: number;
  alliance?: boolean;
};
export interface DecisionOption {
  label: string;
  text: string;
  out: DecisionOutcome;
  next?: number;
  fulfillsAspiration?: boolean;
}
export interface DecisionStep {
  title: string;
  text: string;
  req?: EventCondition;
  options: DecisionOption[];
}
export interface QuestDef {
  id: string;
  weight: number;
  expires: number;
  personal?: boolean;
  steps: DecisionStep[];
}
export interface SectEventDef extends DecisionStep {
  id: string;
  weight: number;
  annual?: boolean;
  trigger?: 'alliance';
}

export const QUESTS: QuestDef[] = [
  {
    id: 'lost-family',
    weight: 1,
    expires: 9,
    personal: true,
    steps: [
      {
        title: '渡口旧结',
        text: '中原渡口，一名老艄公认出你随身木牌上的绳结，说多年前曾载过一户同样打结的人家。',
        req: { region: 'zhongyuan' },
        options: [
          {
            label: '付船资沿河打听',
            text: '艄公陪你走了几个渡口，打听到当年的落脚村。',
            out: { silver: [-30, -20] },
            next: 1,
          },
          { label: '先回山筹备', text: '你与艄公约定，有机会再回来寻访。', out: {} },
        ],
      },
      {
        title: '空村有信',
        text: '旧村荒废，邻村义仓收着当年流民的名册。守仓人正为欠粮发愁。',
        options: [
          { label: '送粮换取借阅', text: '守仓人收下一袋米，领你对照名册。', out: { grain: [-25, -15] }, next: 2 },
          {
            label: '徒步访遍邻村',
            text: '你双脚磨伤，终于问清那户人家迁去了哪里。',
            out: { injury: [8, 16] },
            next: 2,
          },
        ],
      },
      {
        title: '灯下团圆',
        text: '炊烟中的小院里，你看见另一枚相同的木牌。屋里人问起你幼时的乳名。',
        options: [
          {
            label: '相认，留衣粮安顿',
            text: '旧事一一对上，失散的亲人终于重逢。',
            out: { silver: [-65, -40], align: 2 },
            fulfillsAspiration: true,
          },
          { label: '相认，约定来日相见', text: '你认回了家人，临别互留住处。', out: {}, fulfillsAspiration: true },
        ],
      },
    ],
  },
  {
    id: 'sword-tomb',
    weight: 4,
    expires: 8,
    steps: [
      {
        title: '寒潭剑冢',
        text: '潭水退去，剑碑从水底露出。守碑老人请你代为清除乱石。',
        req: { region: 'xiyu', realm: 3 },
        options: [
          {
            label: '助老人清理',
            text: '碎石砸伤手臂，碑上的题记终于显露。',
            out: { injury: [8, 15], align: 4 },
            next: 1,
          },
          { label: '记下位置离开', text: '潮水将剑碑重新淹没。', out: { cultivation: [20, 40] } },
        ],
      },
      {
        title: '剑碑试心',
        text: '石门后传来剑鸣，门上刻着「止步则安」。',
        req: { attrs: { xinxing: 42 } },
        options: [
          { label: '以剑应声', text: '剑气逆卷，石门却开了。', out: { injury: [34, 58], deathRisk: 0.07 }, next: 2 },
          { label: '抄录残篇回山', text: '你依稀悟得数式。', out: { cultivation: [100, 180] } },
        ],
      },
      {
        title: '无名剑主',
        text: '千锈之中藏一柄未锈的剑，剑匣压着绝世剑谱。',
        req: { realm: 3 },
        options: [
          { label: '取剑谱，封剑匣', text: '你带走剑谱，将石冢照原样封好。', out: { manual: 'dugu', align: 6 } },
          {
            label: '以铁撬开剑匣',
            text: '你带走倚天剑，石冢自此失守。',
            out: { item: ['yitian'], injury: [30, 65], deathRisk: 0.1, align: -24 },
          },
        ],
      },
    ],
  },
  {
    id: 'marsh-doctor',
    weight: 6,
    expires: 7,
    steps: [
      {
        title: '灯下药庐',
        text: '苗寨医者在溪边煮药，求一味珍稀药引。',
        req: { region: 'miaojiang', attrs: { fuyuan: 42 } },
        options: [
          { label: '随医者问药', text: '夜行诸寨，你终于换得药方。', out: { fame: [12, 22] }, next: 1 },
          { label: '帮助病患离山', text: '病患安然渡河。', out: { align: 6 } },
        ],
      },
      {
        title: '百草试药',
        text: '药引猛烈，需备金创药才能试方。',
        req: { item: 'jinchuang' },
        options: [
          {
            label: '亲尝新方',
            text: '冷热攻心，终辨出须去掉的药味。',
            out: { injury: [28, 50], deathRisk: 0.04 },
            next: 2,
          },
          { label: '交出药方回山', text: '药庐赠出一枚旧丸。', out: { item: ['huichun'] } },
        ],
      },
      {
        title: '一灯济众',
        text: '终成的药方可用来救人，也可炼成奇丹。',
        req: { attrs: { wuxing: 37 } },
        options: [
          { label: '当众传方', text: '医者授你一套养身吐纳。', out: { attr: true, fame: [35, 55], align: 18 } },
          { label: '携成丹离去', text: '药庐闭门，你取了唯一一枚成丹。', out: { item: ['jiuzhuan'], align: -16 } },
        ],
      },
    ],
  },
  {
    id: 'snow-blade',
    weight: 5,
    expires: 7,
    steps: [
      {
        title: '风雪送镖',
        text: '辽东老镖师带来断旗，托你寻找被困同伴。',
        req: { region: 'liaodong', realm: 2 },
        options: [
          { label: '循足迹进山', text: '你找到了空营和一条尚暖的马道。', out: { injury: [4, 12] }, next: 1 },
          { label: '送老人归堡', text: '堡中送来薄礼。', out: { iron: [10, 20] } },
        ],
      },
      {
        title: '冰堤拦路',
        text: '匪首要以人换刀，山道上的冰堤随时会断。',
        req: { attrs: { bili: 38 } },
        options: [
          {
            label: '开冰堤救人',
            text: '冰水灌入衣袍，你把人推上岸。',
            out: { align: 10, injury: [20, 42], deathRisk: 0.05 },
            next: 2,
          },
          { label: '夺取暗处财货', text: '匪徒四散，镖师再也没有见到同伴。', out: { silver: [180, 270], align: -25 } },
        ],
      },
      {
        title: '霜刃托付',
        text: '救下的人曾为铸刀人守秘，如今愿以刀相赠。',
        options: [
          { label: '接过屠龙刀', text: '铸刀旧契已了，神刀有了新主。', out: { item: ['tulong'], fame: [20, 40] } },
          { label: '请教铸刀秘法', text: '数日鼓风锤炼，你的筋骨大有长进。', out: { attr: true, iron: [25, 45] } },
        ],
      },
    ],
  },
  {
    id: 'eight-gates',
    weight: 6,
    expires: 8,
    steps: [
      {
        title: '八门迷阵',
        text: '东海潮落，石阵里有困住的渔童。',
        req: { region: 'donghai', attrs: { shenfa: 40 } },
        options: [
          { label: '循潮声入阵', text: '你越过头两道活门。', out: { cultivation: [25, 50] }, next: 1 },
          { label: '呼船绕行', text: '你向岛民报信。', out: { fame: [8, 15] } },
        ],
      },
      {
        title: '错门留痕',
        text: '左右两门，只有一边的苔痕新鲜。',
        req: { attrs: { wuxing: 44 } },
        options: [
          { label: '推苔色鲜亮之门', text: '箭落如雨，通路后仍听得哭声。', out: { injury: [22, 45] }, next: 2 },
          { label: '避过机关退回', text: '你记住机关行转的步法。', out: { learn: [40, 70] } },
        ],
      },
      {
        title: '石壁星图',
        text: '救出渔童之后，星位恰合，石壁浮出一篇心法。',
        options: [
          { label: '记下太玄经', text: '星光入海之前，你默诵了全文。', out: { manual: 'taixuan', align: 8 } },
          {
            label: '推演星位',
            text: '阵眼突转，你在险境中悟得新机。',
            out: { attr: true, injury: [20, 55], deathRisk: 0.08 },
          },
        ],
      },
    ],
  },
  {
    id: 'hidden-ledger',
    weight: 8,
    expires: 6,
    steps: [
      {
        title: '雨夜账册',
        text: '江南渡口有个巡夜人，追查被人私吞的赈粮。',
        req: { region: 'jiangnan', realm: 1 },
        options: [
          { label: '替他看守货仓', text: '搬粮人果然在三更前来。', out: { injury: [5, 12] }, next: 1 },
          { label: '与巡夜人道别', text: '你留下一盏油灯。', out: {} },
        ],
      },
      {
        title: '暗仓账印',
        text: '偷粮的账房想拿祖传秘籍换取账册。',
        req: { attrs: { xinxing: 35 } },
        options: [
          { label: '把账册交给巡夜人', text: '巡夜人翻出了暗仓所在。', out: { align: 12 }, next: 2 },
          { label: '接受密室交易', text: '你得到上乘秘籍，镇上却再度断粮。', out: { manual: 'xuanmen', align: -28 } },
        ],
      },
      {
        title: '码头劫粮',
        text: '运粮船已经解缆，船头仍有帮凶把守。',
        req: { realm: 1 },
        options: [
          {
            label: '拦船归粮于民',
            text: '粮袋回到百姓手中，船工感念相救。',
            out: { fame: [38, 58], attr: true, injury: [28, 48], deathRisk: 0.03 },
          },
          { label: '劝退船工分粮', text: '一部分粮平安送到了山门。', out: { grain: [60, 120], align: 3 } },
        ],
      },
    ],
  },
];

export const SECT_EVENTS: SectEventDef[] = [
  {
    id: 'alliance-letter',
    title: '结盟来书',
    text: '来使转达掌门之意，希望与本派互立盟约。',
    weight: 1,
    trigger: 'alliance',
    options: [
      { label: '接受盟约', text: '两派交换信物，正式结盟。', out: { alliance: true } },
      { label: '婉拒来使', text: '以礼相送，双方关系照旧。', out: { alliance: false } },
    ],
  },
  {
    id: 'famine',
    title: '山下灾荒',
    text: '山下连月无雨，商人哄抬粮价，流民求助。',
    annual: true,
    weight: 2,
    options: [
      {
        label: '开仓赈济',
        text: '各村分得救命口粮，商路暂且中断。',
        out: { grain: [-55, -35], fame: [65, 90], align: 8, grainPriceMonths: 2 },
      },
      { label: '留粮自守', text: '山门关仓，粮价一时难复。', out: { align: -12, grainPriceMonths: 4 } },
    ],
  },
  {
    id: 'plague',
    title: '瘟疫上山',
    text: '数名杂役已染时疫，乡医愿上山施治。',
    annual: true,
    weight: 2,
    options: [
      { label: '延请乡医', text: '乡医逐院巡诊，仍有人卧病。', out: { silver: [-240, -180], sectInjury: 6 } },
      { label: '封院避疫', text: '疫情慢慢平息，伤患更多。', out: { sectInjury: 18, align: -6 } },
    ],
  },
  {
    id: 'court',
    title: '朝廷征召',
    text: '急脚使携牒上门，征调武人护送州府粮船。',
    annual: true,
    weight: 3,
    options: [
      {
        label: '承领差遣',
        text: '粮船顺利入港，州府以银帛谢礼。',
        out: { silver: [160, 240], fame: [45, 62], injury: [5, 15] },
      },
      { label: '托病婉辞', text: '使者空手离山。', out: { mood: [-6, -3] } },
    ],
  },
  {
    id: 'donor',
    title: '富商捐赠',
    text: '来访富商愿助建山门，请你在匾额下为商号题字。',
    weight: 4,
    options: [
      { label: '收银题字', text: '商号得了匾额，本派得了银两。', out: { silver: [180, 300], align: -3 } },
      { label: '请他改捐米粮', text: '骡车送来几袋新米。', out: { grain: [40, 75], align: 4 } },
    ],
  },
  {
    id: 'quarrel',
    title: '弟子内斗',
    text: '两房弟子争抢练武之地，已在演武场动手。',
    weight: 4,
    options: [
      { label: '请长老从中调解', text: '弟子散去，药房补付了诊伤银。', out: { silver: [-85, -55], mood: [4, 8] } },
      {
        label: '亲自前往制止',
        text: '掌门挡住乱招，弟子逐一认错。',
        out: { injury: [9, 17], align: 6, cultivation: [20, 40] },
      },
    ],
  },
  {
    id: 'challenge',
    title: '外派挑衅',
    text: '外派弟子在山门前摆下擂台，邀人应战。',
    weight: 3,
    options: [
      { label: '亲自接招', text: '三招过后对方认输，本派也有人负伤。', out: { fame: [35, 72], injury: [12, 26] } },
      { label: '送客闭门', text: '对方离山时口出狂言。', out: { fame: [-25, -12] } },
    ],
  },
];
