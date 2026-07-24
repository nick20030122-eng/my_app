// 개발 모드에서는 HMR(핫리로드)에 eval·websocket이 필요하므로 CSP를 조금 느슨하게 둔다.
const isDev = process.env.NODE_ENV !== "production";

// Content-Security-Policy — 외부 스크립트/연결/프레임을 차단해 XSS·클릭재킹 위험을 줄인다.
// (Next.js는 인라인 스크립트를 쓰므로 'unsafe-inline'은 유지. 더 엄격히 하려면 nonce 방식 필요)
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

// 앱 전역에 적용할 보안 헤더
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "SAMEORIGIN" }, // 클릭재킹 방지
  { key: "X-Content-Type-Options", value: "nosniff" }, // MIME 스니핑 방지
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // HTTPS 강제(https 환경에서만 적용, http/localhost에서는 브라우저가 무시)
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
