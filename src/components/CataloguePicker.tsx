import { useMemo, useState, type KeyboardEvent, type FocusEvent } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

type Props = {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  helpText?: string;
};

export default function CataloguePicker({
  id, label, value, options, onChange,
  placeholder = "Search the institution catalogue or type your own…",
  helpText = "Choose a listed option or enter the exact title used by your institution.",
}: Props) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const visibleOptions = useMemo(() => {
    const needle = value.trim().toLocaleLowerCase();
    return options
      .filter(option => !needle || option.toLocaleLowerCase().includes(needle))
      .slice(0, 9);
  }, [options, value]);
  const exactMatch = options.some(option => option.trim().toLocaleLowerCase() === value.trim().toLocaleLowerCase());
  const activeOption = visibleOptions[activeIndex];
  const listId = id + "-options";

  function choose(option: string) {
    onChange(option);
    setOpen(false);
    setActiveIndex(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(index => Math.min(visibleOptions.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(index => Math.max(0, index - 1));
    } else if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    } else if (event.key === "Enter" && open && activeOption) {
      event.preventDefault();
      choose(activeOption);
    } else if (event.key === "Enter" && open && visibleOptions.length === 1) {
      event.preventDefault();
      choose(visibleOptions[0]);
    }
  }

  function closeWhenFocusLeaves(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget as Node | null;
    if (!next || !event.currentTarget.contains(next)) setOpen(false);
  }

  return (
    <div className="field-label catalogue-picker-field">
      <label htmlFor={id}>{label}</label>
      <div className="catalogue-picker" onBlur={closeWhenFocusLeaves}>
        <div className="catalogue-picker-input-wrap">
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
            maxLength={180}
            value={value}
            placeholder={placeholder}
            onFocus={() => { setOpen(true); setActiveIndex(-1); }}
            onClick={() => setOpen(true)}
            onChange={event => { onChange(event.target.value); setActiveIndex(-1); setOpen(true); }}
            onKeyDown={onKeyDown}
          />
          <span className="catalogue-picker-count">{options.length ? `${options.length} listed` : "Manual entry"}</span>
          <ChevronDown size={15} className={open ? "is-open" : ""} aria-hidden="true" />
        </div>
        {open && (
          <div className="catalogue-picker-menu" id={listId} role="listbox" aria-label={label + " suggestions"}>
            <div className="catalogue-picker-menu-heading">
              <strong>{value.trim() ? "Matching options" : "Institution options"}</strong>
              <span>{visibleOptions.length} shown</span>
            </div>
            {visibleOptions.map((option, index) => (
              <button
                type="button"
                key={option}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? "catalogue-picker-option active" : "catalogue-picker-option"}
                onMouseDown={event => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(option)}
              >
                <span className="catalogue-picker-option-copy"><strong>{option}</strong></span>
                {value.trim().toLocaleLowerCase() === option.trim().toLocaleLowerCase() && <Check size={16}/>}
              </button>
            ))}
            {!visibleOptions.length && <p className="catalogue-picker-empty">No exact catalogue match is available for this entry. You can still type the title and use it.</p>}
            {value.trim() && !exactMatch && (
              <button type="button" className="catalogue-picker-manual" onMouseDown={event => event.preventDefault()} onClick={() => choose(value.trim())}>
                <span className="catalogue-picker-manual-plus">+</span>
                <span><strong>Use “{value.trim()}”</strong><small>Keep this as your manually entered option.</small></span>
              </button>
            )}
          </div>
        )}
      </div>
      <small className="field-help">{helpText}</small>
      {value.trim() && <span className={exactMatch ? "catalogue-picker-status verified" : "catalogue-picker-status manual"}>{exactMatch ? "Selected from the institution catalogue" : "Manual entry · saved to your academic profile"}</span>}
    </div>
  );
}
