import { useState } from "react";
import { createRoot } from "react-dom/client";

const TRANSACTION_ID_SLOT = "__EXPRESS_FROM_TRANSACTION_ID_STRING_V1";
const CONTRACT_SLOT = "__EXPRESS_FORM_CONTRACT_B64URL_V1__";
const CONTRACT_TYPE_SLOT = "__EXPRESS_FORM_CONTRACT_TYPE_B64URL_V1__";
const SCHEMA_SLOT = "__EXPRESS_FORM_SCHEMA_B64URL_V1__";
const SUBMIT_URL = "/waltz/submit";

// These values are replaced by the server before the form script is served.
const FIELD = {
  username: { label: "Username", autocomplete: "username" },
  email: { label: "Email address", type: "email", autocomplete: "email" },
  fullname: { label: "Full name", autocomplete: "name" },
  age: { label: "Age", type: "number", inputMode: "numeric", min: 0 },
  address: { label: "Address", autocomplete: "street-address" },
  password: {
    label: "Password",
    type: "password",
    autocomplete: "current-password",
  },
};

function injectedJson(slot, name) {
  if (!slot || /^__EXPRESS_FORM_[A-Z_]+_B64URL_V1__$/.test(slot)) {
    throw new Error(`The server did not inject ${name}.`);
  }
  if (!/^[A-Za-z0-9_-]+$/.test(slot)) {
    throw new Error(`Invalid ${name} encoding.`);
  }
  try {
    const padded =
      slot.replace(/-/g, "+").replace(/_/g, "/") +
      "===".slice((slot.length + 3) % 4);
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error(`The injected ${name} is not valid JSON.`);
  }
}

function object(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

function properties(value) {
  const source = object(value);
  return object(source.properties || source.fields || source);
}

function setting(name, ...sources) {
  for (const source of sources) {
    const value = properties(source)[name];
    if (value !== undefined) return value;
  }
}

function enabled(value) {
  return value !== undefined && value !== false && value?.enabled !== false;
}

function formType(contract, type) {
  const candidate = String(
    type ||
      contract?.type ||
      contract?.contractType ||
      contract?.kind ||
      contract?.name ||
      "",
  ).toLowerCase();
  if (candidate.includes("registration") || candidate.includes("register")) {
    return "registration";
  }
  if (candidate.includes("auth") || candidate.includes("login")) return "auth";
  throw new Error("The injected contract type must be Auth or Registration.");
}

function descriptor(name, config, path) {
  const metadata = object(config);
  const defaults = FIELD[name];
  return {
    name,
    path,
    label: metadata.label || defaults.label,
    type: metadata.type || defaults.type || "text",
    autocomplete: metadata.autocomplete || defaults.autocomplete || "off",
    inputMode: metadata.inputMode || defaults.inputMode,
    required: metadata.required !== false,
    placeholder: metadata.placeholder || "",
    min: metadata.min ?? defaults.min,
    max: metadata.max,
    minLength: metadata.minLength,
    maxLength: metadata.maxLength,
    pattern: metadata.pattern,
  };
}

function fieldsFor(type, contract, schema) {
  const fromContract = properties(contract);
  const fromSchema = properties(schema);

  if (type === "auth") {
    const contractIdentifier = properties(fromContract.identifier);
    const schemaIdentifier = properties(fromSchema.identifier);
    const fields = ["email", "username"]
      .map((name) => [
        name,
        setting(name, schemaIdentifier, contractIdentifier),
      ])
      .filter(([, value]) => enabled(value))
      .map(([name, value]) => descriptor(name, value, ["identifier", name]));
    const password = setting("password", fromSchema, fromContract);
    if (enabled(password)) {
      fields.push(descriptor("password", password, ["password"]));
    }
    return fields;
  }

  return ["username", "email", "fullname", "age", "address", "password"]
    .map((name) => [name, setting(name, fromSchema, fromContract)])
    .filter(([, value]) => enabled(value))
    .map(([name, value]) => descriptor(name, value, [name]));
}

function initialise() {
  const contract = injectedJson(CONTRACT_SLOT, "contract");
  const type = formType(
    contract,
    injectedJson(CONTRACT_TYPE_SLOT, "contract type"),
  );
  const fields = fieldsFor(
    type,
    contract,
    injectedJson(SCHEMA_SLOT, "schema"),
  );
  if (!fields.length) {
    throw new Error("The injected schema has no enabled fields.");
  }
  return { type, fields };
}

async function responseJson(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function AccountForm() {
  const [configuration] = useState(() => {
    try {
      return { value: initialise(), error: "" };
    } catch (cause) {
      return {
        value: null,
        error:
          cause instanceof Error
            ? cause.message
            : "Unable to prepare the form.",
      };
    }
  });
  const [error, setError] = useState(configuration.error);
  const [attempts, setAttempts] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authenticationLocked, setAuthenticationLocked] = useState(false);

  function clearMessages() {
    setError("");
    setAttempts("");
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearMessages();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    setSubmitting(true);
    try {
      const body = {};
      const values = new FormData(form);
      for (const field of configuration.value.fields) {
        let cursor = body;
        for (const key of field.path.slice(0, -1)) {
          cursor[key] ||= {};
        }
        cursor[field.path.at(-1)] = values.get(field.name);
      }

      const response = await fetch(SUBMIT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ tkey: TRANSACTION_ID_SLOT, body }),
      });
      const result = await responseJson(response);

      if (
        response.status === 401 &&
        Number.isInteger(result?.attemptsRemaining)
      ) {
        setError(result.message || "Invalid credentials.");
        if (result.attemptsRemaining <= 0) {
          setAuthenticationLocked(true);
          setAttempts("No attempts remaining. This sign-in form is locked.");
        } else {
          setAttempts(
            result.attemptsRemaining === 1
              ? "1 attempt remaining."
              : `${result.attemptsRemaining} attempts remaining.`,
          );
          const password = form.querySelector('input[name="password"]');
          if (password) {
            password.value = "";
            password.focus();
          }
        }
        return;
      }

      if (response.status === 429) {
        setAuthenticationLocked(true);
        setError(
          result?.message ||
            "The authentication attempt limit has been reached.",
        );
        setAttempts("No attempts remaining. This sign-in form is locked.");
        return;
      }

      if (!response.ok) {
        throw new Error(
          result?.message || `Submission failed (${response.status}).`,
        );
      }
      setSuccess(result?.message || "Submitted successfully.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to submit the form.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!configuration.value) {
    return (
      <>
        <h1 id="form-title">Account</h1>
        <p id="form-error" role="alert">
          {configuration.error}
        </p>
      </>
    );
  }

  const { type, fields } = configuration.value;
  const registration = type === "registration";
  const actionText = registration ? "Create account" : "Sign in";

  return (
    <>
      <h1 id="form-title">{actionText}</h1>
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
      <form id="account-form" onSubmit={handleSubmit}>
        <div id="form-fields">
          {fields.map((field) => (
            <div className="form-field" key={field.name}>
              <label htmlFor={`field-${field.name}`}>{field.label}</label>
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
                disabled={authenticationLocked}
              />
            </div>
          ))}
        </div>
        <button
          id="form-submit"
          type="submit"
          disabled={submitting || authenticationLocked}
        >
          {submitting ? "Submitting..." : actionText}
        </button>
      </form>
    </>
  );
}

createRoot(document.getElementById("root")).render(<AccountForm />);
