import type { jsPDF } from "jspdf";
import translations, { type Locale } from "@/i18n/translations";
import { localizeDayOfWeek, localizeExerciseName } from "@/lib/planTranslation";
import { normalizeDaySessions } from "@/lib/planSessionUtils";
import { clubSessionHint, sessionTypeLabel } from "@/lib/sportTerms";
import { setExerciseLocale } from "@/data/exercises";

export interface TrainingPdfOptions {
  locale: Locale;
  t: (key: string) => string;
  sportSlug: string;
}
export interface TrainingPdfPlan {
  name: string;
  created_at: string;
  plan_data: any;
}

function pdfSessionType(type: string, options: TrainingPdfOptions): string {
  return type === "recovery" ? options.t("sessionTypeRecovery") : sessionTypeLabel(type, options.sportSlug, options.t);
}

/** Known default session titles are UI text; custom titles and notes are user content. */
function sessionTitle(label: string, type: string, options: TrainingPdfOptions): string {
  const keys = ["planBadgeTechnique", "gymSession", "sessionTypeGym", "sessionTypeRecovery", "sessionTypeRest", "sessionTypeSelftraining", "sessionTypeTkd", "sessionTypeStrength", "sessionTypeTechnique"];
  const defaults = ["Technique", "Gym Session", "Recovery", "Rest", "Self training", "Self-training", "TKD"];
  const known = defaults.includes(label) || Object.values(translations).some(text => keys.some(key => text[key] === label));
  return !label || known ? pdfSessionType(type, options) : localizeDayOfWeek(label, options.locale);
}

/** Pure localized content, shared by both download buttons and regression tests. */
export function trainingPdfContent(plan: TrainingPdfPlan, options: TrainingPdfOptions) {
  const { locale, t } = options;
  try {
    return {
      title: plan.name,
      created: `${t("planPdfCreated")} ${new Date(plan.created_at).toLocaleDateString(locale)}`,
      columns: ["#", t("planPdfExercise"), t("planPdfSetsReps"), t("planRestLabel"), t("planTempoLabel")],
      days: (plan.plan_data?.weeklySchedule || []).map((day: any) => ({
        title: localizeDayOfWeek(day.dayOfWeek, locale),
        sessions: normalizeDaySessions(day).map(session => ({
          title: sessionTitle(session.label || "", session.type, options),
          type: pdfSessionType(session.type, options),
          focus: session.focus ? `${t("planSessionFocus")}: ${session.focus}` : "",
          empty: clubSessionHint(options.sportSlug, t, locale),
          exercises: (session.exercises || []).map((ex: any, index: number) => ({
            cells: [String(index + 1).padStart(2, "0"), localizeExerciseName(ex.name, locale), `${ex.sets ?? "—"} × ${ex.reps ?? "—"}`, ex.rest || "—", ex.tempo || "—"],
            cue: ex.coachingCue ? `${t("planCueLabel")}: ${ex.coachingCue}` : "",
            why: ex.whyItMatters ? `${t("planPdfWhy")}: ${ex.whyItMatters}` : "",
            alternatives: ex.alternatives?.length ? [t("planPdfAlternatives") + ":", ...ex.alternatives.map((alt: any) => `• ${localizeExerciseName(alt.name, locale)}${alt.reason ? ` — ${alt.reason}` : ""}`)] : [],
          })),
        })),
      })),
    };
  } finally {
    // The exercise-name lookup visits every locale; leave the library in the active language.
    setExerciseLocale(locale);
  }
}

