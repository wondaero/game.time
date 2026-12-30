import { useEffect, useState } from 'react';
import { playCardSelect } from '../audio/sound';
import {
  signInWithOAuth,
  signInWithUsername,
  signOutAccount,
  signUpWithUsername,
  updateServerSettings,
  type AuthAccount,
} from '../lib/online';
import { cls } from '../util';
import { IconX } from './Icons';

interface Props {
  account: AuthAccount | null;
  onAuthenticated: () => Promise<void>;
  onSignedOut: () => void;
  onClose: () => void;
}

export function AuthModal({ account, onAuthenticated, onSignedOut, onClose }: Props) {
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState(account?.nickname ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res =
        tab === 'signup'
          ? await signUpWithUsername(username, password, nickname)
          : await signInWithUsername(username, password);
      if (res.error) {
        setError(res.error);
      } else {
        await onAuthenticated();
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOAuth = async (provider: 'kakao' | 'google') => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const err = await signInWithOAuth(provider);
    if (err) {
      setError(err);
      setBusy(false);
    }
  };

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const row = await updateServerSettings({ nickname: trimmed });
    setBusy(false);
    if (!row) {
      setError('닉네임 저장에 실패했습니다.');
    } else {
      await onAuthenticated();
      setNotice('닉네임이 저장되었습니다.');
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    await signOutAccount();
    setBusy(false);
    onSignedOut();
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={onClose}>
      <div className="modal-sheet auth-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="modal-kicker">TWISTIME ACCOUNT · 실시간 1:1 &amp; 랭킹 동기화</p>
            <h2 id="auth-title">{account ? '내 계정' : '로그인 / 가입'}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="계정 창 닫기">
            <IconX />
          </button>
        </header>

        {account ? (
          <div className="auth-body">
            <div className="auth-status-card">
              <strong>{account.nickname}</strong>
              <small>온라인 랭킹 · 골드 · 스킨이 클라우드에 자동 저장됩니다.</small>
            </div>

            <form className="auth-form" onSubmit={handleSaveNickname}>
              <label className="auth-label">
                <span>닉네임 (랭킹 표시명)</span>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={20}
                  placeholder="닉네임 입력"
                  className="auth-input"
                />
              </label>
              {error && <p className="auth-msg err">{error}</p>}
              {notice && <p className="auth-msg ok">{notice}</p>}
              <button type="submit" className="btn-primary full" disabled={busy || !nickname.trim()}>
                닉네임 저장
              </button>
            </form>

            <button type="button" className="btn-secondary full" onClick={handleSignOut} disabled={busy}>
              로그아웃 (게스트로 전환)
            </button>
          </div>
        ) : (
          <div className="auth-body">
            <div className="auth-oauth-row">
              <button
                type="button"
                className="oauth-btn kakao"
                disabled={busy}
                onClick={() => {
                  playCardSelect();
                  void handleOAuth('kakao');
                }}
              >
                카카오로 계속하기
              </button>
              <button
                type="button"
                className="oauth-btn google"
                disabled={busy}
                onClick={() => {
                  playCardSelect();
                  void handleOAuth('google');
                }}
              >
                Google로 계속하기
              </button>
            </div>

            <div className="auth-divider">
              <span>또는 아이디로 간편 시작</span>
            </div>

            <div className="skin-tabs auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                className={cls('skin-tab', tab === 'login' && 'active')}
                onClick={() => {
                  playCardSelect();
                  setTab('login');
                  setError(null);
                }}
              >
                로그인
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signup'}
                className={cls('skin-tab', tab === 'signup' && 'active')}
                onClick={() => {
                  playCardSelect();
                  setTab('signup');
                  setError(null);
                }}
              >
                아이디 가입 (이메일 없음)
              </button>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              <label className="auth-label">
                <span>아이디 (영문/숫자 3~18자)</span>
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="예: chrono_king"
                  className="auth-input"
                  required
                />
              </label>

              <label className="auth-label">
                <span>비밀번호 (6자 이상)</span>
                <input
                  type="password"
                  autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="auth-input"
                  required
                />
              </label>

              {tab === 'signup' && (
                <label className="auth-label">
                  <span>닉네임 (선택 · 미입력 시 아이디 사용)</span>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={20}
                    placeholder="랭킹에 표시될 이름"
                    className="auth-input"
                  />
                </label>
              )}

              {tab === 'signup' && (
                <p className="auth-hint">
                  이메일 없이 즉시 가입됩니다. 비밀번호 분실 시 복구가 불가하니 카카오/구글 로그인을 권장합니다.
                </p>
              )}

              {error && <p className="auth-msg err">{error}</p>}

              <button type="submit" className="btn-primary full" disabled={busy}>
                {busy ? '처리 중…' : tab === 'signup' ? '가입하고 시작하기' : '로그인'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
