# whomadethis

친구들이 실제 방문한 음식점을 지도에 남기고 별점, 후기, 방문일, 사진을 함께 공유하는 웹앱입니다. 지도 탐색, 음식점별 누적 기록, 최근 Feed, 개인 방문 통계를 하나의 실시간 MVP로 제공합니다.

## 목표와 기술 스택

- React 19, Vite, TypeScript, React Router
- NAVER Maps JavaScript API v3
- NAVER API HUB Local Search와 Vercel-compatible server function
- Supabase Auth, Postgres, Row Level Security, Storage, Realtime
- SQL migration을 canonical source로 사용하는 database workflow

## 구조

```text
api/
  naver-geocode.ts         # forward Geocoding Vercel Function entrypoint
  naver-reverse-geocode.ts # Reverse Geocoding Vercel Function entrypoint
  naver-search.ts          # Vercel Function entrypoint
server/
  naverProxy.ts            # JWT verification + shared quota + proxy dispatch
  naver-*-core.ts          # internal validation/upstream/normalization (not API routes)
src/
  components/              # app shell, map/search, detail/review, Realtime UI
  hooks/                   # auth, Feed/MY data, Realtime, marker lifecycle
  lib/                     # NAVER Maps, Supabase, auth/profile/data calls
  pages/                   # login, signup, map, Feed, public profile, restaurant detail, MY
  types/                   # app-facing API and SDK types
supabase/
  config.toml              # local Supabase configuration
  migrations/              # canonical database schema history
  seed.sql                 # synthetic local seed template
```

브라우저는 NAVER API HUB와 Maps Geocoding API를 직접 호출하지 않습니다. `/api/naver-search`가 서버 전용 credential을 사용해 upstream을 호출하고 HTML 제거, 응답 검증, WGS84 좌표 정규화를 수행한 뒤 최소 application type만 반환합니다. `mapx`는 `longitude`, `mapy`는 `latitude`로 변환합니다. 검색 결과에 좌표가 없으면 필요한 상위 후보 또는 사용자가 선택한 결과에만 `/api/naver-geocode`가 도로명 주소(없으면 지번 주소)를 WGS84 좌표로 변환하며, 같은 주소는 browser session cache를 재사용합니다.

지도 탐색의 검색·목록 기능은 서로 다른 데이터 경로로 동작합니다.

- **일반 검색**: NAVER Local Search에 사용자가 입력한 검색어만 전달하며 현재 지도 위치를 자동으로 섞지 않습니다.
- **주소로 위치 찾기**: 도로명·지번 주소 형태의 검색어는 `/api/naver-geocode`로 좌표를 확인해 지도에 이동 가능한 임시 pin을 표시합니다. 사용자는 pin을 조정하고 장소명을 직접 입력할 수 있으며, 후기 제출 전에는 restaurant를 만들지 않습니다.
- **이 지역에서 다시 검색**: 일반 검색 직후 현재 viewport에서 바로 실행할 수 있습니다. 한 번 실행한 뒤에는 지도를 의미 있게 움직였을 때 다시 표시됩니다. 사용자가 명시적으로 누르면 현재 중심을 `/api/naver-reverse-geocode`로 행정동/구 context로 바꾸고, 지역 query 최대 2개의 결과와 기존 일반 결과를 identity 기준으로 merge한 뒤 이름 관련도, viewport 포함 여부, 중심 거리, NAVER 순서를 조합해 상위 8개를 보여 줍니다.
- **이 지역 N곳**: NAVER 검색 결과가 아니라 이미 Supabase에 등록된 restaurant aggregate를 `map.getBounds().hasLatLng()`로 client-side filtering한 목록입니다. 지도 `idle` 시점과 기존 Realtime 갱신 시에만 다시 계산합니다.

첫 지도 진입은 서울시청 fallback을 즉시 표시하면서 browser Geolocation을 비차단으로 요청합니다. 성공하면 현재 위치로 이동하고, 미지원·거부·timeout이면 fallback 지도와 나머지 검색/Feed/MY 기능을 그대로 사용할 수 있습니다. GPS 좌표와 위치 이력은 Supabase에 저장하지 않으며 browser session의 지도 중심과 명시적 지역 검색 context로만 사용합니다.

