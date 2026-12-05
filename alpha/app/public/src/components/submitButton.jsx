
export default function SubmitButton({
  submitting,
  disabled,
  registration,
}) {
  const actionText = registration
    ? "Create account"
    : "Sign in";

  return (
    <button
      id="form-submit"
      type="submit"
      disabled={submitting || disabled}
    >
      {submitting ? "Submitting..." : actionText}
    </button>
  );
}
