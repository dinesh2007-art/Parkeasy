const express = require('express');
const {
  getStats,
  getUsers,
  verifyUser,
  getSpots,
  verifySpot,
  getReports,
  updateReport,
} = require('../controllers/admin.controller');
const auth = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

const router = express.Router();

router.use(auth, authorizeRoles('admin'));

router.get('/stats', getStats);
router.get('/users', getUsers);
router.patch('/users/:id/verify', verifyUser);
router.get('/spots', getSpots);
router.patch('/spots/:id/verify', verifySpot);
router.get('/reports', getReports);
router.patch('/reports/:id', updateReport);

module.exports = router;