## 사용자 흐름

```text
회원가입/로그인 → nickname profile 확인 → 지도
              → NAVER 음식점 검색 → 후기 작성/수정 → marker/detail
              → Feed/후기 작성자 → 공개 프로필/작성 기록 → 작성자 지도 filter
              → MY에서 내 통계와 방문 기록 확인
```

로컬 기본 설정은 이메일 확인 없이 가입과 동시에 로그인됩니다. 운영 Supabase에서 이메일 확인을 켜면 가입 성공 후 이메일 인증 안내 화면을 표시하며, session이 없다는 이유로 재가입을 요청하지 않습니다. 인증 메일 링크는 Supabase Auth의 Site URL/Redirect URLs에 실제 앱 주소를 설정해야 합니다. 사용자에게 profile이 없을 때만 nickname 설정 화면이 나타나며, MY에서 nickname 변경과 로그아웃을 할 수 있습니다. Session 확인이 끝나기 전에는 지도 route를 렌더링하지 않습니다.

로그인 화면의 **비밀번호를 잊으셨나요?** → 가입 이메일 입력 → 복구 메일의 링크 → 새 비밀번호 설정으로 계정을 복구할 수 있습니다. 존재하지 않는 이메일에도 동일한 요청 완료 안내를 표시합니다. 복구 링크로 인증되면 새 비밀번호 화면에 머물고, 저장 후 지도에 진입합니다. 만료되거나 유효하지 않은 링크는 기존 로그인 session이 있어도 변경 form을 표시하지 않고 메일 재요청을 안내합니다.

`vercel.json`은 `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/feed`, `/my`, `/restaurants/:id`, `/profiles/:id` 직접 접근을 SPA entry로 rewrite합니다. `/api/naver-search`와 `/api/naver-geocode` function route는 rewrite 대상에 포함하지 않습니다.

### 운영 비밀번호 복구 설정

앱 배포와 별도로 운영 Supabase 프로젝트에 다음 설정이 필요합니다. 로컬 `supabase/config.toml` 수정만으로 운영 설정이 바뀌지는 않습니다.

2026-09-28 운영 프로젝트 `broqlcvinkncyjxxpmlv`에 Site URL `https://whomadethis-xi.vercel.app`과 Redirect URL `https://whomadethis-xi.vercel.app/reset-password`를 적용하고 다시 조회해 확인했습니다. 복구 메일 template은 `{{ .ConfirmationURL }}`을 사용합니다. Gmail SMTP(`smtp.gmail.com:587`)의 TLS 연결 및 계정 인증을 확인한 뒤 운영 Supabase에 등록했고, 발신자 표시 이름은 `whomadethis`, 프로젝트 이메일 발송 한도는 시간당 30건으로 설정했습니다. 인증 정보는 Git에서 제외된 `.env.smtp.local`에만 보관하며 운영 설정에 적용했습니다. 실제 테스트 메일은 아직 보내지 않았으며, 복구 화면 배포와 실제 메일 수신 검증이 남아 있습니다.

