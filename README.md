# whomadethis (WMT)

친구들이 최근에 다녀온 음식점과 후기를 모아 보는 웹앱입니다. 피드에서 친구의 한마디를 읽고, 가게 이름을 누르면 같은 곳에 다녀온 다른 친구들의 평가도 볼 수 있습니다.

[WMT 열기](https://whomadethis-xi.vercel.app) · [제품 범위](PRODUCT.md) · [화면 기준](DESIGN.md) · [개발·운영 가이드](docs/DEVELOPMENT.md)

<a id="features"></a>

## 사용하기

| 하고 싶은 일 | 어디서 시작하나요? |
| --- | --- |
| 최근 후기 읽기 | 로그인하면 피드가 열립니다. 가게 이름은 상세로, 작성자 이름은 프로필로, 주소는 지도로 연결됩니다. |
| 근처에서 갈 곳 찾기 | 지도에서 핀을 누르거나 ‘이 지역 N곳’을 열면 친구들이 기록한 가게를 찾을 수 있습니다. |
| 특정 친구가 다녀온 곳 보기 | 친구 프로필에서 ‘지도 보기’를 누릅니다. |
| 네이버 지도에서 확인하기 | 가게 상세의 주소 아래에서 ‘네이버 지도에서 열기’를 누릅니다. 지역명과 상호명으로 검색하므로 지점이 여러 개면 주소를 확인하세요. |
| 첫 후기 남기기 | 지도에서 가게를 검색하고 ‘후기 남기기’를 누릅니다. 주소만 아는 경우에는 핀 위치를 조정하고 가게 이름을 입력할 수 있습니다. |
| 내 후기 바꾸기 | ‘내 기록’에서 수정하거나 가게 상세에서 내 후기를 수정·삭제합니다. |

**공개 범위**는 로그인한 모든 사용자입니다. 현재 친구 초대나 비공개 그룹 기능은 없습니다. 가게 한 곳에 한 사람당 후기 하나를 남길 수 있습니다.

<a id="quick-start"></a>

## 로컬 실행

Node.js 24.11과 npm으로 확인했습니다. React와 TypeScript로 화면을 만들고, Supabase에 계정·후기·사진을 저장합니다. 네이버 검색과 주소 변환은 서버를 거칩니다.

```sh
git clone https://github.com/shinjuyeop/whomadethis.git
cd whomadethis
npm ci
```

1. `.env.local`이 없다면 [.env.example](.env.example)을 복사합니다. 기존 파일이 있으면 누락된 항목만 추가합니다.
2. [환경 변수](docs/DEVELOPMENT.md#environment)를 설정하고 사용할 Supabase 프로젝트의 [마이그레이션](docs/DEVELOPMENT.md#migrations)을 확인합니다.
3. `npm run dev`로 개발 서버를 실행하고 터미널에 표시된 주소를 엽니다. 로컬 API도 함께 실행됩니다.

## 변경 사항 확인

```sh
npm run lint
npm test
npm run build
```

`build`에는 타입 검사가 포함됩니다. [테스트](tests)는 외부 서비스 응답을 모의하고 임시 PostgreSQL에서 SQL을 실행합니다. 실제 기기에서 확인할 항목은 [배포 점검](docs/DEVELOPMENT.md#release)에 있습니다.

<a id="engineering"></a>

## 구현을 살펴볼 때

- [화면 이동](src/App.tsx)과 [피드 위치 복원](src/pages/FeedPage.tsx)
- [지도와 가게 상세](src/pages/PlacesPage.tsx), [네이버 지도 앱 검색](src/lib/naverMapSearch.ts)
- [후기 저장](src/lib/reviews.ts), [사진 업로드](src/lib/reviewImages.ts), [실패한 파일 정리](src/lib/reviewImageCleanup.ts)
- [네이버 API 인증과 한도](server/naverProxy.ts), [DB 권한과 저장 규칙](supabase/migrations)
