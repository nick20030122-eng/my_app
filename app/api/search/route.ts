import { NextResponse } from "next/server";
import { searchLaws, type LawSearchItem } from "@/lib/law-api";
import { extractKeywords, suggestSearchTerms } from "@/lib/openai";

// 일상 언어 법령 검색 서버 라우트 (DESIGN §4 /api/search).
// "키워드 추출 → 법제처 검색"을 하고, 결과가 0건이면 추천 검색어 3개(PLAN 7)를 만든다.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  // 검색어는 일상 문장이므로 200자면 충분 — 초장문으로 OpenAI 비용이 커지는 것 방지
  const q = (searchParams.get("q") ?? "").trim().slice(0, 200);

  // 빈 검색 방지 (PRD §9 · DESIGN §5 예외 처리)
  if (!q) {
    return NextResponse.json(
      { error: "찾고 싶은 내용을 입력해주세요." },
      { status: 400 },
    );
  }

  try {
    // 1) 일상 문장 → 법률 키워드 2~3개 (관련도 순). 실패하면 원문으로 검색(안전장치).
    let keywords: string[] = [];
    try {
      keywords = await extractKeywords(q);
    } catch (e) {
      console.error("[/api/search] 키워드 추출 실패, 원문으로 검색:", e);
    }
    const candidates = keywords.length > 0 ? keywords : [q];

    // 2) 법령명 검색은 단어 하나씩만 잘 되므로, 관련도 순으로 시도해 첫 결과를 사용한다.
    let results: LawSearchItem[] = [];
    let usedKeyword = "";
    for (const kw of candidates) {
      const found = await searchLaws(kw);
      if (found.length > 0) {
        results = found;
        usedKeyword = kw;
        break;
      }
    }

    // 3) 결과가 0건이면 원본 문장 기반으로 추천 검색어 3개를 만든다(실패해도 검색은 정상 응답).
    let suggestions: string[] = [];
    if (results.length === 0) {
      try {
        suggestions = await suggestSearchTerms(q);
      } catch (e) {
        console.error("[/api/search] 추천 검색어 생성 실패:", e);
      }
    }

    return NextResponse.json({
      query: q, // 사용자가 입력한 원문
      keywords, // 뽑힌 키워드(투명성 확인용)
      usedKeyword, // 실제 결과를 얻은 키워드
      count: results.length,
      results,
      suggestions, // 0건일 때만 채워짐
    });
  } catch (err) {
    // 법제처/OpenAI 실패 시 사용자 친화적 메시지만, 상세는 서버 로그로.
    console.error("[/api/search] 오류:", err);
    return NextResponse.json(
      { error: "지금 법령 정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요." },
      { status: 502 },
    );
  }
}
