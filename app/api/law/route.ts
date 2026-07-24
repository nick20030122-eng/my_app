import { NextResponse } from "next/server";
import { getLawArticles } from "@/lib/law-api";

// 조문 본문 조회 서버 라우트 (DESIGN §4 /api/law).
// 조문 "원문"만 빠르게 반환한다. 쉬운 설명은 /api/explain에서 따로 생성해,
// 화면에서 원문을 먼저 보여준 뒤 설명을 이어서 채운다(DESIGN §2 진행형 로딩).
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mst = (searchParams.get("mst") ?? "").trim();

  if (!mst) {
    return NextResponse.json(
      { error: "법령을 다시 선택해주세요." },
      { status: 400 },
    );
  }

  try {
    const detail = await getLawArticles(mst);
    return NextResponse.json(detail); // { lawName, enforceDate, articles: [{number,title,content}] }
  } catch (err) {
    console.error("[/api/law] 오류:", err);
    return NextResponse.json(
      { error: "이 법령의 내용을 불러오지 못했어요. 다른 결과를 선택하거나 잠시 후 다시 시도해주세요." },
      { status: 502 },
    );
  }
}
