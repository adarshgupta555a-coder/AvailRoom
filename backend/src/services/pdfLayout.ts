import PDFDocument from "pdfkit";
import { toPaise } from "../utils/money.js";

export type PdfDoc = InstanceType<typeof PDFDocument>;

export const PAGE = {
  left: 48,
  right: 547.28,
  width: 499.28,
  top: 48,
  /** Content stops here; the footer sits below it. */
  bottom: 784,
  footer: 806,
};

/** Same palette as the web dashboard. `wash` is the light tint behind `ink`. */
export const COLOR = {
  ink: "#0F172A",
  muted: "#475569",
  rule: "#CBD5E1",
  plate: "#1D4ED8",
  white: "#FFFFFF",
} as const;

export interface Tone {
  ink: string;
  wash: string;
}

export const TONE = {
  due: { ink: "#1D4ED8", wash: "#EAF0FE" },
  partial: { ink: "#92400E", wash: "#FEF3D6" },
  late: { ink: "#B91C1C", wash: "#FDECEC" },
  paid: { ink: "#166534", wash: "#E4F6EA" },
  inactive: { ink: "#334155", wash: "#EDF1F5" },
} as const satisfies Record<string, Tone>;

export interface TextStyle {
  size?: number;
  bold?: boolean;
  color?: string;
  /** "right" treats x as the right edge, "center" as the middle. */
  align?: "left" | "right" | "center";
}

const RUPEE = "\u20B9";
const RUPEE_WIDTH = 0.6;
const ASCENT = 0.718;

/**
 * Helvetica has no Devanagari or other Indic letters, and printing them gives
 * random symbols. Drop what the font cannot draw; `fallback` covers a value
 * with nothing left.
 */
export const printable = (value: string, fallback = ""): string => {
  const kept = value
    .normalize("NFC")
    .replace(
      /[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC\u20B9]+/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
  return /[\p{L}\p{N}]/u.test(kept) ? kept : fallback;
};

const useFont = (doc: PdfDoc, size: number, bold: boolean) =>
  doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);

export const measure = (
  doc: PdfDoc,
  text: string,
  { size = 10, bold = false }: TextStyle = {}
): number => {
  useFont(doc, size, bold);
  return text
    .split(RUPEE)
    .reduce(
      (sum, part, i) =>
        sum +
        (i ? RUPEE_WIDTH * size : 0) +
        (part ? doc.widthOfString(part) : 0),
      0
    );
};

/** Helvetica also has no rupee sign, so it is drawn as a shape. */
const drawRupee = (
  doc: PdfDoc,
  x: number,
  baseline: number,
  size: number,
  bold: boolean,
  color: string
): void => {
  const px = (v: number) => x + v * size;
  const py = (v: number) => baseline - v * size;
  doc
    .save()
    .lineWidth(size * (bold ? 0.105 : 0.07))
    .lineCap("butt")
    .lineJoin("bevel")
    .strokeColor(color)
    .moveTo(px(0.05), py(0.675))
    .lineTo(px(0.53), py(0.675))
    .moveTo(px(0.05), py(0.495))
    .lineTo(px(0.53), py(0.495))
    .moveTo(px(0.05), py(0.675))
    .lineTo(px(0.17), py(0.675))
    .bezierCurveTo(
      px(0.45),
      py(0.675),
      px(0.45),
      py(0.315),
      px(0.17),
      py(0.315)
    )
    .lineTo(px(0.12), py(0.315))
    .lineTo(px(0.42), py(0))
    .stroke()
    .restore();
};

/** Draws one line of text; `y` is the top of the capital letters. */
export const text = (
  doc: PdfDoc,
  value: string,
  x: number,
  y: number,
  style: TextStyle = {}
): void => {
  const { size = 10, bold = false, color = COLOR.ink, align = "left" } = style;
  const width = measure(doc, value, style);
  let cursor =
    align === "right" ? x - width : align === "center" ? x - width / 2 : x;
  value.split(RUPEE).forEach((part, i) => {
    if (i) {
      drawRupee(doc, cursor, y + ASCENT * size, size, bold, color);
      cursor += RUPEE_WIDTH * size;
    }
    if (!part) return;
    useFont(doc, size, bold)
      .fillColor(color)
      .text(part, cursor, y, { lineBreak: false });
    cursor += doc.widthOfString(part);
  });
};

