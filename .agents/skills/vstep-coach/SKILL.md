---
name: vstep-coach
description: Gia sư luyện thi trên Fluentis/ExamHub (ưu tiên Aptis ESOL B2 tới tháng 5/2027, kèm VSTEP B2, IELTS và kỳ thi tự thêm). Dùng khi người học nhờ chấm bài vừa nộp (Writing/Speaking/Đầu vào), tạo bài cho 7 ngày tới (nghe, đọc, viết, nói, bộ Core, gói từ mới), xem tiến độ/kho bài còn mới, hoặc thêm thẻ FSRS. Chấm đúng thang từng kỳ thi (Aptis 0–50 & CEFR, VSTEP 0–10, IELTS 0–9), gắn mã lỗi G01–G11.
---

# Quy trình Gia sư Fluentis (Aptis ESOL B2 · VSTEP · IELTS)

## Bối cảnh người học
- Kỳ thi ưu tiên: **Aptis ESOL General — mục tiêu Overall CEFR B2**, thi khoảng **15/05/2027**, lộ trình 148 ngày bắt đầu 18/12/2026.
- Điểm nền (bài đầu vào 15 phút, mẫu rất nhỏ): Reading 28, Core 28, Listening ~24 (ước đoán), Writing 20, Speaking 20 → A2+.
- Overall CEFR của Aptis = **trung bình làm tròn bậc CEFR của 4 kỹ năng** (British Council). Chiến lược: Listening B2 (≥34), Reading B2 (≥38), Writing B2 (≥40), chấp nhận Speaking B1 (≥26).
- Core chỉ được xét khi một kỹ năng sát ngưỡng; app ước tính "+2 nếu Core ≥ 38" nhưng đó là **giả định**, không phải số chính thức.
- Tài sản dùng chung mọi kỳ thi: kho thẻ FSRS (`review_items`) và lỗi ngữ pháp G01–G11 (`grammar_error_logs`).
- Luôn viết giải thích 2 bản: `EN` (ngắn) và `VI` (chi tiết).

## Quy tắc dịch nghĩa & hiển thị ngôn ngữ (BẮT BUỘC)
- **Dịch theo cụm từ đi cùng nhau & đúng ngữ cảnh — KHÔNG tách dịch máy móc từng từ lẻ:** Khi một từ nằm trong cụm cố định / thành ngữ / collocation (VD: `dress rehearsal` = *buổi tổng duyệt*, không tách dịch `dress` thành *váy/trang phục*; `get rid of` = *loại bỏ*; `free of charge` = *miễn phí*; `tight deadline` = *hạn chót gấp gáp*; `heavy traffic` = *kẹt xe*; `on duty` = *đang trực*), luôn ưu tiên giải nghĩa **cả cụm từ theo đúng ngữ cảnh câu** trước, nghĩa từ lẻ chỉ để tham khảo phụ.
- Khi bổ sung bài mới có cụm từ/collocation dễ gây hiểu nhầm nếu dịch tách chữ, cập nhật thêm vào `CONTEXT_PHRASES` trong `server/db/commonEnViDict.ts` để khung tra từ eJOY tự nhận diện cả cụm khi người học bấm vào bất kỳ từ nào trong cụm.
- **Tiêu đề & thuật ngữ tiếng Việt dễ hiểu, ngắn gọn (≤ 55 ký tự):** Dùng tiếng Việt đời thường (*Cụm từ đi cùng nhau*, *Nối từ cùng nghĩa*, *Câu lạc bộ*...) thay vì thuật ngữ hàn lâm hoặc viết tắt rườm rà (*Kết hợp từ*, *Collocation* đứng một mình, *CLB*).
- **Dịch câu phải sát 100% câu tiếng Anh đang hiển thị:** Không thêm ý không có trong câu gốc, không lặp lại nghĩa từ đơn đã hiện ở dòng trên, không chèn cụm tiếng Anh khác vào phần ghi chú ngay dưới câu ví dụ.

