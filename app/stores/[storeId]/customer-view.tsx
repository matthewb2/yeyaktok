"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createReservation,
  formatKst,
  getAvailability,
  getMyReservations,
  getStore,
  respondProposal,
  streamUrl,
  todayKst,
} from "../../lib/api";
import type { AvailabilityResponse, Reservation, Store } from "../../lib/types";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "확인 대기",
  PROPOSED: "시간 제안",
  CONFIRMED: "확정",
  REJECTED: "거절됨",
  CANCELLED: "취소됨",
  EXPIRED: "만료됨",
};

const STATUS_TONE: Record<string, string> = {
  PENDING: "bg-[#fff7e6] text-[#a06800]",
  PROPOSED: "bg-[#eef2ff] text-[#4f5bd5]",
  CONFIRMED: "bg-brand-soft text-brand",
  REJECTED: "bg-[#fdebec] text-[#c43b3b]",
  CANCELLED: "bg-[#f3f3f1] text-[#666]",
  EXPIRED: "bg-[#f3f3f1] text-[#666]",
};

function getOrCreateCustomerId() {
  if (typeof window === "undefined") return "";
  const key = "yeyaktalk_customer_id";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const id = crypto.randomUUID();
  window.localStorage.setItem(key, id);
  return id;
}

export default function CustomerView({ storeId }: { storeId: string }) {
  const [store, setStore] = useState<Store | null>(null);
  const [date, setDate] = useState("");
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [memo, setMemo] = useState("");
  const [guests, setGuests] = useState(1);
  const [myReservations, setMyReservations] = useState<Reservation[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setCustomerId(getOrCreateCustomerId());
    setDate(todayKst());
  }, []);

  const loadStore = useCallback(async () => {
    try {
      const s = await getStore(storeId);
      setStore(s);
    } catch (e) {
      setNotice({ type: "err", text: e instanceof Error ? e.message : "매장 정보를 불러오지 못했습니다." });
    }
  }, [storeId]);

  const loadAvailability = useCallback(async () => {
    if (!date) return;
    try {
      const data = await getAvailability(storeId, date);
      setAvailability(data);
      setSelectedSlot((prev) => {
        if (prev && data.slots.some((s) => s.timeSlot === prev && s.available)) return prev;
        return null;
      });
    } catch (e) {
      setNotice({ type: "err", text: e instanceof Error ? e.message : "가능 시간을 불러오지 못했습니다." });
    }
  }, [storeId, date]);

  const loadMine = useCallback(async () => {
    if (!customerId) return;
    try {
      const data = await getMyReservations(storeId, customerId);
      setMyReservations(data);
    } catch {
      // keep silent for background refresh
    }
  }, [storeId, customerId]);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  useEffect(() => {
    if (!storeId) return;
    const es = new EventSource(streamUrl(storeId));
    const refresh = () => {
      void loadAvailability();
      void loadMine();
    };
    es.addEventListener("reservation.created", refresh);
    es.addEventListener("reservation.updated", refresh);
    es.addEventListener("reservation.expired", refresh);
    es.addEventListener("slot.toggled", refresh);
    es.onerror = () => {
      // browser will auto-reconnect; also do a light refresh
    };
    return () => es.close();
  }, [storeId, loadAvailability, loadMine]);

  const slots = availability?.slots ?? [];

  const canSubmit = useMemo(
    () => !!selectedSlot && !!customerId && !loading && !!date,
    [selectedSlot, customerId, loading, date],
  );

  const handleSubmit = async () => {
    if (!selectedSlot || !customerId) return;
    setLoading(true);
    setNotice(null);
    try {
      await createReservation({
        storeId,
        customerId,
        slotDate: date,
        timeSlot: selectedSlot,
        guests,
        memo: memo.trim(),
      });
      setNotice({ type: "ok", text: `${date} ${selectedSlot} 예약 요청을 보냈어요. 업주 확인을 기다려주세요.` });
      setMemo("");
      setSelectedSlot(null);
      await Promise.all([loadAvailability(), loadMine()]);
    } catch (e) {
      setNotice({ type: "err", text: e instanceof Error ? e.message : "예약 요청에 실패했습니다." });
      await loadAvailability();
    } finally {
      setLoading(false);
    }
  };

  const handleProposalResponse = async (reservationId: string, action: "ACCEPT" | "REJECT") => {
    setBusyId(reservationId);
    setNotice(null);
    try {
      await respondProposal(reservationId, { customerId, action });
      setNotice({
        type: "ok",
        text: action === "ACCEPT" ? "제안한 시간을 수락했어요." : "제안한 시간을 거절했어요.",
      });
      await Promise.all([loadAvailability(), loadMine()]);
    } catch (e) {
      setNotice({ type: "err", text: e instanceof Error ? e.message : "처리에 실패했습니다." });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/" className="text-sm font-medium text-brand hover:underline">
            ← 예약톡 홈
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1a1a1a]">
            {store?.name ?? "매장 예약"}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {store?.category ?? "예약"} · 가능한 시간을 눌러 요청하면 끝나요.
          </p>
        </div>
        <Link
          href={`/owner/${storeId}`}
          className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-[#444] hover:bg-[#fafaf8]"
        >
          업주 화면 보기
        </Link>
      </div>

      {notice && (
        <div
          className={`mb-6 rounded-2xl px-4 py-3 text-sm ${
            notice.type === "ok"
              ? "bg-brand-soft text-[#1f6a50]"
              : "bg-[#fdebec] text-[#b83d3d]"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-line bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1a1a1a]">예약 시간 선택</h2>
              <p className="mt-1 text-sm text-muted">원하는 날짜와 시간을 고르세요.</p>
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

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {slots.map((slot) => {
              const selected = selectedSlot === slot.timeSlot;
              const disabled = !slot.available;
              return (
                <button
                  key={slot.timeSlot}
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelectedSlot(slot.timeSlot)}
                  className={[
                    "rounded-2xl border px-4 py-4 text-left transition",
                    selected
                      ? "border-brand bg-brand-soft ring-1 ring-brand"
                      : "border-line bg-white hover:bg-[#fafaf8]",
                    disabled ? "cursor-not-allowed opacity-45" : "",
                  ].join(" ")}
                >
                  <div className="text-lg font-semibold text-[#1f1f1f]">{slot.timeSlot}</div>
                  <div className="mt-1 text-xs text-muted">
                    {slot.blocked
                      ? "마감"
                      : slot.available
                        ? `가능 (${slot.confirmedCount}/${slot.capacity})`
                        : "예약 마감"}
                  </div>
                </button>
              );
            })}
            {slots.length === 0 && (
              <p className="col-span-full text-sm text-muted">시간 정보를 불러오는 중...</p>
            )}
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-[#444]">
              인원
              <input
                type="number"
                min={1}
                max={20}
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value) || 1)}
                className="mt-2 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-2.5 text-sm"
              />
            </label>
            <label className="text-sm text-[#444]">
              메모 (선택)
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="요청 사항이 있으면 적어주세요"
                className="mt-2 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-2.5 text-sm"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleSubmit}
            className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-full bg-brand px-6 text-base font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "요청 중..." : selectedSlot ? `${selectedSlot} 예약 요청하기` : "시간을 선택하세요"}
          </button>
          <p className="mt-3 text-xs text-muted">
            요청 후 업주가 수락하면 확정됩니다. 확정 시 해당 시간은 자동 마감될 수 있어요.
          </p>
        </section>

        <section className="rounded-3xl border border-line bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#1a1a1a]">내 예약</h2>
              <p className="mt-1 text-sm text-muted">상태가 바뀌면 자동으로 갱신됩니다.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void loadAvailability();
                void loadMine();
              }}
              className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-[#555] hover:bg-[#fafaf8]"
            >
              새로고침
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {myReservations.length === 0 && (
              <div className="rounded-2xl bg-[#fafaf8] px-4 py-6 text-sm text-muted">
                아직 예약 요청이 없어요. 왼쪽에서 시간을 선택해 요청해보세요.
              </div>
            )}
            {myReservations.map((r) => (
              <div key={r.id} className="rounded-2xl border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-[#1f1f1f]">
                      {r.slotDate} {r.timeSlot}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {r.guests}명 · 요청 {formatKst(r.createdAtKst)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      STATUS_TONE[r.status] ?? "bg-[#f3f3f1] text-[#666]"
                    }`}
                  >
                    {STATUS_LABEL[r.status] ?? r.status}
                  </span>
                </div>

                {r.memo && <p className="mt-2 text-sm text-[#555]">메모: {r.memo}</p>}

                {r.status === "PROPOSED" && r.proposedTimeSlot && (
                  <div className="mt-3 rounded-xl bg-[#f7f8ff] px-3 py-3">
                    <p className="text-sm text-[#3f4ab8]">
                      업주가 <span className="font-semibold">{r.proposedTimeSlot}</span> 으로 변경을 제안했어요.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleProposalResponse(r.id, "ACCEPT")}
                        className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
                      >
                        수락
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleProposalResponse(r.id, "REJECT")}
                        className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-[#555] hover:bg-[#fafaf8] disabled:opacity-40"
                      >
                        거절
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
