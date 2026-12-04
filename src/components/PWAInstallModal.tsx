import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { evaluateAppOutdatedStatus } from '../utils/pwaAutoUpdate';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      data-testid="offline-indicator"
      className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-sm border border-[#c99346]/80 bg-[#1a1216]/95 px-3 py-1.5 text-xs font-medium text-[#ffe3ad] shadow-lg pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#f0ba52] shrink-0" />
      <span>Chế độ Offline — Đang chơi bằng dữ liệu đã lưu</span>
    </div>
  );
};

interface AppAutoUpdaterProps {
  isPlaying: boolean;
}

export const AppAutoUpdater: React.FC<AppAutoUpdaterProps> = ({ isPlaying }) => {
  const isOnline = useOnlineStatus();
  const {
    updateReady,
    updateSource,
    isApplyingUpdate,
    isNativeAndroid,
    isOfflineFile,
    latestVersion,
    applyUpdate,
    downloadLatestOfflineGame,
    downloadState,
  } = usePWAInstall({
    enableAutoSync: true,
  });

  if (isPlaying || isNativeAndroid) {
    return null;
  }

  if (isApplyingUpdate) {
    return (
      <div
        data-testid="pwa-applying-update"
        className="fixed bottom-3 right-3 z-50 flex items-center gap-2 rounded-sm border border-[#72c482] bg-[#101c15]/95 px-3 py-2 text-xs text-[#e6ffeb] shadow-xl pointer-events-none"
      >
        <RefreshCw className="w-3.5 h-3.5 text-[#9de6aa] animate-spin shrink-0" />
        <span>Đang đồng bộ phiên bản mới nhất từ AI Studio ({latestVersion})...</span>
      </div>
    );
  }

  if (!updateReady || !isOnline) {
    return null;
  }

  return (
    <div
      data-testid="pwa-update-banner"
      className="fixed bottom-3 right-3 z-50 flex flex-wrap items-center gap-2 rounded-sm border border-[#72c482] bg-[#101c15]/95 px-3 py-2 text-xs text-[#e6ffeb] shadow-xl"
    >
      <RefreshCw className="w-3.5 h-3.5 text-[#9de6aa] shrink-0" />
      <span>
        {updateSource === 'ai-studio-live'
          ? `Có bản mới trên AI Studio (${latestVersion})`
          : `Đã tải sẵn bản mới (${latestVersion})`}
      </span>
      <button
        type="button"
        onClick={() => void applyUpdate(latestVersion)}
        className="px-2.5 py-1 rounded-sm border border-[#72c482] bg-[#1e4229] hover:bg-[#275736] font-bold uppercase tracking-wider text-[11px] cursor-pointer"
      >
        {updateSource === 'ai-studio-live' ? 'Mở bản mới' : 'Cập nhật'}
      </button>
      {(isOfflineFile || updateSource === 'ai-studio-live') && (
        <button
          type="button"
          disabled={downloadState === 'downloading'}
          onClick={() => void downloadLatestOfflineGame()}
          className="px-2.5 py-1 rounded-sm border border-[#e0a24b] bg-[#2e1e12] hover:bg-[#3f2918] text-[#ffe5ad] font-bold uppercase tracking-wider text-[11px] cursor-pointer disabled:opacity-60"
        >
          {downloadState === 'downloading' ? 'Đang tải...' : 'Tải tệp mới'}
        </button>
      )}
    </div>
  );
};

interface DownloadGameModalProps {
  open: boolean;
  onClose: () => void;
}