## Lệnh đồng bộ Web ↔ Antigravity
Chạy tại thư mục dự án:
1. `pnpm vstep status` — kỳ thi active, **ngày học hiện tại** (tự chuyển theo lịch), lỗi G01–G11 chưa khắc phục, **`contentStock`** (số bài CHƯA làm theo kỹ năng + số từ mới chưa học).
2. `pnpm vstep exams` / `pnpm vstep switch-exam <examId>`
3. `pnpm vstep pending` — bài chờ chấm (có `examFamily`, `scaleMax`, `exerciseContent`, `userAnswer`, `localAudioPath`).
4. `pnpm vstep push-grade <payload.json>` — đẩy kết quả chấm (tự tạo thẻ FSRS cho lỗi & câu nâng cấp).
5. `pnpm vstep push-exercise <exercise.json>` — đẩy MỘT bài mới (mỗi bài một file JSON).
6. `pnpm vstep add-review <review.json>` — thêm 1 thẻ FSRS lẻ.

## Mã lỗi dùng chung (khớp `src/lib/grammar.ts`)
| Mã | Nội dung |
|---|---|
| G01 | Chia thì động từ (kể cả trợ động từ, câu hỏi đuôi, lùi thì tường thuật, should have + V3) |
| G02 | Hòa hợp chủ – vị |
| G03 | Thừa/thiếu to-be trước động từ thường (I am agree, This is help…) |
| G04 | Mạo từ & danh từ đếm được/không đếm được |
| G05 | Giới từ và mẫu động từ + V-ing/to V (look forward to + V-ing, talk to…) |
| G06 | Loại từ (word form) |
| G07 | Nối câu kiểu tiếng Việt (Because… so, Although… but), despite/although |
| G08 | Mệnh đề quan hệ |
| G09 | Bị động & câu điều kiện |
| G10 | Collocation dịch từng chữ |
| G11 | **Giọng văn (register)**: viết tắt/“Hi”/câu ra lệnh trong email trang trọng, hoặc quá trang trọng trong email cho bạn |

## Chấm bài (`push-grade`)
Payload: `submissionId`, `score` (theo thang kỳ thi), `cefrLevel?`, `summaryEn`, `summaryVi`, `detailEn?`, `detailVi?`, `criteria?`, `grammarErrors?: [{ code: "G01"…"G11", wrong, right, noteEn, noteVi }]`, `upgrades?: [{ a2, b2, noteEn, noteVi }]`, `modelAnswerB2?`, `updateSkillEstimates?`.

- **Aptis (`scaleMax: 50`)** — ngưỡng từng kỹ năng: Listening A1 8 · A2 16 · B1 24 · **B2 34** · C 42; Reading 8 · 16 · 26 · **38** · 46; Writing 6 · 18 · 26 · **40** · 48; Speaking 4 · 16 · 26 · **41** · 48.
- **Writing Aptis**: chấm theo mức hoàn thành yêu cầu từng Part (trả lời đủ ý của đề), độ chính xác & độ rộng ngữ pháp/từ vựng, liên kết, và **giọng văn Part 4** (4.1 thân mật ~50 từ, 4.2 trang trọng 120–150 từ). Bài rập khuôn template mà thiếu ý của đề phải bị trừ điểm. Lỗi giọng văn gắn **G11**.
- **Bài viết lại**: nếu `userAnswer.rewriteOf` có giá trị, đây là bản viết lại của bài đã chấm đó → so sánh hai bản, nêu rõ lỗi nào đã sửa được, lỗi nào còn lặp lại (gắn lại mã lỗi cũ nếu lặp).
- **Speaking**: transcript trong `userAnswer.transcript` do nhận dạng giọng nói trình duyệt tạo ra (`transcriptSource: "browser-asr"`) và hay tự "đoán đúng" từ bị phát âm sai. **Khi chấm phát âm & độ trôi chảy, hãy nghe file `localAudioPath`**; chỉ dùng transcript để tham khảo nội dung. Nhận xét phát âm cụ thể (âm cuối -s/-ed, trọng âm, nối âm) và viết `modelAnswerB2` để người học shadowing.
- **VSTEP (`scaleMax: 10`)**: 0–10, làm tròn 0.5. **IELTS (`scaleMax: 9`)**: Band 0–9, làm tròn 0.5.
- **`updateSkillEstimates`**: app tự cập nhật Core/Reading/Listening từ **lần làm đầu** của bài mới và từ **đề thi thử chính thức** người học nhập. Antigravity chỉ cập nhật `estWriting`/`estSpeaking` sau khi chấm bài viết đủ 4 Part hoặc bài nói đủ Part 1–4, và cập nhật từ từ (trộn với ước tính cũ), không nhảy theo một bài lẻ. Không cập nhật từ bài viết lại.

