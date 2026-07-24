import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// 모든 /api/* 요청에 IP 기반 rate limit을 적용한다 (봇·어뷰징으로 인한 OpenAI/법제처 비용 폭탄 방지).
// 메모리 기반(단일 인스턴스 기준)이라 의존성이 없고 간단하다.
// ⚠️ 여러 서버로 확장(서버리스 다중 인스턴스)하면 인스턴스 간 공유가 안 되므로,
//    그때는 Upstash 등 공유 저장소 기반 rate limit으로 교체 권장.

const WINDOW_MS = 60_000; // 1분 창
const MAX_REQ = 30; // IP당 1분에 30회 (일반 사용자는 충분, 봇은 차단)

// IP별 최근 요청 시각 목록
const hits = new Map<string, number[]>();

export function middleware(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);

  // 오래된 IP 항목이 무한정 쌓이지 않도록 가끔 정리
  if (hits.size > 10_000) {
    for (const [key, times] of hits) {
      if (!times.some((t) => now - t < WINDOW_MS)) hits.delete(key);
    }
  }

  if (recent.length > MAX_REQ) {
    return NextResponse.json(
      { error: "요청이 너무 많아요. 잠시 후 다시 시도해주세요." },
      { status: 429 },
    );
  }

  return NextResponse.next();
}

// API 라우트에만 적용
export const config = {
  matcher: "/api/:path*",
};
