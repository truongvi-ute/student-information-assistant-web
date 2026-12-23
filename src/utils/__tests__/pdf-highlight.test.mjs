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
    getBoundingClientRect: () => ({ left, right: left + 160, top, bottom: top + 12 }),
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

test("Tô tên học phần xuống dòng và số tín chỉ cùng hàng, bỏ qua hàng khác", (t) => {
  const spans = [span("Cấu trúc dữ liệu", 0), span("và giải thuật", 16), span("3", 16, 300), span("3", 90, 300)];
  const anchors = highlight(t, spans, [`| ${course} | 3 |`]);
  assert.deepEqual(spans.map((s) => s.marks.length), [1, 1, 1, 0]);
  assert.equal(anchors.exactAnchors.get(0), spans[0].marks[0]);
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
