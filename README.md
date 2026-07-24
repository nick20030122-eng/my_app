# 생활법률 쉬운 검색

법률 용어를 몰라도 **일상 언어로 검색**하면, 관련 **법령 조문을 찾아 AI가 쉬운 설명과 함께** 보여주는 생활법률 검색 웹앱입니다. 별도 로그인 없이 누구나 이용할 수 있습니다.

🌐 **데모:** https://myapp-rosy-delta.vercel.app

> ⚠️ 이 서비스의 설명은 **참고용이며 법률 자문이 아닙니다.** 화면에 표시되는 법령명·조문은 **법제처 국가법령정보 Open API**의 실제 응답에 근거하며, AI가 지어내지 않습니다.

---

## 주요 기능 (2가지)

1. **일상 언어 법령 검색** — 문장 입력 → AI가 핵심 키워드 추출 → 법제처 검색 → 결과 목록(최대 10건)
   - 예: `전세 보증금 안 돌려줘요` → `전세·보증금·임대차`로 검색
   - 결과 0건이면 AI가 추천 검색어 3개를 제안
2. **조문 쉽게 보기** — 법령 선택 → 조문 **원문**(법제처 그대로) + **AI 쉬운 설명**(3문장 이내)

## 기술 스택

- **프레임워크:** Next.js 16 (App Router) + React 19 + Tailwind CSS v4
- **외부 API:**
  - 법제처 국가법령정보 Open API — 법령 검색(`lawSearch.do`) · 조문 조회(`lawService.do`)
  - OpenAI (`gpt-4o-mini`) — 키워드 추출 · 추천 검색어 · 쉬운 설명 생성
- **배포:** Vercel (함수 리전 서울 `icn1`)

## 아키텍처 원칙

- 모든 외부 API 호출은 **서버(Route Handler)에서만** 처리 — 브라우저에서 직접 호출하지 않음
- API 키는 **절대 브라우저에 노출하지 않음** (`process.env` 서버 전용, `NEXT_PUBLIC_` 미사용)
- **저장소 없음** — DB·캐시·검색 기록 저장 안 함. 쉬운 설명은 조회 시마다 실시간 생성
- 보안: 보안 헤더(CSP·HSTS 등), IP 기반 rate limit, 프롬프트 인젝션 방어

---

## 로컬 실행

### 1. 의존성 설치
```bash
npm install
```

### 2. 환경변수 설정
`.env.example`을 복사해 `.env.local`을 만들고 실제 키를 채웁니다.
```bash
cp .env.example .env.local
```
```
# 법제처 국가법령정보 Open API 인증키(OC 값)
LAW_API_KEY=

# OpenAI API 키 (모델: gpt-4o-mini)
OPENAI_API_KEY=
```
> `.env.local`은 `.gitignore`로 커밋에서 제외됩니다. **비밀 키를 절대 커밋하지 마세요.**

- 법제처 인증키 발급: https://open.law.go.kr (OPEN API 신청)
- OpenAI 키 발급: https://platform.openai.com

### 3. 개발 서버 실행
```bash
npm run dev
```
→ http://localhost:3000

### 기타 명령어
```bash
npm run build   # 프로덕션 빌드
npm run start   # 빌드 결과 실행
npm run lint    # 린트
```

---

## 배포 (Vercel)

1. 이 저장소를 Vercel 프로젝트에 연결
2. 환경변수 `LAW_API_KEY`, `OPENAI_API_KEY`를 Vercel에 등록 (Production)
3. 함수 리전을 **서울(`icn1`)** 로 설정 (`vercel.json`) — 법제처 API가 해외 IP에는 응답하지 않는 경우가 있어 필요
4. 배포 후 접속 주소 확인

이후 `master` 브랜치에 push하면 자동 배포됩니다.

---

## 만들지 않은 기능 (범위 밖)

회원가입·로그인, 즐겨찾기·검색 기록 저장, AI 법률 상담 챗봇("제 경우엔 어떻게 되나요?" 식 상담), 판례·법령해석례 검색은 의도적으로 제외했습니다.

## 면책

- 이 설명은 참고용이며 법률 자문이 아닙니다.
- 표시되는 정보는 조회 시점의 현행 법령 기준이며, 정확한 내용은 [국가법령정보센터](https://www.law.go.kr)에서 확인하세요.
