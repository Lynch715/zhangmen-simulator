import type { Alignment, Disciple, Rank } from '../engine/types';

type Gender = Disciple['gender'];

interface Outline {
  id: string;
  d: string;
}

interface Face {
  id: string;
  gender: Gender;
  cheek?: number;
  jaw?: number;
  chin?: number;
  d?: string;
}

interface Brow extends Outline {
  gender?: Gender;
  aged?: string;
}

interface Eye extends Outline {
  gender?: Gender;
  lower?: string;
  aperture?: string;
}

interface Mouth extends Outline {
  gender?: Gender;
  lower?: string;
}

interface Hair {
  id: string;
  gender: Gender;
  back: string;
  front: string;
  strokes: string;
  fall?: string;
  updo?: boolean;
}

interface Headwear extends Outline {
  rank: Rank;
  trim: string;
  material: 'cloth' | 'wood' | 'jade' | 'brass';
}

interface Collar {
  id: string;
  fold: string;
  facing: string;
  seam: string;
}

interface Cloth {
  id: string;
  alignment: Alignment;
  mineral: 'azurite' | 'malachite' | 'ochre' | 'tea' | 'indigo' | 'charcoal';
}

// Work on the reference plate (160 × 200), centred at x=80.
// Brows, eyelids, front locks, hair strokes and hanging locks describe the left side.
export const FACES: Face[] = [
  { id: 'squared', gender: '男', cheek: 96, jaw: 121, chin: 124 },
  { id: 'long', gender: '男', cheek: 97, jaw: 123, chin: 126 },
  { id: 'broad', gender: '男', cheek: 94, jaw: 120, chin: 124 },
  { id: 'soft', gender: '女', cheek: 97, jaw: 117, chin: 122 },
  { id: 'oval', gender: '女', cheek: 96, jaw: 118, chin: 123 },
  { id: 'heart', gender: '女', cheek: 94, jaw: 116, chin: 121 },
];

export const BROWS: Brow[] = [
  { id: 'sword', gender: '男', d: 'M76 81.5L56 77L57 79.5L76 84Z', aged: 'M76 81.5L56 80L57 82.5L76 84Z' },
  {
    id: 'heavy',
    gender: '男',
    d: 'M76 80.5Q66 78.75 55 77L57 80Q66 81.75 76 84.5Z',
    aged: 'M76 80.5Q66 79.75 55 80L57 83Q66 81.75 76 84.5Z',
  },
  { id: 'straight', gender: '男', d: 'M76 80.5L56 79L58 81L76 83.5Z', aged: 'M76 80.5L56 82L58 84L76 83.5Z' },
  {
    id: 'slant',
    gender: '男',
    d: 'M76 82.5Q67 77.75 57 76L58 78Q67 79.75 76 85.5Z',
    aged: 'M76 82.5Q67 79.75 57 79L58 81Q67 80.75 76 85.5Z',
  },
  { id: 'willow', gender: '女', d: 'M75 82Q67 77 57 80', aged: 'M75 82Q67 77 57 83' },
  { id: 'arched', gender: '女', d: 'M75 83Q65 75 57 80', aged: 'M75 83Q65 75 57 83' },
  { id: 'pale', gender: '女', d: 'M75 81.5Q67 78.5 58 81', aged: 'M75 81.5Q67 78.5 58 84' },
  { id: 'rising', gender: '女', d: 'M76 83Q66 76 56 79', aged: 'M76 83Q66 76 56 82' },
];