/** Wraps text in the PDF; Arabic uses the browser's shaped, bidi-aware canvas text. */
export async function createTrainingPlanPdf(plan: TrainingPdfPlan, options: TrainingPdfOptions): Promise<jsPDF> {
  const { jsPDF } = await import("jspdf");
  if (options.locale === "ar") await document.fonts.ready;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const content = trainingPdfContent(plan, options);
  const rtl = options.locale === "ar";
  const margin = 15, width = 180, bottom = 280;
  let y = margin;
  const canvas = rtl ? document.createElement("canvas") : null;
  const ctx = canvas?.getContext("2d");
  if (rtl && !ctx) throw new Error("Canvas text rendering unavailable");
  const pxPerMm = 8;
  const font = (size: number, bold: boolean) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    if (ctx) ctx.font = `${bold ? "bold" : "normal"} ${size * 25.4 / 72 * pxPerMm}px sans-serif`;
  };
  const measure = (text: string) => ctx ? ctx.measureText(text).width / pxPerMm : doc.getTextWidth(text);
  const wrap = (text: string, max: number, size: number, bold = false): string[] => {
    font(size, bold);
    if (!ctx) return doc.splitTextToSize(text, max);
    const lines: string[] = [];
    for (const paragraph of text.split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        if (line && measure(`${line} ${word}`) > max) { lines.push(line); line = ""; }
        if (measure(word) <= max) line += (line ? " " : "") + word;
        else {
          // Long unbroken words must not run into neighbouring columns.
          for (const char of word) {
            if (measure(line + char) > max && line) { lines.push(line); line = char; }
            else line += char;
          }
        }
      }
      lines.push(line);
    }
    return lines;
  };
  const space = (height: number) => { if (y + height > bottom) { doc.addPage(); y = margin; } };
  const draw = (text: string, x: number, baseline: number, max: number, size: number, bold: boolean, color: number[]) => {
    font(size, bold);
    if (ctx && canvas) {
      const h = size * 25.4 / 72 * 1.7;
      canvas.width = Math.ceil(max * pxPerMm); canvas.height = Math.ceil(h * pxPerMm);
      font(size, bold);
      ctx.direction = "rtl"; ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
      ctx.fillStyle = `rgb(${color.join(",")})`;
      ctx.fillText(text, canvas.width - 2, size * 25.4 / 72 * pxPerMm * 1.2);
      doc.addImage(canvas.toDataURL("image/png"), "PNG", x, baseline - size * 25.4 / 72 * 1.2, max, h);
    } else {
      doc.setTextColor(color[0], color[1], color[2]);
      doc.text(text, x, baseline);
    }
  };
  const paragraph = (text: string, size = 9, bold = false, color = [0, 0, 0], indent = 0) => {
    const leading = size * 25.4 / 72 * 1.5;
    for (const line of wrap(text, width - indent, size, bold)) {
      space(leading + 2);
      draw(line, margin + (rtl ? 0 : indent), y + leading, width - indent, size, bold, color);
      y += leading;
    }
    y += 2;
  };
  const columnWidths = [10, 76, 40, 27, 27];
  const tableRow = (cells: string[], bold: boolean) => {
    const lines = cells.map((cell, i) => wrap(cell, columnWidths[i] - 3, 8, bold));
    const leading = 4.3;
    // Draw one line at a time so even exceptionally long entries can continue on another page.
    for (let row = 0; row < Math.max(...lines.map(l => l.length)); row++) {
      space(leading + 2);
      let offset = 0;
      lines.forEach((cell, i) => {
        const x = rtl ? margin + width - offset - columnWidths[i] : margin + offset;
        if (cell[row]) draw(cell[row], x, y + leading, columnWidths[i] - 3, 8, bold, [0, 0, 0]);
        offset += columnWidths[i];
      });
      y += leading;
    }
    y += 2;
  };
  paragraph(content.title, 20, true);
  paragraph(content.created, 9, false, [100, 100, 100]); y += 5;
  for (const day of content.days) {
    space(55); paragraph(day.title, 13, true);
    for (const session of day.sessions) {
      space(45);
      // Separate title and type to avoid overlap for long or translated session names.
      paragraph(session.title, 11, true, [30, 35, 50]);
      paragraph(session.type, 8, true, [100, 100, 100]);
      if (session.focus) paragraph(session.focus, 9, false, [100, 100, 100]);
      if (session.exercises.length) {
        tableRow(content.columns, true);
        for (const ex of session.exercises) {
          space(14); tableRow(ex.cells, false);
          if (ex.cue) paragraph(ex.cue, 8, false, [80, 80, 80], 10);
          if (ex.why) paragraph(ex.why, 8, false, [0, 110, 110], 10);
          for (const alt of ex.alternatives) paragraph(alt, 8, false, [80, 80, 80], 10);
          y += 3;
        }
      } else paragraph(session.empty, 9, false, [100, 100, 100], 4);
      y += 5;
    }
  }
  return doc;
}

export async function downloadTrainingPlanPdf(plan: TrainingPdfPlan, options: TrainingPdfOptions) {
  const doc = await createTrainingPlanPdf(plan, options);
  doc.save(`${plan.name.replace(/\s+/g, "_")}.pdf`);
}
