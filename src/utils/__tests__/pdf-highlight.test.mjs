import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzePage, applyPageMarks, buildChunkPhrases, buildNormTextFromTextItems,
  buildPageTextIndex, isSameChunk, pickChunkPages, totalPhraseLength,
} from "../pdf-highlight.ts";

const course = "Cấu trúc dữ liệu và giải thuật";

function locate(quote, pages, hint = null) {
  const phrases = buildChunkPhrases(quote);
  const analyses = pages.map((str) => analyzePage(buildNormTextFromTextItems([{ str }]), phrases));
  return pickChunkPages(analyses, totalPhraseLength(phrases), hint);
}

test("Ghép văn bản tiếng Việt bị ngắt dòng và khoảng trắng trong số hiệu", () => {
  const text = buildNormTextFromTextItems([
    {}, { str: "  QUY   ĐỊNH", hasEOL: true }, { str: "số 1284/" }, { str: " QĐ" },
  ]);
  assert.equal(text, "quy định số 1284/qđ");
});

test("Bỏ định dạng Markdown và không đếm hai lần cùng một cụm", () => {
  const phrases = buildChunkPhrases(`## **${course}**\n[${course}](https://example.com)`);
  assert.deepEqual(phrases.strong, [course.toLowerCase()]);
  const page = analyzePage((course + " " + course).toLowerCase(), phrases);
  assert.equal(page.exactRanges.length, 2);
  assert.equal(page.exactScore, course.length);
});

test("Tiêu đề bảng chỉ góp điểm, không tạo vùng tô sáng", () => {
  const phrases = buildChunkPhrases(`| Tên học phần | Số tín chỉ |\n|---|---|\n| ${course} | 3 |`);
  assert.deepEqual(phrases.short, ["3"]);
  const page = analyzePage("tên học phần", phrases);
  assert.ok(page.exactScore > 0);
  assert.deepEqual(page.exactRanges, []);
});

test("Không chọn trang khi thiếu căn cứ, kể cả khi có số trang gợi ý", () => {
  assert.equal(locate(course, ["", "Học phí học kỳ"], 1), null);
  assert.equal(locate("", [course]), null);
  assert.equal(locate("3", ["3"]), null);
});

test("Chọn trang khớp chính xác thay vì trang gợi ý chỉ khớp một phần", () => {
  const quote = "Sinh viên đăng ký học phần đúng thời hạn quy định";
  const partial = "Sinh viên đăng ký học phần bổ sung";
  assert.equal(locate(quote, [partial, "", quote], 0).bestIdx, 2);
  assert.equal(locate(quote, [partial]).bestIdx, 0);
});

test("Ưu tiên gợi ý khi hai trang khớp như nhau, chỉ mở rộng sang trang liền kề", () => {
  const result = locate(course, [course, course, "", course], 1);
  assert.equal(result.bestIdx, 1);
  assert.deepEqual(result.pageIdxs, [1, 0]);
});

test("Trích dẫn dài vẫn định vị được khi một phần văn bản bị tách", () => {
  const quote = "Sinh viên thực hiện đăng ký học phần theo chương trình đào tạo của ngành và kiểm tra lại kết quả đăng ký học phần trên hệ thống trước khi kết thúc thời gian điều chỉnh học phần";
  assert.equal(locate(quote, ["", quote.replace("của ngành", "hiện hành")]).bestIdx, 1);
});

test("Không nhầm đoạn có cùng mã giữa hai tài liệu", () => {
  const source = { documentId: "d1", chunkReference: "c1", quotedContent: course };
  assert.ok(isSameChunk(source, { ...source }));
  assert.ok(!isSameChunk(source, { ...source, documentId: "d2" }));
  assert.ok(!isSameChunk(source, { ...source, quotedContent: "Học phần khác" }));
});

// Tọa độ cố định để tách việc ghép dòng, ô bảng khỏi cách trình duyệt đo phông chữ.
function span(textContent, top, left = 0) {
  return {
    tagName: "SPAN", textContent, marks: [],
    getBoundingClientRect: () => ({ left, right: left + 160, top, bottom: top + 12, height: 12 }),
    appendChild(fragment) {
      for (const child of fragment.children) {
        this.textContent += child.textContent;
        if (child.dataset) this.marks.push(child);
      }
    },
  };
}