export const EYES: Eye[] = [
  {
    id: 'phoenix',
    gender: '男',
    d: 'M75 91.65Q66 87.53 57 88.28',
    lower: 'M74 92.03Q65 93.53 58 89.4',
    aperture: 'M75 91.65Q66 87.53 57 88.28L58 89.4Q65 93.53 74 92.03Z',
  },
  {
    id: 'narrow',
    gender: '男',
    d: 'M75 91.28Q66 88.65 57 89.03',
    lower: 'M74 91.65Q65 92.78 58 89.78',
    aperture: 'M75 91.28Q66 88.65 57 89.03L58 89.78Q65 92.78 74 91.65Z',
  },
  {
    id: 'quiet',
    gender: '男',
    d: 'M75 91.65Q66 87.9 57 89.03',
    lower: 'M74 91.65Q65 93.15 58 90.15',
    aperture: 'M75 91.65Q66 87.9 57 89.03L58 90.15Q65 93.15 74 91.65Z',
  },
  {
    id: 'stern',
    gender: '男',
    d: 'M75 92.03Q66 87.15 57 87.9',
    lower: 'M74 92.4Q65 93.53 58 89.03',
    aperture: 'M75 92.03Q66 87.15 57 87.9L58 89.03Q65 93.53 74 92.4Z',
  },
  {
    id: 'almond',
    gender: '女',
    d: 'M75 90.9Q67 86.78 57.5 90.15',
    lower: 'M74 91.65Q66 94.28 58 90.53',
    aperture: 'M75 90.9Q67 86.78 57.5 90.15L58 90.53Q66 94.28 74 91.65Z',
  },
  {
    id: 'round',
    gender: '女',
    d: 'M75 91.28Q67 86.03 57.5 90.15',
    lower: 'M74 92.03Q66 95.4 58 90.53',
    aperture: 'M75 91.28Q67 86.03 57.5 90.15L58 90.53Q66 95.4 74 92.03Z',
  },
  {
    id: 'bright',
    gender: '女',
    d: 'M75 90.53Q67 86.4 57.5 89.78',
    lower: 'M74 91.28Q66 93.9 58 90.15',
    aperture: 'M75 90.53Q67 86.4 57.5 89.78L58 90.15Q66 93.9 74 91.28Z',
  },
  {
    id: 'downcast',
    gender: '女',
    d: 'M75 90.9Q67 87.15 57.5 90.9',
    lower: 'M74 91.65Q66 94.65 58 91.28',
    aperture: 'M75 90.9Q67 87.15 57.5 90.9L58 91.28Q66 94.65 74 91.65Z',
  },
];

export const NOSES: Outline[] = [
  { id: 'straight', d: 'M80 91Q78 98 76 104Q80 106.5 84 104' },
  { id: 'fine', d: 'M80 93Q79 99 77 103Q80 105 83 103.5' },
  { id: 'strong', d: 'M80 91Q78 98 75.5 104Q80 107 84.5 104' },
];

export const MOUTHS: Mouth[] = [
  { id: 'even', gender: '男', d: 'M73 113Q80 114.5 87 113', lower: 'M77 117Q80 118 83 117' },
  { id: 'firm', gender: '男', d: 'M73 113.5Q80 112.5 87 113.5', lower: 'M77 117Q80 118 83 117' },
  { id: 'smile', gender: '男', d: 'M73 112.5Q80 115 87 112.5', lower: 'M77 117Q80 118.5 83 117' },
  { id: 'small', gender: '女', d: 'M74 113Q80 110.5 86 113Q80 117 74 113Z' },
  { id: 'bow', gender: '女', d: 'M73.5 113Q77 111 80 112Q83 111 86.5 113Q80 116.8 73.5 113Z' },
  { id: 'petal', gender: '女', d: 'M75 112.5Q80 110.6 85 112.5Q80 116 75 112.5Z' },
];

