// One transform shared by every schema: expose `id`, hide `_id` and `__v`.
export function toJSONTransform(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}

export const jsonOptions = { transform: toJSONTransform };
