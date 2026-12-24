/** Campo de formulario de la landing (login y solicitud de demo). */
export function Field({
  id, label, icon: Icon, value, onChange, invalid, trailing, hint, ...input
}: {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  trailing?: React.ReactNode;
  hint?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "id">) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-[#0A1F3D]">
        {label}
        {hint && <span className="text-[11px] font-normal text-[#8393A5]">{hint}</span>}
      </span>
      <span
        className={`group flex h-12 items-center gap-2.5 rounded-xl border bg-white px-3.5 transition-all focus-within:border-[#0066D6] focus-within:shadow-[0_0_0_4px_rgb(0_102_214/0.12)] ${invalid ? "border-[#f0583a]" : "border-[#DDE5ED]"}`}
      >
        {Icon && <Icon className="size-4 shrink-0 text-[#8393A5] transition-colors group-focus-within:text-[#0066D6]" />}
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#0A1F3D] outline-none placeholder:text-[#9AA9B9]"
          {...input}
        />
        {trailing}
      </span>
    </label>
  );
}
