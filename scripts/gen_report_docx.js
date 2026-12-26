// Генератор отчёта «Анализ приложения "Учёт товара"» (docx-js)
// Обложка: рецепт R1 (Pure Paragraph Left), палитра DS-1 Deep Sea
// Структура: 3 секции — обложка (без номеров) / содержание / тело (арабские с 1)
"use strict";

const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableOfContents, SectionType, TableLayoutType,
} = require("docx");
const fs = require("fs");
const sizeMod = require("image-size");
const imageSize = sizeMod.imageSize || sizeMod.default || sizeMod;
const { S } = require("./report_content.js");

/* ---------- Палитра DS-1 (Deep Sea) ---------- */
const P = {
  bg: "0B1C2C",
  accent: "529286",
  cover: { titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "687078" },
  table: { headerBg: "529286", headerText: "FFFFFF", accentLine: "529286", innerLine: "BECFCC", surface: "E8ECEB" },
  primary: "0B1C2C",
};

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

/* ---------- Ширина текста (кириллица ≈ 55% от CJK) ---------- */
function estimateTextWidth(text, pt) {
  let w = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0);
    const isCJK = (code >= 0x4E00 && code <= 0x9FFF) || (code >= 0x3000 && code <= 0x303F) || (code >= 0xFF00 && code <= 0xFFEF);
    w += isCJK ? pt * 20 : pt * 11;
  }
  return w;
}

/* ---------- calcTitleLayout: перенос по словам, максимум 3 строки ---------- */
function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const words = title.split(/\s+/);
  let titlePt = preferredPt, lines = null;
  while (titlePt >= minPt) {
    const out = [];
    let cur = "";
    for (const wd of words) {
      const cand = cur ? cur + " " + wd : wd;
      if (estimateTextWidth(cand, titlePt) <= maxWidthTwips) cur = cand;
      else { if (cur) out.push(cur); cur = wd; }
    }
    if (cur) out.push(cur);
    if (out.length <= 3 && out.every(l => estimateTextWidth(l, titlePt) <= maxWidthTwips)) { lines = out; break; }
    titlePt -= 2;
  }
  if (!lines) {
    titlePt = minPt;
    lines = [title];
  }
  // не оставлять «сироту» из 1–2 символов на последней строке
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += " " + last;
  }
  return { titlePt, titleLines: lines };
}

/* ---------- calcCoverSpacing (по design-system) ---------- */
function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
          metaLineCount = 0, fixedHeight = 800, pageHeight = 16838,
          marginTop = 0, marginBottom = 0 } = params;
  const SAFETY = 1200;
  const usable = pageHeight - marginTop - marginBottom - SAFETY;
  const titleH = titleLineCount * (titlePt * 23 + 200);
  const subH = hasSubtitle ? (12 * 23 + 600) : 0;
  const engH = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaH = metaLineCount * (10 * 23 + 100);
  const implicit = 3 * 300;
  const content = titleH + subH + engH + metaH + fixedHeight + implicit;
  const remaining = Math.max(usable - content, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(remaining * 0.45);
  const rawBottom = Math.floor(remaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(remaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

/* ---------- Обложка R1 ---------- */
function buildCoverR1(config) {
  const C = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: C.accent, space: 12 };
  const children = [];

  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));

  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: C.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "),
        size: 18, color: C.accent, font: "Arial", characterSpacing: 40 })],
    }));
  }

  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true,
        color: C.cover.titleColor, font: "Arial" })],
    }));
  }

  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: C.cover.subtitleColor, font: "Arial" })],
    }));
  }

  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: C.cover.metaColor, font: "Arial" })],
    }));
  }

  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));

  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: C.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: C.cover.footerColor, font: "Arial" }),
      new TextRun({ text: "                                        ", font: "Arial", size: 16, color: C.cover.footerColor }),
      new TextRun({ text: config.footerRight || "", size: 16, color: C.cover.footerColor, font: "Arial" }),
    ],
  }));

  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: C.bg }, borders: noBorders,
        verticalAlign: "top",
        children,
      })],
    })],
  })];
}

