import { useMemo, useState, type KeyboardEvent, type FocusEvent } from "react";
import { Check, ChevronDown, MapPin, Search } from "lucide-react";

export type InstitutionSuggestion = {
  name: string;
  institution_type: string;
  region: string | null;
  town: string | null;
  metadata?: Record<string, unknown> | null;
};

type Props = {
  id: string;
  label: string;
  value: string;
  options: InstitutionSuggestion[];
  onChange: (value: string) => void;
  optional?: boolean;
  helpText?: string;
  placeholder?: string;
};

function institutionTypeLabel(value: string): string {
  const labels: Record<string, string> = {
    primary_school: "Primary school",
    secondary_school: "High school",
    combined_school: "Combined school",
    university: "University",
    college: "College",
    tvet: "Technical / TVET",
    adult_learning: "Adult learning",
    other: "School listing · level to be confirmed",
  };
  return labels[value] || "Institution";
}

export default function InstitutionPicker({
  id,
  label,
  value,
  options,
  onChange,
  optional = false,
  helpText = "Choose a verified directory match or enter your institution manually. Manual entries are saved to your learner profile for later review.",
  placeholder = "Start typing a school name or town…",
}: Props) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [entryMode, setEntryMode] = useState<"directory" | "manual" | "typed">("typed");
  const listId = id + "-suggestions";

  const visibleOptions = useMemo(() => {
    const needle = value.trim().toLocaleLowerCase();
    const matching = options.filter(item => {
      if (!needle) return true;
      return [item.name, item.region, item.town, institutionTypeLabel(item.institution_type)]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle);
    });
    return matching.slice(0, 8);
  }, [options, value]);

  const exactMatch = options.some(item => item.name.trim().toLocaleLowerCase() === value.trim().toLocaleLowerCase());
  const activeOption = visibleOptions[activeIndex];

  function choose(item: InstitutionSuggestion) {
    onChange(item.name);
    setEntryMode("directory");
    setOpen(false);
    setActiveIndex(0);
  }

  function keepManualEntry() {
    const name = value.trim();
    if (!name) return;
    onChange(name);
    setEntryMode("manual");
    setOpen(false);
    setActiveIndex(0);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(current => Math.min(Math.max(visibleOptions.length - 1, 0), current + 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(current => Math.max(0, current - 1));
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "Enter" && open && visibleOptions.length > 0) {
      event.preventDefault();
      choose(activeOption || visibleOptions[0]);
      return;
    }
    if (event.key === "Enter" && value.trim() && !exactMatch) {
      event.preventDefault();
      keepManualEntry();
    }
  }

  function closeWhenFocusLeaves(event: FocusEvent<HTMLDivElement>) {
    const nextTarget = event.relatedTarget as Node | null;
    if (!nextTarget || !event.currentTarget.contains(nextTarget)) setOpen(false);
  }

  return (
    <div className="field-label institution-picker-field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="field-optional">OPTIONAL</span>}
      </label>
      <div className="institution-picker" onBlur={closeWhenFocusLeaves}>
        <div className="institution-picker-input-wrap">
          <Search size={16} aria-hidden="true" />
          <input
            id={id}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={open && activeOption ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off"
            spellCheck={false}
            maxLength={160}
            value={value}
            placeholder={placeholder}
            onFocus={() => { setOpen(true); setActiveIndex(-1); }}
            onClick={() => setOpen(true)}
            onChange={event => {
              onChange(event.target.value);
              setEntryMode("typed");
              setActiveIndex(-1);
              setOpen(true);
            }}
            onKeyDown={handleKeyDown}
          />
          <span className="institution-picker-count">{options.length.toLocaleString()} verified</span>
          <ChevronDown size={15} className={open ? "is-open" : ""} aria-hidden="true" />
        </div>

        {open && (
          <div className="institution-picker-menu" id={listId} role="listbox" aria-label={label + " suggestions"}>
            <div className="institution-picker-menu-heading">
              <strong>{value.trim() ? "Matching institutions" : "Suggested institutions"}</strong>
              <span>{visibleOptions.length} shown</span>
            </div>

            {visibleOptions.map((item, index) => {
              const location = [item.town, item.region].filter(Boolean).join(" · ");
              return (
                <button
                  key={item.name + "|" + item.region + "|" + item.town}
                  type="button"
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={index === activeIndex ? "institution-picker-option active" : "institution-picker-option"}
                  onMouseDown={event => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(item)}
                >
                  <span className="institution-picker-option-icon"><MapPin size={15}/></span>
                  <span className="institution-picker-option-copy">
                    <strong>{item.name}</strong>
                    <small>{location || "Eswatini"} · {institutionTypeLabel(item.institution_type)}</small>
                  </span>
                  {value.trim().toLocaleLowerCase() === item.name.trim().toLocaleLowerCase() && <Check size={16} className="institution-picker-option-check"/>}
                </button>
              );
            })}

            {visibleOptions.length === 0 && (
              <p className="institution-picker-empty">
                No verified match found. You can still enter the school name yourself.
              </p>
            )}

            {value.trim() && !exactMatch && (
              <button
                type="button"
                className="institution-picker-manual"
                onMouseDown={event => event.preventDefault()}
                onClick={keepManualEntry}
              >
                <span className="institution-picker-manual-plus">+</span>
                <span><strong>Use “{value.trim()}” as my institution</strong><small>Save this name in your learner profile for later review.</small></span>
              </button>
            )}
            {!value.trim() && options.length > visibleOptions.length && (
              <p className="institution-picker-hint">Type a school name, town or region to narrow the list.</p>
            )}
          </div>
        )}
      </div>
      {entryMode === "directory" && value.trim() && <span className="institution-picker-status verified"><Check size={12}/> Selected from the verified directory</span>}
      {entryMode === "manual" && value.trim() && <span className="institution-picker-status manual">Manual entry · saved to your profile only</span>}
      <small className="field-help">{helpText}</small>
    </div>
  );
}
