"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { login, loginWith, signup, signupOAuth, storeMember } from "../lib/api";

type MemberType = "customer" | "provider";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>,
          ) => void;
        };
      };
    };
  }
}

function decodeJwtPayload(token: string) {
  const base64Url = token.split(".")[1];
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const jsonPayload = decodeURIComponent(
    atob(base64)
      .split("")
      .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
      .join(""),
  );
  return JSON.parse(jsonPayload) as {
    sub?: string;
    email?: string;
    name?: string;
    picture?: string;
  };
}

export default function SignupPage() {
  const router = useRouter();
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const [type, setType] = useState<MemberType>("customer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) return;

    const init = () => {
      if (!window.google || !googleBtnRef.current) return;
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          setError(null);
          setLoading(true);
          try {
            const payload = decodeJwtPayload(response.credential);
            const providerAccountId = payload.sub;
            if (!providerAccountId) throw new Error("Google 계정 정보를 확인할 수 없습니다.");

            // 기존 소셜 계정이면 로그인
            try {
              const loginRes = await loginWith(providerAccountId);
              storeMember(loginRes.item);
              router.push("/");
              return;
            } catch (e) {
              const msg = e instanceof Error ? e.message : "";
              // not found면 가입 진행, 그 외 오류는 표출
              if (!msg.includes("찾을 수 없습니다") && !msg.includes("404")) {
                // 계속 진행 시도 (백엔드가 404를 메시지로 줌)
              }
            }

            // 신규면 선택한 회원 구분으로 OAuth 가입 후 로그인
            try {
              await signupOAuth({
                type,
                loginType: "google",
                email: payload.email,
                name: payload.name,
                image: payload.picture,
                extra: { providerAccountId, ...payload },
              });
            } catch (e) {
              const msg = e instanceof Error ? e.message : "";
              // 이미 가입된 계정이면 로그인만 시도
              if (!msg.includes("이미 등록된")) {
                throw e;
              }
            }

            const loginRes = await loginWith(providerAccountId);
            storeMember(loginRes.item);
            router.push("/");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Google 로그인에 실패했습니다.");
          } finally {
            setLoading(false);
          }
        },
      });

      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: 360,
        locale: "ko",
      });
      setGoogleReady(true);
    };

    if (window.google) {
      init();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = init;
    document.head.appendChild(script);
    return () => {
      // script는 재사용 가능하므로 제거하지 않음
    };
  }, [clientId, router, type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await signup({
        email: email.trim(),
        password,
        name: name.trim(),
        type,
        phone: phone.trim() || undefined,
      });
      const res = await login(email.trim(), password);
      storeMember(res.item);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "회원가입에 실패했습니다.");
    } finally {
      setLoading(false);
    }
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
            href="/login"
            className="rounded-full border border-line px-3 py-1.5 text-sm text-[#555] hover:bg-[#fafaf8]"
          >
            로그인
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-col px-6 py-16 sm:py-24">
        <p className="text-sm font-semibold tracking-wide text-brand">예약톡 계정</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1a1a1a]">회원가입</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          고객은 예약을 요청하고, 업주는 인박스에서 요청을 관리할 수 있어요.
        </p>

        <div className="mt-8 rounded-3xl border border-line bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <p className="mb-2 text-sm text-[#444]">회원 구분</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setType("customer")}
                  className={[
                    "rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                    type === "customer"
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-white text-[#555] hover:bg-[#fafaf8]",
                  ].join(" ")}
                >
                  고객
                  <span className="mt-0.5 block text-xs font-normal opacity-80">예약 요청</span>
                </button>
                <button
                  type="button"
                  onClick={() => setType("provider")}
                  className={[
                    "rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                    type === "provider"
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-white text-[#555] hover:bg-[#fafaf8]",
                  ].join(" ")}
                >
                  업주
                  <span className="mt-0.5 block text-xs font-normal opacity-80">인박스 관리</span>
                </button>
              </div>
            </div>

            {clientId ? (
              <div>
                <p className="mb-2 text-sm text-[#444]">소셜 계정</p>
                <div className="min-h-[44px]">
                  <div ref={googleBtnRef} />
                </div>
                {!googleReady && (
                  <p className="mt-2 text-xs text-muted">Google 버튼을 불러오는 중...</p>
                )}
                <p className="mt-2 text-xs leading-5 text-muted">
                  Google로 계속하면 선택한 회원 구분({type === "provider" ? "업주" : "고객"})으로 가입/로그인됩니다.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#fafaf8] px-4 py-3 text-xs text-muted">
                Google 로그인을 사용하려면 <code className="rounded bg-[#ececea] px-1 py-0.5">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>를 설정하세요.
              </div>
            )}

            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-line" />
              <span className="text-xs text-muted">또는 이메일로 가입</span>
              <div className="h-px flex-1 bg-line" />
            </div>

            <label className="block text-sm text-[#444]">
              이름
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-3 text-sm outline-none focus:border-brand"
                placeholder="이름"
              />
            </label>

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
                minLength={8}
                autoComplete="new-password"
                className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-3 text-sm outline-none focus:border-brand"
                placeholder="8자 이상"
              />
            </label>

            <label className="block text-sm text-[#444]">
              전화번호 <span className="text-muted">(선택)</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-line bg-[#fafaf8] px-3 py-3 text-sm outline-none focus:border-brand"
                placeholder="01012345678"
              />
            </label>

            {error && (
              <p className="rounded-xl bg-[#fdebec] px-3 py-2.5 text-sm text-[#b83d3d]">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center rounded-full bg-brand px-5 text-base font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {loading ? "처리 중..." : "회원가입"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-muted">
            이미 계정이 있나요?{" "}
            <Link href="/login" className="font-semibold text-brand hover:underline">
              로그인
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
