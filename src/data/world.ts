import type { Alignment, EventCondition } from '../engine/types';

// ===== 地区 =====
export interface RegionDef {
  id: string;
  name: string;
  danger: number; // 1-5
  desc: string;
  /** 特产：历练时额外获得的资源倾向 */
  specialty: 'silver' | 'herbs' | 'iron' | 'fame' | 'skill';
  /** 事件权重偏好（事件 id -> 倍数） */
  bias: Record<string, number>;
}

export const REGIONS: RegionDef[] = [
  {
    id: 'zhongyuan',
    name: '中原·洛阳',
    danger: 1,
    desc: '天下之中，商旅云集，名门林立。',
    specialty: 'fame',
    bias: { help: 1.5, market: 1.5, duel: 1.3 },
  },
  {
    id: 'jiangnan',
    name: '江南·苏杭',
    danger: 1,
    desc: '烟雨江南，富庶繁华。',
    specialty: 'silver',
    bias: { market: 2, escort: 1.5 },
  },
  {
    id: 'jingchu',
    name: '荆楚·武当',
    danger: 2,
    desc: '道观林立，奇人隐士颇多。',
    specialty: 'skill',
    bias: { hermit: 2, herb: 1.3 },
  },
  {
    id: 'bashu',
    name: '巴蜀·峨眉',
    danger: 2,
    desc: '山高路险，盛产药材。',
    specialty: 'herbs',
    bias: { herb: 2.5, beast: 1.5 },
  },
  {
    id: 'liaodong',
    name: '关外·辽东',
    danger: 3,
    desc: '苦寒之地，民风彪悍，多精铁。',
    specialty: 'iron',
    bias: { mine: 2.5, bandit: 1.5 },
  },
  {
    id: 'saibei',
    name: '塞北·大漠',
    danger: 3,
    desc: '黄沙万里，马贼横行。',
    specialty: 'silver',
    bias: { bandit: 2, escort: 1.5, ruins: 1.2 },
  },
  {
    id: 'donghai',
    name: '东海·桃花岛',
    danger: 3,
    desc: '海外仙岛，奇门遁甲。',
    specialty: 'skill',
    bias: { ruins: 1.8, hermit: 1.5 },
  },
  {
    id: 'miaojiang',
    name: '南疆·苗寨',
    danger: 4,
    desc: '瘴气弥漫，蛊毒之乡。',
    specialty: 'herbs',
    bias: { herb: 2, poison: 2.5 },
  },
  {
    id: 'xiyu',
    name: '西域·昆仑',
    danger: 4,
    desc: '雪山之巅，传闻有上古遗迹。',
    specialty: 'skill',
    bias: { ruins: 2.5, demon: 1.3 },
  },
  {
    id: 'heimu',
    name: '黑木崖',
    danger: 5,
    desc: '魔教总坛所在，九死一生。',
    specialty: 'fame',
    bias: { demon: 3, ruins: 1.5 },
  },
];
export const REGION_MAP = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

// ===== 历练事件 =====
type Range = [number, number];
export interface EventDef {
  id: string;
  name: string;
  weight: number;
  minDanger?: number;
  req?: EventCondition;
  /** 由福缘影响的奇遇事件 */
  lucky?: boolean;
  /** 战斗事件：胜/败分别结算 */
  combat?: boolean;
  text: string;
  win?: string;
  lose?: string;
  out: {
    fame?: Range;
    silver?: Range;
    herbs?: Range;
    iron?: Range;
    grain?: Range;
    injury?: Range;
    cultivation?: Range;
    mood?: Range;
    align?: number;
    skillDrop?: number; // 掉落秘籍的品阶偏移（相对地区危险度）
    item?: string[];
    recruit?: boolean;
    learn?: Range; // 当前研习武学进度
    attr?: boolean;
  };
  loseOut?: EventDef['out'];
}

