import { useMemo, useState } from "react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export default function DateOfBirthField({
  value,
  onChange,
  label = "Date of birth",
  helpText,
  idPrefix = "date-of-birth",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  helpText?: string;
  idPrefix?: string;
}) {
  const initial = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-") : ["", "", ""];
  const [year, setYear] = useState(initial[0]);
  const [month, setMonth] = useState(initial[1]);
  const [day, setDay] = useState(initial[2]);
  const currentYear = new Date().getFullYear();
  const maxDays = useMemo(() => year && month ? daysInMonth(Number(year), Number(month)) : 31, [year, month]);

  function update(next: { year?: string; month?: string; day?: string }) {
    const nextYear = next.year ?? year;
    const nextMonth = next.month ?? month;
    let nextDay = next.day ?? day;
    if (nextYear && nextMonth && Number(nextDay) > daysInMonth(Number(nextYear), Number(nextMonth))) nextDay = "";
    if (next.year !== undefined) setYear(next.year);
    if (next.month !== undefined) setMonth(next.month);
    if (next.day !== undefined || nextDay !== day) setDay(nextDay);
    if (nextYear && nextMonth && nextDay) {
      onChange(nextYear + "-" + nextMonth + "-" + nextDay);
    } else {
      onChange("");
    }
  }

  return <fieldset className="dob-fieldset">
    <legend>{label} <span aria-hidden="true">*</span></legend>
    <div className="dob-select-grid">
      <label htmlFor={idPrefix + "-day"}><span>Day</span><select id={idPrefix + "-day"} value={day} onChange={event => update({ day: event.target.value })} required>
        <option value="">DD</option>{Array.from({ length: maxDays }, (_, index) => String(index + 1).padStart(2, "0")).map(item => <option key={item} value={item}>{item}</option>)}
      </select></label>
      <label htmlFor={idPrefix + "-month"}><span>Month</span><select id={idPrefix + "-month"} value={month} onChange={event => update({ month: event.target.value })} required>
        <option value="">Month</option>{MONTHS.map((item, index) => <option key={item} value={String(index + 1).padStart(2, "0")}>{item}</option>)}
      </select></label>
      <label htmlFor={idPrefix + "-year"}><span>Year</span><select id={idPrefix + "-year"} value={year} onChange={event => update({ year: event.target.value })} required>
        <option value="">YYYY</option>{Array.from({ length: currentYear - 1899 }, (_, index) => String(currentYear - index)).map(item => <option key={item} value={item}>{item}</option>)}
      </select></label>
    </div>
    {helpText && <small className="dob-help">{helpText}</small>}
  </fieldset>;
}
