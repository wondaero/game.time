import type { PlayerId } from '../game/engine';
import { PLACE_SKINS } from './effects';
import type { Loadout, Skin, SkinSlot } from './types';

/**
 * 시계공방(Horological) 통합 스킨 레지스트리.
 * 카드 스킨은 src/skins/cards/, 착수 이펙트는 src/skins/effects/ 에서 플러그인으로 관리한다.
 */
const BOARD_AND_OTHER_SKINS: Skin[] = [
  /* ---------- BOARD THEMES ---------- */
  {
    id: 'board.chronolabyrinth',
    slot: 'board',
    name: '시계 미궁 (A안)',
    desc: '회전하는 황동 톱니바퀴와 천문 궤도가 살아 움직이는 다크 호롤로지',
    rarity: 'legendary',
    theme: 'dark',
    swatch: ['#0a101c', '#182438', '#e8c87a'],
    vars: {
      '--bg-0': '#070c16',
      '--bg-1': '#0e1726',
      '--bg-2': '#172338',
      '--surface': 'rgba(18, 28, 44, 0.88)',
      '--surface-raised': 'rgba(26, 39, 60, 0.94)',
      '--text': '#f5efe2',
      '--muted': 'rgba(245, 239, 226, 0.66)',
      '--faint': 'rgba(245, 239, 226, 0.34)',
      '--line': 'rgba(232, 200, 122, 0.16)',
      '--line-strong': 'rgba(232, 200, 122, 0.34)',
      '--brass': '#e8c87a',
      '--brass-dim': 'rgba(232, 200, 122, 0.42)',
      '--p0': '#f0a64b',
      '--p1': '#5cd2e6',
      '--system': '#e8c87a',
      '--tile': 'rgba(14, 22, 36, 0.9)',
      '--tile-filled': 'rgba(24, 36, 56, 0.96)',
      '--tile-border': 'rgba(232, 200, 122, 0.2)',
      '--board-bg': 'rgba(10, 16, 28, 0.86)',
      '--bezel-top': '#3b3324',
      '--bezel-bot': '#151b28',
      '--num-color': '#f9f1df',
    },
  },
  {
    id: 'board.chronotower',
    slot: 'board',
    name: '황혼의 시계탑 (B안)',
    desc: '애니풍 황혼 시계탑·초승달·마법진 배경과 화사한 판타지 보드',
    rarity: 'legendary',
    theme: 'dark',
    swatch: ['#3f2558', '#86436a', '#ffd98a'],
    vars: {
      '--bg-0': '#1e1436',
      '--bg-1': '#311d4a',
      '--bg-2': '#4a2961',
      '--surface': 'rgba(42, 26, 66, 0.84)',
      '--surface-raised': 'rgba(58, 36, 88, 0.92)',
      '--text': '#fff6ee',
      '--muted': 'rgba(255, 238, 224, 0.72)',
      '--faint': 'rgba(255, 238, 224, 0.38)',
      '--line': 'rgba(255, 217, 138, 0.24)',
      '--line-strong': 'rgba(255, 217, 138, 0.48)',
      '--brass': '#ffd98a',
      '--brass-dim': 'rgba(255, 217, 138, 0.48)',
      '--p0': '#ff9f5a',
      '--p1': '#6be6ff',
      '--system': '#ffd98a',
      '--tile': 'rgba(34, 21, 56, 0.86)',
      '--tile-filled': 'rgba(64, 39, 98, 0.94)',
      '--tile-border': 'rgba(255, 217, 138, 0.3)',
      '--board-bg': 'rgba(26, 16, 44, 0.82)',
      '--bezel-top': '#6e4c85',
      '--bezel-bot': '#2a1a42',
      '--num-color': '#fff9ef',
    },
  },
  {
    id: 'board.obsidian',
    slot: 'board',
    name: '흑요석 천문시계',
    desc: '깊은 흑요석 슬레이트와 황동 베젤',
    rarity: 'common',
    theme: 'dark',
    swatch: ['#0d1014', '#1e242d', '#d4af6a'],
    vars: {
      '--bg-0': '#0b0d11',
      '--bg-1': '#12161d',
      '--bg-2': '#1a202a',
      '--surface': '#151921',
      '--surface-raised': '#1d232e',
      '--text': '#f3eee4',
      '--muted': 'rgba(243, 238, 228, 0.62)',
      '--faint': 'rgba(243, 238, 228, 0.3)',
      '--line': 'rgba(243, 238, 228, 0.11)',
      '--line-strong': 'rgba(243, 238, 228, 0.24)',
      '--brass': '#d4af6a',
      '--brass-dim': 'rgba(212, 175, 106, 0.36)',
      '--p0': '#eb9846',
      '--p1': '#4cc4d4',
      '--system': '#d4af6a',
      '--tile': '#12161d',
      '--tile-filled': '#1e2531',
      '--tile-border': 'rgba(243, 238, 228, 0.09)',
      '--board-bg': '#0c0f14',
      '--bezel-top': '#272d38',
      '--bezel-bot': '#12161d',
      '--num-color': '#f5f0e6',
    },
  },
  {
    id: 'board.porcelain',
    slot: 'board',
    name: '백자 해시계',
    desc: '따뜻한 상아빛 도자기와 청동 각인 (라이트)',
    rarity: 'common',
    theme: 'light',
    swatch: ['#f3ede2', '#ffffff', '#946b2d'],
    vars: {
      '--bg-0': '#ece5d8',
      '--bg-1': '#f5f0e6',
      '--bg-2': '#e4dac9',
      '--surface': '#faf6ee',
      '--surface-raised': '#ffffff',
      '--text': '#1c1a17',
      '--muted': 'rgba(28, 26, 23, 0.62)',
      '--faint': 'rgba(28, 26, 23, 0.32)',
      '--line': 'rgba(28, 26, 23, 0.12)',
      '--line-strong': 'rgba(28, 26, 23, 0.24)',
      '--brass': '#946b2d',
      '--brass-dim': 'rgba(148, 107, 45, 0.35)',
      '--p0': '#c95c1e',
      '--p1': '#157d8f',
      '--system': '#8a5a18',
      '--tile': '#efe8dc',
      '--tile-filled': '#ffffff',
      '--tile-border': 'rgba(28, 26, 23, 0.11)',
      '--board-bg': '#e2d8c7',
      '--bezel-top': '#d8cbb4',
      '--bezel-bot': '#bfb096',
      '--num-color': '#1c1a17',
    },
  },
  {
    id: 'board.emerald',
    slot: 'board',
    name: '에메랄드 시계탑',
    desc: '깊은 짙녹색 다이얼과 엔틱 골드',
    rarity: 'rare',
    unlockHint: '초보 AI 1승 달성',
    theme: 'dark',
    swatch: ['#0a1612', '#152e26', '#d9b45b'],
    vars: {
      '--bg-0': '#07110e',
      '--bg-1': '#0d1d18',
      '--bg-2': '#152d25',
      '--surface': '#0f211b',
      '--surface-raised': '#162f27',
      '--text': '#f3efe6',
      '--muted': 'rgba(243, 239, 230, 0.62)',
      '--faint': 'rgba(243, 239, 230, 0.3)',
      '--line': 'rgba(243, 239, 230, 0.11)',
      '--line-strong': 'rgba(243, 239, 230, 0.24)',
      '--brass': '#d9b45b',
      '--brass-dim': 'rgba(217, 180, 91, 0.36)',
      '--p0': '#efa047',
      '--p1': '#5ad1be',
      '--system': '#e2c16b',
      '--tile': '#0e1e18',
      '--tile-filled': '#19352b',
      '--tile-border': 'rgba(243, 239, 230, 0.09)',
      '--board-bg': '#081410',
      '--bezel-top': '#1e3c31',
      '--bezel-bot': '#0c1b16',
      '--num-color': '#f5f0e4',
    },
  },
  {
    id: 'board.copper',
    slot: 'board',
    name: '적동 기계시계',
    desc: '어두운 에스프레소 주철과 적동 베젤',
    rarity: 'epic',
    unlockHint: '중급 AI 1승 달성',
    theme: 'dark',
    swatch: ['#140f0d', '#2b1f1a', '#d9895b'],
    vars: {
      '--bg-0': '#110c0a',
      '--bg-1': '#1a1310',
      '--bg-2': '#291d17',
      '--surface': '#1e1612',
      '--surface-raised': '#2a1f19',
      '--text': '#f6ede3',
      '--muted': 'rgba(246, 237, 227, 0.62)',
      '--faint': 'rgba(246, 237, 227, 0.3)',
      '--line': 'rgba(246, 237, 227, 0.11)',
      '--line-strong': 'rgba(246, 237, 227, 0.24)',
      '--brass': '#d9895b',
      '--brass-dim': 'rgba(217, 137, 91, 0.38)',
      '--p0': '#f0a250',
      '--p1': '#59c7cc',
      '--system': '#e39b6e',
      '--tile': '#1a1310',
      '--tile-filled': '#2f221b',
      '--tile-border': 'rgba(246, 237, 227, 0.09)',
      '--board-bg': '#120d0b',
      '--bezel-top': '#3a2820',
      '--bezel-bot': '#19120f',
      '--num-color': '#f8efe6',
    },
  },
  {
    id: 'board.celestial',
    slot: 'board',
    name: '시간의 주인',
    desc: '심해 사파이어 다이얼과 별빛 샴페인 골드',
    rarity: 'legendary',
    unlockHint: '고수 또는 초고수 AI 1승 달성',
    theme: 'dark',
    swatch: ['#09111e', '#162640', '#ebd08a'],
    vars: {
      '--bg-0': '#070d17',
      '--bg-1': '#0d1729',
      '--bg-2': '#162744',
      '--surface': '#101c31',
      '--surface-raised': '#172844',
      '--text': '#f6f4ee',
      '--muted': 'rgba(246, 244, 238, 0.64)',
      '--faint': 'rgba(246, 244, 238, 0.3)',
      '--line': 'rgba(246, 244, 238, 0.11)',
      '--line-strong': 'rgba(246, 244, 238, 0.24)',
      '--brass': '#ebd08a',
      '--brass-dim': 'rgba(235, 208, 138, 0.4)',
      '--p0': '#f2a44c',
      '--p1': '#5ed0ea',
      '--system': '#ebd08a',
      '--tile': '#0e192b',
      '--tile-filled': '#192b48',
      '--tile-border': 'rgba(235, 208, 138, 0.13)',
      '--board-bg': '#08101d',
      '--bezel-top': '#213657',
      '--bezel-bot': '#0c1627',
      '--num-color': '#fbf8f0',
    },
  },

  /* ---------- NUMBER STYLES ---------- */
  {
    id: 'number.classic',
    slot: 'number',
    name: '기하 산세리프',
    desc: '또렷한 아라비아 숫자',
    rarity: 'common',
    vars: { '--num-font': "'Outfit', Pretendard, sans-serif", '--num-weight': '700' },
  },
  {
    id: 'number.serif',
    slot: 'number',
    name: '시계판 세리프',
    desc: '고전 회중시계 문자판 서체',
    rarity: 'common',
    vars: { '--num-font': "'Noto Serif KR', Georgia, serif", '--num-weight': '900' },
  },
  {
    id: 'number.mono',
    slot: 'number',
    name: '크로노그래프',
    desc: '정밀 계기판 모노스페이스',
    rarity: 'rare',
    unlockHint: 'AI 누적 3승 달성',
    vars: { '--num-font': "'JetBrains Mono', 'Outfit', monospace", '--num-weight': '700' },
  },

  /* ---------- WIN FX ---------- */
  {
    id: 'win.gold',
    slot: 'win',
    name: '황금 각인',
    desc: '승리한 3칸이 황금빛으로 빛남',
    rarity: 'common',
    className: 'fx-win-gold',
  },
  {
    id: 'win.prism',
    slot: 'win',
    name: '천체 공명',
    desc: '초고수 격파자 전용 공명 연출',
    rarity: 'legendary',
    unlockHint: '초고수 AI 1승 달성',
    className: 'fx-win-prism',
  },

  /* ---------- LOSE FX ---------- */
  {
    id: 'lose.fade',
    slot: 'lose',
    name: '정지된 시간',
    desc: '고요하게 식어가는 연출',
    rarity: 'common',
    className: 'fx-lose-fade',
  },
];

