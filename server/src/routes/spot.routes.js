const express = require('express');
const {
  getNearbySpots,
  getSpotById,
  createSpot,
  getOwnerSpots,
  updateSpot,
} = require('../controllers/spot.controller');
const auth = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');

const router = express.Router();

router.get('/nearby', getNearbySpots);
router.get('/owner/mine', auth, authorizeRoles('owner'), getOwnerSpots);
router.get('/:id', getSpotById);
router.post('/', auth, authorizeRoles('owner'), createSpot);
router.patch('/:id', auth, authorizeRoles('owner'), updateSpot);

module.exports = router;

