# 런티즌

러너(접수 정보)와 시민(교통통제 정보)이 함께 쓰는 마라톤 대회 정보 사이트.

- 데이터: `data/races.json` **한 파일**만 고치면 사이트 전체가 바뀝니다.
- 빌드: `npm run build` → `dist/` 폴더에 정적 HTML 생성 (외부 라이브러리 없음, Node 18+)
- 배포: GitHub `main` 브랜치에 커밋이 올라가면 Vercel이 자동으로 다시 빌드·배포

## 주소 구조

| 주소 | 내용 |
|---|---|
| `/` | 홈 (필터·카드·통제 시간 막대·상단 요약) |
| `/races/<id>/` | 대회 상세. 대회마다 별도 페이지(검색엔진 노출용) |
| `/sitemap.xml`, `/robots.txt` | 검색엔진용, 빌드 때 자동 생성 |

## data/races.json 형식

```jsonc
{
  "sample": true,          // true면 '예시 데이터' 띠가 보이고 검색엔진 노출을 막음(noindex). 실데이터면 false
  "updated": "2026-11-30", // 데이터 전체 갱신일
  "races": [
    {
      "id": "2027-03-21-hanuri-international-marathon", // 페이지 주소. 영문 소문자·숫자·하이픈. 한번 정하면 바꾸지 말 것
      "name": "한누리 국제마라톤",
      "date": "2027-03-21",
      "sido": "서울", "city": "종로구 외",
      "org": "sport",          // gov(지자체) | sport(체육단체) | private(민간)
      "permit": "육상연맹 공인 · 시·경찰청 협의",  // 허가·관리 주체
      "ctl": "full",           // full(전면) | partial(일부 차로) | none(통제 없음) | unknown(확인 중)
      "from": "06:30", "to": "14:00",  // 전체 통제(행사) 시간. ctl이 unknown이면 둘 다 null 가능
      "area": "도심 주요 간선도로 구간별 순차 통제",
      "events": [{ "name": "풀", "fee": 70000 }, { "name": "10K", "fee": 45000 }], // fee 모르면 null
      "reg": { "start": "2026-11-01", "end": "2026-12-15" },
      "apply_url": "https://...",   // 참가 신청 페이지 (없으면 null)
      "guide_url": "https://...",   // 대회 요강 원문 (없으면 null)
      "course_images": [       // 종목별 공식 코스 이미지 (없으면 [])
        { "label": "풀", "src": "https://공식사이트/코스.png", "source_url": "https://공식사이트/코스안내" }
      ],
      "start_time": "08:00",   // 출발 시각 (모르면 null)
      "venue": "광화문광장 (출발)", "organizer": "동아일보사", // 선택
      "status": "scheduled",   // scheduled(예정) | canceled(취소)
      "notes": null,           // 출처끼리 정보가 다를 때 등 상세 페이지 상단에 보일 안내 (없으면 null)
      "lead_url": "https://www.kormarathon.com/ko/races/...", // 이 대회를 처음 찾은 곳 (화면에는 안 보임)
      "source": { "name": "대회 요강", "url": "https://...", "checked": "2026-11-30" }, // 출처·확인일
      "segments": [            // 통제 구간 (없으면 [])
        { "ctl": "full", "label": "도심 간선도로 1구간", "detail": "양방향 전 차로", "time": "06:30–09:30" }
      ]
    }
  ]
}
```

빌드할 때 형식을 검사합니다. 날짜 형식이 틀리거나, id가 중복되거나, 코스 이미지 파일이 없으면 **빌드가 실패**하고,
Vercel은 이전 배포를 그대로 유지합니다. 자동 수집 스크립트가 잘못된 데이터를 넣어도 사이트가 깨지지 않습니다.

접수 상태(접수 중·마감 등)와 D-day는 방문하는 순간의 **한국 날짜** 기준으로 브라우저에서 다시 계산하므로,
데이터를 바꾸지 않아도 매일 맞게 표시됩니다.

## 코스 이미지

대회 공식 홈페이지의 코스 이미지 주소를 `course_images`에 그대로 적고, 출처 페이지를 `source_url`에 적습니다.
이미지를 복사해 두지 않고 공식 사이트에서 직접 불러오므로, 주최 측이 이미지를 내리면 함께 사라집니다.
직접 받은 이미지를 쓰려면 `public/courses/`에 넣고 `/courses/파일이름.jpg`로 적습니다.

## 수집 원칙

- 대회 존재는 kormarathon·마라톤GO에서 단서로만 확인하고, 내용은 공식 홈페이지를 우선합니다.
- 출처끼리 정보가 다르면 공식 홈페이지를 따르고 `notes`에 차이를 적습니다. 확인할 수 없는 값은 지어내지 않고 "확인 중"으로 둡니다.
- 자동 접속을 거부하는 사이트는 우회하지 않습니다.

## 내 컴퓨터에서 미리보기 (선택)

```bash
npm run preview
```
→ 브라우저에서 http://localhost:4173

## 사이트 주소(도메인)

검색엔진용 대표 주소(canonical, sitemap)는 Vercel의 운영 도메인을 자동으로 씁니다.
따로 지정하려면 Vercel 프로젝트 Settings → Environment Variables에 `SITE_URL`(예: `https://runtizen.kr`)을 추가합니다.