const SKINS: Skin[] = [...PLACE_SKINS, ...BOARD_AND_OTHER_SKINS];
const BY_ID = new Map(SKINS.map((s) => [s.id, s]));

export const DEFAULT_LOADOUT: Loadout = {
  place: 'place.pop',
  board: 'board.obsidian',
  number: 'number.classic',
  win: 'win.gold',
  lose: 'lose.fade',
};

export const allSkins = () => SKINS;
export const skinsBySlot = (slot: SkinSlot) => SKINS.filter((s) => s.slot === slot);

/** 없는/구버전 ID 는 기본 스킨으로 안전하게 대체 */
export function getSkin(slot: SkinSlot, id: string | undefined): Skin {
  const s = id ? BY_ID.get(id) : undefined;
  return s && s.slot === slot ? s : BY_ID.get(DEFAULT_LOADOUT[slot])!;
}

export interface SkinView {
  theme: 'dark' | 'light';
  vars: Record<string, string>;
  placeSkin: [Skin, Skin];
  winFx: (winner: PlayerId) => string;
  loseFx: string;
}

export function resolveSkinView(viewer: Loadout, players: [Loadout, Loadout]): SkinView {
  const boardSkin = getSkin('board', viewer.board);
  const numberSkin = getSkin('number', viewer.number);
  const fx = (slot: SkinSlot, l: Loadout) => getSkin(slot, l[slot]).className ?? '';
  return {
    theme: boardSkin.theme ?? 'dark',
    vars: { ...boardSkin.vars, ...numberSkin.vars },
    placeSkin: [getSkin('place', players[0].place), getSkin('place', players[1].place)],
    winFx: (winner) => fx('win', players[winner]),
    loseFx: fx('lose', viewer),
  };
}
