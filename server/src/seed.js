const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const ParkingSpot = require('./models/ParkingSpot');

const SEED_USERS = [
  {
    name: 'ParkEasy Admin',
    email: 'admin@parkeasy.com',
    phone: '+919000000001',
    password: 'Admin@123',
    role: 'admin',
    isVerified: true,
  },
  {
    name: 'Karthik Reddy',
    email: 'owner@parkeasy.com',
    phone: '+919000000002',
    password: 'Owner@123',
    role: 'owner',
    isVerified: true,
  },
  {
    name: 'Ananya Sharma',
    email: 'driver@parkeasy.com',
    phone: '+919000000003',
    password: 'Driver@123',
    role: 'driver',
    isVerified: true,
  },
];

const buildSeedSpots = (ownerId) => [
  {
    ownerId,
    title: 'Cyber Towers Covered Parking',
    description: 'CCTV-monitored shaded driveway 200m from Cyber Towers signal with EV plug access.',
    address: 'Plot 14, Madhapur Main Road, HITEC City, Hyderabad 500081',
    location: {
      type: 'Point',
      coordinates: [78.3772, 17.4435],
    },
    photos: [],
    vehicleTypes: ['2-wheeler', 'hatchback', 'sedan', 'suv', 'ev'],
    hourlyRate: 50,
    totalSlots: 4,
    operatingHours: { open: '06:00', close: '23:00' },
    isVerified: true,
    isActive: true,
  },
  {
    ownerId,
    title: 'Gachibowli Financial District Bay',
    description: 'Gated residential stilt parking near ISB Road and corporate campuses.',
    address: 'Lane 3, ISB Road, Financial District, Gachibowli, Hyderabad 500032',
    location: {
      type: 'Point',
      coordinates: [78.3489, 17.4401],
    },
    photos: [],
    vehicleTypes: ['hatchback', 'sedan', 'suv', 'ev'],
    hourlyRate: 40,
    totalSlots: 3,
    operatingHours: { open: '07:00', close: '22:00' },
    isVerified: true,
    isActive: true,
  },
  {
    ownerId,
    title: 'Banjara Hills Road No. 12 Driveway',
    description: 'Quiet private courtyard parking with easy exit toward Jubilee Hills.',
    address: 'Road No. 12, Banjara Hills, Hyderabad 500034',
    location: {
      type: 'Point',
      coordinates: [78.4347, 17.4156],
    },
    photos: [],
    vehicleTypes: ['2-wheeler', 'hatchback', 'sedan'],
    hourlyRate: 60,
    totalSlots: 2,
    operatingHours: { open: '08:00', close: '22:00' },
    isVerified: true,
    isActive: true,
  },
];

const upsertUser = async ({ name, email, phone, password, role, isVerified }) => {
  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = role;
    existing.isVerified = isVerified;
    await existing.save();
    return { user: existing, created: false };
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await User.create({
    name,
    email,
    phone,
    passwordHash,
    role,
    isVerified,
  });
  return { user, created: true };
};

const upsertSpot = async (spotData) => {
  const existing = await ParkingSpot.findOne({
    ownerId: spotData.ownerId,
    title: spotData.title,
  });
  if (existing) {
    existing.isVerified = true;
    existing.isActive = true;
    await existing.save();
    return { spot: existing, created: false };
  }

  const spot = await ParkingSpot.create(spotData);
  return { spot, created: true };
};

const seedDatabase = async () => {
  try {
    await connectDB();

    const userResults = {};
    for (const userData of SEED_USERS) {
      const result = await upsertUser(userData);
      userResults[userData.role] = result.user;
      console.log(
        `${result.created ? 'Created' : 'Verified existing'} ${userData.role}: ${userData.email}`
      );
    }

    const owner = userResults.owner;
    const spots = buildSeedSpots(owner._id);
    for (const spotData of spots) {
      const result = await upsertSpot(spotData);
      console.log(
        `${result.created ? 'Created' : 'Verified existing'} spot: ${spotData.title}`
      );
    }

    console.log('Seed completed successfully.');
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedDatabase();