export const wrap = (
  doc: PdfDoc,
  value: string,
  width: number,
  style: TextStyle = {}
): string[] => {
  if (value.includes("\n")) {
    return value.split("\n").flatMap((part) => wrap(doc, part, width, style));
  }
  const lines: string[] = [];
  let line = "";
  for (let word of value.split(" ")) {
    const joined = line ? `${line} ${word}` : word;
    if (measure(doc, joined, style) <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    // Break a single word that is wider than the column.
    while (word.length > 1 && measure(doc, word, style) > width) {
      let end = word.length - 1;
      while (end > 1 && measure(doc, word.slice(0, end), style) > width) end--;
      lines.push(word.slice(0, end));
      word = word.slice(end);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
};

/** Draws wrapped text and returns the y just below it. */
export const paragraph = (
  doc: PdfDoc,
  value: string,
  x: number,
  y: number,
  width: number,
  style: TextStyle = {}
): number => {
  const lineHeight = (style.size ?? 10) * 1.4;
  for (const line of wrap(doc, value, width, style)) {
    text(doc, line, x, y, style);
    y += lineHeight;
  }
  return y;
};

export const rule = (
  doc: PdfDoc,
  y: number,
  { from = PAGE.left, weight = 0.6, color = COLOR.rule as string } = {}
): void => {
  doc
    .moveTo(from, y)
    .lineTo(PAGE.right, y)
    .lineWidth(weight)
    .strokeColor(color)
    .stroke();
};

/** Moves to a new page when `height` does not fit, and returns the y to use. */
export const ensureSpace = (doc: PdfDoc, y: number, height: number): number => {
  if (y + height <= PAGE.bottom) return y;
  doc.addPage();
  return PAGE.top;
};

/** The room number as an enamel door plate, like the one outside the room. */
export const doorPlate = (doc: PdfDoc, room: string, y: number): void => {
  const width = 124;
  const height = 78;
  const x = PAGE.right - width;
  doc.roundedRect(x, y, width, height, 7).fill(COLOR.plate);
  doc
    .roundedRect(x + 4.5, y + 4.5, width - 9, height - 9, 4)
    .lineWidth(1.2)
    .strokeColor(COLOR.white)
    .stroke();
  for (const cx of [x + 13, x + width - 13]) {
    doc.circle(cx, y + height / 2, 2.2).fill(COLOR.white);
  }

  const maxWidth = width - 44;
  let size = 34;
  while (size > 16 && measure(doc, room, { size, bold: true }) > maxWidth) {
    size -= 1;
  }
  // A long name goes on two smaller lines; the property column repeats it.
  let lines = wrap(doc, room, maxWidth, { size, bold: true });
  if (lines.length > 1) {
    size = 12;
    lines = wrap(doc, room, maxWidth, { size, bold: true });
    if (lines.length > 2) {
      lines = [lines[0]!, `${lines[1]!.slice(0, -1)}\u2026`];
    }
  }
  const center = x + width / 2;
  const label = { color: COLOR.white, align: "center" } as const;
  text(doc, "Room", center, y + 14, { ...label, size: 9 });
  const top = y + 47 - (size * ASCENT) / 2 - (lines.length - 1) * 7.5;
  lines.forEach((line, i) =>
    text(doc, line, center, top + i * 15, { ...label, size, bold: true })
  );
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const monthName = (year: number, month: number): string =>
  `${MONTHS[month - 1] ?? ""} ${year}`;

export const longDate = (d: Date): string =>
  `${d.getUTCDate()} ${monthName(d.getUTCFullYear(), d.getUTCMonth() + 1)}`;

/** "12500.00" becomes "12,500.00", grouped in lakhs and crores. */
export const amount = (value: string): string =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toPaise(value) / 100);

export const rupees = (value: string): string => `${RUPEE}${amount(value)}`;

/** Drops trailing zeros: "125.000" becomes "125", "8.5000" becomes "8.50". */
export const plainNumber = (value: string, minDecimals = 0): string =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: 4,
  }).format(Number(value));

/** Builds the PDF and writes a footer with page numbers on every page. */
export const buildBillingPdf = (
  title: string,
  footer: string,
  render: (doc: PdfDoc) => void
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
      bufferPages: true,
      lang: "en-IN",
      displayTitle: true,
      info: { Title: title, Author: "Avail Rent" },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    render(doc);

    const { count } = doc.bufferedPageRange();
    for (let i = 0; i < count; i += 1) {
      doc.switchToPage(i);
      const style = { size: 8, color: COLOR.muted };
      rule(doc, PAGE.footer - 10);
      text(doc, footer, PAGE.left, PAGE.footer, style);
      text(doc, `Page ${i + 1} of ${count}`, PAGE.right, PAGE.footer, {
        ...style,
        align: "right",
      });
    }
    doc.end();
  });
