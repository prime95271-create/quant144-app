# QUANT 144 · ORBIT — 설치형 PWA 배포·업데이트 안내 (v3.0.1)

이 폴더는 **QUANT 144 · ORBIT v3**를 폰에 앱처럼 설치하고 자동으로 업데이트하는 정적 PWA 패키지입니다.
서버·데이터베이스가 필요 없고, 시세는 브라우저가 OKX 공개 API를 직접 읽습니다(실패 시 거래소 폴백 → SIMULATED FEED).

## 들어 있는 파일
| 파일 | 역할 |
|---|---|
| `index.html` | 앱 본체 (위험 온도계 · A1 변동성 타겟팅 · A2 Maker 기본 · V8/TOP1/S1 · BACKTEST LAB v3 + 설치/버전체크/자동업데이트) |
| `manifest.json` | 앱 이름 · 아이콘 · standalone(전체화면) 설정 |
| `sw.js` | Service Worker — 앱 껍데기 캐시, `version.json`·OKX 시세는 항상 네트워크 |
| `version.json` | 현재 최신 버전 — 앱이 이 파일을 보고 새 버전 배너를 띄웁니다 |
| `icons/` | `icon-192.png` · `icon-512.png` · `icon-512-maskable.png` |
| `README_DEPLOY.md` | 이 문서 |

---

## ① GitHub Pages 공개 배포 → 폰 설치 (3단계)
1. GitHub에 새 저장소(예: `quant144-app`)를 만들고 **이 폴더 안의 파일 전부**(`index.html`, `manifest.json`, `sw.js`, `version.json`, `README_DEPLOY.md`, `icons/` 폴더)를 그대로 올립니다. 저장소 **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
2. 1~2분 뒤 `https://<계정>.github.io/quant144-app/` 주소가 열립니다. **Android Chrome**으로 이 주소를 엽니다.
3. 상단의 **`⬇ 홈 화면에 설치`** 버튼(또는 Chrome 메뉴 ⋮ → **앱 설치** / **홈 화면에 추가**)을 누르면 끝. 홈 화면의 **QUANT 144** 아이콘으로 열면 주소창 없는 전체화면 앱으로 실행됩니다.
   - **iPhone**: Safari로 열고 공유 → **홈 화면에 추가**.
   - 설치는 HTTPS에서만 동작합니다(GitHub Pages는 자동 HTTPS).

## ② 새 버전 업데이트 푸시 (2줄)
1. `index.html`의 `const APP_VERSION = "3.0.1";`을 새 번호로 올립니다 (예: `"3.0.2"`).
2. `version.json`의 `"version"`을 같은 번호로 올리고 `"build"`·`"notes"`를 고친 뒤, 저장소에 두 파일을 올립니다(커밋·push).
   - (선택) `sw.js`의 `SW_VERSION`도 같은 번호로 올리면 껍데기 캐시 이름이 새로 바뀝니다.

그러면 폰 앱이 **실행 시 · 화면 복귀 시 · 5분마다** `version.json`을 확인해, 상단에 **`새 버전 v3.0.2 출시 · 탭하여 업데이트`** 배너를 띄웁니다. 배너를 탭하면 Service Worker 캐시를 비우고 `skipWaiting` 후 새 버전으로 자동 리로드됩니다. (앱을 다시 설치할 필요 없음)

## ③ 상용 판매 시 주의
- 이 패키지는 전략 로직·백테스트 데이터가 `index.html` 안에 그대로 들어 있는 **클라이언트 공개 코드**입니다. GitHub Pages 공개 저장소에 올리면 누구나 내려받아 볼 수 있습니다.
- 유료 판매·구독으로 전환할 때는 ① 전략 엔진·백테스트 데이터를 **비공개 서버(로그인 뒤 API)**로 분리하고, ② 앱은 서버가 계산한 결과만 표시하며, ③ 공개 저장소에는 UI 껍데기만 두는 구조로 옮겨야 합니다.
- 지금은 **PAPER 전용**입니다 — 실계좌 주문·거래소 API 키를 받지 않으며, 외부로 주문을 보내는 코드가 없습니다.
- 시세는 OKX 공개 API(`www.okx.com/api/v5/market/...`)를 브라우저에서 직접 호출합니다. OKX가 막히면 BYBIT → BINANCE → COINBASE → KRAKEN → CoinGecko 순으로 폴백하고, 모두 실패하면 화면에 **SIMULATED FEED**라고 표시된 시뮬레이션으로 자동 전환됩니다.
- 오프라인에서도 앱 화면과 저장된 모의계좌 상태는 그대로 열립니다(시세는 마지막 값 또는 SIM 표시).
- **v3.0.1 저장 구조(이중 영구 저장)** — 재접속할 때 값이 초기화되지 않도록 다음을 함께 저장합니다.
  - `localStorage`: `orbit:v1:state`(모의계좌 상태·포지션·거래내역·자산곡선) · `orbit:v1:cfg`(전략·자본·리스크·SL/TP·수수료 모드·변동성 타겟팅) · `orbit:v1:interval`(차트 타임프레임 1m/5m/4H — v3.0.0에서는 `sessionStorage`라 재접속마다 1m으로 초기화됨)
  - `IndexedDB`: DB `quant144-orbit-db` / store `kv` 에 같은 스냅샷을 자동 미러링. 앱 시작 시 `localStorage`가 비어 있거나 파싱에 실패하면 여기서 자동 복구합니다.
  - `navigator.storage.persist()` 로 영구 저장 권한을 요청하고, 화면이 내려가거나(`visibilitychange`·`pagehide`·`beforeunload`) 닫히는 순간 즉시 저장합니다.
  - `S.curve`(322점) · `S.fills`(120건) · `S.trades`(120건) 상한은 유지해 저장 용량이 무한히 커지지 않습니다(누적통계 `S.agg`·`balance`·`capital`은 별도 보존).
  - 업데이트(`applyUpdate`)와 Service Worker 는 Cache Storage의 `quant144-orbit-*` 껍데기 캐시만 비우며 `localStorage`·`IndexedDB`는 절대 건드리지 않습니다.
- **초기화되는 일반적인 경우(브라우저 쪽)**: Chrome 시크릿(비밀) 모드, Android 설정에서 Chrome의 `방문 기록·사이트 데이터 삭제`, 다른 브라우저/다른 프로필에서 같은 주소를 열 때는 저장소가 분리되어 값이 보이지 않습니다. 홈 화면에 설치한 **QUANT 144** 아이콘(같은 Chrome 프로필)으로 여세요.

## 참고 — 로컬에서 미리 보기
```bash
cd quant144-pwa
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/  (localhost는 HTTPS 없이도 Service Worker 동작)
```
