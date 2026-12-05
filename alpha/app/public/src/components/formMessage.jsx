
export default function FormMessages({ error, attempts, success }) {
  return (
    <>
      {error && (
        <p id="form-error" role="alert">
          {error}
        </p>
      )}

      {attempts && (
        <p id="form-attempts" role="status" aria-live="polite">
          {attempts}
        </p>
      )}

      {success && (
        <p id="form-success" role="status">
          {success}
        </p>
      )}
    </>
  );
}
