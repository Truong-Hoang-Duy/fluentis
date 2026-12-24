import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { IconCheck, IconChevronDown } from "../common/Icons";

// ============================================================================
// 1. STANDARDIZED TACTILE BUTTON PROTOTYPE
// ============================================================================
export type ButtonVariant =
  | "primary"
  | "secondary"
  | "soft"
  | "success"
  | "gold"
  | "danger"
  | "dark"
  | "ghost";

export type ButtonSize = "xs" | "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLS: Record<ButtonVariant, string> = {
  primary:
    "btn-primary-depth text-white border border-transparent hover:brightness-105",
  secondary:
    "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-2xs hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/55",
  soft:
    "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25 hover:border-[var(--accent)]/50",
  success:
    "bg-[var(--success)] text-white border border-transparent shadow-2xs hover:brightness-105",
  gold:
    "bg-[var(--gold)] text-white border border-transparent shadow-2xs hover:brightness-105",
  danger:
    "bg-[var(--danger)] text-white border border-transparent shadow-2xs hover:brightness-105",
  dark:
    "bg-[var(--ink-primary)] text-[var(--bg-surface)] border border-transparent shadow-2xs hover:opacity-92",
  ghost:
    "bg-transparent text-[var(--ink-secondary)] border border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]",
};

const SIZE_CLS: Record<ButtonSize, string> = {
  xs: "px-2.5 py-1 text-[11.5px] rounded-lg gap-1",
  sm: "px-3 py-1.5 text-[12px] rounded-xl gap-1.5",
  md: "px-4 py-2 text-[13px] rounded-xl gap-2",
  lg: "px-5 py-2.5 text-[13.5px] rounded-xl gap-2",
};

export function Button({
  variant = "secondary",
  size = "md",
  leftIcon,
  rightIcon,
  fullWidth = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex max-w-full min-w-0 cursor-pointer items-center justify-center overflow-hidden font-semibold whitespace-nowrap transition-all duration-150 select-none active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/35 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 ${VARIANT_CLS[variant]} ${SIZE_CLS[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {leftIcon && <span className="shrink-0">{leftIcon}</span>}
      <span className="truncate">{children}</span>
      {rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
}

// ============================================================================
// 2. CUSTOM ACCESSIBLE DROPDOWN PROTOTYPE (Replaces ugly OS <select>)
// ============================================================================
export interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
  muted?: boolean;
}

interface DropdownProps {
  value: string;
  options: DropdownOption[];
  placeholder?: string;
  disabled?: boolean;
  inline?: boolean;
  status?: "default" | "correct" | "wrong";
  align?: "left" | "right";
  className?: string;
  onChange: (nextValue: string) => void;
}

export function Dropdown({
  value,
  options,
  placeholder = "Chọn đáp án...",
  disabled = false,
  inline = false,
  status = "default",
  align = "left",
  className = "",
  onChange,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const selectedOpt = options.find((o) => o.value === value);

  const statusTriggerCls =
    status === "correct"
      ? "border-emerald-500 bg-[var(--success-soft)] text-[var(--success)]"
      : status === "wrong"
        ? "border-red-500 bg-[var(--danger-soft)] text-[var(--danger)]"
        : open
          ? "border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--ink-primary)] ring-2 ring-[var(--accent)]/20"
          : value
            ? "border-[var(--accent)]/45 bg-[var(--accent-soft)]/55 text-[var(--ink-primary)] hover:border-[var(--accent)]"
            : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink-primary)]";

  return (
    <div
      ref={rootRef}
      className={`relative ${inline ? "mx-1 inline-block align-baseline" : "block"} ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`flex cursor-pointer items-center justify-between gap-2 border font-semibold transition-all select-none disabled:cursor-default disabled:opacity-80 ${
          inline
            ? "min-w-[116px] rounded-lg px-2.5 py-0.5 text-[14px]"
            : "w-full rounded-xl px-3 py-2 text-[13px] shadow-2xs"
        } ${statusTriggerCls}`}
      >
        <span className="truncate">
          {selectedOpt ? selectedOpt.label : placeholder}
        </span>
        <IconChevronDown
          className={`shrink-0 opacity-70 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && !disabled && (
        <div
          className={`popover-elevated animate-pop-in thin-scroll absolute z-50 mt-1.5 max-h-64 min-w-[190px] overflow-y-auto rounded-xl p-1 ${
            inline ? "w-max max-w-[280px]" : "w-full"
          } ${align === "right" ? "right-0" : "left-0"}`}
        >
          {options.map((opt) => {
            const isSel = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition ${
                  isSel
                    ? "bg-[var(--accent-soft)] font-bold text-[var(--accent)]"
                    : opt.muted
                      ? "text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
                      : "font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <span className={`truncate ${opt.muted && !isSel ? "line-through opacity-75" : ""}`}>
                  {opt.label}
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {opt.hint && (
                    <span className="text-[10.5px] font-normal text-[var(--ink-muted)]">
                      {opt.hint}
                    </span>
                  )}
                  {isSel && <IconCheck className="text-[var(--accent)]" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. SEGMENTED TABS PROTOTYPE
// ============================================================================
export interface SegmentedItem<T extends string> {
  id: T;
  label: string;
  badge?: string | number;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  items: Array<SegmentedItem<T>>;
  value: T;
  onChange: (next: T) => void;
  size?: "sm" | "md";
  className?: string;
}

export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  size = "md",
  className = "",
}: SegmentedControlProps<T>) {
  return (
    <div
      className={`thin-scroll inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg font-semibold whitespace-nowrap transition-all select-none ${
              size === "sm" ? "px-2.5 py-1 text-[12px]" : "px-3.5 py-1.5 text-[12.5px]"
            } ${
              active
                ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={`font-mono-num rounded-full px-1.5 py-0.2 text-[10.5px] font-bold ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================
// 4. SEMANTIC BADGE PROTOTYPE
// ============================================================================
export type BadgeTone = "accent" | "success" | "gold" | "danger" | "neutral" | "dark";

const BADGE_CLS: Record<BadgeTone, string> = {
  accent: "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/20",
  success: "bg-[var(--success-soft)] text-[var(--success)] border-emerald-500/25",
  gold: "bg-[var(--gold-soft)] text-[var(--gold)] border-amber-500/25",
  danger: "bg-[var(--danger-soft)] text-[var(--danger)] border-red-500/25",
  neutral: "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]",
  dark: "bg-[var(--ink-primary)] text-[var(--bg-surface)] border-transparent",
};

export function Badge({
  tone = "neutral",
  children,
  className = "",
  title,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${BADGE_CLS[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
