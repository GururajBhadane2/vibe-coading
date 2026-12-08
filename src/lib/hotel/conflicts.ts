export interface BookingWindow {
  id?: string;
  room_id: string;
  check_in_date: string;
  check_out_date: string;
  status: string;
}

/**
 * Pure overlap check matching PostgreSQL `create_booking_atomic`.
 * Two intervals [A_in, A_out) and [B_in, B_out) conflict iff A_in < B_out AND A_out > B_in.
 */
export function hasBookingConflict(
  existingBookings: BookingWindow[],
  candidate: { roomId: string; checkInDate: string; checkOutDate: string }
): boolean {
  if (candidate.checkOutDate <= candidate.checkInDate) {
    return true;
  }
  return existingBookings.some(
    (b) =>
      b.room_id === candidate.roomId &&
      (b.status === 'reserved' || b.status === 'checked_in') &&
      b.check_in_date < candidate.checkOutDate &&
      b.check_out_date > candidate.checkInDate
  );
}

export function forecastHotelOccupancy(
  roomsCount: number,
  bookings: BookingWindow[],
  now = new Date()
) {
  if (roomsCount <= 0) {
    return {
      currentOccupancyPct: 0,
      next7Days: [] as Array<{ date: string; label: string; projectedPct: number; bookedRooms: number }>,
    };
  }

  const todayIso = now.toISOString().slice(0, 10);
  const occupiedToday = bookings.filter(
    (b) =>
      (b.status === 'checked_in' || b.status === 'reserved') &&
      b.check_in_date <= todayIso &&
      b.check_out_date > todayIso
  ).length;

  const next7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const confirmed = bookings.filter(
      (b) =>
        (b.status === 'reserved' || b.status === 'checked_in') &&
        b.check_in_date <= iso &&
        b.check_out_date > iso
    ).length;

    // Gentle weekend pickup estimate on top of confirmed bookings
    const dow = d.getDay();
    const walkInBoost = dow === 5 || dow === 6 ? Math.min(roomsCount - confirmed, 1) : 0;
    const projectedRooms = Math.min(roomsCount, confirmed + walkInBoost);

    return {
      date: iso,
      label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
      bookedRooms: confirmed,
      projectedPct: Math.round((projectedRooms / roomsCount) * 100),
    };
  });

  return {
    currentOccupancyPct: Math.round((occupiedToday / roomsCount) * 100),
    next7Days,
  };
}