function highlight(t, spans, quotes) {
  const previous = globalThis.document;
  globalThis.document = {
    createDocumentFragment: () => ({ children: [], appendChild(node) { this.children.push(node); } }),
    createTextNode: (textContent) => ({ textContent }),
    createElement: (tag) => ({ tagName: tag.toUpperCase(), dataset: {} }),
  };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  const index = buildPageTextIndex(spans);
  const inputs = quotes.map((quote, chunkIdx) => {
    const phrases = buildChunkPhrases(quote);
    return { chunkIdx, shortPhrases: phrases.short, analysis: analyzePage(index.normText, phrases) };
  });
  const original = spans.map((s) => s.textContent);
  const anchors = applyPageMarks(index, inputs);
  assert.deepEqual(spans.map((s) => s.textContent), original);
  return anchors;
}

test("Định vị câu trong sổ tay khi PDF.js tách chữ có dấu và ngắt dòng bằng item rỗng", () => {
  const quote = "Thời gian đăng ký học phần là 1 tuần, sau đó cho phép SV điều chỉnh đăng ký học phần";
  const items = [
    "Th", "ời gian đăng ký họ", "c ph", "ầ", "n là 1 tu", "ần, sau đó cho phép",
    " ", "SV", " ", "điề", "u ch", "ỉnh đăng", "", "ký h", "ọ", "c ph", "ầ", "n",
  ].map((str) => ({ str, hasEOL: str === "" }));
  const text = buildNormTextFromTextItems(items);
  assert.equal(text, quote.toLowerCase());
  assert.equal(locate(quote, ["", text]).bestIdx, 1);
});

test("Tô đủ chữ bị tách, giữ khoảng trắng và dừng tại cuối đoạn trích", (t) => {
  const quote = "Khối lượng tối thiểu không ít hơn 10 tín chỉ;";
  const spans = [
    span("Quy định: Kh", 0), span("ối lượ", 0, 160), span("ng t", 0, 320),
    span("ố", 0, 480), span("i thi", 0, 640), span("ểu", 0, 800),
    span("không ít hơn", 16), span(" ", 16, 160), span("10 tín chỉ", 16, 161),
    span("; nội dung khác", 16, 321),
  ];
  const anchors = highlight(t, spans, [quote]);
  assert.ok(anchors.exactAnchors.has(0));
  assert.equal(anchors.exactAnchors.get(0), spans[0].marks[0]);
  const marked = spans.flatMap((s) => s.marks.map((m) => m.textContent)).join("");
  assert.equal(marked.replace(/\s/g, ""), quote.replace(/\s/g, ""));
});

test("Giữ cả hai trang liền kề khi mỗi trang chứa một phần trích dẫn bị tách chữ", () => {
  const quote = "Khối lượng tối thiểu không ít hơn 10 tín chỉ;\nKhối lượng tối đa không vượt quá 28 tín chỉ;";
  const pages = [
    ["Kh", "ối lượng tối thi", "ểu không ít hơn 10 tín chỉ;"],
    ["Khối lượ", "ng tối đa không vượ", "t quá 28 tín ch", "ỉ;"],
    ["Lịch đăng ký học phần"],
  ];
  const phrases = buildChunkPhrases(quote);
  const analyses = pages.map((parts) => {
    const text = buildNormTextFromTextItems(parts.map((str) => ({ str })));
    return analyzePage(text, phrases);
  });
  assert.deepEqual(pickChunkPages(analyses, totalPhraseLength(phrases), null)?.pageIdxs, [0, 1]);
});

function scanSpans(spans) {
  return buildNormTextFromTextItems(spans.map((s) => {
    const { left, right, top, height } = s.getBoundingClientRect();
    return {
      str: s.textContent,
      transform: [height, 0, 0, height, left, 800 - top],
      width: right - left,
      height,
    };
  }));
}

