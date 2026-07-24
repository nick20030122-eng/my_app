import { getServerEnv } from "@/lib/env";

// 검색 결과 한 건 — 화면 목록 카드에 필요한 항목만 담는다 (DESIGN §5-1, §4.1).
export interface LawSearchItem {
  name: string; // ① 법령명(한글)
  ministry: string; // ② 소관부처
  enforceDate: string; // ③ 시행일자 (YYYY-MM-DD)
  mst: string; // 법령일련번호 — 조문 본문 조회에 쓰는 키
}

// YYYYMMDD → YYYY-MM-DD 로 보기 좋게 변환
function formatDate(raw: unknown): string {
  const s = String(raw ?? "");
  return /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s;
}

// 법제처 국가법령정보 Open API(lawSearch.do)를 호출해 결과 목록(최대 10건)을 돌려준다.
// - 법령명 검색(search=1)으로 받는다: 법제처 API는 관련도 정렬을 제공하지 않아,
//   본문검색(search=2)은 상위 결과가 무관한 법으로 채워진다. 법령명 검색이 훨씬 정확하며,
//   일상 문장은 다음 단계(키워드 추출)가 법률 용어로 바꿔주어 제목 검색과 잘 맞는다.
// - 인증은 LAW_API_KEY(법제처 OC 값)로 한다.
export async function searchLaws(query: string): Promise<LawSearchItem[]> {
  const { lawApiKey } = getServerEnv();

  const url = new URL("https://www.law.go.kr/DRF/lawSearch.do");
  url.searchParams.set("OC", lawApiKey); // 법제처 인증(이메일 ID)
  url.searchParams.set("target", "law"); // 법령 검색
  url.searchParams.set("type", "JSON"); // JSON 응답
  url.searchParams.set("query", query); // 검색어
  url.searchParams.set("search", "1"); // 1 = 법령명 검색 (관련도 순 없음 → 제목 검색이 정확)
  url.searchParams.set("display", "10"); // 최대 10건

  const res = await fetch(url, {
    cache: "no-store", // 항상 최신 결과 (저장/캐시 없음 — CLAUDE.md §3)
    headers: { "User-Agent": "saenghwal-law-search/0.1" },
  });
  if (!res.ok) {
    throw new Error(`법제처 API 호출 실패: HTTP ${res.status}`);
  }

  // 응답이 JSON이 아닌 경우(에러 페이지 등)에도 원인을 알 수 있게 텍스트로 먼저 받아 파싱한다.
  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("법제처 응답을 JSON으로 해석하지 못했습니다.");
  }

  // 응답에서 법령 배열 꺼내기 — 0건이면 없음, 1건이면 객체일 수 있어 배열로 통일한다.
  const raw = (data as Record<string, any>)?.LawSearch?.law;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];

  // 화면에 필요한 3개 항목 + MST만 추려서 반환 (임의 재정렬하지 않음 — API 순서 유지)
  return list.slice(0, 10).map((it: Record<string, unknown>) => ({
    name: String(it["법령명한글"] ?? ""),
    ministry: String(it["소관부처명"] ?? ""),
    enforceDate: formatDate(it["시행일자"]),
    mst: String(it["법령일련번호"] ?? ""),
  }));
}

// 조문 한 건 (원문 그대로)
export interface LawArticle {
  number: string; // 조문번호
  title: string; // 조문제목
  content: string; // 조문내용 (법제처 원문 그대로 — 바꿔 쓰지 않음)
}

// 선택한 법령의 상세 (법령명 + 시행일자 + 앞 5개 조문)
export interface LawDetail {
  lawName: string;
  enforceDate: string; // 이 법령의 시행일자 (YYYY-MM-DD) — 시행 중 여부 판별에 사용
  articles: LawArticle[];
}

// 법제처 본문 조회 API(lawService.do)를 호출해 조문 원문을 가져온다 (DESIGN §4.1).
// - MST(법령일련번호)로 조회하고 JSON으로 받는다.
// - 앞 5개 조문만 반환한다(DESIGN 결정). 장/절 제목 등은 제외(조문여부 === "조문").
export async function getLawArticles(mst: string): Promise<LawDetail> {
  const { lawApiKey } = getServerEnv();

  const url = new URL("https://www.law.go.kr/DRF/lawService.do");
  url.searchParams.set("OC", lawApiKey);
  url.searchParams.set("target", "law");
  url.searchParams.set("type", "JSON");
  url.searchParams.set("MST", mst); // 법령일련번호

  const res = await fetch(url, {
    cache: "no-store",
    headers: { "User-Agent": "saenghwal-law-search/0.1" },
  });
  if (!res.ok) {
    throw new Error(`법제처 본문 API 호출 실패: HTTP ${res.status}`);
  }

  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("법제처 본문 응답을 JSON으로 해석하지 못했습니다.");
  }

  const law = (data as Record<string, any>)?.법령;
  const lawName = String(law?.기본정보?.["법령명_한글"] ?? "");
  const enforceDate = formatDate(law?.기본정보?.["시행일자"]); // YYYY-MM-DD

  const rawUnit = law?.조문?.조문단위;
  const units: Record<string, unknown>[] = Array.isArray(rawUnit)
    ? rawUnit
    : rawUnit
      ? [rawUnit]
      : [];

  // 실제 조문만(장/절 제목 제외) 앞 5개 → 원문 그대로 담는다.
  const articles: LawArticle[] = units
    .filter((u) => u["조문여부"] === "조문")
    .slice(0, 5)
    .map((u) => ({
      number: String(u["조문번호"] ?? ""),
      title: String(u["조문제목"] ?? ""),
      content: String(u["조문내용"] ?? "").trim(),
    }));

  return { lawName, enforceDate, articles };
}
