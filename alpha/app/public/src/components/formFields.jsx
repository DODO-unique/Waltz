
import FormField from "./formField";

export default function FormFields({ fields, disabled }) {
  return (
    <div id="form-fields">
      {fields.map((field) => (
        <FormField
          key={field.name}
          field={field}
          disabled={disabled}
        />
      ))}
    </div>
  );
}