test("Ưu tiên trang khen thưởng khi Markdown thừa khoảng trắng trước dấu hai chấm", (t) => {
  const title = "Quy định tại Trường Đại học Công nghệ Kỹ thuật Thành phố Hồ Chí Minh";
  const body = "Số lượng cá nhân sinh viên thuộc diện được khen thưởng: 2% tổng số sinh viên";
  const quote = `# ${title}\n- ${body.replace("thưởng:", "**thưởng** :")}`;
  const spans = [span(body, 0)];
  assert.equal(locate(quote, [title, scanSpans(spans)]).bestIdx, 1);
  assert.ok(highlight(t, spans, [quote]).exactAnchors.has(0));
});

test("Tiêu đề chung không lấn át đề mục và các ô của bảng trên trang nội dung", () => {
  const title = "Quy định khung chương trình đào tạo trình độ đại học hệ chính quy tiếng Việt năm 2026";
  const row = "| Tổng số tín chỉ | Thời gian đào tạo |";
  const section = "Cấu trúc khung chương trình đào tạo cử nhân ngành Luật năm 2026";
  const quote = `# ${title}\n${row}\n**VI.** **${section}**`;
  const page = scanSpans([span("VI.", 0), span(section, 0, 177), span("Tổng số tín chỉ", 20), span("Thời gian đào tạo", 36)]);
  assert.equal(locate(quote, [title + " Tổng số tín chỉ Thời gian đào tạo", page]).bestIdx, 1);
});

test("Vẫn tìm được tiêu đề nếu trích dẫn chỉ có tiêu đề hoặc thiếu phần thân", () => {
  const heading = "Chương trình giáo dục đại học";
  assert.equal(locate("# " + heading, ["", heading]).bestIdx, 1);
  assert.equal(locate("# " + heading + "\nNội dung không có trong PDF", ["", heading]).bestIdx, 1);
});

test("Đúng vị trí dấu hai chấm khi PDF tách dấu thành span riêng", (t) => {
  const spans = [span("Số tín chỉ", 0), span(" :", 0, 160), span(" 2 tín chỉ", 0, 320)];
  const quote = "Số tín chỉ: 2 tín chỉ";
  assert.equal(scanSpans(spans), buildPageTextIndex(spans).normText);
  assert.equal(locate(quote, [scanSpans(spans)]).bestIdx, 0);
  assert.ok(highlight(t, spans, [quote]).exactAnchors.has(0));
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1, 1]);
});

test("Giữ số La Mã trong tiêu đề ngắn dù PDF tách thành hai cột chữ", (t) => {
  const quote = "III. Phân công nhiệm vụ";
  const spans = [span("III.", 0), span("Phân công nhiệm vụ", 0, 180)];
  assert.equal(locate(quote, [quote]).bestIdx, 0);
  assert.equal(locate(quote, [scanSpans(spans)]).bestIdx, 0);
  highlight(t, spans, [quote]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1]);
});

test("Giữ cụm trong ô nhiều dòng căn đều và chọn đúng trang ma trận", (t) => {
  const repeated = "Khả năng giao tiếp hiệu quả với nhiều đối tượng";
  const cell = "Khả năng áp<br>dụng các<br>nguyên tắc<br>toán học";
  const quote = `| ${cell} | ${repeated} |`;
  const spans = [
    span("Khả năng áp", 0), span("dụng", 16), span("các", 16, 189),
    span("nguyên", 32), span("tắc", 32, 180), span("toán học", 48),
    span(repeated, 0, 500), span("Nội dung khác", 0, 860),
  ];
  assert.equal(locate(quote, [repeated, scanSpans(spans)]).bestIdx, 1);
  highlight(t, spans, [quote]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1, 1, 1, 1, 1, 1, 0]);
});

test("Không định vị hoặc tô một cụm ghép từ hai ô bảng khác nhau", (t) => {
  const quote = "Mã học phần tiên quyết";
  const spans = [span("Mã học ph", 0), span("ần tiên quyết", 0, 300)];
  const text = scanSpans(spans);
  assert.equal(text, buildPageTextIndex(spans).normText);
  assert.equal(locate(quote, [text]), null);
  const anchors = highlight(t, spans, [quote]);
  assert.equal(anchors.anyAnchors.size, 0);
});

