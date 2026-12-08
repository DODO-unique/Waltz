
export default function FormField({
  field,
  disabled,
}) {
  return (
    <div className="form-field">
      <label htmlFor={`field-${field.name}`}>
        {field.label}
      </label>

      <input
        id={`field-${field.name}`}
        name={field.name}
        type={field.type}
        autoComplete={field.autocomplete}
        inputMode={field.inputMode}
        required={field.required}
        placeholder={field.placeholder}
        min={field.min}
        max={field.max}
        minLength={field.minLength}
        maxLength={field.maxLength}
        pattern={field.pattern}
        disabled={disabled}
      />
    </div>
  );
}
