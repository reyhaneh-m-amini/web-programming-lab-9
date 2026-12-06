// One transform shared by every schema: expose `id`, hide `_id`, `__v` and the password hash.
export function toJSONTransform(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  return ret;
}

export const jsonOptions = { transform: toJSONTransform };
