import type { GameState, Move, PlayerId } from './engine';
import type { Loadout } from '../skins/types';

/**
 * 실시간 온라인 1:1 대전용 WebSocket 프로토콜 명세.
 * 서버 권위(server-authoritative) 구조: 난수(rng)와 턴 타이머는 소켓 서버가 관리하고,
 * 클라이언트는 수(Move) 의도만 전송한다.
 *
 * 참고: Vercel 정적/서버리스 환경에서는 영속 WebSocket 서버를 직접 구동할 수 없으므로,
 * 이 프로토콜을 구현하는 별도 소켓 서버(예: Node ws / Fly.io / Cloud Run / Cloudflare Durable Objects)에 연결한다.
 */

export interface MatchConfig {
  turnMs: number;
}

export interface RoomInfo {
  roomCode: string;
  seat: PlayerId;
  players: [string | null, string | null];
  loadouts: [Loadout | null, Loadout | null];
  config: MatchConfig;
}

export type ClientMessage =
  | { type: 'room:create'; name: string; loadout: Loadout; config: MatchConfig }
  | { type: 'room:join'; roomCode: string; name: string; loadout: Loadout }
  | { type: 'game:move'; seq: number; move: Move }
  | { type: 'game:rematch' }
  | { type: 'game:leave' }
  | { type: 'ping'; ts: number };

export type ServerMessage =
  | { type: 'room:joined'; room: RoomInfo }
  | { type: 'room:updated'; room: RoomInfo }
  | { type: 'game:start'; state: GameState; turnEndsAt: number; loadouts: [Loadout, Loadout] }
  | { type: 'game:state'; state: GameState; turnEndsAt: number; reason?: 'move' | 'timeout' }
  | { type: 'game:opponent_status'; connected: boolean }
  | { type: 'error'; code: 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'INVALID_MOVE' | 'NOT_YOUR_TURN'; message: string }
  | { type: 'pong'; ts: number; serverNow: number };
