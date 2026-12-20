# Vibe Gate 홈 일러스트

내장 ImageGen으로 만든 1536 × 1024 [원본 그림](home-illustration.webp)에서 움직일 부분을 떼어 [홈 화면](../portal/app/page.tsx)에 사용한다.

- [바탕 그림](../portal/public/hero-developer.webp): 인물, 의자, 노트북, 책상. 원본에서 움직이는 부분을 지운 것
- [움직이는 부분](../portal/components/hero-art.tsx): 코드 창, 방패, 화분, 종이비행기, 별, 손가락, 눈을 같은 좌표에 SVG로 다시 그렸다. 코드 창은 부탁을 입력하면 AI가 생각하고 코드를 쓰는 대화 화면으로 바꿨다
- 기기에서 동작 줄이기를 켜면 움직이지 않고 완성된 그림만 보인다. 그림 아래 버튼으로도 멈출 수 있다

## 생성 프롬프트

Use case: illustration-story. A clean, minimal FLAT VECTOR editorial spot illustration for the hero of a modern Korean software website, landscape 3:2, on pure white. Show a friendly young East Asian software developer with simple ink-black hair, small smile, wearing a plain lavender hoodie, sitting on the left typing on a laptop in profile facing right. Laptop resting on a thin simple horizontal desk line. Behind and above the laptop, on the right, a single large floating browser code window drawn with a thin uniform near-black outline, rounded corners, three small circles and a few short horizontal purple, black and light lavender lines for code; a prominent solid vivid violet security shield with one thick WHITE tick overlaps its lower right corner. A small potted plant with 3 or 4 black leaves at the far right on the same desk. A single folded purple paper plane with a curving dotted flight path floating above the character, and two or three tiny four-point ink sparkles. Cohesive airy asymmetrical composition, one scene. Style: spare contemporary 2D pen-and-ink line art with bold flat fills like sophisticated tech editorial illustration, crisp smooth clean strokes, simple expressive human with white face and hands and black hair, confident playful and calm. Limited palette ONLY white, near-black ink, flat saturated purple #704DE0 and flat pale lavender. Large white areas. Entire drawing centered and isolated with narrow white margin on every side. Absolutely flat, NO shadows, NO dimensional effects, NO gradients, NO glow, NO 3D, no background shapes, no background color, no fine detail clutter, no text, no letters, no logos.
