
import { useState } from "react";
import { initialise, TRANSACTION_ID_SLOT, SUBMIT_URL } from "../utils/formConfig"

import FormHeader from "./formHeader";
import FormMessages from "./formMessage";
import FormFields from "./formFields";
import SubmitButton from "./submitButton";

export default function AccountForm() {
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

  async function responseJson(response) {
    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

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
          cursor = cursor[key];
        }
        cursor[field.path.at(-1)] = values.get(field.name);
      }
      console.table(
      configuration.value.fields.map(field => ({
        name: field.name,
        path: JSON.stringify(field.path),
      }))
      );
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

      if (response.status === 200) {
        clearMessages();
        setSubmitting(false)
        setAuthenticationLocked(true);
        setSuccess("Authenticated! Redirecting you to origin")
        console.log("Authenticated! Redirecting to: ", result.redirectURL)
        window.open(result.redirectURL, "_blank")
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

  return (
    <>
      <FormHeader registration={registration} />

      <FormMessages
        error={error}
        attempts={attempts}
        success={success}
      />

      <form id="account-form" onSubmit={handleSubmit}>
        <FormFields
          fields={fields}
          disabled={authenticationLocked}
        />

        <SubmitButton
          submitting={submitting}
          disabled={authenticationLocked}
          registration={registration}
        />
      </form>
    </>
  );
}