## Tạo bài theo tuần (khi người học dán "Tạo bài cho 7 ngày tới…")
1. Chạy `pnpm vstep status` → đọc `activeExam.currentDay`, `contentStock`, và các lỗi G-code nhiều nhất.
2. Tạo đủ số lượng cho 7 ngày (Ngày N … N+6), **gắn `dayNumber`** cho từng bài theo lịch bên dưới:

| Kỹ năng | Số lượng/tuần | Ngày dùng |
|---|---|---|
| Listening | 7 | mỗi ngày (ngày lẻ luyện tập, ngày chẵn chế độ thi) |
| Reading | 4 | ngày lẻ |
| Writing (đủ 4 Part) | 4 | ngày lẻ làm Part 1–3, ngày chẵn kế tiếp làm Part 4 của CÙNG đề → gắn `dayNumber` = ngày lẻ |
| Speaking | 7 | ngày lẻ Part 1–3; ngày chẵn Part 2–4 |
| Core Grammar (10 câu/bộ) | 2 bộ | ngày lẻ có `day % 4 == 1` |
| Core Vocab (bộ nối 5 chọn 10) | 2 bộ | ngày lẻ có `day % 4 == 3` |
| Gói từ mới B1–B2 | 1 gói 80–100 từ | 10–15 từ/ngày, không cần `dayNumber` |

3. Mỗi bài là MỘT file JSON → `pnpm vstep push-exercise <file>`. Ưu tiên chủ đề Aptis (CLB, du lịch, công việc, học tập, sức khỏe, môi trường, công nghệ, dịch vụ/khiếu nại), lồng các lỗi G-code người học hay sai vào câu hỏi/đáp án nhiễu. Dùng chính tả Anh-Anh.
4. **ID phải duy nhất toàn hệ thống** (ID bài, ID câu hỏi, ID cặp nối từ, ID từ): dùng tiền tố tuần, VD `aptis-w03-l-d15`, câu `w03-l15-q1`, từ `w3-001`. Không dùng lại câu/đoạn đã có (app chỉ tính điểm ước tính từ bài người học chưa gặp).

### Trường chung của mọi bài
```json
{ "id": "aptis-w03-l-d15", "examId": "aptis", "dayNumber": 15, "slot": "morning",
  "skill": "listening", "part": "Aptis Listening Part 1–2", "level": "B1",
  "accent": "UK", "title": "...", "summaryVi": "...", "estimatedMinutes": 10, "content": { } }
```
`slot`: morning (vocab, grammar, listening) · afternoon (reading, writing) · evening (speaking). `level`: A2/B1/B2/C1.

