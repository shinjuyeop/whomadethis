# WMT 개발·운영 가이드

[처음 실행하기](../README.md#quick-start) · [제품 범위](../PRODUCT.md) · [화면 기준](../DESIGN.md) · [배포 점검](#release)

<a id="local-setup"></a>

## 로컬에서 실행하기

`npm ci`로 의존성을 설치하고 [.env.example](../.env.example)을 참고해 `.env.local`을 채운다. 로컬 DB를 쓰려면 Docker를 실행한 뒤 `npx supabase start`로 시작한다. `npx supabase status`에서 로컬 URL과 공개 키를 확인한다. [시드 파일](../supabase/seed.sql)은 비어 있으므로 테스트 계정과 후기를 직접 만들어 확인한다.

| 명령 | 확인하는 내용 |
| --- | --- |
| `npm run dev` | Vite와 네이버 API를 함께 실행한다. 환경 변수를 바꾸면 재시작한다. |
| `npm run typecheck` | TypeScript 오류를 확인한다. |
| `npm run lint` | ESLint로 소스 코드를 검사한다. |
| `npm test` | Vitest로 앱 로직과 서버를 검사하고 임시 PostgreSQL에서 마이그레이션을 실행한다. |
| `npm run build` | 타입 검사 후 `dist`에 배포 파일을 만든다. |
| `npm run preview` | 빌드한 정적 파일을 제공한다. 네이버 API를 테스트할 때는 `dev`를 쓴다. |

<a id="environment"></a>

## 환경 변수

| 변수 | 읽는 곳 | 용도 |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | 브라우저와 서버 | 로그인, 데이터 조회, API 세션 검증과 사용량 집계 |
| `VITE_NAVER_MAP_CLIENT_ID` | 브라우저 | 네이버 지도 SDK. 로컬과 배포 주소를 지도 서비스의 허용 URL에 등록한다. |
| `NAVER_MAP_CLIENT_ID`, `NAVER_MAP_CLIENT_SECRET` | 서버 | 주소와 좌표 변환 |
| `NAVER_API_HUB_CLIENT_ID`, `NAVER_API_HUB_CLIENT_SECRET` | 서버 | 지역 검색 |

`VITE_`로 시작하는 값은 브라우저에 포함된다. 비밀 키와 SMTP 인증 정보는 여기에 넣지 않는다. 서버도 Supabase 공개 키와 로그인한 사용자의 토큰으로 동작한다. 지도와 지역 검색은 각각 발급받은 키를 쓴다.

<a id="password-recovery"></a>

## 비밀번호 복구

1. `/forgot-password`에서 메일을 요청하면 현재 사이트의 `/reset-password`로 돌아온다. Supabase Auth에서 운영 Site URL과 해당 경로의 Redirect URL을 확인한다. [운영 사이트](https://whomadethis-xi.vercel.app)의 복구 주소는 `https://whomadethis-xi.vercel.app/reset-password`다.
2. [로컬 설정](../supabase/config.toml)은 `localhost`와 `127.0.0.1`의 5173 포트를 허용한다. 포트를 바꾸면 허용 주소도 맞춘다. 메일은 `npx supabase status`에 나오는 로컬 메일함에서 확인한다. 기본 포트는 54324다.
3. 복구 메일 템플릿에는 `{{ .ConfirmationURL }}`을 유지한다. 링크를 열어 새 비밀번호를 저장하고 ‘지도로 이동’과 새 비밀번호 로그인을 확인한다. 만료된 링크로 다시 요청할 수 있는지도 본다.

2026년 9월 28일 운영 기록에는 Gmail SMTP를 TLS로 연결하고 발신자 이름을 `whomadethis`, 발송 한도를 시간당 30건으로 설정했다고 적혀 있다. 그 뒤의 설정과 실제 수신 여부는 배포 환경에서 별도로 확인한다. [SMTP 설정](https://supabase.com/docs/guides/auth/auth-smtp) · [비밀번호 재설정](https://supabase.com/docs/guides/auth/passwords#resetting-a-password)

## 화면 이동과 상태 복원

[라우트](../src/App.tsx)를 추가할 때는 [Vercel 설정](../vercel.json)에서 해당 주소를 직접 열 수 있는지도 확인한다. 로그인 전에는 `/login`과 `/signup`, 복구 화면을 쓸 수 있다.

| 주소 | 동작 |
| --- | --- |
| `/` | 기본 경로는 `/feed`다. 기존 `?restaurant=`나 `?author=` 링크는 쿼리와 해시를 유지해 `/map`으로 보낸다. |
| `/feed` | 작성 시각 내림차순으로 20개씩 읽는다. 방문일은 따로 표시한다. 최근 10개 화면의 읽던 위치와 펼친 글을 메모리에 보관한다. 새로고침하면 초기화된다. |
| `/map` | 기록된 가게, 친구별 필터, 검색, 새 가게의 첫 후기 작성을 담당한다. |
| `/restaurants/:restaurantId` | 독립된 상세 페이지다. 직접 열면 지도 SDK를 불러오거나 위치 권한을 요청하지 않는다. |
| `/profiles/:userId`, `/my` | 작성자별 통계와 후기를 보여 준다. 내 기록에서는 닉네임과 후기도 수정할 수 있다. |

[지도에서 상세를 열 때](../src/pages/PlacesPage.tsx)는 `history.state`의 `mapKey`로 같은 지도를 유지하고 상세를 보는 동안 지도 조작을 막는다. 뒤로 가면 중심, 확대 수준, 검색 결과와 지역 목록의 스크롤이 남는다.

피드의 주소나 지도 탭으로 이동하면 `feedKey`로 읽던 피드를 기억한다. 하단 피드 탭과 데스크톱 피드 메뉴로 돌아올 때 같은 글의 위치와 펼침 상태를 복원한다.

첫 피드에서는 지도·내 기록·프로필 코드를 미리 받지 않는다. [스타일](../src/styles.css)에서 Pretendard Variable을 글자 묶음별로 불러온다. 폰트는 앱과 함께 배포한다. [폰트 라이선스](../public/assets/fonts/OFL.txt)

## 지도와 가게 검색

- 일반 지도는 위치를 허용하면 현재 위치로 이동한다. 위치를 얻지 못하면 서울시청 주변에서 검색할 수 있다. 가게나 작성자를 지정한 링크에서는 해당 가게들을 먼저 보여 준다.
- ‘이 지역 N곳’은 화면 안에 있는 등록 가게를 지도 중심에서 가까운 순으로 보여 준다. 선택한 가게는 큰 핀으로 표시한다. 검색 결과가 열리면 모바일의 지역 목록 버튼을 숨긴다.
- 상호 검색은 입력한 단어를 사용한다. 지역을 지정해 다시 검색하면 지도 중심의 주소를 구해 지역명이 포함된 검색 결과를 합친다. 주소 검색에서는 핀을 조정하고 상호를 입력할 수 있다. 새 가게는 첫 후기를 저장할 때 등록된다.
- 상세의 ‘지도 보기’는 WMT 안에서 이동한다. [‘네이버 지도에서 열기’](../src/lib/naverMapSearch.ts)는 지번 주소, 도로명 주소 순으로 지역명을 찾고 상호를 붙인다. 지역명이 없으면 상호만 검색한다. 같은 이름의 지점이 여러 곳일 수 있다.
- iOS는 `nmap://search`를 호출한 뒤 ‘웹에서 열기’를 제공한다. Android는 웹 검색 주소를 포함한 `intent://`를 쓴다. 데스크톱은 웹 검색으로 연결한다.

[로컬 미들웨어](../vite.config.ts)와 [Vercel 함수](../api)는 [서버 구현](../server)을 공유한다.

| GET 요청 | 입력 |
| --- | --- |
| `/api/naver-search` | `q`, 최대 100자 |
| `/api/naver-geocode` | `address`, 최대 300자 |
| `/api/naver-reverse-geocode` | `latitude`와 `longitude` |

[프록시](../server/naverProxy.ts)는 세션 토큰을 `auth.getUser(token)`으로 확인한다. 익명 요청은 거절한다. 세 API가 사용자별로 분당 60회, UTC 기준 하루 1,000회의 한도를 공유한다. DB에서 사용량을 확인하지 못하면 외부 호출을 중단한다. 한도 초과 시 `429`와 `Retry-After`를 반환한다. 외부 요청의 제한 시간은 8초다.

<a id="database"></a>

## 가게와 후기 저장

`profiles`, `restaurants`, `reviews`, `review_photos`에는 행 수준 보안(RLS)을 적용한다. 로그인하면 다른 사용자의 기록도 읽을 수 있다. 프로필과 후기 수정, 사진 관리는 본인만 할 수 있다.

[후기 저장](../src/lib/reviews.ts) 시 `create_visit_review`가 `find_or_create_restaurant`를 호출한다. 이름과 주소의 공백·대소문자를 정리해 만든 `source_key`와 `source`로 가게를 구분한다. 같은 사람이 같은 가게에 두 번째 후기를 작성하면 `23505`와 `REVIEW_ALREADY_EXISTS`를 반환한다. 기존 후기를 수정할 수 있다.

| 화면 | 조회 함수 |
| --- | --- |
| 지도와 상세 | `list_restaurants_with_review_stats`, `get_restaurant_with_review_stats`, `list_restaurant_reviews` |
| 피드와 개인별 기록 | `list_recent_reviews`, `list_my_reviews`, `list_user_reviews` |
| 통계와 작성자 필터 | `get_my_review_stats`, `get_user_review_stats`, `list_user_restaurant_ids` |

<a id="realtime"></a>

## 실시간 갱신

[RealtimeProvider](../src/components/RealtimeProvider.tsx)는 한 채널에서 네 테이블을 구독한다. 마지막 이벤트로부터 120ms 동안 변경된 테이블을 모아 반영한다. 구독이 시작되거나 재연결되면 놓친 변경을 가져오기 위해 전체를 갱신한다.

지도 목록과 상세 상단의 통계는 가게·후기가 바뀔 때 조회한다. 상세의 후기 목록은 후기·사진·프로필 변경을 반영한다. 피드와 공개 프로필은 네 테이블 모두를 본다. 이를 검증하려면 두 창에서 같은 가게를 열고 한쪽에서 닉네임을 바꾼다. 다른 창의 후기에는 새 이름이 표시되고 지도 목록 요청은 발생하지 않아야 한다.

<a id="images"></a>

## 사진 업로드와 정리

[업로드](../src/lib/reviewImages.ts)는 후기당 최대 5장, 원본 한 장당 25MiB까지 허용한다. 긴 변을 최대 1,440px로 줄인다. WebP(품질 0.78)를 우선 사용하고 브라우저에 따라 JPEG(0.82)나 PNG로 저장한다. HEIC는 브라우저가 원본을 읽을 수 있어야 한다.

1. 후기를 저장한 뒤 비공개 `review-images` 버킷에 쓸 `<user_id>/<review_id>/<uuid>.<확장자>` 경로를 예약한다. 업로드가 중단되면 24시간 뒤 정리 대상이 된다.
2. 업로드 후 `review_photos`에 경로와 순서를 기록하면서 예약을 해제한다. 읽을 때는 1시간짜리 서명 URL을 사용한다. 일부 실패해도 후기와 성공한 사진은 유지한다.
3. 삭제 시 DB에서 사진 연결을 먼저 끊는다. [정리 작업](../src/lib/reviewImageCleanup.ts)은 본인 소유의 작업 중 참조가 사라진 파일만 지운다. 로그인과 온라인 복귀 시, 앱 사용 중 60초마다 최대 50건씩 처리한다. 사용자가 돌아오지 않으면 작업이 남을 수 있다.

<a id="migrations"></a>

## DB 변경 적용

기존 [마이그레이션](../supabase/migrations)을 수정하면 이미 적용한 환경과 차이가 생긴다. `npx supabase migration new <name>`으로 새 파일을 만들거나 로컬 DB에서 작업한 뒤 `npx supabase db diff -f <name>`으로 SQL을 생성한다. [DB 테스트](../tests/database.test.ts)는 임시 PGlite에 인증·스토리지용 테스트 테이블을 준비하고 SQL과 권한을 검증한다.

원격 적용 전 대상 프로젝트와 SQL을 확인한다. 아래 명령은 적용 예정 목록을 확인하는 단계까지다.

```sh
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase migration list
npx supabase db push --dry-run
```

원격에만 있는 변경은 `npx supabase db pull`로 가져와 비교한다. 대상과 변경 내용이 맞으면 `npx supabase db push`로 적용한다. [Supabase CLI 작업 흐름](https://supabase.com/docs/guides/local-development/cli-workflows)

<a id="release"></a>

## 배포 전후 점검

- [ ] `npm run lint`, `npm test`, `npm run build`를 실행한다. 같은 글과 사진으로 캐시를 비운 피드의 JS·CSS·폰트 전송량을 비교한다.
- [ ] 새 환경에서는 후기 생성 보호(`20260921090000`), 사진 정리(`20260921091000`), 검색 한도(`20260921092000`)까지 DB에 적용했는지 확인한다. 필요한 함수가 없으면 검색과 사진 업로드가 실패한다.
- [ ] 프런트엔드와 Vercel 함수를 함께 배포한다. 새로 연 탭에서 로그인과 비밀번호 복구, 비로그인 네이버 API 요청의 `401` 응답을 확인한다.
- [ ] 테스트 계정으로 첫 후기, 중복 작성, 사진 추가·삭제, 다른 창의 갱신을 확인한다.
- [ ] 피드에서 글을 펼치고 상세에 다녀온 뒤 위치를 확인한다. 지도에서 위치 허용과 거부, 검색, 지역 목록, 상세에서 돌아오기를 확인한다.
- [ ] 아이폰 홈 화면에서 WMT를 열고 네이버 지도 앱으로 이동한 뒤 돌아온다. 앱이 없는 기기에서 웹 검색으로 이동할 수 있는지도 확인한다.
