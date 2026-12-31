/**
 * DisciplinePicker — sport-driven discipline / position selector.
 *
 * Renders nothing for sports without a choice (kickboxing, fitness). Football
 * adds a "not set" option, because the position is optional.
 */

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/i18n/LanguageContext";
import { disciplineAllowsUnset, disciplineOptions, normalizeDiscipline } from "@/lib/sportDiscipline";

const UNSET = "__unset__";

interface DisciplinePickerProps {
  sport: string | null | undefined;
  value: string | null | undefined;
  /** Receives null when the athlete picks "not set". */
  onChange?: (value: string | null) => void;
  variant?: "select" | "tiles" | "segmented" | "chips";
  disabled?: boolean;
  /** Chips only: show the choice without making it editable. */
  readOnly?: boolean;
  includeLegacy?: boolean;
  className?: string;
  ariaLabel?: string;
}

const accentOn = { backgroundColor: "var(--accent-hex)", color: "#000" };
const accentOff = { backgroundColor: "rgba(255,255,255,0.06)", color: "#ffffff" };

export function DisciplinePicker({
  sport, value, onChange, variant = "select", disabled, readOnly, includeLegacy, className, ariaLabel,
}: DisciplinePickerProps) {
  const { t } = useLanguage();
  const options = disciplineOptions(sport, { includeLegacy });
  if (options.length === 0) return null;

  const allowsUnset = disciplineAllowsUnset(sport);
  const selected = normalizeDiscipline(sport, value, { includeLegacy });
  const short = variant === "tiles" || variant === "chips";
  const items = [
    ...options.map((o) => ({ value: o.value as string | null, label: t(short ? o.shortLabelKey : o.labelKey) })),
    ...(allowsUnset ? [{ value: null as string | null, label: t("positionNotSet") }] : []),
  ];
  const wrap = items.length > 2 ? " flex-wrap" : "";

  if (variant === "select") {
    return (
      <Select
        value={selected ?? (allowsUnset ? UNSET : "")}
        onValueChange={(v) => onChange?.(v === UNSET ? null : v)}
        disabled={disabled}
      >
        <SelectTrigger className={className} aria-label={ariaLabel}><SelectValue /></SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.value ?? UNSET} value={i.value ?? UNSET}>{i.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (variant === "chips" && readOnly) {
    return (
      <div className={`flex gap-2${wrap} ${className ?? ""}`}>
        {items.map((i) => (
          <span
            key={i.value ?? UNSET}
            className="px-3 py-1 rounded-md text-xs font-medium"
            style={selected === i.value ? accentOn : accentOff}
          >
            {i.label}
          </span>
        ))}
      </div>
    );
  }

  const container =
    variant === "tiles" ? "grid grid-cols-2 gap-2" : `flex gap-2${wrap}`;

  return (
    <div role="group" aria-label={ariaLabel} className={`${container} ${className ?? ""}`}>
      {items.map((i) => {
        const active = selected === i.value;
        const common = {
          key: i.value ?? UNSET,
          type: "button" as const,
          disabled,
          "aria-pressed": active,
          onClick: () => onChange?.(i.value),
        };
        if (variant === "tiles") {
          return (
            <button
              {...common}
              className={`h-11 rounded-md border-2 text-sm font-medium transition ${
                active ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-card-foreground"
              }`}
            >
              {i.label}
            </button>
          );
        }
        if (variant === "segmented") {
          return (
            <button
              {...common}
              data-active={active}
              className="flex-1 rounded-lg px-4 py-3 text-sm font-semibold border border-border transition-colors cursor-pointer
                data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:border-primary
                data-[active=false]:text-muted-foreground hover:text-foreground"
            >
              {i.label}
            </button>
          );
        }
        return (
          <button
            {...common}
            className="px-3 py-2 rounded-md text-sm font-medium"
            style={active ? accentOn : accentOff}
          >
            {i.label}
          </button>
        );
      })}
    </div>
  );
}
