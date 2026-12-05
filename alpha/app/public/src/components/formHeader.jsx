
export default function FormHeader({ registration }) {
  const title = registration ? "Create account" : "Sign in";

  return <h1 id="form-title">{title}</h1>;
}
