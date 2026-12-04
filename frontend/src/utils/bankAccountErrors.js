export function isBankNameMismatchError(err) {
  const code = err?.response?.data?.error_code;

  if (code === "bank_name_mismatch") {
    return true;
  }

  const message = String(err?.response?.data?.message || "").toLowerCase();

  return (
    message.includes("does not match your profile name") ||
    message.includes("match your profile name")
  );
}

export function bankAccountErrorMessage(err, fallback = "Failed to add account.") {
  const data = err?.response?.data;
  const errors = data?.errors;

  if (errors) {
    return Object.values(errors).flat()[0] || fallback;
  }

  return data?.message || fallback;
}
