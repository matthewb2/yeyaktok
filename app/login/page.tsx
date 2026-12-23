"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearMember, getStoredMember, login, storeMember } from "../lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alreadyName, setAlreadyName] = useState<string | null>(null);
  const [alreadyType, setAlreadyType] = useState<string | null>(null);

  useEffect(() => {
    const m = getStoredMember();
    if (m) {
      setAlreadyName(m.name);
      setAlreadyType(m.type);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await login(email.trim(), password);
      storeMember(res.item);
      if (res.item.type === "provider" || res.item.type === "admin") {
        router.push("/");
      } else {
        router.push("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    clearMember();
    setAlreadyName(null);
    setAlreadyType(null);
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
          <Link
            href="/"
            className="rounded-full border border-line px-3 py-1.5 text-sm text-[#555] hover:bg-[#fafaf8]"
          >
            홈으로
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-col px-6 py-16 sm:py-24">
        <p className="text-sm font-semibold tracking-wide text-brand">예약톡 계정</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1a1a1a]">로그인</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          고객은 예약을 요청하고, 업주는 인박스에서 요청을 확인할 수 있어요.
        </p>

        {alreadyName ? (
          <div className="mt-8 rounded-3xl border border-line bg-white p-6 shadow-sm">
            <p className="text-sm text-muted">이미 로그인되어 있어요.</p>
            <p className="mt-2 text-lg font-semibold text-[#1a1a1a]">
              {alreadyName}
              <span className="ml-2 text-sm font-normal text-muted">
                ({alreadyType === "provider" ? "업주" : alreadyType === "customer" ? "고객" : alreadyType})
              </span>
            </p>
            <div className="mt-6 flex gap-3">
              <Link
                href="/"
                className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:opacity-90"
              >
                홈으로 가기
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-11 items-center justify-center rounded-full border border-line px-5 text-sm font-semibold text-[#555] hover:bg-[#fafaf8]"
              >
                로그아웃
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8 rounded-3xl border border-line bg-white p-6 shadow-sm">
            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block text-sm text-[#444]">
                이메일
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-3 text-sm outline-none focus:border-brand"
                  placeholder="you@example.com"
                />
              </label>

              <label className="block text-sm text-[#444]">
                비밀번호
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-3 text-sm outline-none focus:border-brand"
                  placeholder="비밀번호를 입력하세요"
                />
              </label>

              {error && (
                <p className="rounded-xl bg-[#fdebec] px-3 py-2.5 text-sm text-[#b83d3d]">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1f1f1f] px-5 text-base font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
              >
                {loading ? "로그인 중..." : "로그인"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              아직 계정이 없나요?{" "}
              <Link href="/signup" className="font-semibold text-brand hover:underline">
                회원가입
              </Link>
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
