export const SURNAMES =
  '李王张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文慕容欧阳上官司马东方令狐独孤南宫诸葛'.match(
    /慕容|欧阳|上官|司马|东方|令狐|独孤|南宫|诸葛|./gu,
  )!;

export const MALE_CHARS = [
  ...'天云飞龙啸风逸尘远峰岳青松剑锋玄明昊辰浩然铁山长空无忌不凡子轩少白文渊承志振宇破军惊鸿怀瑾行舟寒江仲谋伯言景行',
];
export const FEMALE_CHARS = [
  ...'婉清灵儿若雪紫烟月华芷若素心玉燕晴岚如霜采薇绮罗凝香秋水语嫣盈盈小昭碧瑶琳琅暮云含烟听雨念慈',
];

export const ENEMIES = [
  { name: '山贼', minDanger: 1, mult: 0.8, skills: ['changquan', 'wuhudao'] },
  { name: '恶霸家丁', minDanger: 1, mult: 0.7, skills: ['changquan', 'tantui'] },
  { name: '江洋大盗', minDanger: 2, mult: 1.0, skills: ['kuangfeng', 'feihuang'] },
  { name: '魔教喽啰', minDanger: 2, mult: 1.0, skills: ['heisha', 'xuesha'] },
  { name: '采花淫贼', minDanger: 2, mult: 1.05, skills: ['wuying', 'caoshang'] },
  { name: '吊睛白额虎', minDanger: 2, mult: 1.1, skills: ['kaibei'] },
  { name: '黑风寨寨主', minDanger: 3, mult: 1.2, skills: ['xuedao', 'hunyuan'] },
  { name: '西域番僧', minDanger: 3, mult: 1.25, skills: ['jingang', 'xuedao'] },
  { name: '魔教香主', minDanger: 4, mult: 1.35, skills: ['xuehe', 'xuesha', 'meihua'] },
  { name: '血手人屠', minDanger: 4, mult: 1.5, skills: ['heisha', 'xuedao', 'shenxing'] },
  { name: '魔教护法', minDanger: 5, mult: 1.7, skills: ['xuanming', 'beiming', 'baoyu'] },
];
