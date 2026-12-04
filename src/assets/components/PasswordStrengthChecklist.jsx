import React from "react";

const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (v) => v.length >= 8 },
  { label: "One uppercase letter (A-Z)", test: (v) => /[A-Z]/.test(v) },
  { label: "One lowercase letter (a-z)", test: (v) => /[a-z]/.test(v) },
  { label: "One number (0-9)", test: (v) => /[0-9]/.test(v) },
  { label: "One special character (!@#$...)", test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export const PasswordStrengthChecklist = ({ password = "" }) => {
  const value = typeof password === "string" ? password : "";
  const passedCount = PASSWORD_RULES.filter((rule) => rule.test(value)).length;

  return (
    <div className="mt-2 rounded-md border border-zinc-200 bg-zinc-50/80 p-2.5 space-y-2">
      <div className="flex items-center justify-between text-[11px] font-medium text-zinc-600">
        <span>Password strength</span>
        <span className={passedCount === PASSWORD_RULES.length ? "text-emerald-700 font-semibold" : "text-zinc-500"}>
          {passedCount}/{PASSWORD_RULES.length}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {PASSWORD_RULES.map((_, idx) => (
          <div
            key={idx}
            className={`h-1 rounded-full transition-colors ${
              idx < passedCount ? "bg-emerald-600" : "bg-zinc-200"
            }`}
          />
        ))}
      </div>
      <ul className="space-y-1">
        {PASSWORD_RULES.map((rule) => {
          const met = rule.test(value);
          return (
            <li
              key={rule.label}
              className={`flex items-center gap-1.5 text-[11px] transition-colors ${
                met ? "text-emerald-700 font-medium" : "text-zinc-500"
              }`}
            >
              <span
                className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[9px] ${
                  met ? "bg-emerald-600 text-white" : "bg-zinc-200 text-zinc-500"
                }`}
                aria-hidden="true"
              >
                {met ? "✓" : "•"}
              </span>
              <span>{rule.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default PasswordStrengthChecklist;