export const HAIR: Hair[] = [
  {
    id: 'warrior-knot',
    gender: '男',
    back: 'M70 47C70 42 74 39 80 39C86 39 90 42 90 47C90 52 85 55 80 55C75 55 70 52 70 47Z',
    front: 'M80 53C61 53 47 63 47 88C50 81 52 71 58 67Q68 62 80 63',
    strokes: 'M79 55Q65 58 53 74',
  },
  {
    id: 'bound-tail',
    gender: '男',
    back: 'M70 49Q68 41 76 38Q82 35 88 41Q94 47 87 53Q81 57 70 49Z',
    front: 'M80 52C60 53 47 64 47 88C50 81 53 71 58 67Q69 62 80 62',
    strokes: 'M79 55Q64 58 53 74M70 58Q61 62 56 67',
  },
  {
    id: 'wind-swept',
    gender: '男',
    back: 'M71 48Q70 40 78 39Q89 38 91 45Q90 52 80 55Q73 55 71 48Z',
    front: 'M80 54C60 53 46.5 65 47 88Q51 78 54 72Q63 64 80 64',
    strokes: 'M78 56Q64 59 52 75',
  },
  {
    id: 'tao-knot',
    gender: '男',
    back: 'M73 49Q69 43 74 37Q80 32 86 37Q91 44 86 52Q80 57 73 49Z',
    front: 'M80 52C59 52 47 66 47 88Q51 77 56 70Q64 63 80 63',
    strokes: 'M78 55Q62 58 52 76M68 59Q60 63 56 68',
  },
  {
    id: 'low-queue',
    gender: '男',
    back: 'M68 48Q70 39 79 40Q90 40 92 48Q91 54 79 55Q69 55 68 48Z',
    front: 'M80 53C59 54 46 66 47 88Q51 78 55 73Q66 64 80 63',
    strokes: 'M78 55Q62 60 52 75',
  },
  {
    id: 'ribbon-tail',
    gender: '男',
    back: 'M70 48Q67 41 77 38Q87 36 90 45Q89 53 79 55Q73 55 70 48Z',
    front: 'M80 53C61 52 47 63 47 88Q50 79 56 71Q65 64 80 62',
    strokes: 'M79 55Q64 57 52 75M70 58Q62 61 56 67',
  },
  {
    id: 'high-coil',
    gender: '女',
    back: 'M77 49C76 41 91 34 101 36C110 38 108 46 99 51C91 56 77 56 77 49ZM99 38C98 33 108 30 113 33C117 37 112 42 106 42Z',
    front: 'M80 53C59 53 46 65 50 92Q54 78 61 72Q70 65 80 64',
    strokes: 'M79 55Q65 57 55 76M70 58Q64 61 61 66',
  },
  {
    id: 'double-coil',
    gender: '女',
    back: 'M62 50C53 48 53 38 61 35C70 31 77 38 74 45Q72 52 62 50ZM98 50C107 48 107 38 99 35C90 31 83 38 86 45Q88 52 98 50Z',
    front: 'M80 53C60 51 47 65 50 90Q56 76 62 71Q70 65 80 65',
    strokes: 'M79 55Q64 59 55 74',
  },
  {
    id: 'veil-loose',
    gender: '女',
    back: 'M72 54Q67 48 73 43Q80 39 88 44Q93 49 88 55Z',
    front: 'M80 53C60 52 46 66 50 92Q55 76 62 70Q70 64 80 63',
    strokes: 'M79 55Q65 58 55 74',
    fall: 'M50 84C45 112 47 133 40 154L56 150C54 126 60 110 56 96Z',
  },
  {
    id: 'low-braid',
    gender: '女',
    back: 'M72 53Q69 46 77 43Q85 41 90 47Q92 52 87 55Z',
    front: 'M80 53C60 53 47 67 50 90Q56 77 63 70Q72 64 80 63',
    strokes: 'M79 55Q63 58 55 74M69 58Q63 62 60 67',
    fall: 'M51 83Q44 107 52 118Q46 126 49 135Q44 142 48 148Q44 158 50 164Q58 159 56 149Q61 140 56 134Q61 125 56 117Q59 102 56 91Z',
  },
  {
    id: 'twin-fall',
    gender: '女',
    back: 'M71 48Q72 39 80 39Q89 40 89 48Q88 56 80 55Q71 55 71 48Z',
    front: 'M80 53C60 51 46 65 50 92Q57 76 64 70Q71 65 80 64',
    strokes: 'M79 55Q63 57 55 76',
    fall: 'M49 86C46 111 48 126 43 146Q49 146 56 143Q53 119 58 96Z',
  },
  {
    id: 'side-knot',
    gender: '女',
    back: 'M82 51C76 46 84 38 92 34C103 30 111 34 108 42C104 51 90 55 82 51Z',
    front: 'M80 53C59 53 47 66 50 91Q54 79 62 72Q71 65 80 64',
    strokes: 'M79 55Q64 59 55 76M69 59Q63 62 60 67',
  },
  {
    id: 'round-chignon',
    gender: '女',
    updo: true,
    back: 'M64 47C64 40 71 36 80 36C89 36 96 40 96 47C96 54 89 58 80 58C71 58 64 54 64 47Z',
    front: 'M80 53C60 52 46 65 50 91Q55 77 61 71Q70 65 80 64',
    strokes: 'M79 55Q64 58 55 76',
  },
  {
    id: 'coiled-chignon',
    gender: '女',
    updo: true,
    back: 'M61 48Q62 40 70 38Q75 34 80 37Q85 34 90 38Q98 40 99 48Q96 56 80 57Q64 56 61 48Z',
    front: 'M80 53C59 52 47 66 50 91Q55 78 62 71Q71 65 80 64',
    strokes: 'M79 55Q64 57 55 75M70 58Q63 62 59 68',
  },
];

