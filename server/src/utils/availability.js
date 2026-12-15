const ACTIVE_BOOKING_STATUSES = ['confirmed', 'checked_in', 'overstay'];

/**
 * Determine whether any blocked date's UTC calendar day overlaps [reqStart, reqEnd].
 */
const hasBlockedDateOverlap = (blockedDates = [], reqStart, reqEnd) => {
  if (!Array.isArray(blockedDates) || blockedDates.length === 0) return false;
  return blockedDates.some((dateVal) => {
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return false;
    const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const dayEnd = dayStart + 24 * 60 * 60 * 1000;
    return dayStart < reqEnd.getTime() && dayEnd > reqStart.getTime();
  });
};

module.exports = {
  ACTIVE_BOOKING_STATUSES,
  hasBlockedDateOverlap,
};

