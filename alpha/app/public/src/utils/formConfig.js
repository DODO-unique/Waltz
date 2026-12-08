export const TRANSACTION_ID_SLOT = "__EXPRESS_FROM_TRANSACTION_ID_STRING_V1";
const CONTRACT_SLOT = "__EXPRESS_FORM_CONTRACT_B64URL_V1__";
const CONTRACT_TYPE_SLOT = "__EXPRESS_FORM_CONTRACT_TYPE_B64URL_V1__";
const SCHEMA_SLOT = "__EXPRESS_FORM_SCHEMA_B64URL_V1__";
export const SUBMIT_URL = "/waltz/submit";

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

export function initialise() {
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
