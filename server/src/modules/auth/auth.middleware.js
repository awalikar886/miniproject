import jwt from 'jsonwebtoken';
import User from '../../models/user.model.js';

const JWT_SECRET = process.env.JWT_SECRET || 'local-business-ledger-dev-secret-key-3.8';

/**
 * Interface I1: Authenticate JWT and attach verified ctx: { userId, businessId, role, email, name }
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHENTICATED',
        error: 'Authorization token missing or malformed.',
      });
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (jwtErr) {
      if (jwtErr.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          code: 'TOKEN_EXPIRED',
          error: 'Session token has expired. Please log in again.',
        });
      }
      return res.status(401).json({
        success: false,
        code: 'UNAUTHENTICATED',
        error: 'Invalid authentication token.',
      });
    }

    const user = await User.findById(decoded.userId).lean();
    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'USER_NOT_FOUND',
        error: 'Account no longer exists.',
      });
    }

    if (user.status === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: 'This account has been suspended by an administrator.',
      });
    }

    // Attach verified context (E1 -> E2 & E3)
    req.ctx = {
      userId: user._id.toString(),
      businessId: user.businessId ? user.businessId.toString() : null,
      role: user.role,
      email: user.email,
      name: user.name,
    };

    next();
  } catch (err) {
    return res.status(500).json({
      success: false,
      code: 'AUTH_INTERNAL_ERROR',
      error: err.message,
    });
  }
}

/**
 * Require specific roles (OWNER, STAFF, ADMIN)
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.ctx || !req.ctx.role) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHENTICATED',
        error: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.ctx.role)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        error: `Your role (${req.ctx.role}) is not authorized to perform this action. Required: ${allowedRoles.join(' or ')}.`,
      });
    }

    next();
  };
}

/**
 * Require a verified business association
 */
export function requireBusiness(req, res, next) {
  if (!req.ctx || !req.ctx.businessId) {
    return res.status(403).json({
      success: false,
      code: 'NO_BUSINESS_ATTACHED',
      error: 'User is not linked to any active business entity.',
    });
  }
  next();
}
