import { NextResponse } from "next/server";
import { explainArticle } from "@/lib/openai";

// 조문 쉬운 설명 생성 라우트 (DESIGN §4 /api/explain).
// 조문 "원문" 배열만 받아 각 조문의 3문장 이내 쉬운 설명을 병렬 생성한다.
// (원문은 /api/law가 먼저 반환하고, 화면은 이 설명을 이어서 채운다 — 진행형 로딩)
export async function POST(request: Request) {
  let articles: unknown;
  try {
    const body = await request.json();
    articles = (body as Record<string, unknown>)?.articles;
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  if (!Array.isArray(articles)) {
    return NextResponse.json({ error: "조문 원문이 필요합니다." }, { status: 400 });
  }

  // 입력 크기 제한 — 무제한 배열/초장문으로 OpenAI 호출이 증폭되는 비용 어뷰징 방지.
  const MAX_ARTICLES = 10; // 화면은 앞 5개만 쓰므로 넉넉히 10개까지만 허용
  const MAX_CHARS = 5000; // 조문 하나당 글자 상한
  if (articles.length > MAX_ARTICLES) {
    return NextResponse.json(
      { error: "한 번에 처리할 수 있는 조문 수를 초과했습니다." },
      { status: 400 },
    );
  }
  const safeArticles = articles.map((a) => String(a).slice(0, MAX_CHARS));

  // 각 조문 원문만 AI에 넘겨 병렬 생성. 개별 실패는 빈 문자열로 처리(화면은 원문 확인 안내).
  const explanations = await Promise.all(
    safeArticles.map(async (content) => {
      try {
        return await explainArticle(String(content));
      } catch (e) {
        console.error("[/api/explain] 설명 생성 실패:", e);
        return "";
      }
    }),
  );

  return NextResponse.json({ explanations });
}