export const EVENTS: EventDef[] = [
  {
    id: 'quiet',
    name: '风平浪静',
    weight: 30,
    text: '{name}在{region}一路无事，沿途见闻增长。',
    out: { cultivation: [10, 30], mood: [0, 5] },
  },
  {
    id: 'bandit',
    name: '遭遇劫匪',
    weight: 14,
    combat: true,
    text: '{name}在{region}遭遇{enemy}拦路！',
    win: '{name}击退了{enemy}，缴获一些财物。',
    lose: '{name}不敌{enemy}，负伤而逃。',
    out: { silver: [20, 80], fame: [2, 7], align: 1 },
    loseOut: { injury: [20, 45], mood: [-15, -5] },
  },
  {
    id: 'duel',
    name: '路遇比武',
    weight: 8,
    combat: true,
    text: '{name}在{region}遇到一名{enemy}邀其切磋。',
    win: '{name}技高一筹，围观者纷纷喝彩。',
    lose: '{name}惜败，颇有心得。',
    out: { fame: [7, 17], cultivation: [30, 60] },
    loseOut: { injury: [5, 15], cultivation: [20, 40] },
  },
  {
    id: 'help',
    name: '行侠仗义',
    weight: 10,
    text: '{name}在{region}救下被恶霸欺凌的百姓，乡里传颂。',
    out: { fame: [7, 20], align: 2, mood: [5, 10] },
  },
  {
    id: 'market',
    name: '市集见闻',
    weight: 8,
    text: '{name}在{region}市集帮人解决纠纷，得到酬谢。',
    out: { silver: [40, 150] },
  },
  {
    id: 'escort',
    name: '护送商队',
    weight: 7,
    text: '{name}受雇护送商队穿越{region}，平安抵达。',
    out: { silver: [80, 220], fame: [2, 5] },
  },
  { id: 'herb', name: '采得灵药', weight: 9, text: '{name}在{region}深山中采得珍稀药材。', out: { herbs: [15, 50] } },
  {
    id: 'mine',
    name: '发现矿脉',
    weight: 5,
    text: '{name}在{region}发现一处浅层铁矿，开采了一批精铁。',
    out: { iron: [15, 50] },
  },
  {
    id: 'beast',
    name: '猛兽袭击',
    weight: 6,
    combat: true,
    minDanger: 2,
    text: '{name}在{region}山林中被{enemy}扑袭！',
    win: '{name}力毙猛兽，取其皮骨售卖。',
    lose: '{name}被猛兽所伤。',
    out: { silver: [30, 90], fame: [5, 10] },
    loseOut: { injury: [25, 50] },
  },
  {
    id: 'hermit',
    name: '偶遇高人',
    weight: 4,
    lucky: true,
    text: '{name}在{region}偶遇一位隐世高人，蒙其指点武学。',
    out: { learn: [40, 100], cultivation: [60, 150], mood: [10, 15] },
  },
  {
    id: 'ruins',
    name: '古迹寻宝',
    weight: 3,
    lucky: true,
    minDanger: 2,
    text: '{name}在{region}误入一处古人遗迹，于石壁中发现一卷秘籍！',
    out: { skillDrop: 0, fame: [5, 15] },
  },
  {
    id: 'cave',
    name: '山洞奇遇',
    weight: 1.2,
    lucky: true,
    minDanger: 3,
    req: { attrs: { fuyuan: 50 } },
    text: '{name}坠入{region}悬崖下的山洞，服下异果，脱胎换骨！',
    out: { attr: true, cultivation: [200, 500] },
  },
  {
    id: 'pill',
    name: '获赠丹药',
    weight: 3,
    lucky: true,
    text: '{name}在{region}救治了一位老者，获赠丹药。',
    out: { item: ['huichun', 'peiyuan', 'pojing'] },
  },
  {
    id: 'orphan',
    name: '收留孤儿',
    weight: 3,
    text: '{name}在{region}遇到一名根骨不错的孤儿，带回山门。',
    out: { recruit: true, fame: [1, 4] },
  },
  {
    id: 'poison',
    name: '误中蛊毒',
    weight: 4,
    minDanger: 3,
    text: '{name}在{region}不慎中了蛊毒，内力大损。',
    out: { injury: [30, 60], mood: [-20, -10] },
  },
  {
    id: 'demon',
    name: '遭遇魔教',
    weight: 6,
    combat: true,
    minDanger: 3,
    req: { alignments: ['正', '中'] },
    text: '{name}在{region}撞见{enemy}正在行凶！',
    win: '{name}力挫魔头，江湖震动！',
    lose: '{name}被魔头重伤，侥幸逃脱。',
    out: { fame: [20, 50], align: 5, skillDrop: -1 },
    loseOut: { injury: [40, 75], mood: [-20, -10] },
  },
  {
    id: 'gamble',
    name: '赌坊豪赌',
    weight: 3,
    text: '{name}在{region}进了赌坊……',
    out: { silver: [-120, 200], mood: [-10, 15], align: -1 },
  },
  {
    id: 'temptation',
    name: '邪道诱惑',
    weight: 2,
    minDanger: 2,
    text: '{name}在{region}被邪道人物以重金拉拢，虽未答应，心中动摇。',
    out: { silver: [50, 150], align: -4, mood: [-5, 5] },
  },
];
export const EVENT_MAP = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