test("Không nối qua cột với ô ngắn hoặc ô không có ngắt dòng", (t) => {
  const spans = [span("Mã học phần", 0), span("tiên quyết bắt buộc", 0, 300)];
  const quotes = ["| Mã học phần tiên quyết bắt buộc |", "| Mã học<br>phần tiên |"];
  for (const quote of quotes) assert.equal(locate(quote, [scanSpans(spans)]), null);
  assert.equal(highlight(t, spans, quotes).anyAnchors.size, 0);
});

test("Cùng nhận ra khoảng cách giữa từ và chữ bị tách khi quét và tô PDF", (t) => {
  const quote = "Điều kiện tốt nghiệp";
  const spans = [span("Điề", 0), span("u kiện", 0, 160), span("tốt nghiệp", 0, 324)];
  const text = scanSpans(spans);
  assert.equal(text, quote.toLowerCase());
  assert.equal(text, buildPageTextIndex(spans).normText);
  assert.equal(locate(quote, [text]).bestIdx, 0);
  assert.ok(highlight(t, spans, [quote]).exactAnchors.has(0));
});

test("Một ô bị tách thành nhiều span không làm sáng ô bên cạnh trong sổ tay", (t) => {
  const spans = [span("Năm đào tạ", 0), span("o sinh viên", 0, 160), span("Tổng số tín chỉ đã tích lũy", 0, 400)];
  highlight(t, spans, ["Năm đào tạo sinh viên"]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1, 0]);
});

test("Tô hai ô có trong trích dẫn, bỏ qua ô thứ ba dù tên học phần xuống dòng", (t) => {
  const spans = [
    span("Cấu trúc dữ liệu", 0), span("và giải thuật", 16),
    span("3", 16, 300), span("Tự chọn", 16, 600),
  ];
  highlight(t, spans, [`| ${course} | 3 |`]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1, 1, 0]);
});

test("Số tín chỉ căn giữa hai dòng chỉ được tô khi có trong trích dẫn", (t) => {
  const spans = [
    span("Cấu trúc dữ liệu", 0), span("và giải thuật", 16),
    span("3", 8, 300), span("Tự chọn", 8, 600),
  ];
  highlight(t, spans, [course, `| ${course} | 3 |`]);
  assert.equal(spans[2].marks[0].dataset.chunks, "1");
  assert.equal(spans[3].marks.length, 0);
});

test("Tô tên học phần xuống dòng và số tín chỉ cùng hàng, bỏ qua hàng khác", (t) => {
  const spans = [span("Cấu trúc dữ liệu", 0), span("và giải thuật", 16), span("3", 16, 300), span("3", 90, 300)];
  const anchors = highlight(t, spans, [`| ${course} | 3 |`]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1, 1, 0]);
  assert.equal(anchors.exactAnchors.get(0), spans[0].marks[0]);
});

test("Mã tiên quyết lặp chỉ được tô ở hàng có tên và mã học phần khớp", (t) => {
  const spans = [
    span("LLCT120405", 0), span("Chủ nghĩa xã hội khoa học", 0, 210),
    span("2", 0, 420), span("LLCT120205*", 0, 630),
    span("LLCT120314", 18), span("Tư tưởng Hồ Chí Minh", 18, 210),
    span("2", 18, 420), span("LLCT120205*", 18, 630),
  ];
  highlight(t, spans, ["| LLCT120314 | Tư tưởng Hồ Chí Minh | 2 | LLCT120205* |"]);
  assert.deepEqual(spans.map((s) => s.marks.length), [0, 0, 0, 0, 1, 1, 1, 1]);
});

test("Giữ mã tiên quyết khi cả hai hàng đều thuộc trích dẫn", (t) => {
  const spans = [
    span("Chủ nghĩa xã hội khoa học", 0), span("LLCT120205*", 0, 210),
    span("Tư tưởng Hồ Chí Minh", 18), span("LLCT120205*", 18, 210),
  ];
  highlight(t, spans, ["| Chủ nghĩa xã hội khoa học | LLCT120205* |\n| Tư tưởng Hồ Chí Minh | LLCT120205* |"]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1, 1, 1]);
});

