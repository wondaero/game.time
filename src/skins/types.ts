import type { ComponentType } from 'react';
import type { Cell, PlayerId } from '../game/engine';

/**
 * 플러그인형 스킨 아키텍처
 *
 * 슬롯별 소유/표시 규칙:
 *  - card   : 손패 카드 외형 (온라인 대전 시 상대 화면에도 내 카드 외형이 보임)
 *  - place  : 카드를 보드에 놓을 때의 연출 컴포넌트 + 사운드 (상대 화면에도 보임)
 *  - board  : 보드/배경 테마 (보는 사람 본인 화면 전용)
 *  - number : 보드/카드 숫자 서체 (보는 사람 본인 화면 전용)
 *  - win    : 승리 시 3칸 강조 연출 (승자의 스킨이 양쪽에 보임)
 *  - lose   : 패배 모달 연출 (진 사람 본인 화면 전용)
 *
 * 공정성 원칙:
 *  - 일반 착수 연출 길이 상한 ≤ 650ms (climax 결정타 시에만 슬로우 배율 허용)
 *  - 연출 종료 후 타일은 항상 깔끔한 아라비아 숫자 가독성 유지
 */

export type SkinSlot = 'card' | 'place' | 'board' | 'number' | 'win' | 'lose';
export const SKIN_SLOTS: SkinSlot[] = ['card', 'place', 'board', 'number', 'win', 'lose'];

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface PlaceEffectProps {
  prevValue: Cell;
  added: number;
  value: number;
  by: PlayerId | 'system';
  /** 마지막 승리 결정타 슬로우모션 여부 */
  climax: boolean;
  /** 2인 로컬 양방향 모드 여부 (모서리 숫자를 가리지 않도록 경량화) */
  corners: boolean;
}

export interface CardOrnamentProps {
  value: number;
  selected: boolean;
}

export interface Skin {
  id: string;
  slot: SkinSlot;
  name: string;
  desc: string;
  rarity: Rarity;
  /** 추후 업적/상점 잠금 활성화 시 표시할 해금 조건 */
  unlockHint?: string;
  /** 보드 테마의 명암 모드 */
  theme?: 'dark' | 'light';
  /** 미리보기 스와치 색 [바탕, 표면, 포인트] */
  swatch?: [string, string, string];
  /** board / number / card: CSS 변수 주입 */
  vars?: Record<`--${string}`, string>;
  /** card / place / win / lose: CSS 클래스 */
  className?: string;
  /** place: 일반 착수 연출 시간(ms) */
  durationMs?: number;
  /** place: true면 연출 컴포넌트가 숫자 전환 자체를 직접 렌더링 (corners 모드 제외) */
  replacesNumber?: boolean;
  /** place: 타일 위에 마운트되는 착수 이펙트 React 컴포넌트 */
  Effect?: ComponentType<PlaceEffectProps>;
  /** place: 선택적 전용 사운드 훅 */
  playSound?: (value: number, isSecondPlayer: boolean) => void;
  /** card: 카드 내부 장식/프레임 오버레이 React 컴포넌트 */
  Ornament?: ComponentType<CardOrnamentProps>;
}

/** 슬롯별 장착 스킨 ID */
export type Loadout = Record<SkinSlot, string>;

export interface SkinStore {
  getOwned(): Promise<string[]>;
  getLoadout(): Promise<Loadout>;
  setLoadout(loadout: Loadout): Promise<void>;
}
