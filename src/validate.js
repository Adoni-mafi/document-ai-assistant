// Check input against a zod schema. Anything wrong becomes a 400 error.
export function validate(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;

  const error = new Error(result.error.issues[0].message);
  error.status = 400;
  throw error;
}

export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
