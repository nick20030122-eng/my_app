// 서버 전용 환경변수 읽기 유틸.
// ⚠️ 이 파일은 서버(Route Handler)에서만 import 한다. 키가 브라우저에 노출되면 안 되므로
//    NEXT_PUBLIC_ 접두사를 쓰지 않고, 실수로 클라이언트에서 불러오면 즉시 에러를 던진다.

// 브라우저 환경에서 잘못 import 하는 것을 막는 안전장치
if (typeof window !== "undefined") {
  throw new Error("lib/env.ts는 서버에서만 사용할 수 있습니다 (키 노출 방지).");
}

// 이 서비스가 필요로 하는 서버 환경변수
interface ServerEnv {
  lawApiKey: string; // 법제처 국가법령정보 Open API 인증키
  openaiApiKey: string; // OpenAI API 키
  openaiModel: string; // 사용할 OpenAI 모델 (기본 gpt-4o-mini)
}

// 키를 읽어서 반환한다. 하나라도 비어 있으면 명확한 에러를 던져 원인 파악을 쉽게 한다.
// 실제 API 호출을 하는 서버 라우트(lib/law-api, lib/openai 등)에서 이 함수를 사용한다.
export function getServerEnv(): ServerEnv {
  const lawApiKey = process.env.LAW_API_KEY?.trim() ?? "";
  const openaiApiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  const openaiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const missing: string[] = [];
  if (!lawApiKey) missing.push("LAW_API_KEY");
  if (!openaiApiKey) missing.push("OPENAI_API_KEY");
  if (missing.length > 0) {
    throw new Error(
      `필수 환경변수가 비어 있습니다: ${missing.join(", ")} — .env.local을 확인하세요.`,
    );
  }

  return { lawApiKey, openaiApiKey, openaiModel };
}

// 키의 "존재 여부"만 알려주는 확인용 함수. 값 자체는 절대 반환하지 않는다(노출 방지).
export function checkServerEnv() {
  return {
    law: !!process.env.LAW_API_KEY?.trim(),
    openai: !!process.env.OPENAI_API_KEY?.trim(),
  };
}