/* ---------- Строительные блоки тела ---------- */
const BODY_FONT = "Times New Roman";
const HEAD_FONT = "Arial";
const MONO_FONT = "Courier New";

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: P.primary, font: HEAD_FONT })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 30, color: P.primary, font: HEAD_FONT })],
  });
}
function bodyPara(x) {
  const segs = (Array.isArray(x) ? x : [{ x }]).map(s => ({ x: String(s.x), b: !!s.b }));
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: 709 },
    spacing: { line: 312, after: 120 },
    children: segs.map(s => new TextRun({ text: s.x, bold: !!s.b, size: 24, color: "000000", font: BODY_FONT })),
  });
}
function bulletPara(x) {
  return new Paragraph({
    bullet: { level: 0 },
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 80 },
    children: [new TextRun({ text: x, size: 24, color: "000000", font: BODY_FONT })],
  });
}
function captionPara(text) {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 160, after: 80, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: "000000", font: BODY_FONT })],
  });
}
function figCaption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 160, line: 312 },
    children: [new TextRun({ text, size: 21, color: "000000", font: BODY_FONT })],
  });
}
function cellPara(text, opts = {}) {
  return new Paragraph({
    alignment: opts.center ? AlignmentType.CENTER : AlignmentType.LEFT,
    spacing: { line: 312 },
    children: [new TextRun({ text: String(text), bold: !!opts.bold, size: 21,
      color: opts.color || "000000", font: BODY_FONT })],
  });
}
function dataTable(headers, rows, widths) {
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: headers.map((t, i) => new TableCell({
      children: [cellPara(t, { bold: true, color: P.table.headerText, center: true })],
      shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
      margins: { top: 60, bottom: 60, left: 120, right: 120 },
      width: { size: widths[i], type: WidthType.PERCENTAGE },
    })),
  });
  const dataRows = rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((t, i) => new TableCell({
      children: [cellPara(t, { center: i === 0 || i === r.length - 1 })],
      shading: ri % 2 === 1 ? { type: ShadingType.CLEAR, fill: P.table.surface } : undefined,
      margins: { top: 60, bottom: 60, left: 120, right: 120 },
      width: { size: widths[i], type: WidthType.PERCENTAGE },
    })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: P.table.innerLine },
      insideVertical: NB,
    },
    rows: [headerRow, ...dataRows],
  });
}
function listingTable(lines) {
  const paras = lines.map(ln => new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { line: 276, lineRule: "atLeast" },
    children: [new TextRun({ text: ln.length ? ln : " ", size: 18, color: "1C2A3D", font: MONO_FONT })],
  }));
  const border = { style: BorderStyle.SINGLE, size: 4, color: "C9D4D9" };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: border, bottom: border, left: border, right: border,
               insideHorizontal: NB, insideVertical: NB },
    rows: [new TableRow({
      cantSplit: true,
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: "F4F7F8" },
        margins: { top: 100, bottom: 100, left: 160, right: 160 },
        children: paras,
      })],
    })],
  });
}
function figurePara(src) {
  const buf = fs.readFileSync(src);
  const dims = imageSize(buf);
  const displayWidth = 520;
  const displayHeight = Math.round(displayWidth * (dims.height / dims.width));
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 40 },
    children: [new ImageRun({ data: buf, transformation: { width: displayWidth, height: displayHeight }, type: "png" })],
  });
}

/* ---------- Сборка тела ---------- */
const bodyChildren = [];
for (const item of S) {
  if (item.t === "h1") bodyChildren.push(h1(item.x));
  else if (item.t === "h2") bodyChildren.push(h2(item.x));
  else if (item.t === "p") bodyChildren.push(bodyPara(item.x));
  else if (item.t === "ul") item.items.forEach(li => bodyChildren.push(bulletPara(li)));
  else if (item.t === "caption") bodyChildren.push(captionPara(item.x));
  else if (item.t === "table") {
    bodyChildren.push(dataTable(item.headers, item.rows, item.widths));
    bodyChildren.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
  }
  else if (item.t === "fig") {
    bodyChildren.push(figurePara(item.src));
    bodyChildren.push(figCaption(item.caption));
  }
  else if (item.t === "listing") {
    bodyChildren.push(captionPara(item.caption));
    bodyChildren.push(listingTable(item.lines));
    bodyChildren.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
  }
}

/* ---------- Колонтитулы ---------- */
const bodyHeader = new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    border: { bottom: { style: BorderStyle.SINGLE, size: 2, color: "BECFCC", space: 4 } },
    children: [new TextRun({ text: "Анализ приложения «Учёт товара»", size: 18, color: "808080", font: BODY_FONT })],
  })],
});
const bodyFooter = new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: BODY_FONT })],
  })],
});

/* ---------- Документ ---------- */
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };

const doc = new Document({
  creator: "z.ai",
  title: "Анализ приложения «Учёт товара»",
  description: "Код-ревью, найденные дефекты и дорожная карта улучшений",
  styles: {
    default: {
      document: {
        run: { font: BODY_FONT, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: HEAD_FONT, size: 32, bold: true, color: P.primary },
        paragraph: { spacing: { before: 360, after: 160, line: 312 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: HEAD_FONT, size: 30, bold: true, color: P.primary },
        paragraph: { spacing: { before: 240, after: 120, line: 312 }, outlineLevel: 1 },
      },
    },
  },
  sections: [
    { /* Секция 1: обложка — поля 0, без номеров страниц */
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        title: "Анализ приложения «Учёт товара»",
        englishLabel: "CODE REVIEW",
        subtitle: "Код-ревью, найденные дефекты и дорожная карта улучшений",
        metaLines: [
          "Объект: одностраничное HTML-приложение для розничной торговли",
          "Объём: 1197 строк кода в одном файле (около 56 КБ)",
          "Метод: код-ревью и смок-тест в браузере (продажа → возврат → отчёт)",
          "Дата отчёта: 26 декабря 2026 г.",
        ],
        footerLeft: "z.ai",
        footerRight: "Декабрь 2026",
        palette: P,
      }),
    },
    { /* Секция 2: содержание — отдельная секция, без номера страницы */
      properties: { type: SectionType.NEXT_PAGE, page: { size: pgSize, margin: pgMargin } },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Содержание", bold: true, size: 32, font: HEAD_FONT, color: P.primary })],
        }),
        new TableOfContents("Содержание", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Примечание: оглавление построено на полях Word. После редактирования документа щёлкните по оглавлению правой кнопкой мыши и выберите «Обновить поле», чтобы актуализировать номера страниц.",
            italics: true, size: 18, color: "888888", font: BODY_FONT })],
        }),
      ],
    },
    { /* Секция 3: тело — арабские номера с 1 */
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: bodyHeader },
      footers: { default: bodyFooter },
      children: bodyChildren,
    },
  ],
});

const OUT = "/home/z/my-project/download/Анализ_приложения_Учёт_товара.docx";
Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(OUT, buf);
  console.log("OK:", OUT, buf.length, "bytes");
});