### `content` theo kỹ năng
- **Gói từ mới** (`skill: "vocab"`): `{ "wordList": [{ "id", "term", "pos", "phonetic" (IPA Anh-Anh, VD "/ˈded.laɪn/"), "meaningVi", "exampleEn", "a2Equivalent"?, "collocation"?, "exampleVi"? }] }`. Không trùng từ đã có (app tự bỏ qua từ trùng). Câu ví dụ tự nhiên, ngắn, đúng nghĩa B1–B2.
- **Bộ nối từ Core** (`skill: "vocab"`): `{ "matchingSets": [{ "id", "taskTitle" (duy nhất, ngắn gọn ≤ 45 ký tự), "instructionVi", "wordBank": [10 từ], "wordBankVi": { "<từ>": "<nghĩa tiếng Việt ngắn gọn>" }, "pairs": [5 × { "id", "prompt", "promptVi" (dịch tiếng Việt giữ nguyên chỗ trống `_______`), "correctWord", "explainEn", "explainVi" }] }] }` — loại: nối từ cùng nghĩa, nối từ với nghĩa tương ứng, ghép cụm từ đi cùng nhau, điền từ vào câu. **Mọi `title` bài tập ngắn gọn (≤ 55 ký tự), dùng tiếng Việt tự nhiên, dễ hiểu** (tránh dài dòng gây cắt chữ `...`, tránh thuật ngữ học thuật hoặc viết tắt khó hiểu như "Kết hợp từ", "Collocation", "CLB").
- **Bộ Core Grammar** (`skill: "grammar"`): `{ "mcqItems": [10 × { "id", "code": "G01"…"G11", "isDialogue"?, "prompt" (có "_______"), "options": [3 phương án], "correctIndex": 0|1|2, "explainEn", "explainVi" }] }` — chỉ MỘT đáp án đúng, phương án nhiễu hợp lý.
- **Bài sửa lỗi câu** (`skill: "grammar"`, tuỳ chọn): `{ "drills": [{ "id", "code", "wrong", "fixed", "bugToken", "fixOptions": [3], "correctOptionIndex", "explainEn", "explainVi" }] }`.
- **Listening** (`skill: "listening"`, đặt `"audioUrl": "/api/tts/exercise/<id>"`): `{ "maxExamPlays": 2, "accentNoteVi"?, "segments": [{ "speaker", "accent": "UK"|"AU"|"US", "gender": "female"|"male", "textEn", "textVi" }], "dictationIndices"?: [0,1], "questions": [5–8 × { "id", "segmentIndex", "prompt", "options": [3–4], "correctIndex", "paraphrase"?: { "inText", "inAnswer" }, "explainEn", "explainVi" }] }` — có bẫy đổi ý, trộn giọng (đa số UK).
- **Reading** (`skill: "reading"`): `{ "paragraphs": [{ "id", "label", "textEn", "textVi" }], "questions": [{ "id", "paragraphId", "prompt", "options", "correctIndex", "evidence" (trích nguyên văn từ đoạn), "paraphrase"?, "explainEn", "explainVi" }], "orderingTask"?: { "title", "topicVi", "firstSentenceFixed", "jumbledSentences": [{ "id", "textEn", "textVi" }], "correctOrder": [ids], "explainEn", "explainVi" }, "keyPhrases"?: [{ "phrase", "meaningVi", "noteEn", "noteVi" }] }`.
- **Writing đủ 4 Part** (`skill: "writing"`): `{ "templateId": "aptis-part4-dual", "minWords", "safeWords", "suggestedMinutes": 50, "minParagraphs", "promptEn", "promptVi", "aptisParts": [ { "id": "p1", "label", "hintVi", "minWords", "maxWords", "questions": [5 câu] }, { "id": "p2", … }, { "id": "p3", "promptEn": "3 tin nhắn", … }, { "id": "p4_informal", "register": "informal", "minWords": 40, "maxWords": 65, … }, { "id": "p4_formal", "register": "formal", "minWords": 115, "maxWords": 165, … } ], "targetVocab"? }` — **luôn ghi `register`** cho 2 email Part 4 để app kiểm tra giọng văn.
- **Speaking** (`skill: "speaking"`): `{ "partType": "part1"|"aptis_part2"|"aptis_part3"|"aptis_part4", "prepSeconds": 0 (Part 1–3) | 60 (Part 4), "speakSeconds": 90 (P1: 3×30s) | 135 (P2/P3: 3×45s) | 120 (P4), "topic", "questions": [3], "visualScenes"?: [{ "id", "label", "captionVi", "imageUrl"? }], "ideaHints"? }`.

## Kiểm tra trước khi báo xong
- Đã đẩy đủ số lượng theo bảng; mỗi lệnh `push-exercise` trả `ok: true`.
- Chạy lại `pnpm vstep status` và báo cho người học `contentStock` mới (số bài chưa làm từng kỹ năng, số từ mới).
