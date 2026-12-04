import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Search,
  Swords,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  fetchFriendsOverview,
  respondToFriendRequest,
  searchPlayersByNameOrId,
  sendFriendRequestToPlayer,
  type FriendRequestItem,
  type PublicPlayerFriendItem,
  type SafeSelfUser,
} from '../services/apiClient';

interface FriendsModalProps {
  open: boolean;
  user: SafeSelfUser | null;
  onRequireLogin: () => void;
  onChallengeFriend: (friend: PublicPlayerFriendItem) => void;
  onClose: () => void;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  open,
  user,
  onRequireLogin,
  onChallengeFriend,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<PublicPlayerFriendItem[]>([]);
  const [friends, setFriends] = useState<PublicPlayerFriendItem[]>([]);
  const [incoming, setIncoming] = useState<FriendRequestItem[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshOverview = useCallback(async () => {
    if (!user) return;
    try {
      const ov = await fetchFriendsOverview();
      setFriends(ov.friends);
      setIncoming(ov.incomingRequests);
    } catch {
      // Ignore transient errors
    }
  }, [user]);

  useEffect(() => {
    if (open && user) {
      void refreshOverview();
    }
  }, [open, user, refreshOverview]);

  if (!open) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const trimmed = query.trim();
    if (!trimmed) {
      setError('Vui lòng nhập Tên hoặc ID người chơi (VD: TT1042).');
      return;
    }
    setSearching(true);
    try {
      const list = await searchPlayersByNameOrId(trimmed);
      setResults(list);
      if (list.length === 0) {
        setFeedback('Không tìm thấy người chơi nào khớp với tên hoặc ID này.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tìm kiếm người chơi.');
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (targetTagOrUid: string) => {
    setError(null);
    setFeedback(null);
    try {
      const req = await sendFriendRequestToPlayer(targetTagOrUid);
      setFeedback(`Đã gửi lời mời kết bạn tới ${req.toName} (${req.toTag}).`);
      setResults((prev) =>
        prev.map((p) =>
          p.uid === req.toUid ? { ...p, pendingDirection: 'outgoing' } : p,
        ),
      );
      await refreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi lời mời kết bạn.');
    }
  };

  const handleRespond = async (requestId: string, action: 'accept' | 'reject') => {
    setError(null);
    setFeedback(null);
    try {
      await respondToFriendRequest(requestId, action);
      setFeedback(
        action === 'accept'
          ? 'Đã đồng ý kết bạn!'
          : 'Đã từ chối lời mời kết bạn.',
      );
      await refreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý lời mời.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/82">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bạn Bè & Kết Bạn"
        data-testid="friends-modal"
        className="w-full max-w-2xl max-h-[92%] overflow-y-auto rounded-sm border border-[#8f6c3d] bg-[#141016] p-4 sm:p-6 text-[#eadfc9] shadow-[0_20px_60px_rgba(0,0,0,0.95)]"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#594833]">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-5 h-5 text-[#f0ba52] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-souls text-base sm:text-lg font-bold tracking-wider uppercase text-[#ffe7b8] truncate">
                Kết Bạn Chiến Hữu
              </h2>
              {user && (
                <p className="text-[11px] text-[#b5a793] truncate">
                  ID của bạn: <strong className="text-[#ffe099]">{user.playerTag}</strong>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng danh sách bạn bè"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-sm border border-[#594833] text-[#c9bba6] hover:border-[#d49642] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <div className="mt-5 rounded-sm border border-[#6e5638] bg-[#19141d] p-5 text-center space-y-3">
            <p className="text-sm text-[#dfd3be]">
              Bạn cần đăng nhập tài khoản để tìm bạn theo Tên/ID, gửi lời mời kết bạn và mời đấu Solo 1vs1.
            </p>
            <button
              type="button"
              data-testid="friends-require-login-btn"
              onClick={onRequireLogin}
              className="min-h-[44px] px-5 py-2.5 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-souls text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Đăng Nhập Ngay
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Search by Name or Player ID */}
            <form onSubmit={(e) => void handleSearch(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                data-testid="friend-search-input"
                aria-label="Nhập tên hoặc ID người chơi"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nhập Tên hoặc ID người chơi (VD: TT1042)..."
                className="flex-1 min-w-0 min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm text-[#f5e7ce]"
              />
              <button
                type="submit"
                data-testid="friend-search-submit"
                disabled={searching}
                className="min-h-[44px] px-4 rounded-sm border border-[#b5843b] bg-[#241913] hover:bg-[#332219] text-[#ffe0a3] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Search className="w-4 h-4" />
                {searching ? 'Đang tìm...' : 'Tìm Kiếm'}
              </button>
            </form>

            {error && (
              <div className="rounded-sm border border-[#c94a4a] bg-[#2e1315] px-3 py-2 text-xs text-[#ffbdbd]">
                {error}
              </div>
            )}
            {feedback && (
              <div
                data-testid="friends-feedback"
                className="rounded-sm border border-[#72c482] bg-[#122417] px-3 py-2 text-xs text-[#c7f5cf]"
              >
                {feedback}
              </div>
            )}

            {/* Search Results */}
            {results.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#d9a45b]">
                  Kết Quả Tìm Kiếm
                </h3>
                <div className="space-y-2">
                  {results.map((p) => (
                    <div
                      key={p.uid}
                      data-testid={`friend-search-result-${p.playerTag}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#4a3c2d] bg-[#19141c] p-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-sm text-[#ffe4b5]">
                          {p.displayName}{' '}
                          <span className="text-xs font-normal text-[#f0ba52]">
                            #{p.playerTag}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#afa18d] mt-0.5">
                          Solo 1vs1: {p.soloWins} Thắng · {p.soloLosses} Thua
                        </div>
                      </div>

                      {p.isFriend ? (
                        <span className="inline-flex items-center gap-1 px-3 py-2 rounded-sm border border-[#5a7d4a] bg-[#182414] text-[#b4e09b] font-bold">
                          <UserCheck className="w-3.5 h-3.5" />
                          Đã là bạn
                        </span>
                      ) : p.pendingDirection === 'outgoing' ? (
                        <span className="px-3 py-2 rounded-sm border border-[#6e5638] bg-[#211a14] text-[#d6b98b] font-bold">
                          Đã gửi lời mời
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid={`send-friend-req-${p.playerTag}`}
                          onClick={() => void handleSendRequest(p.playerTag)}
                          className="min-h-[44px] px-3.5 py-2 rounded-sm border border-[#72c482] bg-[#1e4229] hover:bg-[#275736] text-[#ecfff0] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Kết Bạn
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Incoming Requests */}
            {incoming.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#9de6aa]">
                  Lời Mời Kết Bạn Đang Chờ ({incoming.length})
                </h3>
                <div className="space-y-2">
                  {incoming.map((req) => (
                    <div
                      key={req.id}
                      data-testid={`incoming-friend-req-${req.fromTag}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#5f8266] bg-[#121e16] p-3 text-xs"
                    >
                      <div>
                        <strong className="text-sm text-[#e6ffeb]">
                          {req.fromName}
                        </strong>{' '}
                        <span className="text-[#9de6aa]">#{req.fromTag}</span>
                        <div className="text-[11px] text-[#b5d6bc]">
                          Muốn kết bạn với bạn
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid={`accept-friend-req-${req.fromTag}`}
                          onClick={() => void handleRespond(req.id, 'accept')}
                          className="min-h-[44px] px-3.5 py-2 rounded-sm border border-[#72c482] bg-[#1e4229] hover:bg-[#275736] text-[#ecfff0] font-bold uppercase flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Đồng Ý
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRespond(req.id, 'reject')}
                          className="min-h-[44px] px-3 py-2 rounded-sm border border-[#7a3f3f] bg-[#2a1414] hover:bg-[#3b1c1c] text-[#ffcccc] font-bold uppercase cursor-pointer"
                        >
                          Từ Chối
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Accepted Friends List */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#d9a45b]">
                Danh Sách Bạn Bè ({friends.length})
              </h3>
              {friends.length === 0 ? (
                <div className="rounded-sm border border-[#3d3126] bg-[#161218] p-4 text-xs text-[#a89b87] text-center">
                  Chưa có bạn bè nào. Hãy nhập Tên hoặc ID người chơi ở trên để gửi lời mời kết bạn!
                </div>
              ) : (
                <div className="space-y-2">
                  {friends.map((f) => (
                    <div
                      key={f.uid}
                      data-testid={`friend-item-${f.playerTag}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#4a3c2d] bg-[#18141c] p-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            f.online ? 'bg-[#6ae87f]' : 'bg-[#665b4f]'
                          }`}
                        />
                        <div>
                          <div className="font-bold text-sm text-[#f5e7ce]">
                            {f.displayName}{' '}
                            <span className="text-xs font-normal text-[#f0ba52]">
                              #{f.playerTag}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#afa18d]">
                            {f.online ? 'Đang trực tuyến' : 'Ngoại tuyến'} · Thắng {f.soloWins} trận Solo
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`challenge-friend-${f.playerTag}`}
                        onClick={() => onChallengeFriend(f)}
                        className="min-h-[44px] px-3.5 py-2 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        Mời Solo 1vs1
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
