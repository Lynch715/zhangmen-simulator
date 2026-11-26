import type { SkillDef } from '../engine/types';

// 武学总表。新增武学只需在此追加一行。
// power：外功=基础威力；内功=每层内力上限；轻功=每层闪避(千分比)
export const SKILLS: SkillDef[] = [
  // ===== 内功 =====
  { id: 'tuna', name: '吐纳法', type: '内功', grade: 1, align: '中', scale: { gengu: 1 }, difficulty: 0.6, maxLevel: 5, power: 8, cultivateBonus: 0.03, moves: [], desc: '江湖上流传最广的呼吸吐纳之术，聊胜于无。' },
  { id: 'chunyang', name: '纯阳功', type: '内功', grade: 2, align: '正', scale: { gengu: 1, xinxing: 0.5 }, difficulty: 1.0, maxLevel: 7, power: 14, cultivateBonus: 0.05, moves: [], desc: '道家入门内功，中正平和。' },
  { id: 'hunyuan', name: '混元功', type: '内功', grade: 2, align: '中', scale: { gengu: 1.2 }, difficulty: 1.0, maxLevel: 7, power: 16, cultivateBonus: 0.04, moves: [], desc: '刚猛浑厚，内力积蓄较快。' },
  { id: 'xuanmen', name: '玄门正宗心法', type: '内功', grade: 3, align: '正', scale: { gengu: 1, wuxing: 0.5 }, difficulty: 1.5, maxLevel: 9, power: 22, cultivateBonus: 0.07, moves: [], req: { realm: 1 }, desc: '玄门正宗，根基扎实，突破稳当。' },
  { id: 'xuesha', name: '血煞功', type: '内功', grade: 3, align: '邪', scale: { gengu: 0.8, bili: 0.6 }, difficulty: 1.2, maxLevel: 9, power: 26, cultivateBonus: 0.08, moves: [], req: { realm: 1 }, desc: '速成邪功，进境奇快，易损心性。' },
  { id: 'taixuan', name: '太玄经', type: '内功', grade: 4, align: '中', scale: { gengu: 1, wuxing: 1 }, difficulty: 2.2, maxLevel: 10, power: 32, cultivateBonus: 0.1, moves: [], req: { realm: 2, attrs: { wuxing: 50 } }, desc: '刻于石壁的古经，深奥难明。' },
  { id: 'jiuyang', name: '九阳真经', type: '内功', grade: 5, align: '正', scale: { gengu: 1.5, xinxing: 0.5 }, difficulty: 3.0, maxLevel: 12, power: 45, cultivateBonus: 0.14, moves: [], req: { realm: 3, attrs: { gengu: 60 } }, desc: '至阳至刚，百毒不侵，内力生生不息。' },
  { id: 'beiming', name: '北冥心经', type: '内功', grade: 5, align: '邪', scale: { wuxing: 1.2, gengu: 0.8 }, difficulty: 3.2, maxLevel: 12, power: 50, cultivateBonus: 0.13, moves: [], req: { realm: 3, attrs: { wuxing: 65 } }, desc: '海纳百川，吸人内力为己用。' },

  // ===== 拳掌 =====
  { id: 'changquan', name: '太祖长拳', type: '拳掌', grade: 1, align: '中', scale: { bili: 1 }, difficulty: 0.6, maxLevel: 5, power: 10, moves: ['冲天炮', '黑虎掏心', '双风贯耳', '霸王请客'], desc: '军中流传的拳法，大开大合。' },
  { id: 'luohan', name: '罗汉拳', type: '拳掌', grade: 1, align: '正', scale: { bili: 0.8, gengu: 0.4 }, difficulty: 0.7, maxLevel: 5, power: 11, moves: ['罗汉推山', '金刚捣碓', '降龙伏虎'], desc: '佛门入门拳法，强身健体。' },
  { id: 'kaibei', name: '开碑手', type: '拳掌', grade: 2, align: '中', scale: { bili: 1.2 }, difficulty: 1.0, maxLevel: 7, power: 17, moves: ['裂石', '开碑', '断江'], ultimate: '一掌开碑', desc: '掌力雄浑，可碎碑石。' },
  { id: 'mianzhang', name: '绵掌', type: '拳掌', grade: 2, align: '正', scale: { bili: 0.6, gengu: 0.6 }, difficulty: 1.1, maxLevel: 7, power: 16, moves: ['柔云', '缠丝', '暗劲透骨'], ultimate: '绵里藏针', desc: '以柔克刚，暗劲伤人于无形。' },
  { id: 'heisha', name: '黑煞掌', type: '拳掌', grade: 3, align: '邪', scale: { bili: 1.2, gengu: 0.4 }, difficulty: 1.3, maxLevel: 8, power: 25, moves: ['黑云压顶', '煞气侵体', '毒掌穿心'], ultimate: '黑煞夺魂', desc: '掌含阴毒，中者面泛黑气。' },
  { id: 'taiji', name: '太极拳', type: '拳掌', grade: 4, align: '正', scale: { wuxing: 0.8, shenfa: 0.6, gengu: 0.4 }, difficulty: 2.2, maxLevel: 10, power: 32, moves: ['揽雀尾', '单鞭', '云手', '白鹤亮翅', '如封似闭'], ultimate: '四两拨千斤', req: { realm: 2 }, desc: '以静制动，后发先至。' },
  { id: 'xianglong', name: '降龙十八掌', type: '拳掌', grade: 5, align: '正', scale: { bili: 1.5, gengu: 0.5 }, difficulty: 3.0, maxLevel: 12, power: 46, moves: ['亢龙有悔', '飞龙在天', '见龙在田', '潜龙勿用', '龙战于野'], ultimate: '降龙十八掌·合', req: { realm: 3, attrs: { bili: 60 } }, desc: '天下至刚的掌法。' },

  // ===== 剑法 =====
  { id: 'jichujian', name: '基础剑法', type: '剑法', grade: 1, align: '中', scale: { shenfa: 0.6, bili: 0.4 }, difficulty: 0.6, maxLevel: 5, power: 10, moves: ['刺', '挑', '劈', '抹'], desc: '剑术根基。' },
  { id: 'qingfeng', name: '清风剑法', type: '剑法', grade: 2, align: '正', scale: { shenfa: 1 }, difficulty: 1.0, maxLevel: 7, power: 16, moves: ['清风徐来', '风过无痕', '卷地狂风'], ultimate: '清风十三式', desc: '剑走轻灵，如清风拂面。' },
  { id: 'luoying', name: '落英剑法', type: '剑法', grade: 3, align: '中', scale: { shenfa: 1, wuxing: 0.4 }, difficulty: 1.4, maxLevel: 8, power: 24, moves: ['落英缤纷', '桃花满天', '万紫千红'], ultimate: '落英神剑', desc: '剑招繁复，如落花飘零。' },
  { id: 'xuehe', name: '血河剑', type: '剑法', grade: 3, align: '邪', scale: { shenfa: 0.8, bili: 0.8 }, difficulty: 1.3, maxLevel: 8, power: 26, moves: ['血海无边', '赤练横空', '血影随形'], ultimate: '血河倒卷', desc: '剑招狠辣，招招见血。' },
  { id: 'liangyi', name: '两仪剑法', type: '剑法', grade: 4, align: '正', scale: { shenfa: 0.8, wuxing: 0.8 }, difficulty: 2.0, maxLevel: 10, power: 33, moves: ['太阳', '少阴', '少阳', '太阴'], ultimate: '两仪化形', req: { realm: 2 }, desc: '阴阳相生，变化无穷。' },
  { id: 'dugu', name: '独孤九剑', type: '剑法', grade: 5, align: '中', scale: { wuxing: 1.5, shenfa: 0.8 }, difficulty: 3.5, maxLevel: 9, power: 50, moves: ['破剑式', '破刀式', '破掌式', '破气式'], ultimate: '无招胜有招', req: { realm: 3, attrs: { wuxing: 70 } }, desc: '无招胜有招，有进无退。' },

  // ===== 刀法 =====
  { id: 'wuhudao', name: '五虎断门刀', type: '刀法', grade: 1, align: '中', scale: { bili: 1 }, difficulty: 0.7, maxLevel: 5, power: 11, moves: ['猛虎下山', '虎啸山林', '饿虎扑食'], desc: '镖局常用刀法。' },
  { id: 'kuangfeng', name: '狂风快刀', type: '刀法', grade: 2, align: '中', scale: { shenfa: 0.8, bili: 0.6 }, difficulty: 1.0, maxLevel: 7, power: 17, moves: ['狂风骤雨', '刀光如雪', '快刀斩麻'], ultimate: '狂风十八斩', desc: '以快打慢，刀光连绵。' },
  { id: 'xuedao', name: '血刀刀法', type: '刀法', grade: 3, align: '邪', scale: { bili: 1, shenfa: 0.5 }, difficulty: 1.4, maxLevel: 8, power: 27, moves: ['流星经天', '血刃翻飞', '鬼哭神嚎'], ultimate: '血刀经', desc: '西域异派刀法，诡异莫测。' },
  { id: 'hujia', name: '胡家刀法', type: '刀法', grade: 4, align: '正', scale: { bili: 1, wuxing: 0.6 }, difficulty: 2.0, maxLevel: 10, power: 34, moves: ['八方藏刀', '缠身摘心', '怀中抱月'], ultimate: '刀意通神', req: { realm: 2 }, desc: '辽东胡家祖传刀谱。' },

  // ===== 棍法 / 腿法 / 指法 =====
  { id: 'shaolingun', name: '少林棍法', type: '棍法', grade: 2, align: '正', scale: { bili: 0.8, gengu: 0.6 }, difficulty: 0.9, maxLevel: 7, power: 16, moves: ['横扫千军', '拨云见日', '金刚降魔'], ultimate: '韦陀伏魔', desc: '棍扫一大片。' },
  { id: 'dagou', name: '打狗棒法', type: '棍法', grade: 4, align: '正', scale: { shenfa: 0.8, wuxing: 0.8 }, difficulty: 2.4, maxLevel: 10, power: 33, moves: ['绊字诀', '劈字诀', '缠字诀', '戳字诀'], ultimate: '天下无狗', req: { realm: 2 }, desc: '丐帮镇帮绝学。' },
  { id: 'tantui', name: '弹腿', type: '腿法', grade: 1, align: '中', scale: { bili: 0.6, shenfa: 0.6 }, difficulty: 0.6, maxLevel: 5, power: 10, moves: ['弹踢', '扫堂腿', '连环腿'], desc: '北方腿法。' },
  { id: 'wuying', name: '无影脚', type: '腿法', grade: 3, align: '中', scale: { shenfa: 1.2 }, difficulty: 1.4, maxLevel: 8, power: 23, moves: ['踏雪无痕', '连环无影', '鸳鸯脚'], ultimate: '佛山无影脚', desc: '脚影难辨。' },
  { id: 'jingang', name: '金刚指', type: '指法', grade: 2, align: '正', scale: { bili: 0.8, gengu: 0.4 }, difficulty: 1.0, maxLevel: 7, power: 16, moves: ['点穴', '金刚破', '指透金石'], ultimate: '一指禅', desc: '指力坚如金刚。' },
  { id: 'liumai', name: '六脉神剑', type: '指法', grade: 5, align: '正', scale: { wuxing: 1, gengu: 1 }, difficulty: 3.5, maxLevel: 6, power: 52, moves: ['少商剑', '商阳剑', '中冲剑', '关冲剑', '少冲剑', '少泽剑'], ultimate: '六脉齐发', req: { realm: 4, attrs: { gengu: 60, wuxing: 60 } }, desc: '以指代剑，无形剑气。' },
  { id: 'xuanming', name: '玄冥神掌', type: '拳掌', grade: 5, align: '邪', scale: { bili: 1, gengu: 1 }, difficulty: 3.0, maxLevel: 10, power: 48, moves: ['玄冥寒气', '冰封千里', '阴风刺骨'], ultimate: '玄冥二老', req: { realm: 3 }, desc: '中者寒毒入体，生不如死。' },

  // ===== 轻功 =====
  { id: 'tiyun', name: '梯云纵', type: '轻功', grade: 2, align: '正', scale: { shenfa: 1 }, difficulty: 1.0, maxLevel: 7, power: 12, moves: [], desc: '纵跃之术，可凌空换气。' },
  { id: 'caoshang', name: '草上飞', type: '轻功', grade: 1, align: '中', scale: { shenfa: 1 }, difficulty: 0.6, maxLevel: 5, power: 8, moves: [], desc: '江湖常见轻身功夫。' },
  { id: 'shenxing', name: '神行百变', type: '轻功', grade: 4, align: '中', scale: { shenfa: 1.2, wuxing: 0.4 }, difficulty: 2.2, maxLevel: 10, power: 20, moves: [], req: { realm: 2 }, desc: '身法诡变，来去无踪。' },
  { id: 'lingbo', name: '凌波微步', type: '轻功', grade: 5, align: '中', scale: { shenfa: 1.2, wuxing: 1 }, difficulty: 3.0, maxLevel: 10, power: 28, moves: [], req: { realm: 3, attrs: { wuxing: 60 } }, desc: '体迅飞凫，飘忽若神。' },

  // ===== 暗器 =====
  { id: 'feihuang', name: '飞蝗石', type: '暗器', grade: 1, align: '中', scale: { shenfa: 0.6, fuyuan: 0.4 }, difficulty: 0.6, maxLevel: 5, power: 9, moves: ['飞蝗石'], desc: '以石子为暗器。' },
  { id: 'meihua', name: '梅花镖', type: '暗器', grade: 2, align: '中', scale: { shenfa: 0.8, fuyuan: 0.4 }, difficulty: 1.0, maxLevel: 7, power: 15, moves: ['梅花三弄', '连珠镖'], ultimate: '满天花雨', desc: '五镖齐发，状如梅花。' },
  { id: 'baoyu', name: '暴雨梨花针', type: '暗器', grade: 4, align: '邪', scale: { shenfa: 0.8, fuyuan: 0.8 }, difficulty: 2.0, maxLevel: 8, power: 34, moves: ['梨花带雨'], ultimate: '暴雨梨花', req: { realm: 2 }, desc: '天下第一暗器。' },
];

export const SKILL_MAP: Record<string, SkillDef> = Object.fromEntries(SKILLS.map(s => [s.id, s]));
export const GRADE_NAMES = ['', '入门', '粗浅', '上乘', '精妙', '绝世'];
export const GRADE_PRICE = [0, 150, 500, 1800, 6000, 20000];
