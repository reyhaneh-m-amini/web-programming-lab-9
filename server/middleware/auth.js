import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { isValidId } from "./validateId.js";

// One generic answer for every authentication failure that is the client's fault:
// it must not tell an attacker whether the token was malformed, tampered or expired.
function unauthorized(res) {
  return res
    .status(401)
    .set("WWW-Authenticate", "Bearer")
    .json({ error: "Authentication required." });
}

// Reads "Authorization: Bearer <token>", verifies it, loads the user and sets req.user.
export async function requireAuth(req, res, next) {
  const [scheme, token, ...extra] = (req.get("Authorization") ?? "").split(" ");
  if (scheme !== "Bearer" || !token || extra.length > 0) return unauthorized(res);

  let payload;
  try {
    // The algorithm is pinned: a token claiming "none" or another algorithm is rejected.
    // TokenExpiredError and NotBeforeError are subclasses of JsonWebTokenError.
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return unauthorized(res);
    return next(err);
  }

  if (typeof payload.sub !== "string" || !isValidId(payload.sub)) return unauthorized(res);

  try {
    const user = await User.findById(payload.sub);
    // A valid token of a user that no longer exists is not accepted
    if (!user) return unauthorized(res);
    req.user = user;
  } catch (err) {
    // A database failure is the server's fault: 500 through the error handler, not 401
    return next(err);
  }

  next();
}

// requireRole("admin") returns a middleware; it must run after requireAuth.
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return unauthorized(res);
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "You do not have permission to do this." });
    }
    next();
  };
}
