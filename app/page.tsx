"use client";

import { useState } from "react";

// 검색 결과 한 건
interface LawItem {
  name: string; // 법령명
  ministry: string; // 소관부처
  enforceDate: string; // 시행일자 (YYYY-MM-DD)
  mst: string; // 법령일련번호
}

// 조문 한 건 (원문만 — 설명은 별도로 로딩)
interface Article {
  number: string;
  title: string;
  content: string;
}

// 선택한 법령 상세
interface LawDetail {
  lawName: string;
  enforceDate: string; // 시행일자 (YYYY-MM-DD)
  articles: Article[];
}

// 화면 A(검색) / 화면 B(조문 보기)를 한 페이지 안에서 상태로 전환한다 (DESIGN §2·§6).
export default function Home() {
  // --- 검색(화면 A) 상태 ---
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LawItem[]>([]);
  const [usedKeyword, setUsedKeyword] = useState(""); // 실제로 결과를 얻은 키워드(투명성 표시용)
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  // --- 조문(화면 B) 상태 ---
  const [view, setView] = useState<"search" | "law">("search");
  const [lawDetail, setLawDetail] = useState<LawDetail | null>(null);
  const [lawLoading, setLawLoading] = useState(false);
  const [lawError, setLawError] = useState("");
  const [lastMst, setLastMst] = useState(""); // 조문 조회 실패 시 [다시 시도]에 사용
  const [explanations, setExplanations] = useState<string[]>([]); // 조문별 쉬운 설명(index별, 미정의=로딩 중)

  // 검색 실행: 버튼/Enter/추천어 클릭일 때만 (자동검색 안 함 — PRD 규칙)
  async function runSearch(term?: string) {
    const q = (term ?? query).trim();
    if (!q) {
      setError("찾고 싶은 내용을 입력해주세요.");
      return;
    }
    if (term !== undefined) setQuery(term);
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "검색 중 문제가 발생했어요.");
        setResults([]);
        setUsedKeyword("");
        setSuggestions([]);
      } else {
        setResults(data.results ?? []);
        setUsedKeyword(data.usedKeyword ?? ""); // 어떤 키워드로 찾았는지 결과 위에 안내
        setSuggestions(data.suggestions ?? []);
      }
      setSearched(true);
    } catch {
      setError("지금 법령 정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
      setResults([]);
      setUsedKeyword("");
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }

  // 법령 선택 → 조문 원문을 불러오고 화면 B로 전환한다.
  async function openLaw(mst: string) {
    setLastMst(mst); // 재시도용으로 기억
    setView("law");
    setLawDetail(null);
    setLawError("");
    setExplanations([]); // 설명 초기화 → 각 조문은 "설명 준비 중"으로 시작
    setLawLoading(true);
    try {
      // 1단계: 조문 원문을 먼저 가져와 즉시 표시한다.
      const res = await fetch(`/api/law?mst=${encodeURIComponent(mst)}`);
      const data = await res.json();
      if (!res.ok) {
        setLawError(data.error ?? "이 법령의 내용을 불러오지 못했어요.");
        setLawLoading(false);
        return;
      }
      setLawDetail(data);
      setLawLoading(false); // 원문 표시 완료 (설명은 아래에서 이어서 로딩)

      // 2단계: 조문 원문만 넘겨 쉬운 설명을 이어서 생성한다.
      try {
        const exRes = await fetch("/api/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            articles: data.articles.map((a: Article) => a.content),
          }),
        });
        const exData = await exRes.json();
        setExplanations(
          Array.isArray(exData.explanations)
            ? exData.explanations
            : data.articles.map(() => ""),
        );
      } catch {
        // 설명 생성 실패 → 빈 값으로 채워 "원문 확인" 안내를 보여준다.
        setExplanations(data.articles.map(() => ""));
      }
    } catch {
      setLawError(
        "이 법령의 내용을 불러오지 못했어요. 다른 결과를 선택하거나 잠시 후 다시 시도해주세요.",
      );
      setLawLoading(false);
    }
  }

  // 검색 화면으로 복귀 (검색 결과는 상태에 남아 있어 재검색 없이 그대로 보인다)
  function backToSearch() {
    setView("search");
  }

  // 브랜드 로고 (public/logo.svg) — 화면마다 크기만 다르게 재사용
  // eslint-disable-next-line @next/next/no-img-element
  const Logo = ({ className }: { className: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/logo.svg" alt="생활법률 쉬운 검색" className={className} />
  );

  // ===== 화면 B — 조문 보기 =====
  if (view === "law") {
    // 조회 시점(YYYY-MM-DD, 동적) — 로컬(한국) 날짜 기준. UTC를 쓰면 자정 무렵 하루 어긋날 수 있음.
    const today = new Date().toLocaleDateString("sv-SE");
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-5 py-8">
        {/* 상단 바 — 뒤로가기 + 로고(브랜드 일관성) */}
        <div className="flex items-center justify-between">
          <button
            onClick={backToSearch}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-navy-700 transition hover:bg-navy-50"
          >
            <span aria-hidden>←</span> 검색으로 돌아가기
          </button>
          <Logo className="h-7 w-auto opacity-90" />
        </div>

        {lawLoading && (
          <div className="mt-12 flex items-center justify-center gap-3 text-navy-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-navy-200 border-t-navy-700" />
            조문을 불러오고 있어요…
          </div>
        )}

        {!lawLoading && lawError && (
          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <p className="text-slate-600">{lawError}</p>
            <button
              onClick={() => openLaw(lastMst)}
              className="mt-4 rounded-full bg-navy-700 px-5 py-2 text-sm font-medium text-white transition hover:bg-navy-800"
            >
              다시 시도
            </button>
          </div>
        )}

        {!lawLoading && lawDetail && (
          <div className="mt-6 flex-1">
            <h1 className="text-2xl font-bold tracking-tight text-navy-800">
              {lawDetail.lawName}
            </h1>
            {/* 시행일자가 오늘 이하로 확인될 때만 "현재 시행 중"으로 표기,
                아니면(미시행/불명) 보수적으로 조회 시점만 안내 (DESIGN §4.1 · PRD §9) */}
            <div className="mt-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1 text-xs font-medium text-navy-600">
                <span aria-hidden>📌</span>
                {/^\d{4}-\d{2}-\d{2}$/.test(lawDetail.enforceDate) &&
                lawDetail.enforceDate <= today
                  ? `현재 시행 중인 법령 기준 · 조회 ${today}`
                  : lawDetail.enforceDate
                    ? `조회 ${today} 기준 · 시행일 ${lawDetail.enforceDate} (아직 시행 전일 수 있어요)`
                    : `조회 ${today} 기준`}
              </span>
            </div>

            <div className="mt-7 space-y-5">
              {lawDetail.articles.map((a, i) => {
                // 원문 앞부분의 "제N조(제목)"를 헤딩으로, 나머지를 본문으로 분리한다.
                // (텍스트를 지우거나 바꾸지 않고 시각적으로만 나눔 — 원문 그대로 유지)
                const m = a.content.match(
                  /^(제\d+조(?:의\d+)?\s*(?:\([^)]*\))?)\s*([\s\S]*)$/,
                );
                const heading = m ? m[1] : `제${a.number}조`;
                const body = m ? m[2] : a.content;
                const explanation = explanations[i]; // undefined면 아직 생성 중

                return (
                  <article
                    key={`${a.number}-${i}`}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    {/* 조문 번호·제목 헤딩 */}
                    <h2 className="font-semibold text-navy-700">{heading}</h2>
                    {/* 조문 원문 — 법제처 응답 그대로 (바꿔 쓰지 않음) */}
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-700">
                      {body}
                    </p>
                    {/* AI 쉬운 설명 — 원문 아래에 남색 강조선으로 구분해 표시. 생성 전에는 로딩 문구 */}
                    <div className="mt-4 rounded-xl border-l-4 border-navy-700 bg-navy-50/70 p-4">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-navy-700">
                        <span aria-hidden>💡</span> 쉽게 말하면
                      </p>
                      {explanation === undefined ? (
                        <p className="mt-1.5 flex items-center gap-2 text-sm text-slate-400">
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-navy-200 border-t-navy-600" />
                          설명을 준비하고 있어요…
                        </p>
                      ) : (
                        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                          {explanation ||
                            "쉬운 설명을 준비하지 못했어요. 위 원문을 직접 확인해주세요."}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-center text-sm text-slate-400">
                나머지 조문은 아직 준비 중이에요. 전체 내용은 국가법령정보센터에서
                확인하실 수 있어요.
              </p>
            </div>
          </div>
        )}

        <footer className="mt-10 border-t border-slate-200 pt-5 text-center text-xs text-slate-400">
          ⓘ 이 설명은 참고용이며 법률 자문이 아닙니다
        </footer>
      </main>
    );
  }

  // ===== 화면 A — 검색 =====
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-5 py-12">
      <header className="text-center">
        {/* 브랜드 로고 — 화면의 얼굴이 되는 위치(상단 가운데) */}
        <Logo className="mx-auto h-14 w-auto" />
        {/* 로고가 브랜드를 시각적으로 전달하므로 서비스명 h1은 접근성용으로만 유지 */}
        <h1 className="sr-only">생활법률 쉬운 검색</h1>
        <p className="mt-4 text-lg text-navy-600">
          법을 몰라도,{" "}
          <span className="font-semibold text-navy-700">일상 언어로</span>{" "}
          검색하세요
        </p>
      </header>

      {/* 검색 카드 — 흰 카드 + 은은한 그림자, 포커스 시 남색 링 */}
      <div className="mt-9">
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm transition focus-within:border-navy-500 focus-within:ring-4 focus-within:ring-navy-100">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // 한글 조합 중(IME) Enter는 글자 확정용이므로 검색을 실행하지 않는다.
              if (e.key === "Enter" && !e.nativeEvent.isComposing) runSearch();
            }}
            placeholder="예) 전세 보증금 안 돌려줘요"
            aria-label="검색어 입력"
            className="flex-1 bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-slate-400"
          />
          <button
            onClick={() => runSearch()}
            disabled={loading}
            className="shrink-0 rounded-xl bg-navy-700 px-6 py-2.5 font-medium text-white transition hover:bg-navy-800 disabled:opacity-60"
          >
            검색
          </button>
        </div>

        <p className="mt-2.5 flex items-center gap-1.5 px-1 text-xs text-amber-600">
          <span aria-hidden>⚠</span> 이름·연락처 등 개인정보는 입력하지 마세요
        </p>
      </div>

      <section className="mt-8 flex-1">
        {loading && (
          <div className="flex items-center justify-center gap-3 py-6 text-navy-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-navy-200 border-t-navy-700" />
            검색 중이에요…
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <p className="text-slate-600">{error}</p>
            {/* 빈 검색 안내가 아니라 실제 검색 실패일 때만 재시도 버튼 표시 */}
            {query.trim() && (
              <button
                onClick={() => runSearch()}
                className="mt-4 rounded-full bg-navy-700 px-5 py-2 text-sm font-medium text-white transition hover:bg-navy-800"
              >
                다시 시도
              </button>
            )}
          </div>
        )}

        {!loading && !error && results.length > 0 && (
          <>
            {/* 결과 요약 — 어떤 키워드로 몇 건을 찾았는지 안내 (일상어→법률어 변환을 투명하게 보여줌) */}
            <p className="mb-4 text-sm text-slate-500">
              {usedKeyword ? (
                <>
                  ‘
                  <span className="font-semibold text-navy-700">
                    {usedKeyword}
                  </span>
                  ’(으)로 찾은 결과{" "}
                  <span className="font-semibold text-navy-700">
                    {results.length}
                  </span>
                  건
                </>
              ) : (
                <>
                  검색 결과{" "}
                  <span className="font-semibold text-navy-700">
                    {results.length}
                  </span>
                  건
                </>
              )}
            </p>
            <ul className="space-y-3">
              {results.map((law, i) => (
                <li key={`${law.mst}-${i}`}>
                  {/* 카드 클릭 → 조문 보기(화면 B) */}
                  <button
                    onClick={() => openLaw(law.mst)}
                    className="group flex w-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-navy-300 hover:shadow-md"
                  >
                    {/* 남색 강조 막대 — hover 시 진해진다 */}
                    <span
                      aria-hidden
                      className="h-10 w-1 shrink-0 rounded-full bg-navy-100 transition group-hover:bg-navy-700"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-navy-800">
                        {law.name}
                      </span>
                      <span className="mt-1 block text-sm text-slate-500">
                        {law.ministry} · 시행 {law.enforceDate}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className="shrink-0 text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-navy-600"
                    >
                      →
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {!loading && !error && searched && results.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="text-3xl" aria-hidden>
              🔍
            </p>
            <p className="mt-3 text-slate-600">
              검색 결과가 없어요. 다른 단어로 검색해보세요.
            </p>
            {suggestions.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {suggestions.map((term, i) => (
                  <button
                    key={`${term}-${i}`}
                    onClick={() => runSearch(term)}
                    className="rounded-full border border-navy-200 bg-navy-50 px-4 py-1.5 text-sm font-medium text-navy-700 transition hover:bg-navy-100"
                  >
                    {term}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <footer className="mt-10 border-t border-slate-200 pt-5 text-center text-xs text-slate-400">
        ⓘ 이 서비스는 참고용이며 법률 자문이 아닙니다
      </footer>
    </main>
  );
}
