'use client';

import * as React from 'react';
import { Hotel, Plus, LogIn, LogOut, Sparkles, BedDouble } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { Booking, HousekeepingTask, Room } from '@/types/database';
import { formatINR, rupeesToPaise } from '@/lib/money';
import { formatDateIN, toISODate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

export function HotelClient({
  initialRooms,
  initialBookings,
  initialHousekeeping,
  customers,
  initialForecast,
}: {
  initialRooms: Room[];
  initialBookings: Booking[];
  initialHousekeeping: HousekeepingTask[];
  customers: Array<{ id: string; name: string; phone: string }>;
  initialForecast: {
    currentOccupancyPct: number;
    next7Days: Array<{ date: string; label: string; projectedPct: number; bookedRooms: number }>;
  };
}) {
  const { toast } = useToast();
  const [rooms, setRooms] = React.useState(initialRooms);
  const [bookings, setBookings] = React.useState(initialBookings);
  const [housekeeping, setHousekeeping] = React.useState(initialHousekeeping);
  const [forecast, setForecast] = React.useState(initialForecast);

  const [roomModal, setRoomModal] = React.useState(false);
  const [bookingModal, setBookingModal] = React.useState(false);

  // Room form
  const [roomNumber, setRoomNumber] = React.useState('');
  const [roomType, setRoomType] = React.useState('Deluxe');
  const [rateRupees, setRateRupees] = React.useState('2500');
  const [maxGuests, setMaxGuests] = React.useState('2');

  // Booking form
  const [roomId, setRoomId] = React.useState(initialRooms[0]?.id ?? '');
  const [customerId, setCustomerId] = React.useState('');
  const [guestName, setGuestName] = React.useState('');
  const [guestPhone, setGuestPhone] = React.useState('');
  const [checkIn, setCheckIn] = React.useState(toISODate());
  const [checkOut, setCheckOut] = React.useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toISODate(d);
  });
  const [saving, setSaving] = React.useState(false);

  async function reload() {
    const res = await fetch('/api/hotel');
    const json = await res.json();
    if (json.ok) {
      setRooms(json.data.rooms);
      setBookings(json.data.bookings);
      setHousekeeping(json.data.housekeeping);
      setForecast(json.data.forecast);
    }
  }

  async function postHotel(payload: Record<string, unknown>, successMsg: string) {
    setSaving(true);
    try {
      const res = await fetch('/api/hotel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({ title: 'Hotel action failed', description: json.error, type: 'error' });
        return false;
      }
      toast({ title: successMsg, type: 'success' });
      await reload();
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    const ok = await postHotel(
      {
        action: 'create_room',
        data: {
          roomNumber,
          roomType,
          floor: '1',
          ratePerNightPaise: rupeesToPaise(rateRupees || '0'),
          maxGuests: Number(maxGuests || 2),
          amenities: '',
        },
      },
      `Room ${roomNumber} added`
    );
    if (ok) {
      setRoomModal(false);
      setRoomNumber('');
    }
  }

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    const ok = await postHotel(
      {
        action: 'create_booking',
        data: {
          roomId,
          customerId: customerId || null,
          guestName,
          guestPhone,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          guestsCount: 2,
          notes: '',
        },
      },
      'Reservation confirmed'
    );
    if (ok) {
      setBookingModal(false);
      setGuestName('');
      setGuestPhone('');
    }
  }

  const occupiedCount = rooms.filter((r) => r.status === 'occupied').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Hotel Operations</h1>
            <Badge variant="emerald">Shared Billing</Badge>
          </div>
          <p className="text-sm text-slate-500">
            Rooms, conflict-free reservations, check-in/out billing, housekeeping, and AI occupancy forecast.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setRoomModal(true)}>
            <Plus className="h-4 w-4" /> Add Room
          </Button>
          <Button onClick={() => setBookingModal(true)} disabled={rooms.length === 0}>
            <Plus className="h-4 w-4" /> New Booking
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Total Rooms</p>
            <p className="text-2xl font-bold mt-1 tabular-nums">{rooms.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Occupied Now</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
              {occupiedCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Occupancy Rate</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {forecast.currentOccupancyPct}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Housekeeping Tasks</p>
            <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
              {housekeeping.filter((h) => h.status !== 'completed' && h.status !== 'inspected').length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Rooms Grid + AI Occupancy Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-emerald-600" />
              Room Status Board
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {rooms.length === 0 ? (
              <p className="col-span-full text-xs text-slate-500 py-6 text-center">
                No rooms configured yet. Click &quot;Add Room&quot; to begin.
              </p>
            ) : (
              rooms.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">#{r.room_number}</span>
                    <Badge
                      variant={
                        r.status === 'available'
                          ? 'emerald'
                          : r.status === 'occupied'
                          ? 'sky'
                          : r.status === 'cleaning'
                          ? 'amber'
                          : 'rose'
                      }
                    >
                      {r.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {r.room_type} · {formatINR(r.rate_per_night_paise)}/nt
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              AI 7-Day Occupancy Forecast (Estimate)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={forecast.next7Days}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip formatter={(v) => `${v}% occupancy`} />
                <Bar dataKey="projectedPct" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bookings & Housekeeping */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Hotel className="h-4 w-4 text-sky-600" />
              Reservations & Stays
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3">Guest</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Stay Total</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3 font-semibold">{b.guest_name}</td>
                    <td className="px-4 py-3">#{b.room?.room_number ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateIN(b.check_in_date)} → {formatDateIN(b.check_out_date)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          b.status === 'checked_in'
                            ? 'emerald'
                            : b.status === 'reserved'
                            ? 'sky'
                            : b.status === 'checked_out'
                            ? 'default'
                            : 'rose'
                        }
                      >
                        {b.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatINR(b.total_paise)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {b.status === 'reserved' && (
                        <Button
                          size="sm"
                          onClick={() =>
                            postHotel({ action: 'check_in', bookingId: b.id }, 'Guest checked in')
                          }
                        >
                          <LogIn className="h-3.5 w-3.5" /> Check In
                        </Button>
                      )}
                      {b.status === 'checked_in' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            postHotel(
                              {
                                action: 'check_out',
                                bookingId: b.id,
                                paidPaise: Math.round(b.total_paise * 1.12),
                                paymentMethod: 'upi',
                              },
                              'Checked out & GST invoice generated'
                            )
                          }
                        >
                          <LogOut className="h-3.5 w-3.5" /> Check Out & Bill
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Housekeeping Queue</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {housekeeping.length === 0 ? (
              <p className="text-xs text-slate-500">No active housekeeping tasks.</p>
            ) : (
              housekeeping.slice(0, 8).map((h) => (
                <div
                  key={h.id}
                  className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Room #{h.room?.room_number ?? '—'}
                    </p>
                    <p className="text-[11px] text-slate-500">{h.notes || 'Standard cleaning'}</p>
                  </div>
                  {h.status !== 'completed' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        postHotel(
                          { action: 'update_housekeeping', taskId: h.id, status: 'completed' },
                          'Room marked clean & available'
                        )
                      }
                    >
                      Mark Clean
                    </Button>
                  ) : (
                    <Badge variant="emerald">Cleaned</Badge>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Room Modal */}
      <Modal open={roomModal} onClose={() => setRoomModal(false)} title="Add Hotel Room">
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Room Number *</Label>
              <Input required value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} placeholder="101" />
            </div>
            <div>
              <Label>Room Type *</Label>
              <Input required value={roomType} onChange={(e) => setRoomType(e.target.value)} placeholder="Deluxe AC" />
            </div>
            <div>
              <Label>Nightly Rate (₹) *</Label>
              <Input type="number" step="0.01" required value={rateRupees} onChange={(e) => setRateRupees(e.target.value)} />
            </div>
            <div>
              <Label>Max Guests</Label>
              <Input type="number" min="1" value={maxGuests} onChange={(e) => setMaxGuests(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRoomModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Save Room
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Booking Modal */}
      <Modal open={bookingModal} onClose={() => setBookingModal(false)} title="Create Reservation">
        <form onSubmit={handleCreateBooking} className="space-y-4">
          <div>
            <Label>Room *</Label>
            <Select required value={roomId} onChange={(e) => setRoomId(e.target.value)}>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.room_number} ({r.room_type}) — {formatINR(r.rate_per_night_paise)}/night
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Link Existing Customer (Optional)</Label>
            <Select
              value={customerId}
              onChange={(e) => {
                const cid = e.target.value;
                setCustomerId(cid);
                const c = customers.find((x) => x.id === cid);
                if (c) {
                  setGuestName(c.name);
                  setGuestPhone(c.phone);
                }
              }}
            >
              <option value="">Walk-in / New Guest</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Guest Name *</Label>
              <Input required value={guestName} onChange={(e) => setGuestName(e.target.value)} />
            </div>
            <div>
              <Label>Guest Phone</Label>
              <Input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} />
            </div>
            <div>
              <Label>Check-In *</Label>
              <Input type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
            </div>
            <div>
              <Label>Check-Out *</Label>
              <Input type="date" required value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBookingModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Confirm Booking
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
