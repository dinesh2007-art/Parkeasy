const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const assert = require('assert');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const app = require('./server');
const User = require('./models/User');
const ParkingSpot = require('./models/ParkingSpot');
const Booking = require('./models/Booking');
const Review = require('./models/Review');
const Report = require('./models/Report');

const request = async (baseUrl, endpoint, { method = 'GET', token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  return { status: res.status, data };
};

const runE2E = async () => {
  const results = [];
  const createdIds = {
    users: [],
    spots: [],
    bookings: [],
    reviews: [],
    reports: [],
  };

  let server;
  const runCheck = async (name, fn) => {
    try {
      await fn();
      results.push({ name, passed: true });
    } catch (error) {
      results.push({ name, passed: false, error: error.message });
      throw error;
    }
  };

  try {
    await connectDB();

    await new Promise((resolve) => {
      server = app.listen(0, resolve);
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;

    const suffix = Date.now();
    const driverCreds = {
      name: 'E2E Test Driver',
      email: `e2e.driver.${suffix}@parkeasy.test`,
      phone: `+9199${String(suffix).slice(-8)}`,
      password: 'TestPassword@123',
      role: 'driver',
    };
    const ownerCreds = {
      name: 'E2E Test Owner',
      email: `e2e.owner.${suffix}@parkeasy.test`,
      phone: `+9188${String(suffix).slice(-8)}`,
      password: 'TestPassword@123',
      role: 'owner',
    };

    let driverToken;
    let driverId;
    let ownerToken;
    let ownerId;
    let adminToken;
    let spotId;
    let bookingId;
    let qrCodeToken;
    let reportId;

    const reqStart = new Date(Date.now() + 60 * 60 * 1000);
    const reqEnd = new Date(reqStart.getTime() + 2 * 60 * 60 * 1000);

    await runCheck('1. Register/Login Driver, Owner, and Admin', async () => {
      const drvReg = await request(baseUrl, '/auth/register', {
        method: 'POST',
        body: driverCreds,
      });
      assert.strictEqual(drvReg.status, 201, `Driver register failed: ${JSON.stringify(drvReg.data)}`);
      driverId = drvReg.data.user._id;
      createdIds.users.push(driverId);

      const drvLogin = await request(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: driverCreds.email, password: driverCreds.password },
      });
      assert.strictEqual(drvLogin.status, 200);
      driverToken = drvLogin.data.token;

      const meRes = await request(baseUrl, '/auth/me', { token: driverToken });
      assert.strictEqual(meRes.status, 200);
      assert.strictEqual(meRes.data.user.email, driverCreds.email);

      const ownReg = await request(baseUrl, '/auth/register', {
        method: 'POST',
        body: ownerCreds,
      });
      assert.strictEqual(ownReg.status, 201, `Owner register failed: ${JSON.stringify(ownReg.data)}`);
      ownerId = ownReg.data.user._id;
      ownerToken = ownReg.data.token;
      createdIds.users.push(ownerId);

      const admLogin = await request(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: 'admin@parkeasy.com', password: 'Admin@123' },
      });
      assert.strictEqual(admLogin.status, 200, 'Seeded admin login failed (run npm run seed first)');
      adminToken = admLogin.data.token;
    });

    await runCheck('2. Owner creates a parking spot', async () => {
      const res = await request(baseUrl, '/spots', {
        method: 'POST',
        token: ownerToken,
        body: {
          title: `E2E Spot ${suffix}`,
          description: 'Automated integration test spot',
          address: 'Test Lane, HITEC City, Hyderabad',
          location: { type: 'Point', coordinates: [78.391, 17.45] },
          vehicleTypes: ['hatchback', 'sedan'],
          hourlyRate: 50,
          totalSlots: 1,
          operatingHours: { open: '00:00', close: '23:59' },
        },
      });
      assert.strictEqual(res.status, 201, `Create spot failed: ${JSON.stringify(res.data)}`);
      spotId = res.data.spot._id;
      createdIds.spots.push(spotId);
    });

    await runCheck('3. Driver searches nearby ($geoNear) and books a slot', async () => {
      const query = new URLSearchParams({
        lat: '17.45',
        lng: '78.391',
        radiusKm: '2',
        start: reqStart.toISOString(),
        end: reqEnd.toISOString(),
        vehicleType: 'sedan',
      });
      const nearby = await request(baseUrl, `/spots/nearby?${query.toString()}`);
      assert.strictEqual(nearby.status, 200);
      const found = nearby.data.spots.find((s) => s._id === spotId);
      assert(found, 'Created spot not returned by $geoNear search');
      assert.strictEqual(found.availableSlots, 1);

      const bookRes = await request(baseUrl, '/bookings', {
        method: 'POST',
        token: driverToken,
        body: {
          spotId,
          vehicleNumber: 'TS09EF1234',
          startTime: reqStart.toISOString(),
          endTime: reqEnd.toISOString(),
        },
      });
      assert.strictEqual(bookRes.status, 201, `Booking failed: ${JSON.stringify(bookRes.data)}`);
      bookingId = bookRes.data.booking._id;
      qrCodeToken = bookRes.data.booking.qrCodeToken;
      createdIds.bookings.push(bookingId);
      assert.strictEqual(bookRes.data.booking.totalAmount, 100);
      assert(qrCodeToken && qrCodeToken.length === 16, 'Invalid qrCodeToken generated');
    });

    await runCheck('4. Double-booking prevention beyond totalSlots', async () => {
      const conflictRes = await request(baseUrl, '/bookings', {
        method: 'POST',
        token: driverToken,
        body: {
          spotId,
          vehicleNumber: 'TS09EF5678',
          startTime: reqStart.toISOString(),
          endTime: reqEnd.toISOString(),
        },
      });
      assert(
        conflictRes.status === 409 || conflictRes.status === 400,
        `Expected 409/400 on double-booking, got ${conflictRes.status}`
      );
    });

    await runCheck('5. Owner verifies QR check-in and check-out', async () => {
      const checkin = await request(baseUrl, '/bookings/verify-qr', {
        method: 'POST',
        token: ownerToken,
        body: { qrCodeToken, action: 'checkin' },
      });
      assert.strictEqual(checkin.status, 200, `QR checkin failed: ${JSON.stringify(checkin.data)}`);
      assert.strictEqual(checkin.data.booking.status, 'checked_in');
      assert(checkin.data.booking.entryLog?.checkedInAt, 'checkedInAt missing');

      const checkout = await request(baseUrl, '/bookings/verify-qr', {
        method: 'POST',
        token: ownerToken,
        body: { qrCodeToken, action: 'checkout' },
      });
      assert.strictEqual(checkout.status, 200, `QR checkout failed: ${JSON.stringify(checkout.data)}`);
      assert.strictEqual(checkout.data.booking.status, 'completed');
      assert(checkout.data.booking.entryLog?.checkedOutAt, 'checkedOutAt missing');
    });

    await runCheck('6. Driver submits review and spot/owner ratings update', async () => {
      const revRes = await request(baseUrl, '/reviews', {
        method: 'POST',
        token: driverToken,
        body: {
          bookingId,
          rating: 4,
          comment: 'Clean space and smooth QR check-in.',
        },
      });
      assert.strictEqual(revRes.status, 201, `Review failed: ${JSON.stringify(revRes.data)}`);
      createdIds.reviews.push(revRes.data.review._id);

      const spotRes = await request(baseUrl, `/spots/${spotId}`);
      assert.strictEqual(spotRes.status, 200);
      assert.strictEqual(spotRes.data.spot.averageRating, 4);
      assert.strictEqual(spotRes.data.spot.reviewCount, 1);
      assert.strictEqual(spotRes.data.spot.ownerId.trustScore, 4);
      assert.strictEqual(spotRes.data.reviews.length, 1);
    });

    await runCheck('7. Admin stats, user/spot verification, and report resolution', async () => {
      const statsRes = await request(baseUrl, '/admin/stats', { token: adminToken });
      assert.strictEqual(statsRes.status, 200);
      assert(typeof statsRes.data.stats.totalUsers === 'number');
      assert(typeof statsRes.data.stats.totalSpots === 'number');

      const verifyUserRes = await request(baseUrl, `/admin/users/${driverId}/verify`, {
        method: 'PATCH',
        token: adminToken,
        body: { isVerified: true },
      });
      assert.strictEqual(verifyUserRes.status, 200);
      assert.strictEqual(verifyUserRes.data.user.isVerified, true);

      const verifySpotRes = await request(baseUrl, `/admin/spots/${spotId}/verify`, {
        method: 'PATCH',
        token: adminToken,
        body: { isVerified: true },
      });
      assert.strictEqual(verifySpotRes.status, 200);
      assert.strictEqual(verifySpotRes.data.spot.isVerified, true);

      const reportRes = await request(baseUrl, '/reviews/reports', {
        method: 'POST',
        token: driverToken,
        body: {
          bookingId,
          spotId,
          reason: 'Access Issue',
          description: 'E2E test report',
        },
      });
      assert.strictEqual(reportRes.status, 201);
      reportId = reportRes.data.report._id;
      createdIds.reports.push(reportId);

      const resolveRes = await request(baseUrl, `/admin/reports/${reportId}`, {
        method: 'PATCH',
        token: adminToken,
        body: { status: 'resolved', adminNotes: 'Resolved during E2E test' },
      });
      assert.strictEqual(resolveRes.status, 200);
      assert.strictEqual(resolveRes.data.report.status, 'resolved');
    });

    await runCheck('8. Overstay auto-flag on expired checked_in booking', async () => {
      const pastStart = new Date(Date.now() - 3 * 60 * 60 * 1000);
      const pastEnd = new Date(Date.now() - 60 * 60 * 1000);
      const overstayBooking = await Booking.create({
        spotId,
        driverId,
        ownerId,
        vehicleNumber: 'TS09OVER1',
        startTime: pastStart,
        endTime: pastEnd,
        totalAmount: 100,
        status: 'checked_in',
        qrCodeToken: `E2EOVER${String(suffix).slice(-9)}`,
        entryLog: { checkedInAt: pastStart },
      });
      createdIds.bookings.push(overstayBooking._id);

      const driverBookings = await request(baseUrl, '/bookings/driver', { token: driverToken });
      assert.strictEqual(driverBookings.status, 200);
      const flagged = driverBookings.data.bookings.find(
        (b) => b._id === overstayBooking._id.toString()
      );
      assert(flagged, 'Overstay booking missing from driver list');
      assert.strictEqual(flagged.status, 'overstay');
    });
  } catch (err) {
    console.error('\nE2E aborted on failure:', err.message);
    process.exitCode = 1;
  } finally {
    // Clean up all synthetic test records
    if (createdIds.reviews.length) {
      await Review.deleteMany({ _id: { $in: createdIds.reviews } });
    }
    if (createdIds.reports.length) {
      await Report.deleteMany({ _id: { $in: createdIds.reports } });
    }
    if (createdIds.bookings.length) {
      await Booking.deleteMany({ _id: { $in: createdIds.bookings } });
    }
    if (createdIds.spots.length) {
      await ParkingSpot.deleteMany({ _id: { $in: createdIds.spots } });
    }
    if (createdIds.users.length) {
      await User.deleteMany({ _id: { $in: createdIds.users } });
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();

    console.log('\n=== ParkEasy E2E Verification Report ===');
    results.forEach((r) => {
      console.log(`${r.passed ? '[PASS]' : '[FAIL]'} ${r.name}${r.error ? ` -> ${r.error}` : ''}`);
    });
    const passedCount = results.filter((r) => r.passed).length;
    console.log(`Summary: ${passedCount}/${results.length} checks passed (test records cleaned up).`);
  }
};

runE2E();

