# OLED Face Lab

**128 × 64 모노 OLED 로봇 표정 디자이너 (데스크톱 앱)**

SSD1306 / SSD1309 OLED 디스플레이용 로봇 표정과 애니메이션을 만들고,
Arduino에 바로 붙여넣을 수 있는 코드로 내보내주는 픽셀 에디터입니다.

> _Pixel-perfect editor for designing robot face expressions on 128×64
> monochrome OLED displays. Exports Arduino-ready bitmap code with multi-frame
> animation timing._

---

## 다운로드 / 설치

[Releases 페이지](../../releases)에서 최신 Windows 인스톨러
(`OLED.Face.Lab_x.y.z_x64-setup.exe`)를 받아 실행하세요.

> 처음 실행 시 Windows SmartScreen 경고가 뜰 수 있습니다 — 아직 코드 서명이
> 없는 버전이라 정상입니다. "추가 정보 → 실행"으로 진행하시면 됩니다.

## 주요 기능

- **픽셀 드로잉** 펜·지우개·직선·사각형·타원·채우기·영역 선택
- **좌우 대칭 모드** 표정 디자인할 때 한쪽만 그리면 반대쪽도 자동 미러링
- **51종 기본 프리셋** 눈·입·눈썹·기타 표정 요소를 클릭 한 번으로 스탬프
- **사용자 프리셋** 직접 그린 모양을 영역 선택해서 [내 프리셋]에 저장
  - **자동 영구 저장** — 내 컴퓨터의 AppData 폴더에 JSON으로 보관됨
  - 도움말 메뉴 → "프리셋 저장 위치 열기"로 직접 폴더 확인 가능
- **다중 프레임 애니메이션** 프레임마다 다른 ms 시간 설정 가능 (눈 깜빡임 등)
- **Arduino 코드 자동 생성** Adafruit GFX / U8g2 / Raw hex / JSON

## 사용법

자세한 사용 설명은 [`docs/사용설명서.txt`](docs/%EC%82%AC%EC%9A%A9%EC%84%A4%EB%AA%85%EC%84%9C.txt)를 참고하세요.

## 개발자 안내 (소스에서 직접 빌드)

### 사전 요구사항

- [Node.js LTS](https://nodejs.org/)
- [Rust toolchain](https://rustup.rs/)
- Windows: [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) ("Desktop development with C++" 워크로드)
- WebView2 런타임 (Windows 10 1803 이상에 기본 포함)

### 개발 모드 실행

```bash
npm install
npm run dev
```

### 프로덕션 빌드 (Windows .exe)

```bash
npm run build
```

빌드 결과물은 `src-tauri/target/release/bundle/nsis/` 에 생성됩니다.

## 자동 배포 (GitHub Actions)

이 저장소는 태그 push 시 자동으로 Windows 인스톨러를 빌드해서 GitHub Releases에 올리도록 설정되어 있습니다:

```bash
# 버전을 올리고 (package.json + Cargo.toml + tauri.conf.json 모두 동일하게)
git add .
git commit -m "Release v1.5.0"
git tag v1.5.0
git push origin main --tags
```

태그가 push되면 GitHub Actions가 ~10–15분 안에 빌드를 마치고 Releases에 draft로 올립니다. 내용 확인 후 "Publish release" 누르면 사용자가 다운받을 수 있게 됩니다.

> macOS / Linux 빌드를 추가하려면 `.github/workflows/release.yml`의 `matrix.include`에 `macos-latest` / `ubuntu-22.04` 항목을 추가하면 됩니다.

## 디렉토리 구조

```
oled-face-lab/
├─ src/                      ← 프론트엔드 (HTML/CSS/JS)
│  ├─ index.html
│  ├─ style.css
│  └─ app.js
├─ src-tauri/                ← Tauri/Rust 백엔드
│  ├─ src/
│  │  ├─ main.rs
│  │  └─ lib.rs              ← 메뉴, 명령, fs/dialog 플러그인
│  ├─ icons/                 ← 앱 아이콘 (placeholder, 교체 권장)
│  ├─ capabilities/
│  │  └─ default.json        ← 권한 설정 (fs, dialog)
│  ├─ Cargo.toml
│  ├─ build.rs
│  └─ tauri.conf.json        ← 앱 메타데이터, 빌드 설정
├─ .github/workflows/
│  └─ release.yml            ← 자동 배포 워크플로
├─ docs/
│  └─ 사용설명서.txt
├─ package.json
├─ LICENSE
├─ CHANGELOG.md
└─ README.md
```

## 데이터 저장 위치

사용자 프리셋은 OS 표준 AppData 위치에 저장됩니다:

| OS      | 경로                                                      |
|---------|-----------------------------------------------------------|
| Windows | `%APPDATA%\com.oledfacelab.app\presets.json`              |
| macOS   | `~/Library/Application Support/com.oledfacelab.app/presets.json` |
| Linux   | `~/.local/share/com.oledfacelab.app/presets.json`         |

앱 내 **도움말 메뉴 → 프리셋 저장 위치 열기**로 바로 폴더를 열 수 있습니다.

## 라이선스

[MIT License](LICENSE) — 자유롭게 사용·수정·배포 가능

## 변경 이력

[CHANGELOG.md](CHANGELOG.md) 참고

---

## English Summary

OLED Face Lab is a desktop pixel editor for designing robot face expressions on
128×64 monochrome OLED displays (SSD1306 / SSD1309). It supports multi-frame
animations with per-frame timing and exports Arduino-ready code in Adafruit GFX
or U8g2 format. Built with Tauri v2 (Rust + WebView).

Download the latest Windows installer from the [Releases page](../../releases).