export const DownloadGameModal: React.FC<DownloadGameModalProps> = ({
  open,
  onClose,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isNativeAndroid,
    isOfflineFile,
    currentVersion,
    latestVersion,
    liveAiStudioLink,
    hasUpdate,
    checkingUpdate,
    downloadState,
    downloadFilename,
    checkForUpdates,
    applyUpdate,
    downloadLatestOfflineGame,
    install,
  } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [copied, setCopied] = useState(false);

  const outdatedStatus = evaluateAppOutdatedStatus({
    currentVersion,
    latestVersion,
    isOnline,
  });

  useEffect(() => {
    if (open && isOnline) {
      void checkForUpdates({ force: true, autoApply: false });
    }
  }, [open, isOnline, checkForUpdates]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveAiStudioLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored in restricted contexts
    }
  };

  return createPortal(
    <div
      data-testid="pwa-install-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 pointer-events-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tải game về máy phiên bản mới nhất"
        className="w-full max-w-lg max-h-[88%] overflow-y-auto rounded-sm border border-[#8f6c3d] bg-[#141016] text-[#eadfc9] shadow-[0_20px_60px_rgba(0,0,0,0.9)] p-4 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#4d3c28] pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Smartphone className="w-5 h-5 text-[#f0ba52] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-souls text-base sm:text-lg font-bold tracking-wider text-[#ffe7b8] uppercase truncate">
                Tải Game Về Máy · Bản Mới Nhất
              </h2>
              <p className="text-xs text-[#b5a793] flex flex-wrap items-center gap-2 mt-0.5">
                <span>
                  Phiên bản mới nhất:{' '}
                  <strong data-testid="latest-version-label" className="text-[#a4eba9] tabular-nums">
                    {latestVersion}
                  </strong>
                </span>
                {hasUpdate && latestVersion !== currentVersion && (
                  <span className="text-[#ffd27d] font-semibold">
                    (Có bản cập nhật mới hơn {currentVersion})
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại tải game"
            onClick={onClose}
            className="p-1.5 rounded-sm border border-[#594833] text-[#c9bba6] hover:border-[#d49642] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-xs sm:text-sm leading-relaxed">
          {/* Explicit Outdated App Check Banner */}
          <div
            data-testid="app-outdated-status"
            data-outdated={outdatedStatus.isOutdated ? 'true' : 'false'}
            className={`rounded-sm border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
              outdatedStatus.isOutdated || (hasUpdate && latestVersion !== currentVersion)
                ? 'border-[#e0a24b] bg-[#2a1b10] text-[#ffe1a6]'
                : outdatedStatus.status === 'offline-unknown'
                  ? 'border-[#6e5638] bg-[#1a1518] text-[#d4c4ac]'
                  : 'border-[#5f8266] bg-[#101c15] text-[#bfeec7]'
            }`}
          >
            <div>
              <strong>Trạng thái bản tải về: </strong>
              {outdatedStatus.isOutdated || (hasUpdate && latestVersion !== currentVersion)
                ? `Bản cũ (${currentVersion}) — Đã phát hiện bản mới ${latestVersion}, hệ thống đang tự động cập nhật!`
                : outdatedStatus.status === 'offline-unknown'
                  ? `Đang ngoại tuyến — Bản hiện tại trên máy: ${currentVersion}.`
                  : `Đã cập nhật mới nhất (${currentVersion}).`}
            </div>
            {(outdatedStatus.isOutdated || hasUpdate) && isOfflineFile && (
              <button
                type="button"
                onClick={() => void downloadLatestOfflineGame()}
                className="px-2.5 py-1.5 rounded-sm border border-[#e0a24b] bg-[#362010] hover:bg-[#4a2c17] text-[#ffe5ad] font-bold uppercase text-[11px] cursor-pointer"
              >
                Tải Bản Cập Nhật Ngay
              </button>
            )}
          </div>

          {/* Primary: Direct Always-Latest Offline File Download */}
          <div className="rounded-sm border border-[#72c482]/75 bg-[#101c15] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-souls text-xs sm:text-sm font-bold text-[#a4eba9] uppercase tracking-wider">
                Tải Trực Tiếp Bản Mới Nhất Về Máy
              </span>
              <button
                type="button"
                data-testid="check-update-btn"
                disabled={checkingUpdate}
                onClick={() => void checkForUpdates()}
                className="flex items-center gap-1 px-2 py-1 rounded-sm border border-[#4a6b52] bg-[#13261a] text-[11px] font-semibold text-[#c5edd0] hover:border-[#8cd499] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3 h-3 ${checkingUpdate ? 'animate-spin' : ''}`}
                />
                {checkingUpdate ? 'Đang kiểm tra...' : 'Kiểm tra bản mới'}
              </button>
            </div>

            <p className="mt-1.5 text-xs text-[#c7d6ca]">
              Tự động đồng bộ mã nguồn mới nhất từ máy chủ và tải tệp{' '}
              <code className="text-[#ffe29a]">.html</code> đầy đủ (6 Chương, Cửa Hàng Vũ Khí, Chơi Offline 100%) trực tiếp về điện thoại hoặc máy tính của bạn.
            </p>

            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                data-testid="download-latest-game-btn"
                disabled={downloadState === 'downloading'}
                onClick={() => void downloadLatestOfflineGame()}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-sm border border-[#72c482] bg-[#1e4229] text-[#ecfff0] hover:bg-[#275736] active:scale-[0.99] font-souls font-bold text-xs sm:text-sm uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4 shrink-0" />
                {downloadState === 'downloading'
                  ? 'Đang tải phiên bản mới nhất...'
                  : `Tải Bản Mới Nhất (${latestVersion})`}
              </button>

              {hasUpdate && (
                <button
                  type="button"
                  data-testid="apply-sw-update-btn"
                  onClick={() => void applyUpdate()}
                  className="w-full flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-sm border border-[#e0a24b] bg-[#2e1e12] text-[#ffe5ad] hover:bg-[#3f2918] font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Cập Nhật &amp; Làm Mới Giao Diện Ngay
                </button>
              )}

              {downloadState === 'done' && (
                <p
                  data-testid="download-success-msg"
                  className="text-xs text-[#9de6aa] font-medium"
                >
                  Đã tải xong <strong>{downloadFilename}</strong> — mở tệp này trong thư mục Tải xuống (Downloads) để chơi offline bất cứ lúc nào.
                </p>
              )}
              {downloadState === 'error' && (
                <p
                  data-testid="download-error-msg"
                  className="text-xs text-[#ff8a8a] font-medium"
                >
                  Không thể kết nối máy chủ để tải bản mới nhất. Hãy kiểm tra mạng hoặc thử cài PWA bên dưới.
                </p>
              )}
            </div>
          </div>

          {/* Section 1: 1-tap Offline PWA Install */}
          <div className="rounded-sm border border-[#5f8266]/60 bg-[#101a14]/85 p-3.5">
            <div className="font-souls text-xs sm:text-sm font-bold text-[#9de6aa] uppercase tracking-wider">
              Cách 1 · Cài Đặt App Tự Động Cập Nhật (PWA)
            </div>
            <p className="mt-1 text-xs text-[#c7d6ca]">
              Cài lên màn hình chính dưới dạng ứng dụng toàn màn hình — tự động tải bản vá mới nhất mỗi khi có kết nối mạng và chạy mượt cả khi mất mạng.
            </p>

            {isInstallable ? (
              <button
                type="button"
                data-testid="pwa-trigger-prompt"
                onClick={() => void install()}
                className="mt-2.5 w-full flex items-center justify-center gap-2 min-h-[44px] rounded-sm border border-[#72c482] bg-[#1a3823] text-[#ecfff0] hover:bg-[#244c30] font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Cài Đặt App Chơi Offline Ngay
              </button>
            ) : isInstalled ? (
              <div className="mt-2.5 rounded-sm bg-[#0b120e] border border-[#3d5742] p-2.5 text-xs text-[#b8e8c1]">
                App <strong>Tàn Tro</strong> trên máy đã bật tự động cập nhật — mỗi lần mở game khi có mạng sẽ tự tải và áp dụng bản mới nhất (<strong>{latestVersion}</strong>).
              </div>
            ) : isIOS ? (
              <div className="mt-2.5 rounded-sm bg-[#0b120e] border border-[#3d5742] p-2.5 text-xs text-[#d6e8d9]">
                <strong>Trên iPhone / iPad (Safari):</strong>
                <br />
                1. Bấm nút <strong>Chia sẻ (Share)</strong> ở thanh công cụ Safari.
                <br />
                2. Chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.
              </div>
            ) : (
              <div className="mt-2.5 rounded-sm bg-[#0b120e] border border-[#3d5742] p-2.5 text-xs text-[#d6e8d9]">
                <strong>Trên Android (Chrome / Edge):</strong>
                <br />
                Bấm biểu tượng <strong>⋮ (Menu)</strong> góc trên trình duyệt → chọn{' '}
                <strong>Cài đặt ứng dụng / Thêm vào Màn hình chính</strong> (Chrome sẽ tự tạo WebAPK bản mới nhất).
              </div>
            )}
          </div>

          {/* Section 2: Auto-Updating App Link & APK generation */}
          <div className="rounded-sm border border-[#7a5f3b]/70 bg-[#1a1416] p-3.5">
            <div className="font-souls text-xs sm:text-sm font-bold text-[#f5c76e] uppercase tracking-wider">
              Cách 2 · Đường Link Tự Động Cập Nhật &amp; Đóng Gói .APK
            </div>
            <p className="mt-1 text-xs text-[#cfc0a8]">
              Đường link bên dưới <strong className="text-[#a4eba9]">kết nối trực tiếp AI Studio ({latestVersion})</strong> để khi mở app có Wi-Fi sẽ tự động cập nhật theo bản mới nhất đang làm. Mở link này trên điện thoại để cài app hoặc dán vào{' '}
              <strong className="text-[#ffe099]">pwabuilder.com</strong> để đóng gói tệp{' '}
              <code className="text-[#ffe099]">.apk</code>.
            </p>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                readOnly
                data-testid="auto-updated-app-link"
                value={liveAiStudioLink}
                aria-label="Đường dẫn ứng dụng PWA tự động cập nhật"
                className="flex-1 min-w-0 rounded-sm border border-[#594833] bg-[#0d0b0e] px-2.5 py-2 text-[11px] text-[#e8dfd1] select-all"
              />
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[#b5843b] bg-[#2a1d14] text-[#ffe0a3] hover:border-[#f0ba65] text-xs font-bold shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#7ee08f]" />
                    Đã chép
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Chép Link
                  </>
                )}
              </button>
            </div>
          </div>
          {/* Section 3: Native Android APK from GitHub Releases */}
          <div className="rounded-sm border border-[#72c482]/65 bg-[#0e1913]/90 p-3.5">
            <div className="font-souls text-xs sm:text-sm font-bold text-[#9de6aa] uppercase tracking-wider">
              Cách 3 · Cài Tệp .APK Android Từ GitHub
            </div>
            {isNativeAndroid ? (
              <p className="mt-1 text-xs text-[#b8e8c1]">
                Bạn đang chạy trực tiếp bản <strong>Android App (.APK)</strong> (phiên bản{' '}
                <strong>{currentVersion}</strong>) với màn hình ngang toàn màn hình, rung phản hồi và chơi offline hoàn chỉnh.
              </p>
            ) : (
              <p className="mt-1 text-xs text-[#d6e8d9]">
                Dự án đã tích hợp sẵn mã nguồn Android (Capacitor) và quy trình tự đóng gói APK trên GitHub. Khi đẩy mã lên GitHub, vào mục <strong>Releases</strong> hoặc <strong>Actions → Build Android APK</strong> để tải tệp{' '}
                <code className="text-[#ffe099]">TanTroThanhDien.apk</code> cài trực tiếp lên điện thoại Android.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

interface PWAInstallButtonProps {
  onOpenModal?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onOpenModal,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const { hasUpdate } = usePWAInstall();

  const handleOpen = () => {
    if (onOpenModal) {
      onOpenModal();
    } else {
      setInternalOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        data-testid="pwa-install-button"
        aria-label="Tải game phiên bản mới nhất về máy"
        onClick={(e) => {
          e.currentTarget.blur();
          handleOpen();
        }}
        className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-w-[44px] min-h-[44px] sm:h-11 rounded-sm border border-[#5f8266]/80 bg-[#111b15]/90 text-[#c9f0d0] hover:border-[#8cd499] hover:bg-[#192920] transition-colors text-xs font-bold tracking-wider uppercase cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">
          {hasUpdate ? 'Cập Nhật & Tải' : 'Tải Game'}
        </span>
      </button>

      {!onOpenModal && (
        <DownloadGameModal
          open={internalOpen}
          onClose={() => setInternalOpen(false)}
        />
      )}
    </>
  );
};
