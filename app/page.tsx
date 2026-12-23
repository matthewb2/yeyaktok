import Link from "next/link";
import { DEMO_STORE_ID } from "./lib/api";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6 py-16">
      <div className="mb-10 inline-flex w-fit items-center gap-2 rounded-full bg-brand-soft px-4 py-2 text-sm font-medium text-brand">
        <span className="h-2 w-2 rounded-full bg-brand" />
        예약톡 YeyakTalk
      </div>

      <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <section>
          <p className="mb-4 text-sm font-semibold tracking-wide text-brand">
            복잡한 관리자 프로그램 없이
          </p>
          <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-[#1a1a1a] sm:text-5xl">
            3초 만에 판단하고
            <br />
            끝내는 예약
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
            고객은 가능한 시간을 눌러 요청하고, 업주는 인박스에서 수락/거절/시간 제안을
            한 번에 처리합니다. 오늘 막고 싶은 시간은 칩 한 번으로 마감하세요.
          </p>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href={`/stores/${DEMO_STORE_ID}`}
              className="inline-flex h-12 items-center justify-center rounded-full bg-brand px-6 text-base font-semibold text-white transition hover:opacity-90"
            >
              고객 예약 화면
            </Link>
            <Link
              href={`/owner/${DEMO_STORE_ID}`}
              className="inline-flex h-12 items-center justify-center rounded-full border border-line bg-white px-6 text-base font-semibold text-[#1f1f1f] transition hover:bg-[#fafaf8]"
            >
              업주 인박스
            </Link>
          </div>

          <p className="mt-6 text-sm text-muted">
            데모 매장: <span className="font-medium text-[#333]">예약톡 데모 스튜디오</span> (1팀/슬롯, 수락 시 자동 마감)
          </p>
        </section>

        <section className="rounded-3xl border border-line bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-[#1a1a1a]">흐름</h2>
          <ol className="mt-5 space-y-4">
            {[
              {
                step: "1",
                title: "고객이 시간 선택 후 요청",
                desc: "가능한 시간 칩을 눌러 예약을 요청합니다.",
              },
              {
                step: "2",
                title: "업주가 3초 판단",
                desc: "인박스에서 수락·거절·다른 시간 제안을 탭합니다.",
              },
              {
                step: "3",
                title: "화면이 즉시 갱신",
                desc: "SSE로 고객/업주 화면이 자동 업데이트되고, 확정 시 슬롯이 마감됩니다.",
              },
            ].map((item) => (
              <li key={item.step} className="flex gap-4">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
                  {item.step}
                </span>
                <div>
                  <p className="font-medium text-[#1f1f1f]">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{item.desc}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-6 rounded-2xl bg-[#fafaf8] px-4 py-3 text-sm leading-6 text-muted">
            <span className="font-medium text-[#444]">실행:</span> PostgreSQL 준비 후{" "}
            <code className="rounded bg-[#eee] px-1.5 py-0.5 font-mono text-[0.85em]">
              backend-api
            </code>{" "}
            를 먼저 실행하세요. (<code className="font-mono text-[0.85em]">localhost:8000</code>)
          </div>
        </section>
      </div>
    </main>
  );
}