1. **Authentication → URL Configuration**에서 Site URL을 실제 서비스 주소로 설정하고, Redirect URLs에 `https://실제서비스도메인/reset-password`를 정확히 등록합니다. 앱은 메일을 요청한 페이지의 origin에 `/reset-password`를 붙여 요청하므로 별도 도메인이나 preview 환경도 사용한다면 각각 등록해야 합니다.
2. **Authentication의 SMTP 설정**에서 발송 서비스의 SMTP host, port, 사용자명, 비밀번호, 발신 주소를 설정합니다. Supabase 기본 발송 서비스는 프로젝트 팀원 주소만 허용하므로 일반 사용자의 복구 메일에는 custom SMTP가 필요합니다. SMTP credential은 Supabase에 설정하며 `VITE_` 환경변수나 browser 코드에 넣지 않습니다. [공식 SMTP 안내](https://supabase.com/docs/guides/auth/auth-smtp)
3. **Email Templates → Reset Password**의 링크는 기본 `{{ .ConfirmationURL }}`을 유지합니다. 단순 앱 주소로 바꾸면 링크 인증이 생략됩니다. [공식 복구 흐름](https://supabase.com/docs/guides/auth/passwords#resetting-a-password)
4. 배포 후 테스트 계정으로 복구 메일 수신 → 링크 열기 → 새 비밀번호 저장 → 로그아웃 → 새 비밀번호 로그인까지 확인합니다. 사용한 링크 재접속과 만료된 링크의 재요청 안내도 확인합니다.

로컬 Supabase는 Vite 기본 주소인 `http://localhost:5173`과 `http://127.0.0.1:5173`의 복구 URL을 허용합니다. 포트를 바꾸면 redirect 설정도 맞춰 주세요. 로컬 발송 메일은 `supabase status`에 표시되는 로컬 메일함(기본 포트 `54324`)에서 확인할 수 있습니다.

## Routes

| 경로 | 역할 |
| --- | --- |
| `/` | NAVER Map, 음식점 검색, marker와 restaurant preview/sidebar |
| `/feed` | 모든 인증 사용자의 최근 방문 기록, 20개 단위 더 보기 |
| `/restaurants/:id` | 음식점 정보, 평균/리뷰 수, 사진과 방문 기록 CRUD |
| `/profiles/:id` | 작성자의 공개 통계, 작성 후기와 작성자별 지도 filter 진입 |
| `/my` | 닉네임, 내 통계, 클릭해서 수정하는 내 최근 후기, 로그아웃 |
| `/login`, `/signup` | 이메일/비밀번호 Auth와 nickname 가입 |
| `/forgot-password` | 가입 이메일로 비밀번호 복구 메일 요청 |
| `/reset-password` | 복구 링크 인증 후 새 비밀번호 설정, 만료 시 재요청 안내 |

## 로컬 설정

Node.js 22.12+ (22.x) 또는 24+ LTS와 npm이 필요합니다. 수정 검증 환경은 Node.js 24.11입니다.

```bash
npm install
cp .env.example .env.local
npm run dev
```

이미 실제 값이 있는 `.env.local`을 placeholder로 덮어쓰지 마세요. `npm run dev`는 Vite UI와 안전한 Node-side `/api/naver-search`, `/api/naver-geocode` middleware를 함께 실행합니다. middleware와 production Vercel Function은 각각 동일한 core module을 사용합니다. `NAVER_API_HUB_CLIENT_SECRET`과 `NAVER_MAP_CLIENT_SECRET`은 Vite의 Node 설정 프로세스에서만 읽고 `import.meta.env` 또는 browser bundle로 전달하지 않습니다.

### npm commands

```bash
npm run dev        # UI + local search API
npm run lint       # ESLint
npm run typecheck  # TypeScript project check
npm test           # isolated PostgreSQL/RLS + API/auth/mutation regression tests
npm run build      # typecheck + production Vite build
npm run preview    # built frontend preview (Vercel API는 포함하지 않음)
```

## 환경변수와 secret 관리

| 변수 | 위치 | 용도 |
| --- | --- | --- |
| `VITE_NAVER_MAP_CLIENT_ID` | browser | NAVER Maps Dynamic Map SDK |
| `NAVER_MAP_CLIENT_ID` | server only | Maps Geocoding API 인증 |
| `NAVER_MAP_CLIENT_SECRET` | server only | Maps Geocoding API 인증 |
| `NAVER_API_HUB_CLIENT_ID` | server only | Local Search API 인증 |
| `NAVER_API_HUB_CLIENT_SECRET` | server only | Local Search API 인증 |
| `VITE_SUPABASE_URL` | browser | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | browser | RLS로 보호되는 publishable key |

NAVER Maps credential과 NAVER API HUB credential은 별개입니다. 지도 SDK는 browser-visible Client ID를 사용하지만 Geocoding과 API HUB Client Secret은 항상 server proxy에만 둡니다. server-only 변수에는 절대 `VITE_` prefix를 붙이지 않습니다.

`VITE_` 변수는 browser bundle에 포함될 수 있습니다. 따라서 Supabase browser client에는 URL과 publishable key만 사용하고 `service_role`, `sb_secret`, database password, access token을 넣지 않습니다. `.env.local`과 `.env.*`는 Git에서 제외하며 `.env.example`만 빈 template으로 commit합니다.

서버도 같은 Supabase URL/publishable key를 사용해 요청의 `Authorization: Bearer <session access token>`을 `auth.getUser(token)`으로 검증합니다. 세 NAVER proxy는 로그인한 비익명 사용자만 호출할 수 있고, 모든 endpoint와 서버 인스턴스가 사용자별 분당 60회/UTC 하루 1,000회 한도를 공유합니다. 카운터는 Postgres에서 원자적으로 갱신하며 인증·quota 확인이 실패하면 NAVER 호출을 차단합니다. 한도 초과는 `429`와 `Retry-After`를 반환합니다. 별도 service-role secret은 필요하지 않습니다. 이는 사용자별 제한이며, 여러 계정의 합산/IP별 남용 방지는 운영 환경의 edge firewall 설정으로 별도 구성할 수 있습니다.

## NAVER 구현 상태

- SDK를 한 번만 비동기 로드하는 helper와 서울권 초기 viewport
- Client ID 누락, load timeout/failure, `window.naver` 초기화 실패 UI
- idle/loading/success/empty/error를 처리하는 음식점 검색 UI
- 검색 결과 본문 선택은 좌표를 확인해 지도 중심을 이동하고 임시 장소 pin만 표시하며, 후보 목록은 compact 선택 상태로 접힘. 선택 상태의 `후기`와 `다른 결과` control로 저장 또는 목록 복귀 가능
- 실제 주소 검색은 Local Search 대신 Geocoding 1회로 위치를 표시하고, drag로 조정한 좌표와 사용자가 입력한 장소명을 기존 후기 저장 transaction에 전달
- 좌표가 없는 결과의 위치 확인이나 후기 저장에만 도로명 주소 우선 lazy Geocoding
- `GET /api/naver-search?q=<query>`의 method, 공백, 100자 제한 검증
- `GET /api/naver-geocode?address=<address>`의 method, 공백, 300자 제한 검증
- 8초 upstream timeout, NAVER 4xx/5xx 및 비정상 JSON/shape의 안전한 오류 처리
- raw upstream 오류와 credential을 반환하지 않는 normalized response
- 저장된 Supabase restaurant와 review aggregate를 한 번에 조회해 NAVER Map marker 표시
- marker click/tap으로 공유 restaurant detail과 방문 기록 목록 표시
- 지도 탭 시 열려 있던 검색 결과와 검색어를 정리해 지도 interaction 복원
- 첫 지도 진입과 `현재 위치` control이 공유 helper로 browser 위치를 확인하고, 거부/timeout에도 서울시청 fallback 유지
- 명시적인 `이 지역에서 다시 검색`에서만 Reverse Geocoding 기반 행정동/구 context 사용
- `idle` 완료 시 현재 viewport 안의 등록 장소를 가까운 순으로 계산해 mobile bottom sheet와 desktop sidebar에 표시
- NAVER 기본 zoom control은 표시하지 않고 desktop wheel/trackpad와 mobile pinch/touch의 native 지도 gesture를 유지
- iOS에서도 document scroll을 잠가 상단 header와 하단 navigation을 viewport에 고정하고, Feed/MY/상세 같은 가운데 content만 독립적으로 scroll
- Feed와 후기 작성 화면의 주소에서 해당 restaurant marker가 선택된 지도 위치로 바로 이동
- Feed와 음식점 후기의 작성자 이름에서 공개 프로필로 이동하고, 작성자의 통계/후기와 해당 작성자 restaurant만 남기는 지도 filter 제공
- desktop 지도 sidebar는 검색 영역을 유지하면서 restaurant 상세/후기 영역만 독립적으로 scroll
- desktop 지도 sidebar 폭을 380~420px로 확보하고 긴 후기/주소도 내부 줄바꿈하여 가로 scroll 방지
- `ResizeObserver` 기반 map resize 처리

공식 규격: [NAVER API HUB Local Search](https://api.ncloud-docs.com/docs/naver-api-hub-search-local), [NAVER Maps Geocoding](https://api.ncloud-docs.com/docs/application-maps-geocoding), [NAVER Maps Reverse Geocoding](https://api.ncloud-docs.com/docs/application-maps-reversegeocoding), [NAVER Maps JavaScript API](https://navermaps.github.io/maps.js.en/docs/tutorial-2-Getting-Started.html)

## Supabase client와 database

`src/lib/supabase.ts`는 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`로 browser client를 지연 생성합니다. 설정이 빠진 상태에서 client를 요청하면 원인을 설명하는 오류를 던집니다. secret/service role key는 지원하지 않습니다.

초기 migration은 다음을 만듭니다.

- `profiles`: `auth.users`와 1:1인 nickname/avatar profile
- `restaurants`: NAVER 기반 위치와 생성자, normalized `name|address` source key
- `reviews`: 사용자와 음식점당 하나인 0.5~5.0, 0.1 단위 rating review
- `review_photos`: Storage object path와 순서만 저장하는 metadata
- 필요한 recent review/photo lookup index와 `updated_at` trigger

Restaurant 삭제는 review가 있을 때 `restrict`하여 실수로 review가 함께 지워지지 않게 합니다. Review 삭제 시에만 photo metadata가 cascade됩니다. NAVER Local Search에는 안정적인 place ID 필드가 없으므로 존재하지 않는 ID를 만들지 않고, source + 공백/대소문자를 정규화한 음식점명과 도로명(없으면 지번) 주소 조합으로 단순 중복을 막습니다. fuzzy matching은 하지 않습니다.

검색 결과 선택 자체는 DB를 변경하지 않습니다. 사용자가 후기를 제출할 때 `create_visit_review` security-invoker RPC가 기존 `find_or_create_restaurant`를 호출하고 review를 같은 transaction에서 생성합니다. `(source, source_key)`와 `(user_id, restaurant_id)` unique constraint를 사용하며, 중복 후기는 `23505 / REVIEW_ALREADY_EXISTS`로 거절해 기존 평점·내용·방문일을 보존합니다. 검색 화면은 이미 아는 장소의 내 후기를 수정 화면으로 연결하며, 오래된 목록이나 동시 제출로 충돌하면 MY에서 기존 후기를 수정하도록 안내합니다. 수정은 별도 `updateReview` 경로를 사용합니다.

`list_restaurants_with_review_stats`는 restaurant 목록, 평균 평점, 리뷰 수, 대표 사진 경로를 한 번에 반환해 marker별 N+1 조회를 피합니다. `list_restaurant_reviews`는 작성자 nickname과 사진 metadata를 함께 반환합니다. `list_recent_reviews`, `list_my_reviews`, `list_user_reviews`는 profile, restaurant, photo를 관계 조회한 뒤 `created_at DESC`로 20개씩 반환합니다. `get_my_review_stats`와 `get_user_review_stats`는 distinct 음식점, review, photo, 평균 별점을 정확히 집계하고, `list_user_restaurant_ids`는 작성자 지도 filter의 marker 대상을 반환합니다. 평균 평점은 리뷰가 없을 때 `null`로 유지합니다.

## Feed, MY, Realtime

- Feed는 사진이 없는 기록을 compact text로, 사진이 있는 기록을 가로 사진 영역으로 표시하며 사진을 누르면 앱 내부 확대 viewer를 엽니다.
- Feed와 음식점 후기의 작성자 이름은 공개 프로필로 연결되며, 프로필은 작성한 후기/사진/평균 별점과 후기 목록을 표시합니다.
- 공개 프로필의 지도 action은 작성자가 후기를 남긴 restaurant만 marker로 전달하고 NAVER `fitBounds`로 해당 기록 범위를 맞춥니다.
- MY는 공개 프로필과 동일하게 작성한 후기, 사진, 평균 별점과 본인의 최근 기록을 한 화면에 표시하며 최근 기록을 누르면 바로 수정할 수 있습니다.
- 인증 세션당 `RealtimeProvider` 채널 하나가 `restaurants`, `reviews`, `review_photos`, `profiles` 변경을 구독합니다.
- 짧은 시간에 연속된 이벤트를 하나로 묶고, 화면 데이터는 ID 기준 페이지 결과로 교체/병합합니다.
- review 변경 시 클라이언트 delta 계산 대신 aggregate RPC를 재조회해 Map, Detail, Feed, MY 값을 일치시킵니다.
- channel은 shell unmount 시 명시적으로 제거해 중복 subscription과 remount leak을 방지합니다.

### RLS

네 테이블 모두 RLS를 명시적으로 활성화하고 anonymous table 권한을 회수합니다.

- 인증 사용자는 profile/restaurant/review/photo를 조회할 수 있습니다.
- Profile은 본인만 생성·수정합니다.
- Restaurant은 인증 사용자만 본인 `created_by`로 생성하며 수정/삭제 policy는 아직 없습니다.
- Review는 `user_id = auth.uid()`인 작성자만 생성·수정·삭제합니다.
- Photo metadata는 연결된 review 작성자만 생성·삭제합니다.
- private `review-images` object는 인증 사용자가 읽고, 본인 review에 예약한 경로에만 생성합니다. 참조 중인 object는 직접 삭제할 수 없으며, metadata 삭제 후 본인의 cleanup job이 있을 때만 삭제합니다.
- `review_image_cleanup`은 본인 작업만 조회할 수 있습니다. 예약·완료 RPC는 소유권/경로를 검사하며 직접 table 쓰기는 허용하지 않습니다.
- `private.naver_api_usage`는 직접 접근할 수 없고, quota RPC만 현재 사용자의 카운터를 갱신합니다.

현재 MVP policy는 별도 승인 없이 “인증된 모든 사용자”가 서비스를 사용하는 범위입니다. 관리자 승인, allowlist, invitation workflow는 사용하지 않습니다.

## Responsive application shell

- Mobile `< 768px`: 전체 지도, 상단 floating search, `이 지역 N곳` pill과 bottom sheet, compact restaurant preview, 상세 route/review sheet, safe area를 확보한 하단 `지도/피드/MY` navigation
- Tablet/Desktop `>= 768px`: 현재 viewport 기록 목록을 포함한 380~420px sidebar와 나머지 지도 영역
- Wide desktop `>= 1200px`: 420px sidebar와 확장된 지도 영역

Desktop 지도는 380~420px sidebar와 남은 지도 공간을 사용합니다. Feed, 공개 프로필과 MY는 ultra-wide에서도 읽기 좋은 최대 폭을 유지합니다. Search 결과는 모바일 지도 일부만 덮는 scroll 영역으로 제한하고, 작성 중 닫기에는 확인 절차를 둡니다.

## SQL migration workflow

Database schema changes should be committed as SQL migrations. Dashboard에서만 schema를 바꾸지 않습니다.

```bash
npx supabase migration new <name>
# 생성된 supabase/migrations/*.sql 작성
npx supabase db push --dry-run
npx supabase db push
```

Supabase CLI는 dev dependency로 고정되어 항상 `npx supabase ...`로 실행합니다. 새 remote라면 `npx supabase login`, `npx supabase link --project-ref <ref>` 순서로 연결합니다. 기존 remote schema가 canonical baseline이라면 먼저 `npx supabase db pull`로 migration을 가져오고, 예상치 못한 drift는 local stack에서 `npx supabase db diff -f <name>`으로 검토합니다. Remote reset은 데이터를 지우는 destructive operation이므로 명시적 확인 없이는 사용하지 않습니다.

공식 workflow: [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), [Local development workflow](https://supabase.com/docs/guides/local-development/cli-workflows)

`supabase/seed.sql`은 현재 의도적으로 비어 있습니다. 실제 사용자나 개인 방문 데이터는 seed에 넣지 않습니다.

### 2026-09-21 변경 적용 순서와 검증

`npm test`는 PGlite의 임시 PostgreSQL에 전체 migration을 적용하고 실제 RLS/trigger/RPC를 검증합니다. Supabase의 auth/storage 기본 테이블과 helper만 테스트 fixture로 제공하며, 사용하지 않는 pgcrypto extension 선언은 제외합니다. Auth·Storage HTTP 장애는 mock으로 검증합니다. 실제 원격 DB나 파일은 건드리지 않습니다.

배포 시 `20260921090000`, `20260921091000`, `20260921092000` migration 세 개를 먼저 검토/적용한 뒤 프런트엔드와 Vercel Function을 함께 배포합니다. migration 없이 새 코드를 배포하면 quota/업로드 RPC가 없어서 검색과 사진 업로드가 차단됩니다. 기존 열린 탭은 새 업로드 예약 규칙을 모르므로 배포 후 새로고침이 필요합니다. 원격 적용 후 로그인/중복 후기/사진 추가·삭제와 비로그인 API의 `401`을 smoke test합니다.

## Review 사진 Storage

private `review-images` bucket을 사용합니다.

```text
사용자 이미지 → browser resize/compression → 업로드 정리 예약 → Supabase Storage
             → review_photos에 storage_path/sort_order 저장
             → 만료 1시간 signed URL로 표시
```

사진은 review당 최대 5장입니다. 파일 선택은 `image/*`와 모바일 HEIC/HEIF 입력을 열어 두고, 브라우저가 실제로 해석할 수 있는 사진을 긴 변 최대 1440px로 줄입니다. WebP quality 0.78을 우선 사용하고 브라우저 encoder 동작에 따라 JPEG quality 0.82 또는 PNG로 안전하게 대체합니다. 반환된 binary signature를 검사해 실제 형식과 확장자를 일치시킨 뒤 `<user_id>/<review_id>/<uuid>.<webp|jpg|png>`에 저장하므로 일부 iOS/Android 브라우저가 요청과 다른 MIME을 반환해도 업로드할 수 있습니다. 선택 즉시 thumbnail을 표시하며 브라우저가 읽을 수 없는 형식만 문맥 오류로 안내합니다. 이미지 binary는 PostgreSQL column에 저장하지 않습니다.

사진 업로드는 핵심 후기와 분리해 순차 처리합니다. 업로드 전에 DB에 24시간 뒤 만료되는 정리 예약을 기록하고, metadata 저장과 예약 해제를 같은 transaction에서 처리합니다. 업로드/metadata 실패 시 예약을 즉시 정리 대상으로 바꾸며, 탭 종료나 네트워크 단절로 취소하지 못한 예약도 만료 후 정리합니다. 일부 사진이 실패해도 이미 저장된 후기와 사진은 보존하고, 알림을 표시한 뒤 수정 화면에서 빠진 사진을 추가하게 합니다. metadata 응답만 유실된 경우에도 정상 사진을 삭제하지 않습니다.

후기/사진 삭제는 DB row 삭제와 cleanup job 생성을 같은 transaction에서 먼저 확정합니다. DB 작업이 실패하면 파일은 보존됩니다. 이후 Storage 파일을 정리하고 실제 object 부재를 확인한 작업만 queue에서 지웁니다. 정리 실패는 로그인/네트워크 복구/접속 중 60초 간격으로 최대 50개씩 재시도합니다. 정리 예약은 DB에 남으므로 사용자가 다시 접속하지 않으면 물리적인 파일 삭제는 지연될 수 있습니다. 즉시 또는 무인 정리가 필요하면 이 queue를 처리하는 서버 worker를 추가합니다. 이전 버전의 고아 파일도 migration에서 24시간 유예 후 정리 대상으로 등록합니다.

Feed/MY/detail은 사진별 signed URL을 경로 기준으로 연결하며 Storage signing이 일시적으로 실패해도 후기 text는 계속 표시합니다.

## Production과 향후 선택 기능

Production: [https://whomadethis-xi.vercel.app](https://whomadethis-xi.vercel.app)

현재 Auth/session, NAVER 일반/명시적 지역 검색과 Geocoding, 현재 위치 초기 지도, viewport 기록 목록, 지도 marker, transaction 기반 방문 기록, 공유 detail, review/photo CRUD, Feed pagination, MY 통계/기록, Realtime, responsive app shell까지 구현되어 있습니다. 다음 항목은 MVP 이후의 선택 기능입니다.

1. 사진 순서 재정렬
2. Storage cleanup 보강을 위한 서버 재시도 작업
3. 사용자 수 증가 시 Broadcast 기반 Realtime 확장