// ===== 既有门派 =====
export interface SectDef {
  id: string;
  name: string;
  align: Alignment;
  region: string;
  power: number;
  fame: number;
  skills: string[];
  desc: string;
}
export const SECTS: SectDef[] = [
  {
    id: 'shaolin',
    name: '少林寺',
    align: '正',
    region: 'zhongyuan',
    power: 95,
    fame: 15000,
    skills: ['luohan', 'jingang', 'shaolingun', 'jiuyang', 'xianglong'],
    desc: '天下武功出少林。',
  },
  {
    id: 'wudang',
    name: '武当派',
    align: '正',
    region: 'jingchu',
    power: 90,
    fame: 13000,
    skills: ['chunyang', 'mianzhang', 'taiji', 'liangyi', 'tiyun'],
    desc: '以柔克刚，太极名扬天下。',
  },
  {
    id: 'emei',
    name: '峨眉派',
    align: '正',
    region: 'bashu',
    power: 70,
    fame: 8000,
    skills: ['qingfeng', 'jingang', 'xuanmen', 'tiyun'],
    desc: '女弟子为主，剑法精妙。',
  },
  {
    id: 'gaibang',
    name: '丐帮',
    align: '正',
    region: 'zhongyuan',
    power: 80,
    fame: 10000,
    skills: ['xianglong', 'dagou', 'hunyuan', 'changquan'],
    desc: '天下第一大帮。',
  },
  {
    id: 'huashan',
    name: '华山派',
    align: '正',
    region: 'zhongyuan',
    power: 60,
    fame: 6000,
    skills: ['qingfeng', 'dugu', 'xuanmen', 'jichujian'],
    desc: '剑宗气宗，争执不休。',
  },
  {
    id: 'kunlun',
    name: '昆仑派',
    align: '中',
    region: 'xiyu',
    power: 55,
    fame: 4500,
    skills: ['liangyi', 'taixuan', 'tiyun'],
    desc: '远在西域，剑法凌厉。',
  },
  {
    id: 'taohua',
    name: '桃花岛',
    align: '中',
    region: 'donghai',
    power: 50,
    fame: 5000,
    skills: ['luoying', 'wuying', 'taixuan', 'meihua'],
    desc: '岛主亦正亦邪，学究天人。',
  },
  {
    id: 'hujia',
    name: '胡家堡',
    align: '中',
    region: 'liaodong',
    power: 35,
    fame: 2000,
    skills: ['hujia', 'wuhudao', 'hunyuan'],
    desc: '辽东刀客世家。',
  },
  {
    id: 'tianlong',
    name: '天龙寺',
    align: '正',
    region: 'bashu',
    power: 65,
    fame: 5500,
    skills: ['liumai', 'jingang', 'xuanmen'],
    desc: '大理段氏家庙。',
  },
  {
    id: 'xuedao',
    name: '血刀门',
    align: '邪',
    region: 'xiyu',
    power: 45,
    fame: 3000,
    skills: ['xuedao', 'xuesha', 'xuehe'],
    desc: '西域邪派，凶名在外。',
  },
  {
    id: 'xingxiu',
    name: '星宿派',
    align: '邪',
    region: 'miaojiang',
    power: 40,
    fame: 2500,
    skills: ['beiming', 'heisha', 'baoyu'],
    desc: '擅使毒功，门下谄媚成风。',
  },
  {
    id: 'riyue',
    name: '日月神教',
    align: '邪',
    region: 'heimu',
    power: 92,
    fame: 12000,
    skills: ['xuanming', 'beiming', 'xuehe', 'shenxing', 'baoyu'],
    desc: '江湖第一大教，正道视为魔教。',
  },
];
