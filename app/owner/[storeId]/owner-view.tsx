"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  decideReservation,
  formatKst,
  getAvailability,
  getInbox,
  getReservationsByDate,
  getStore,
  getStoredMember,
  login,
  storeMember,
  streamUrl,
  todayKst,
  toggleSlot,
} from "../../lib/api";
import type { AvailabilityResponse, Reservation, Store } from "../../lib/types";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "확인 대기",
  PROPOSED: "시간 제안함",
  CONFIRMED: "확정",
  REJECTED: "거절",
  CANCELLED: "취소",
  EXPIRED: "만료",
};

const STATUS_TONE: Record<string, string> = {
  PENDING: "bg-[#fff7e6] text-[#a06800]",
  PROPOSED: "bg-[#eef2ff] text-[#4f5bd5]",
  CONFIRMED: "bg-brand-soft text-brand",
  REJECTED: "bg-[#fdebec] text-[#c43b3b]",
  CANCELLED: "bg-[#f3f3f1] text-[#666]",
  EXPIRED: "bg-[#f3f3f1] text-[#666]",
};

export default function OwnerView({ storeId }: { storeId: string }) {
  const [store, setStore] = useState<Store | null>(null);
  const [date, setDate] = useState("");
  const [inbox, setInbox] = useState<Reservation[]>([]);
  const [dayReservations, setDayReservations] = useState<Reservation[]>([]);
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [proposingId, setProposingId] = useState<string | null>(null);
  const [proposalSlot, setProposalSlot] = useState<string>("");
  const [member, setMember] = useState<{ name: string; type: string } | null | undefined>(undefined);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    const m = getStoredMember();
    if (m && (m.type === "provider" || m.type === "admin")) {
      setMember({ name: m.name, type: m.type });
    } else {
      setMember(null);
    }
  }, []);

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await login(loginEmail.trim(), loginPassword);
      if (res.item.type !== "provider" && res.item.type !== "admin") {
        setLoginError("업주(provider) 회원만 인박스에 들어갈 수 있어요.");
        return;
      }
      storeMember(res.item);
      setMember({ name: res.item.name, type: res.item.type });
      setLoginPassword("");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "로그인에 실패했습니다.");
    } finally {
      setLoginLoading(false);
    }
  };

  useEffect(() => {
    setDate(todayKst());
  }, []);

  const loadStore = useCallback(async () => {
    try {
      setStore(await getStore(storeId));
    } catch (e) {
      setNotice({ type: "err", text: e instanceof Error ? e.message : "매장 정보를 불러오지 못했습니다." });
    }
  }, [storeId]);

  const loadInbox = useCallback(async () => {
    try {
      setInbox(await getInbox(storeId));
    } catch {
      // background refresh
    }
  }, [storeId]);

  const loadDay = useCallback(async () => {
    if (!date) return;
    try {
      const [day, avail] = await Promise.all([
        getReservationsByDate(storeId, date),
        getAvailability(storeId, date),
      ]);
      setDayReservations(day);
      setAvailability(avail);
    } catch (e) {
      setNotice({ type: "err", text: e instanceof Error ? e.message : "데이터를 불러오지 못했습니다." });
    }
  }, [storeId, date]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadInbox(), loadDay()]);
  }, [loadInbox, loadDay]);

  useEffect(() => {
    if (!member) return;
    void loadStore();
  }, [loadStore, member]);

  useEffect(() => {
    if (!member) return;
    void loadInbox();
  }, [loadInbox, member]);

  useEffect(() => {
    if (!member) return;
    void loadDay();
  }, [loadDay, member]);

  useEffect(() => {
    if (!storeId || !member) return;
    const es = new EventSource(streamUrl(storeId));
    const refresh = () => {
      void refreshAll();
    };
    es.addEventListener("reservation.created", refresh);
    es.addEventListener("reservation.updated", refresh);
    es.addEventListener("reservation.expired", refresh);
    es.addEventListener("slot.toggled", refresh);
    es.onerror = () => {
      // auto-reconnect
    };
    return () => es.close();
  }, [storeId, refreshAll, member]);

  const ownerId = store?.ownerId ?? "";

  const handleDecision = async (
    reservationId: string,
    action: "CONFIRM" | "REJECT" | "PROPOSE",
    proposedTimeSlot?: string,
  ) => {
    if (!ownerId) return;
    setBusyKey(reservationId + action);
    setNotice(null);
    try {
      await decideReservation(reservationId, {
        ownerId,
        action,
        proposedTimeSlot: proposedTimeSlot ?? null,
      });
      const msg =
        action === "CONFIRM"
          ? "예약을 수락했어요. 필요하면 슬롯이 자동 마감됩니다."
          : action === "REJECT"
            ? "예약을 거절했어요."
            : "다른 시간을 제안했어요.";
      setNotice({ type: "ok", text: msg });
      setProposingId(null);
      setProposalSlot("");
      await refreshAll();
    } catch (e) {
      setNotice({ type: "err", text: e instanceof Error ? e.message : "처리에 실패했습니다." });
      await refreshAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggle = async (timeSlot: string) => {
    if (!ownerId || !date) return;
    const key = `slot:${timeSlot}`;
    setBusyKey(key);
    setNotice(null);
    try {
      const result = await toggleSlot({ storeId, ownerId, slotDate: date, timeSlot });
      setNotice({
        type: "ok",
        text: result.blocked ? `${timeSlot} 시간을 마감했어요.` : `${timeSlot} 시간을 다시 열었어요.`,
      });
      await loadDay();
    } catch (e) {
      setNotice({ type: "err", text: e instanceof Error ? e.message : "슬롯 변경에 실패했습니다." });
    } finally {
      setBusyKey(null);
    }
  };

  const slots = availability?.slots ?? [];

  if (member === undefined) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center justify-center px-6">
        <p className="text-sm text-muted">확인 중...</p>
      </main>
    );
  }

  if (!member) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-6 py-16">
        <Link href="/" className="mb-6 text-sm font-medium text-brand hover:underline">
          ← 예약톡 홈
        </Link>
        <div className="rounded-3xl border border-line bg-white p-8 shadow-sm">
          <p className="text-sm font-semibold text-brand">업주 전용</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#1a1a1a]">업주 인박스 로그인</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            업주(<span className="font-medium">provider</span>) 회원만 인박스에 들어갈 수 있어요.
          </p>

          <form onSubmit={handleOwnerLogin} className="mt-6 space-y-3">
            <label className="block text-sm text-[#444]">
              이메일
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-2.5 text-sm outline-none focus:border-brand"
                placeholder="owner@example.com"
              />
            </label>
            <label className="block text-sm text-[#444]">
              비밀번호
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-2.5 text-sm outline-none focus:border-brand"
                placeholder="비밀번호"
              />
            </label>
            {loginError && (
              <p className="rounded-xl bg-[#fdebec] px-3 py-2 text-sm text-[#b83d3d]">{loginError}</p>
            )}
            <button
              type="submit"
              disabled={loginLoading}
              className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#1f1f1f] px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
            >
              {loginLoading ? "로그인 중..." : "로그인하고 인박스 열기"}
            </button>
          </form>

          <p className="mt-4 text-xs leading-5 text-muted">
            고객이라면 <Link href={`/stores/${storeId}`} className="font-medium text-brand underline">고객 예약 화면</Link>을 이용해 주세요.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/" className="text-sm font-medium text-brand hover:underline">
            ← 예약톡 홈
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1a1a1a]">
            업주 인박스
          </h1>
          <p className="mt-2 text-sm text-muted">
            {store?.name ?? "매장"} · 들어온 요청을 3초 만에 판단하세요.
          </p>
          {member && (
            <p className="mt-2 text-xs text-muted">
              로그인: <span className="font-medium text-[#555]">{member.name}</span> ({member.type === "provider" ? "업주" : member.type})
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-[#fff7e6] px-4 py-2 text-sm font-semibold text-[#a06800]">
            대기 {inbox.length}건
          </div>
          <Link
            href={`/stores/${storeId}`}
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-[#444] hover:bg-[#fafaf8]"
          >
            고객 화면 보기
          </Link>
        </div>
      </div>

      {notice && (
        <div
          className={`mb-6 rounded-2xl px-4 py-3 text-sm ${
            notice.type === "ok" ? "bg-brand-soft text-[#1f6a50]" : "bg-[#fdebec] text-[#b83d3d]"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-line bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#1a1a1a]">예약 요청</h2>
              <p className="mt-1 text-sm text-muted">수락하면 자동 마감 규칙이 적용됩니다.</p>
            </div>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-[#555] hover:bg-[#fafaf8]"
            >
              새로고침
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {inbox.length === 0 && (
              <div className="rounded-2xl bg-[#fafaf8] px-4 py-8 text-center text-sm text-muted">
                지금은 대기 중인 예약 요청이 없어요.
              </div>
            )}

            {inbox.map((r) => (
              <div key={r.id} className="rounded-2xl border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold text-[#1f1f1f]">
                      {r.slotDate} {r.timeSlot}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {r.guests}명{r.memo ? ` · ${r.memo}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted">요청 {formatKst(r.createdAtKst)}</p>
                  </div>
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[r.status]}`}>
                    {STATUS_LABEL[r.status]}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyKey === r.id + "CONFIRM"}
                    onClick={() => handleDecision(r.id, "CONFIRM")}
                    className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
                  >
                    수락
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === r.id + "REJECT"}
                    onClick={() => handleDecision(r.id, "REJECT")}
                    className="rounded-full border border-[#f0caca] bg-white px-4 py-2 text-sm font-semibold text-[#c43b3b] hover:bg-[#fff8f8] disabled:opacity-40"
                  >
                    거절
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProposingId((prev) => (prev === r.id ? null : r.id));
                      setProposalSlot("");
                    }}
                    className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-[#555] hover:bg-[#fafaf8]"
                  >
                    다른 시간 제안
                  </button>
                </div>

                {proposingId === r.id && (
                  <div className="mt-4 rounded-2xl bg-[#f7f8ff] p-4">
                    <p className="text-sm font-medium text-[#3f4ab8]">제안할 시간을 선택하세요</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(store?.defaultSlots ?? []).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setProposalSlot(slot)}
                          className={[
                            "rounded-full px-3 py-1.5 text-sm font-medium border transition",
                            proposalSlot === slot
                              ? "border-[#4f5bd5] bg-white text-[#3f4ab8]"
                              : "border-[#dfe2ff] bg-white/70 text-[#555] hover:bg-white",
                          ].join(" ")}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={!proposalSlot || busyKey === r.id + "PROPOSE"}
                        onClick={() => handleDecision(r.id, "PROPOSE", proposalSlot)}
                        className="rounded-full bg-[#4f5bd5] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
                      >
                        이 시간으로 제안
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProposingId(null);
                          setProposalSlot("");
                        }}
                        className="rounded-full px-4 py-2 text-sm font-medium text-[#666] hover:bg-white"
                      >
                        취소
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-3xl border border-line bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#1a1a1a]">오늘 예약 가능 시간 관리</h2>
                <p className="mt-1 text-sm text-muted">탭 한 번으로 마감/오픈. 고객 화면에 즉시 반영됩니다.</p>
              </div>
              <label className="text-sm text-muted">
                날짜
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="ml-2 rounded-xl border border-line bg-[#fafaf8] px-3 py-2 text-sm text-[#1f1f1f]"
                />
              </label>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {slots.map((slot) => {
                const blocked = slot.blocked;
                const isBusy = busyKey === `slot:${slot.timeSlot}`;
                return (
                  <button
                    key={slot.timeSlot}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggle(slot.timeSlot)}
                    className={[
                      "rounded-2xl border px-4 py-4 text-left transition",
                      blocked
                        ? "border-[#ebd2d2] bg-[#fff7f7]"
                        : "border-line bg-[#fbfdfb] hover:bg-brand-soft/40",
                      isBusy ? "opacity-50" : "",
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg font-semibold text-[#1f1f1f]">{slot.timeSlot}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          blocked ? "bg-[#fdebec] text-[#c43b3b]" : "bg-brand-soft text-brand"
                        }`}
                      >
                        {blocked ? "마감" : "오픈"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted">
                      {blocked ? "탭해서 다시 열기" : `탭해서 마감 (${slot.confirmedCount}/${slot.capacity})`}
                    </p>
                  </button>
                );
              })}
              {slots.length === 0 && (
                <p className="col-span-full text-sm text-muted">슬롯 정보를 불러오는 중...</p>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-line bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-[#1a1a1a]">선택 날짜 예약 현황</h2>
            <p className="mt-1 text-sm text-muted">{date || "-"} 기준</p>
            <div className="mt-4 space-y-2">
              {dayReservations.length === 0 && (
                <div className="rounded-2xl bg-[#fafaf8] px-4 py-5 text-sm text-muted">
                  이 날짜에 예약 기록이 없습니다.
                </div>
              )}
              {dayReservations.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1f1f1f]">
                      {r.timeSlot} <span className="text-muted">· {r.guests}명</span>
                    </p>
                    {r.memo && <p className="truncate text-xs text-muted">{r.memo}</p>}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      STATUS_TONE[r.status] ?? "bg-[#f3f3f1] text-[#666]"
                    }`}
                  >
                    {STATUS_LABEL[r.status] ?? r.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
