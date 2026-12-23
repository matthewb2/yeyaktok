"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  DEMO_STORE_ID,
  clearMember,
  getStoredMember,
  login,
  storeMember,
} from "./lib/api";

type StoredMember = {
  _id: number;
  email: string;
  name: string;
  type: string;
};

export default function Home() {
  const router = useRouter();
  const [member, setMember] = useState<StoredMember | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMember(getStoredMember());
  }, []);

  const handleOwnerClick = () => {
    const current = getStoredMember();
    if (current?.type === "provider" || current?.type === "admin") {
      router.push(`/owner/${DEMO_STORE_ID}`);
      return;
    }
    setError(null);
    setShowLogin(true);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await login(email.trim(), password);
      if (res.item.type !== "provider" && res.item.type !== "admin") {
        setError("업주(provider) 회원만 인박스에 들어갈 수 있어요.");
        return;
      }
      storeMember(res.item);
      setMember(res.item);
      setShowLogin(false);
      setPassword("");
      router.push(`/owner/${DEMO_STORE_ID}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    clearMember();
    setMember(null);
    setShowLogin(false);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#f7f7f5]">
      <header className="border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-sm font-bold text-brand">
              Y
            </span>
            <span className="text-lg font-semibold tracking-tight text-[#1a1a1a]">예약톡</span>
          </Link>

          <div className="flex items-center gap-3 text-sm">
            {member ? (
              <>
                <span className="hidden text-muted sm:inline">
                  <span className="font-medium text-[#444]">{member.name}</span>
                  <span className="ml-1 text-[#888]">
                    ({member.type === "provider" ? "업주" : member.type === "customer" ? "고객" : member.type})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-full border border-line px-3 py-1.5 text-sm text-[#555] hover:bg-[#fafaf8]"
                >
                  로그아웃
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="inline-flex h-9 items-center justify-center rounded-full bg-[#1f1f1f] px-4 text-sm font-semibold text-white hover:opacity-90"
              >
                로그인
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col items-center px-6 py-20 sm:py-28">
        <p className="mb-4 text-sm font-semibold tracking-wide text-brand">예약톡 · YeyakTalk</p>
        <h1 className="text-center text-4xl font-semibold leading-tight tracking-tight text-[#1a1a1a] sm:text-5xl">
          3초 만에 판단하고
          <br />
          끝내는 예약
        </h1>
        <p className="mt-5 max-w-md text-center text-base leading-7 text-muted">
          고객은 원하는 시간을 눌러 요청하고, 업주는 인박스에서 바로 확인합니다.
        </p>

        <div className="mt-12 grid w-full max-w-xl gap-4 sm:grid-cols-2">
          <Link
            href={`/stores/${DEMO_STORE_ID}`}
            className="group flex min-h-[160px] flex-col items-center justify-center rounded-3xl bg-brand px-8 py-8 text-center shadow-sm transition hover:opacity-95"
          >
            <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 text-white">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M8 7V3m8 4V3M4 11h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <span className="text-xl font-semibold text-white">고객 예약</span>
            <span className="mt-2 text-sm text-white/85">원하는 시간을 눌러 예약 요청</span>
          </Link>

          <button
            type="button"
            onClick={handleOwnerClick}
            className="group flex min-h-[160px] flex-col items-center justify-center rounded-3xl border border-line bg-white px-8 py-8 text-center shadow-sm transition hover:bg-[#fafaf8]"
          >
            <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f3f3f1] text-[#444]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <span className="text-xl font-semibold text-[#1f1f1f]">업주 인박스</span>
            <span className="mt-2 text-sm text-muted">
              {member?.type === "provider" || member?.type === "admin"
                ? "요청을 확인하고 바로 판단"
                : "업주 회원 로그인 후 이용"}
            </span>
          </button>
        </div>

        {showLogin && (
          <div className="mt-8 w-full max-w-xl rounded-3xl border border-line bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#1a1a1a]">업주 로그인</h2>
                <p className="mt-1 text-sm text-muted">업주(provider) 회원만 인박스에 들어갈 수 있습니다.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowLogin(false)}
                className="rounded-full px-2 py-1 text-sm text-muted hover:bg-[#f7f7f5]"
              >
                닫기
              </button>
            </div>

            <form onSubmit={handleLogin} className="mt-5 space-y-3">
              <label className="block text-sm text-[#444]">
                이메일
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-2.5 text-sm outline-none focus:border-brand"
                  placeholder="owner@example.com"
                />
              </label>
              <label className="block text-sm text-[#444]">
                비밀번호
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-2.5 text-sm outline-none focus:border-brand"
                  placeholder="비밀번호"
                />
              </label>

              {error && (
                <p className="rounded-xl bg-[#fdebec] px-3 py-2 text-sm text-[#b83d3d]">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#1f1f1f] px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
              >
                {loading ? "로그인 중..." : "로그인하고 인박스 열기"}
              </button>
            </form>

            <p className="mt-4 text-xs leading-5 text-muted">
              테스트 계정은 <code className="rounded bg-[#f2f2f0] px-1 py-0.5">POST /users/</code>로
              <code className="ml-1 rounded bg-[#f2f2f0] px-1 py-0.5">type: &quot;provider&quot;</code> 회원을 만든 뒤 로그인할 수 있어요.
            </p>
          </div>
        )}

        <p className="mt-10 text-sm text-muted">
          고객 예약이 중심이에요. 업주는 로그인 후 인박스에서 3초 만에 판단합니다.
        </p>
      </main>
    </div>
  );
}