export const HEADWEAR: Headwear[] = [
  {
    id: 'cloth-band',
    rank: '外门',
    material: 'cloth',
    d: 'M69 52Q80 50.5 91 52L91 55Q80 53 69 55Z',
    trim: 'M90 54Q99 56 105 64',
  },
  {
    id: 'tied-ribbon',
    rank: '外门',
    material: 'cloth',
    d: 'M69 52Q80 50.5 91 52L91 55Q80 53 69 55Z',
    trim: 'M90 54Q103 58 108 69',
  },
  {
    id: 'wood-pin',
    rank: '内门',
    material: 'wood',
    d: 'M61 47L105 44L105 46L61 49Z',
    trim: 'M104 44Q108 42 110 44L110 46L105 46Z',
  },
  {
    id: 'headwrap',
    rank: '内门',
    material: 'wood',
    d: 'M62 47L103 44L104 46L62 49Z',
    trim: 'M101 44L107 42L109 44L107 46Z',
  },
  {
    id: 'jade-pin',
    rank: '亲传',
    material: 'jade',
    d: 'M59 49L104 44L104 46L59 51Z',
    trim: 'M103 44Q109 41 112 42Q113 45 109 47L103 46Z',
  },
  {
    id: 'jade-fork',
    rank: '亲传',
    material: 'jade',
    d: 'M59 48L104 44L105 46L59 50Z',
    trim: 'M103 44L110 40L112 42L109 45L113 44L113 46L104 47Z',
  },
  {
    id: 'brass-coronet',
    rank: '长老',
    material: 'brass',
    d: 'M58 49L106 43L106 45L58 51Z',
    trim: 'M104 43Q110 40 112 42Q113 45 107 46Z',
  },
  {
    id: 'crest-coronet',
    rank: '掌门',
    material: 'brass',
    d: 'M59 48L105 43L105 45L59 50Z',
    trim: 'M104 43Q110 38 114 40Q113 43 110 44L115 43Q114 47 108 47Z',
  },
];

export const BEARDS: Outline[] = [
  { id: 'split-moustache', d: 'M69 111Q74 107 80 109Q86 107 91 111Q86 112 80 111Q74 112 69 111Z' },
  { id: 'chin-tuft', d: 'M74 119Q80 122 86 119Q85 132 80 142Q75 132 74 119Z' },
  {
    id: 'long-fork',
    d: 'M72 118Q80 123 88 118C88 130 84 145 80 151C76 145 72 130 72 118ZM69 111Q74 107 80 109Q86 107 91 111Q86 112 80 111Q74 112 69 111Z',
  },
  {
    id: 'trimmed',
    d: 'M52 103Q60 120 72 119Q80 125 88 119Q100 120 108 103Q104 120 95 125Q80 135 65 125Q56 120 52 103Z',
  },
  {
    id: 'three-point',
    d: 'M61 108Q64 118 72 120Q70 129 65 135Q64 121 61 108ZM74 119Q80 122 86 119Q84 137 80 144Q76 137 74 119ZM99 108Q96 118 88 120Q90 129 95 135Q96 121 99 108Z',
  },
];

export const COLLARS: Collar[] = [
  {
    id: 'crossed',
    facing: 'M66 141L80 168L94 141',
    fold: 'M61 144L84 194M99 144L80 167',
    seam: 'M61 144L84 194M99 144L80 167',
  },
  {
    id: 'lapelled',
    facing: 'M65 140L80 169L95 140',
    fold: 'M60 144L85 196M100 144L80 168',
    seam: 'M60 144L85 196M100 144L80 168',
  },
  {
    id: 'wrapped',
    facing: 'M65 142Q72 157 80 166Q88 157 95 142',
    fold: 'M60 145Q73 172 87 194M100 145Q90 158 80 166',
    seam: 'M60 145Q73 172 87 194M100 145Q90 158 80 166',
  },
  {
    id: 'standing',
    facing: 'M66 140L80 166L94 140',
    fold: 'M61 144L84 192M99 144L80 166',
    seam: 'M61 144L84 192M99 144L80 166',
  },
  {
    id: 'layered',
    facing: 'M65 141L80 169L95 141',
    fold: 'M59 144L85 194M101 144L80 168',
    seam: 'M59 144L85 194M101 144L80 168',
  },
  {
    id: 'mantled',
    facing: 'M65 141Q71 157 80 168Q89 157 95 141',
    fold: 'M60 144Q70 167 86 196M100 144L80 168',
    seam: 'M60 144Q70 167 86 196M100 144L80 168',
  },
];

export const CLOTHS: Cloth[] = [
  { id: 'malachite', alignment: '正', mineral: 'malachite' },
  { id: 'azurite', alignment: '正', mineral: 'azurite' },
  { id: 'ochre', alignment: '中', mineral: 'ochre' },
  { id: 'tea', alignment: '中', mineral: 'tea' },
  { id: 'indigo', alignment: '邪', mineral: 'indigo' },
  { id: 'charcoal', alignment: '邪', mineral: 'charcoal' },
];
