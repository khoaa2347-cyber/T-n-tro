import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  Gem,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  Server,
  Shield,
  Smartphone,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import {
  UPCOMING_SKINS,
  WEAPON_CATALOG,
  WEAPON_SKIN_CATALOG,
  WEAPON_SKIN_ORDER,
} from '../game/weaponShop';
import { signInWithGooglePopup, signOutFirebase } from '../firebase';
import {
  isCapacitorNative,
  readCustomNativeServerUrl,
  sanitizeCustomServerUrl,
  writeCustomNativeServerUrl,
} from '../utils/nativeRuntime';
import {
  isUsingLocalDeviceAccounts,
  loginAccountWithCode,
  loginAccountWithPassword,
  logoutAccount,
  registerAccountWithCode,
  sendEmailVerificationCode,
  setMemorySessionToken,
  syncFirebaseGoogleLogin,
  type SafeSelfUser,
} from '../services/apiClient';

interface AccountModalProps {
  open: boolean;
  user: SafeSelfUser | null;
  onAuthSuccess: (user: SafeSelfUser) => void;
  onLoggedOut: () => void;
  onClose: () => void;
}

type AuthTab = 'login_code' | 'login_pass' | 'register';

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  user,
  onAuthSuccess,
  onLoggedOut,
  onClose,
}) => {
  const [tab, setTab] = useState<AuthTab>('login_code');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [codeSentInfo, setCodeSentInfo] = useState<string | null>(null);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [otpPurposeSent, setOtpPurposeSent] = useState<'login' | 'register' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedTag, setCopiedTag] = useState(false);
  const isNativeApp = isCapacitorNative();
  const [serverPanelOpen, setServerPanelOpen] = useState(false);
  const [activeServerUrl, setActiveServerUrl] = useState(() =>
    isNativeApp ? readCustomNativeServerUrl() : '',
  );
  const [serverUrlInput, setServerUrlInput] = useState(() =>
    isNativeApp ? readCustomNativeServerUrl() : '',
  );
  const [serverFeedback, setServerFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const otpBannerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && isNativeApp) {
      const saved = readCustomNativeServerUrl();
      setActiveServerUrl(saved);
      setServerUrlInput(saved);
      setServerFeedback(null);
    }
  }, [open, isNativeApp]);

  useEffect(() => {
    if (codeSentInfo && otpBannerRef.current) {
      otpBannerRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [codeSentInfo, otpPurposeSent]);

  if (!open) return null;

  const resetOtpFeedback = () => {
    setCodeSentInfo(null);
    setPreviewOtp(null);
    setOtpPurposeSent(null);
  };

  const switchTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setError(null);
    setCode('');
    resetOtpFeedback();
  };

  const handleSendCode = async (purpose: 'login' | 'register') => {
    setError(null);
    resetOtpFeedback();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    setBusy(true);
    try {
      const res = await sendEmailVerificationCode(cleanEmail, purpose);
      setOtpPurposeSent(purpose);
      if (res.isLocalDeviceMode && res.previewCode) {
        setPreviewOtp(res.previewCode);
        setCodeSentInfo(
          'Chế độ tài khoản trên máy (APK) — dùng mã OTP 6 số bên dưới để xác thực ngay.',
        );
      } else if (res.sentViaSmtp) {
        setCodeSentInfo(
          `Đã gửi mã OTP 6 số tới ${res.email}. Kiểm tra hộp thư đến hoặc thư rác.`,
        );
      } else if (res.previewCode) {
        setPreviewOtp(res.previewCode);
        setCodeSentInfo(
          res.smtpFailed
            ? `Không gửi được email qua SMTP — hệ thống đã cấp mã OTP trực tiếp cho ${res.email} bên dưới.`
            : `Mã OTP 6 số đã được tạo cho ${res.email} (máy chủ chưa cấu hình SMTP — dùng mã bên dưới).`,
        );
      } else {
        setCodeSentInfo(`Đã gửi mã xác thực tới ${res.email}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gửi được mã xác thực.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginWithCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanCode = code.replace(/\s+/g, '');
    if (!email.trim() || !/^\d{6}$/.test(cleanCode)) {
      setError('Vui lòng nhập đầy đủ Email và mã xác thực 6 số.');
      return;
    }
    setBusy(true);
    try {
      const loggedIn = await loginAccountWithCode({
        email: email.trim(),
        code: cleanCode,
        displayName: displayName.trim() || undefined,
      });
      await signOutFirebase();
      resetOtpFeedback();
      setCode('');
      setPassword('');
      onAuthSuccess(loggedIn);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginWithPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Vui lòng nhập Email và mật khẩu.');
      return;
    }
    setBusy(true);
    try {
      const loggedIn = await loginAccountWithPassword({
        email: email.trim(),
        password,
      });
      await signOutFirebase();
      resetOtpFeedback();
      setCode('');
      setPassword('');
      onAuthSuccess(loggedIn);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) {
      setError('Tên nhân vật cần ít nhất 2 ký tự.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('Vui lòng nhập email hợp lệ.');
      return;
    }
    const cleanCode = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Vui lòng bấm "Gửi Mã" và nhập đúng mã xác thực 6 chữ số.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    setBusy(true);
    try {
      const created = await registerAccountWithCode({
        email: email.trim(),
        code: cleanCode,
        displayName: displayName.trim(),
        password,
      });
      await signOutFirebase();
      resetOtpFeedback();
      setCode('');
      setPassword('');
      onAuthSuccess(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng ký tài khoản thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setBusy(true);
    try {
      const { idToken } = await signInWithGooglePopup();
      const synced = await syncFirebaseGoogleLogin(idToken);
      resetOtpFeedback();
      onAuthSuccess(synced);
    } catch (err) {
      if (isCapacitorNative()) {
        setError(
          'Trên ứng dụng Android APK, đăng nhập Google popup bị WebView hạn chế. Vui lòng dùng tab Mã Email (OTP) hoặc Mật khẩu ở trên.',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Đăng nhập Google thất bại.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await logoutAccount().catch(() => {});
      setCode('');
      setPassword('');
      setError(null);
      resetOtpFeedback();
      onLoggedOut();
    } finally {
      setBusy(false);
    }
  };

  const handleCopyTag = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.playerTag);
      setCopiedTag(true);
      window.setTimeout(() => setCopiedTag(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleApplyServerUrl = async (rawUrl: string) => {
    setServerFeedback(null);
    setError(null);
    const prevUrl = activeServerUrl;
    const check = sanitizeCustomServerUrl(rawUrl);
    if (!check.ok) {
      setServerFeedback({ type: 'err', text: check.error });
      return;
    }
    const modeChanged = check.url !== prevUrl;
    if (modeChanged) {
      if (user) {
        await logoutAccount().catch(() => {});
      }
      setMemorySessionToken(null);
      resetOtpFeedback();
      setCode('');
      setPassword('');
    }
    const saved = writeCustomNativeServerUrl(check.url);
    if (!saved.ok) {
      setServerFeedback({ type: 'err', text: saved.error });
      return;
    }
    setActiveServerUrl(saved.url);
    setServerUrlInput(saved.url);
    setServerFeedback({
      type: 'ok',
      text: saved.url
        ? `Đã chuyển sang máy chủ Online: ${saved.url}`
        : 'Đã chuyển về chế độ lưu tài khoản trên máy (Offline APK).',
    });
    if (modeChanged && user) {
      onLoggedOut();
    }
  };

  const renderNativeServerSettings = () => {
    if (!isNativeApp) return null;
    const localMode = isUsingLocalDeviceAccounts();
    return (
      <div className="pt-2.5 border-t border-[#4a3c2d]">
        <button
          type="button"
          data-testid="native-server-settings-toggle"
          onClick={() => setServerPanelOpen((v) => !v)}
          className="w-full min-h-[44px] px-3 py-2 rounded-sm border border-[#4a3c2d] bg-[#17121b] hover:border-[#8f6c3d] flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0 text-xs">
            {localMode ? (
              <Smartphone className="w-4 h-4 text-[#8fd4a0] shrink-0" />
            ) : (
              <Server className="w-4 h-4 text-[#8ad8ff] shrink-0" />
            )}
            <span className="truncate text-[#e6d8be] font-semibold">
              Cài đặt máy chủ Online:{' '}
              <span className={localMode ? 'text-[#9ee6af]' : 'text-[#9be8ff]'}>
                {localMode ? 'Lưu trên máy (Offline APK)' : activeServerUrl}
              </span>
            </span>
          </span>
          {serverPanelOpen ? (
            <ChevronUp className="w-4 h-4 text-[#b5a793] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#b5a793] shrink-0" />
          )}
        </button>

        {serverPanelOpen && (
          <div className="mt-2 rounded-sm border border-[#4a3c2d] bg-[#100d13] p-3 space-y-2.5 text-xs">
            <p className="text-[#bfb199] leading-relaxed">
              Mặc định APK lưu tài khoản an toàn ngay trên máy để đăng ký &amp; đăng nhập tức thì. Nếu bạn đã deploy máy chủ riêng, nhập link <code className="text-[#ffe29a]">https://...</code> để bật Bạn bè &amp; Solo 1vs1 qua mạng.
            </p>
            <input
              type="url"
              data-testid="native-server-url-input"
              value={serverUrlInput}
              onChange={(e) => setServerUrlInput(e.target.value)}
              placeholder="https://ten-server-cua-ban.run.app"
              className="w-full min-h-[44px] rounded-sm border border-[#594833] bg-[#0a080c] px-3 text-xs sm:text-sm text-[#f5e7ce]"
            />
            {serverFeedback && (
              <div
                className={`rounded-sm border px-2.5 py-2 leading-snug ${
                  serverFeedback.type === 'ok'
                    ? 'border-[#5a9e68] bg-[#122417] text-[#c7f5cf]'
                    : 'border-[#c94a4a] bg-[#2e1315] text-[#ffbdbd]'
                }`}
              >
                {serverFeedback.text}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="native-server-save-btn"
                disabled={busy}
                onClick={() => void handleApplyServerUrl(serverUrlInput)}
                className="min-h-[44px] px-3 rounded-sm border border-[#b5843b] bg-[#291b14] hover:bg-[#3a251a] text-[#ffe2a8] font-bold uppercase tracking-wide cursor-pointer disabled:opacity-60"
              >
                Lưu Máy Chủ
              </button>
              <button
                type="button"
                data-testid="native-server-local-btn"
                disabled={busy}
                onClick={() => void handleApplyServerUrl('')}
                className="min-h-[44px] px-3 rounded-sm border border-[#5a9e68] bg-[#152b1b] hover:bg-[#1e3d26] text-[#d4fce0] font-bold uppercase tracking-wide cursor-pointer disabled:opacity-60"
              >
                Dùng Trên Máy
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderOtpStatusBox = (purpose: 'login' | 'register') => {
    if (!codeSentInfo || otpPurposeSent !== purpose) return null;
    return (
      <div
        ref={otpBannerRef}
        data-testid="otp-status-banner"
        className="rounded-sm border border-[#72c482] bg-[#122417] px-3 py-2.5 [@media(max-height:520px)]:py-1.5 text-xs text-[#c7f5cf] space-y-2 [@media(max-height:520px)]:space-y-1"
      >
        <div className="leading-snug">{codeSentInfo}</div>
        {previewOtp && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#3b6e47]/70">
            <span>
              Mã OTP:{' '}
              <strong
                data-testid="otp-preview-code"
                className="text-sm text-[#ffe29a] tracking-widest"
              >
                {previewOtp}
              </strong>
            </span>
            <button
              type="button"
              data-testid="fill-preview-otp-btn"
              onClick={() => setCode(previewOtp)}
              className="min-h-[44px] px-3.5 py-1.5 rounded-sm border border-[#72c482] bg-[#1d4026] hover:bg-[#275432] text-xs font-bold text-[#ecfff0] cursor-pointer"
            >
              Điền Nhanh Mã
            </button>
          </div>
        )}
      </div>
    );
  };

  const ownedWeaponSkinsCount = WEAPON_SKIN_ORDER.filter((id) =>
    user?.skins.includes(id),
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/82">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tài khoản Chiến Binh"
        data-testid="account-modal"
        className="w-full max-w-xl max-h-[92%] overflow-y-auto rounded-sm border border-[#8f6c3d] bg-[#141016] p-4 sm:p-6 [@media(max-height:520px)]:p-3 text-[#eadfc9] shadow-[0_20px_60px_rgba(0,0,0,0.95)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 [@media(max-height:520px)]:pb-2 border-b border-[#594833]">
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="w-5 h-5 text-[#f0ba52] shrink-0" />
            <h2 className="font-souls text-base sm:text-lg font-bold tracking-wider uppercase text-[#ffe7b8] truncate">
              {user ? 'Hồ Sơ Chiến Binh' : 'Đăng Nhập & Đăng Ký'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Đóng tài khoản"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-sm border border-[#594833] text-[#c9bba6] hover:border-[#d49642] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {user ? (
          <div className="mt-4 space-y-4">
            {/* User Summary Card */}
            <div className="rounded-sm border border-[#7a5f3b] bg-[#1a141c] p-3.5 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div
                    data-testid="account-display-name"
                    className="font-souls text-base sm:text-lg font-bold text-[#ffe4b5]"
                  >
                    {user.displayName}
                  </div>
                  <div className="text-xs text-[#b5a793] mt-0.5">{user.email}</div>
                </div>
                <button
                  type="button"
                  data-testid="copy-player-id-btn"
                  onClick={() => void handleCopyTag()}
                  className="flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-sm border border-[#b5843b] bg-[#241913] text-xs font-bold text-[#ffe099] hover:border-[#f0ba65] cursor-pointer"
                >
                  <span>ID:</span>
                  <strong data-testid="account-player-tag" className="tracking-wider">
                    {user.playerTag}
                  </strong>
                  {copiedTag ? (
                    <Check className="w-3.5 h-3.5 text-[#86e393]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-sm border border-[#4a3c2d] bg-[#120e14] p-2.5">
                  <div className="text-[#a89b87]">Điểm Tích Lũy</div>
                  <div className="mt-1 flex items-center gap-1.5 font-bold text-[#ffd98e] tabular-nums">
                    <Coins className="w-3.5 h-3.5 text-[#f2b84b]" />
                    <span data-testid="account-points-value">
                      {user.points.toLocaleString('vi-VN')}
                    </span>
                  </div>
                </div>
                <div className="rounded-sm border border-[#4a3c2d] bg-[#120e14] p-2.5">
                  <div className="text-[#a89b87]">Ngọc Gem</div>
                  <div className="mt-1 flex items-center gap-1.5 font-bold text-[#9be8ff] tabular-nums">
                    <Gem className="w-3.5 h-3.5 text-[#56c8ff]" />
                    <span data-testid="account-gems-value">
                      {user.gems.toLocaleString('vi-VN')}
                    </span>
                  </div>
                </div>
                <div className="rounded-sm border border-[#4a3c2d] bg-[#120e14] p-2.5">
                  <div className="text-[#a89b87]">Solo 1vs1</div>
                  <div className="mt-1 font-bold text-[#b8f0a8] tabular-nums">
                    {user.soloWins} Thắng / {user.soloLosses} Thua
                  </div>
                </div>
                <div className="rounded-sm border border-[#4a3c2d] bg-[#120e14] p-2.5">
                  <div className="text-[#a89b87]">Vũ Khí Đang Dùng</div>
                  <div className="mt-1 font-bold text-[#ffe4b5] truncate">
                    {WEAPON_CATALOG[user.equippedWeapon].name}
                  </div>
                </div>
              </div>
            </div>

            {/* Owned Weapon Skins + Upcoming Armor Skins */}
            <div className="rounded-sm border border-[#594833] bg-[#120f15] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-souls text-xs sm:text-sm font-bold uppercase tracking-wider text-[#f5c76e]">
                  <Sparkles className="w-4 h-4" />
                  <span>Skin Vũ Khí &amp; Giáp Riêng Của Tài Khoản</span>
                </div>
                <span className="text-[11px] text-[#9be8ff]">
                  Skin vũ khí: {ownedWeaponSkinsCount}/{WEAPON_SKIN_ORDER.length}
                </span>
              </div>

              {ownedWeaponSkinsCount > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {WEAPON_SKIN_ORDER.filter((id) => user.skins.includes(id)).map((id) => {
                    const def = WEAPON_SKIN_CATALOG[id];
                    return (
                      <span
                        key={id}
                        className="px-2 py-1 text-[11px] font-bold border border-[#56c8ff]/60 bg-[#10222d] rounded-sm"
                        style={{ color: def.accentHex }}
                      >
                        {def.name}
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {UPCOMING_SKINS.map((skin) => {
                  const owned = user.skins.includes(skin.id);
                  return (
                    <div
                      key={skin.id}
                      className={`rounded-sm border p-2.5 text-xs ${
                        owned
                          ? 'border-[#d49642]/80 bg-[#231814]'
                          : 'border-[#3d3126] bg-[#17131a] opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[#f5e7ce]">{skin.name}</strong>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold uppercase border ${
                            owned
                              ? 'border-[#72c482] bg-[#17301e] text-[#a4eba9]'
                              : 'border-[#6e5638] bg-[#201914] text-[#e0b875]'
                          }`}
                        >
                          {owned ? 'Đã sở hữu' : 'Sắp ra mắt'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#afa18d] leading-snug">
                        {skin.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="account-logout-btn"
                disabled={busy}
                onClick={() => void handleLogout()}
                className="flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-sm border border-[#a13c3c] bg-[#2a1315] text-[#ffd4d4] hover:bg-[#3d1b1e] text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" />
                Đăng Xuất
              </button>
            </div>

            {renderNativeServerSettings()}
          </div>
        ) : (
          <div className="mt-4 [@media(max-height:520px)]:mt-2.5 space-y-3.5 [@media(max-height:520px)]:space-y-2">
            <p className="text-xs text-[#c7b89c] leading-relaxed [@media(max-height:520px)]:hidden">
              Mỗi tài khoản lưu dữ liệu <strong className="text-[#ffd98e]">Điểm</strong>,{' '}
              <strong className="text-[#9be8ff]">Gem</strong>, vũ khí và skin hoàn toàn riêng biệt, không dùng chung giữa các tài khoản.
            </p>

            {/* Auth Mode Tabs */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="auth-tab-login-code"
                onClick={() => switchTab('login_code')}
                className={`min-h-[44px] px-2 py-2 rounded-sm border text-[11px] sm:text-xs font-bold uppercase tracking-wide cursor-pointer ${
                  tab === 'login_code'
                    ? 'border-[#e0a24b] bg-[#2a1b14] text-[#ffe5ad]'
                    : 'border-[#4a3c2d] bg-[#18141c] text-[#b5a793]'
                }`}
              >
                Mã Email (OTP)
              </button>
              <button
                type="button"
                data-testid="auth-tab-login-pass"
                onClick={() => switchTab('login_pass')}
                className={`min-h-[44px] px-2 py-2 rounded-sm border text-[11px] sm:text-xs font-bold uppercase tracking-wide cursor-pointer ${
                  tab === 'login_pass'
                    ? 'border-[#e0a24b] bg-[#2a1b14] text-[#ffe5ad]'
                    : 'border-[#4a3c2d] bg-[#18141c] text-[#b5a793]'
                }`}
              >
                Mật Khẩu
              </button>
              <button
                type="button"
                data-testid="auth-tab-register"
                onClick={() => switchTab('register')}
                className={`min-h-[44px] px-2 py-2 rounded-sm border text-[11px] sm:text-xs font-bold uppercase tracking-wide cursor-pointer ${
                  tab === 'register'
                    ? 'border-[#e0a24b] bg-[#2a1b14] text-[#ffe5ad]'
                    : 'border-[#4a3c2d] bg-[#18141c] text-[#b5a793]'
                }`}
              >
                Đăng Ký Mới
              </button>
            </div>

            {error && (
              <div
                data-testid="auth-error-msg"
                className="rounded-sm border border-[#c94a4a] bg-[#2e1315] px-3 py-2 text-xs text-[#ffbdbd]"
              >
                {error}
              </div>
            )}

            {tab === 'login_code' && (
              <form onSubmit={(e) => void handleLoginWithCode(e)} className="space-y-3">
                <div>
                  <label htmlFor="auth-email-code" className="block text-xs text-[#cfc0a8] mb-1">
                    Email tài khoản
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="auth-email-code"
                      data-testid="auth-email-input"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        resetOtpFeedback();
                      }}
                      placeholder="nhapemail@example.com"
                      className="flex-1 min-w-0 min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm text-[#f5e7ce]"
                    />
                    <button
                      type="button"
                      data-testid="send-otp-btn"
                      disabled={busy}
                      onClick={() => void handleSendCode('login')}
                      className="min-h-[44px] px-3.5 rounded-sm border border-[#b5843b] bg-[#241913] text-[#ffe0a3] hover:bg-[#332219] text-xs font-bold uppercase shrink-0 cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {busy ? 'Đang gửi...' : 'Gửi Mã'}
                    </button>
                  </div>
                </div>

                {renderOtpStatusBox('login')}

                <div>
                  <label htmlFor="auth-otp-input" className="block text-xs text-[#cfc0a8] mb-1">
                    Mã xác thực 6 chữ số
                  </label>
                  <input
                    id="auth-otp-input"
                    data-testid="auth-otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Nhập 6 số (VD: 123456)"
                    className="w-full min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm tracking-widest text-[#ffe4b5]"
                  />
                </div>

                <button
                  type="submit"
                  data-testid="auth-submit-login-code"
                  disabled={busy}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-souls text-xs sm:text-sm font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" />
                  {busy ? 'Đang xác thực...' : 'Đăng Nhập Bằng Mã Email'}
                </button>
              </form>
            )}

            {tab === 'login_pass' && (
              <form onSubmit={(e) => void handleLoginWithPassword(e)} className="space-y-3">
                <div>
                  <label htmlFor="auth-email-pass" className="block text-xs text-[#cfc0a8] mb-1">
                    Email tài khoản
                  </label>
                  <input
                    id="auth-email-pass"
                    data-testid="auth-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nhapemail@example.com"
                    className="w-full min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm text-[#f5e7ce]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-password-login" className="block text-xs text-[#cfc0a8] mb-1">
                    Mật khẩu
                  </label>
                  <input
                    id="auth-password-login"
                    data-testid="auth-password-input"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm text-[#f5e7ce]"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="auth-submit-login-pass"
                  disabled={busy}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-souls text-xs sm:text-sm font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  {busy ? 'Đang đăng nhập...' : 'Đăng Nhập'}
                </button>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={(e) => void handleRegister(e)} className="space-y-3">
                <div>
                  <label htmlFor="auth-reg-name" className="block text-xs text-[#cfc0a8] mb-1">
                    Tên hiển thị trong game
                  </label>
                  <input
                    id="auth-reg-name"
                    data-testid="auth-name-input"
                    type="text"
                    maxLength={28}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="VD: Hiệp Sĩ Tro Tàn"
                    className="w-full min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm text-[#f5e7ce]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-reg-email" className="block text-xs text-[#cfc0a8] mb-1">
                    Email xác thực
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="auth-reg-email"
                      data-testid="auth-email-input"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        resetOtpFeedback();
                      }}
                      placeholder="nhapemail@example.com"
                      className="flex-1 min-w-0 min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm text-[#f5e7ce]"
                    />
                    <button
                      type="button"
                      data-testid="send-otp-btn"
                      disabled={busy}
                      onClick={() => void handleSendCode('register')}
                      className="min-h-[44px] px-3.5 rounded-sm border border-[#b5843b] bg-[#241913] text-[#ffe0a3] hover:bg-[#332219] text-xs font-bold uppercase shrink-0 cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {busy ? 'Đang gửi...' : 'Gửi Mã'}
                    </button>
                  </div>
                </div>

                {renderOtpStatusBox('register')}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="auth-reg-otp" className="block text-xs text-[#cfc0a8] mb-1">
                      Mã xác thực 6 số
                    </label>
                    <input
                      id="auth-reg-otp"
                      data-testid="auth-otp-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6 chữ số"
                      className="w-full min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm tracking-widest text-[#ffe4b5]"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-reg-pass" className="block text-xs text-[#cfc0a8] mb-1">
                      Mật khẩu (≥ 6 ký tự)
                    </label>
                    <input
                      id="auth-reg-pass"
                      data-testid="auth-password-input"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Tạo mật khẩu"
                      className="w-full min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm text-[#f5e7ce]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  data-testid="auth-submit-register"
                  disabled={busy}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-sm border border-[#72c482] bg-[#1e4229] hover:bg-[#275736] text-[#ecfff0] font-souls text-xs sm:text-sm font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                >
                  <UserPlus className="w-4 h-4" />
                  {busy ? 'Đang tạo tài khoản...' : 'Hoàn Tất Đăng Ký'}
                </button>
              </form>
            )}

            {/* Divider + Google OAuth Sign-In */}
            <div className="pt-2 border-t border-[#4a3c2d]">
              <button
                type="button"
                data-testid="google-signin-btn"
                disabled={busy}
                onClick={() => void handleGoogleLogin()}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-sm border border-[#6e5638] bg-[#1b161f] hover:border-[#d49642] text-[#f3e6cf] text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                <Shield className="w-4 h-4 text-[#f0ba52]" />
                Đăng Nhập Nhanh Bằng Google
              </button>
            </div>

            {renderNativeServerSettings()}
          </div>
        )}
      </div>
    </div>
  );
};