test("Không lọc câu lặp trong đoạn văn như mã lặp trong bảng", (t) => {
  const intro = "Sinh viên các lớp đại học chính quy";
  const body = "Căn cứ thông báo dành cho sinh viên các lớp đại học chính quy";
  const spans = [span(intro, 0), span(body, 18)];
  highlight(t, spans, [intro + "\n" + body]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1]);
});

test("Không nối tiêu đề nhóm với STT ở cột bên trái của hàng kế tiếp", (t) => {
  const quote = "Giáo dục quốc phòng 1";
  for (const stt of ["10", "1"]) {
    const spans = [span("Giáo dục quốc phòng", 0, 210), span(stt, 18), span(quote, 18, 210)];
    const text = scanSpans(spans);
    assert.equal(analyzePage(text, buildChunkPhrases(quote)).exactRanges.length, 1);
    highlight(t, spans, [quote]);
    assert.deepEqual(spans.map((s) => s.marks.length), [0, 0, 1]);
  }
});

test("Giữ đoạn mô tả nối với đề mục đánh số thụt nhẹ trên cùng trang", (t) => {
  const body = "Nền tảng đạo đức nghề nghiệp.";
  const title = "Chương trình giáo dục đại học";
  const number = span("8.", 18, 97);
  const rect = number.getBoundingClientRect();
  number.getBoundingClientRect = () => ({ ...rect, right: 107 });
  const spans = [span(body, 0, 115), number, span("Toán 1", 18, 115)];
  const quote = title + "\n" + body + " 8. Toán 1";
  assert.equal(locate(quote, [title, scanSpans(spans)]).bestIdx, 1);
  highlight(t, spans, [quote]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1, 1]);
});

test("Không khớp một phần số trong tên môn, kể cả khi tìm theo nhóm từ", () => {
  const quote = "Giáo dục quốc phòng 1";
  assert.equal(locate(quote, ["Giáo dục quốc phòng 10"]), null);
  assert.equal(locate(quote, ["Giáo dục quốc phòng 10", quote]).bestIdx, 1);
});

test("Giữ cùng vùng tô khi thu phóng thông báo có tiêu đề cách xa nội dung", (t) => {
  const title = "Thông báo về học phí";
  const body = "Sinh viên hoàn thành nghĩa vụ nộp học phí";
  for (const scale of [0.6, 1.15]) {
    const spans = [span(title, 0), span(body, 102)];
    for (const s of spans) {
      const r = s.getBoundingClientRect();
      s.getBoundingClientRect = () => ({
        ...r, top: r.top * scale, bottom: r.bottom * scale, height: r.height * scale,
      });
    }
    highlight(t, spans, [title + "\n" + body]);
    assert.deepEqual(spans.map((s) => s.marks.length), [1, 1]);
  }
});

test("Gộp hai trích dẫn chồng lấn và giữ cả hai điểm điều hướng", (t) => {
  const line = span("Học phần bắt buộc: " + course + " (năm hai)", 0);
  const anchors = highlight(t, [line], ["Cấu trúc dữ liệu", "dữ liệu và giải thuật"]);
  assert.equal(line.marks.length, 1);
  assert.equal(line.marks[0].textContent, course);
  assert.equal(line.marks[0].dataset.chunks, "0,1");
  assert.equal(line.marks[0].tagName, "MARK");
  assert.equal(line.marks[0].className, "sia-pdf-mark");
  assert.equal(anchors.exactAnchors.get(0), line.marks[0]);
  assert.equal(anchors.anyAnchors.get(1), line.marks[0]);
});

test("Không tạo điểm điều hướng cho đoạn không có trong trang", (t) => {
  const line = span("Quy định về học phí", 0);
  const anchors = highlight(t, [line], [course]);
  assert.equal(line.marks.length, 0);
  assert.equal(anchors.anyAnchors.size, 0);
});
