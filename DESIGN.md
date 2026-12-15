---
name: WMT
description: 친구들의 최근 후기를 읽고 다녀온 가게를 지도에서 찾는 모바일 웹앱
colors:
  primary: "#252524"
  primary-hover: "#41413F"
  primary-dark: "#1C1C1B"
  surface: "#FFFFFF"
  surface-muted: "#F5F5F4"
  text: "#20201F"
  muted: "#686865"
  border: "#E6E6E4"
  star: "#AC7010"
  focus: "#745015"
  danger: "#AD3E34"
typography:
  title:
    fontFamily: "Pretendard Variable"
    fontSize: "1.75rem"
    fontWeight: 700
    letterSpacing: "-0.035em"
  restaurant:
    fontFamily: "Pretendard Variable"
    fontSize: "1.25rem"
    fontWeight: 700
    letterSpacing: "-0.025em"
  review:
    fontFamily: "Pretendard Variable"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  author:
    fontSize: "1rem"
    fontWeight: 600
  metadata:
    fontSize: "0.875rem"
    fontWeight: 400
rounded:
  button: "7px"
  control: "9px"
  photo: "12px"
  sheet: "18px"
  pill: "999px"
spacing:
  small: "8px"
  gutter: "20px"
  section: "32px"
  desktop-gutter: "24px"
  desktop-section: "40px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.button}"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.button}"
    padding: "0 16px"
  auth-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.button}"
    padding: "0 12px"
  review-text:
    typography: "{typography.review}"
    textColor: "{colors.text}"
  nav-link:
    textColor: "{colors.muted}"
---

# WMT 화면 기준

## Overview

피드 한 항목에서 가게 이름, 친구 이름과 별점, 그 친구의 말이 차례로 읽혀야 한다. 사진이 없을 때도 같은 순서를 지킨다. 구현값은 [공통 스타일](src/styles.css)의 `:root`에서 관리한다.

## Colors

흰 바탕에 먹색 글자를 쓴다. 날짜와 주소는 회색, 개인 평점의 별은 호박색이다. 가게 평균에는 ‘전체 평균’을 붙인다. 현재 탭은 글자 굵기와 아이콘 선 두께로도 구분한다. 삭제처럼 되돌리기 어려운 동작은 붉은색과 구체적인 동작명을 함께 쓴다.

## Typography

| 역할 | 기본 크기 | 사용 예 |
| --- | --- | --- |
| `--type-title` | 28px | 최근 후기, 상세의 가게명, 프로필 이름 |
| `--type-heading` | 20px | 피드의 가게명, 후기 목록 제목 |
| `--type-body` | 16px | 친구 이름, 후기 본문, 입력값 |
| `--type-meta` | 14px | 방문일, 등록 시각, 주소, 평점 숫자 |

Pretendard Variable을 화면에 쓰인 글자 범위별로 불러온다. 닉네임은 줄바꿈해 끝까지 보인다. 본문에는 작성자가 입력한 줄바꿈을 유지한다.

## Layout

피드·가게 상세·프로필·내 기록은 좌우 여백을 포함해 최대 640px인 한 열을 공유한다. 피드와 내 기록에서는 게시물 사이에만 본문 너비의 1px 구분선을 긋고 위아래로 12px씩 띄운다. 가게 상세와 친구 프로필에서는 여백으로 후기를 구분한다.

| 화면 너비 | 탐색 | 좌우 여백 / 구역 간격 | 지도 |
| --- | --- | --- | --- |
| 768px 미만 | 하단 피드·지도·내 기록 | 20px / 32px | 지도 위 검색창, 하단 지역 목록 |
| 768px 이상 | 상단 로고와 메뉴 | 24px / 40px | 왼쪽 검색·목록 380~420px, 오른쪽 지도 |

가게와 친구 프로필은 각각 주소가 있는 페이지다. 왼쪽 위에는 돌아갈 화면, 오른쪽에는 필요한 경우 ‘지도 보기’를 둔다. 모바일에서는 상단과 하단의 안전 여백을 확보한다.

## Elevation & Depth

지도 위 검색창과 위치 버튼은 그림자로 지도에서 구분한다. 피드와 후기에는 그림자를 쓰지 않는다.

## Shapes

지도 위의 지역 검색과 지역 목록 버튼은 양 끝을 둥글게 만든다. 모바일에서 아래로부터 열리는 지역 목록과 후기 작성 화면은 위쪽 모서리에만 18px 반경을 쓴다.

후기 사진은 반경 12px로 자른다. 사진 한 장은 16:10, 여러 장은 각 4:3으로 가로로 넘긴다. 내 기록에서는 첫 사진을 72px 정사각형으로 보여 준다. 사진을 누르면 원래 비율로 확대한다.

## Components

- **피드**에서 가게명은 상세로, 작성자 이름은 프로필로, 주소는 지도로 연결한다. 친구 이름 옆에 개인 별점을 둔다. 본문을 네 줄까지 보여 주고 더 길면 ‘펼쳐 보기’를 제공한다.
- **가게 상세**는 평균·분류·주소 다음에 ‘네이버 지도에서 열기’를 둔다. 외부 이동은 대각선 화살표로 표시한다. 상단의 ‘지도 보기’는 WMT 안에서 이동한다.
- **지도**에서 친구들이 기록한 곳은 먹색 점, 선택한 가게는 큰 핀, 현재 위치는 파란색으로 구분한다. 점과 핀은 44px 정사각형 영역에서 누를 수 있다. 지역 목록에도 선택한 가게 옆에 핀을 표시한다.
- **검색**에서 새 장소는 ‘위치 보기’, 등록된 가게는 ‘후기 N개 보기’로 구분한다. 검색 결과가 열리면 지역 목록을 감춘다. 지도 빈 곳을 누르거나 Esc로 결과를 닫아도 검색어를 남긴다.
- **후기 작성** 중 사진 업로드가 일부 실패하면 저장된 내용과 다시 올릴 항목을 알려 준다. 저장 중 중복 제출을 막는다.

## Do's and Don'ts

| 확인할 상황 | 통과 기준 |
| --- | --- |
| 320px, 닉네임 40자, 긴 상호 | 이름을 끝까지 읽을 수 있고 별점과 수정 버튼이 화면을 벗어나지 않는다. |
| 사진 0장·1장·5장 | 빈 사진 칸이 없고, 여러 장을 넘기고 닫아도 보던 후기에 머문다. |
| 긴 후기와 이전 연도 방문 | 본문을 접고 펼칠 수 있고 등록 시각과 방문일을 구별할 수 있다. |
| 21번째 후기에서 상세로 이동 | 뒤로 가면 보던 문장과 펼침 상태가 유지된다. |
| 위치 거부 또는 지도 오류 | 식당 검색과 다른 탭을 이용할 수 있다. |
| 키보드와 동작 줄이기 | 초점 위치를 확인할 수 있고 시스템의 동작 줄이기 설정을 따른다. |
