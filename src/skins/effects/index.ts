import {
  playClockworkSound,
  playFlapSound,
  playMergeSound,
  playMorphSound,
  playPlace,
  playSparkSound,
  playStampSound,
  playStardustSound,
} from '../../audio/sound';
import type { Skin } from '../types';
import { PopEffect, RippleEffect, StampEffect, SystemWarpEffect } from './BasicEffects';
import { ClockworkEffect } from './ClockworkEffect';
import { MergeEffect } from './MergeEffect';
import { SparkBurstEffect, StardustEffect } from './ParticleEffects';
import { ParticleMorphEffect } from './ParticleMorphEffect';
import { SplitFlapEffect } from './SplitFlapEffect';

/**
 * 시스템 강제 배치 전용 이펙트 (유저 장착 슬롯 아님)
 */
export const SYSTEM_WARP_EFFECT: Skin = {
  id: 'place.system-warp',
  slot: 'place',
  name: '시간 뒤틀림',
  desc: '정체 시 시스템이 생성하는 타일 연출',
  rarity: 'common',
  durationMs: 600,
  replacesNumber: true,
  Effect: SystemWarpEffect,
};

/**
 * 새 착수 이펙트 추가 방법:
 * 1) src/skins/effects/ 에 PlaceEffectProps 컴포넌트 1개 작성
 * 2) 이 배열에 1줄 등록 (Tile/Board/Replay/SkinModal 자동 연동)
 */
export const PLACE_SKINS: Skin[] = [
  {
    id: 'place.pop',
    slot: 'place',
    name: '탄성 팝',
    desc: '경쾌하게 안착하는 깔끔한 기본 연출',
    rarity: 'common',
    className: 'fx-place-pop',
    durationMs: 460,
    replacesNumber: true,
    Effect: PopEffect,
    playSound: playPlace,
  },
  {
    id: 'place.morph',
    slot: 'place',
    name: '입자 재구성',
    desc: '이전 숫자가 입자로 흩어졌다가 다시 모여 새 숫자를 이룸',
    rarity: 'legendary',
    unlockHint: '초고수 AI 1승 달성',
    className: 'fx-place-morph',
    durationMs: 620,
    replacesNumber: true,
    Effect: ParticleMorphEffect,
    playSound: playMorphSound,
  },
  {
    id: 'place.spark',
    slot: 'place',
    name: '불꽃 스파크',
    desc: '타일 중심에서 금빛 불꽃 파편 16개가 고속 방사형으로 폭발',
    rarity: 'epic',
    unlockHint: '중급 AI 1승 달성',
    className: 'fx-place-spark',
    durationMs: 560,
    replacesNumber: true,
    Effect: SparkBurstEffect,
    playSound: playSparkSound,
  },
  {
    id: 'place.stardust',
    slot: 'place',
    name: '별가루 산개',
    desc: '반짝이는 별빛 입자 14개가 회전하며 우아하게 흩어짐',
    rarity: 'legendary',
    unlockHint: '초고수 AI 1승 달성',
    className: 'fx-place-stardust',
    durationMs: 600,
    replacesNumber: true,
    Effect: StardustEffect,
    playSound: playStardustSound,
  },
  {
    id: 'place.flap',
    slot: 'place',
    name: '스플릿-플랩',
    desc: '기계식 플립 시계처럼 이전 숫자가 찰칵 접히며 전환',
    rarity: 'rare',
    unlockHint: '초보 AI 1승 달성',
    className: 'fx-place-flap',
    durationMs: 520,
    replacesNumber: true,
    Effect: SplitFlapEffect,
    playSound: playFlapSound,
  },
  {
    id: 'place.clockwork',
    slot: 'place',
    name: '시계침 회전',
    desc: '12시간 다이얼 시침이 실제 각도로 회전하며 숫자가 안착',
    rarity: 'epic',
    unlockHint: '중급 AI 1승 달성',
    className: 'fx-place-clockwork',
    durationMs: 600,
    replacesNumber: true,
    Effect: ClockworkEffect,
    playSound: playClockworkSound,
  },
  {
    id: 'place.merge',
    slot: 'place',
    name: '숫자 합체',
    desc: '더하는 숫자가 기존 숫자로 충돌·융합하며 충격파 발생',
    rarity: 'epic',
    unlockHint: '고수 AI 1승 달성',
    className: 'fx-place-merge',
    durationMs: 560,
    replacesNumber: true,
    Effect: MergeEffect,
    playSound: playMergeSound,
  },
  {
    id: 'place.stamp',
    slot: 'place',
    name: '황동 각인',
    desc: '금속 도장처럼 묵직하게 찍히며 황동 프레임 잔상 생성',
    rarity: 'rare',
    unlockHint: '누적 5승 달성',
    className: 'fx-place-stamp',
    durationMs: 540,
    replacesNumber: true,
    Effect: StampEffect,
    playSound: playStampSound,
  },
  {
    id: 'place.ripple',
    slot: 'place',
    name: '시계 파동',
    desc: '타일 중심에서 정밀 이중 파동이 부드럽게 확산',
    rarity: 'common',
    className: 'fx-place-ripple',
    durationMs: 560,
    replacesNumber: true,
    Effect: RippleEffect,
    playSound: playPlace,
  },
];
