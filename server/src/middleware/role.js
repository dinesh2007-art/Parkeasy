/**
 * Restrict route access to users whose role is included in the allowed roles.
 */
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access denied: insufficient permissions',
      });
    }
    next();
  };
};

module.exports = { authorizeRoles };

