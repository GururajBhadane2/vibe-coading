import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireProtectedApi } from '@/lib/auth/request-guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { bookingInputSchema, roomInputSchema } from '@/lib/validation/schemas';
import { forecastHotelOccupancy } from '@/lib/hotel/conflicts';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const hotelActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create_room'), data: roomInputSchema }),
  z.object({
    action: z.literal('update_room_status'),
    roomId: z.string().uuid(),
    status: z.enum(['available', 'occupied', 'cleaning', 'maintenance']),
  }),
  z.object({ action: z.literal('create_booking'), data: bookingInputSchema }),
  z.object({
    action: z.literal('check_in'),
    bookingId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('check_out'),
    bookingId: z.string().uuid(),
    paidPaise: z.number().int().min(0).default(0),
    paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).default('upi'),
  }),
  z.object({
    action: z.literal('cancel_booking'),
    bookingId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('update_housekeeping'),
    taskId: z.string().uuid(),
    status: z.enum(['pending', 'in_progress', 'completed', 'inspected']),
  }),
]);

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'hotel-read' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const [{ data: rooms }, { data: bookings }, { data: housekeeping }, { data: customers }] =
      await Promise.all([
        supabase
          .from('rooms')
          .select('*')
          .eq('business_id', ctx.business.id)
          .order('room_number'),
        supabase
          .from('bookings')
          .select('*, room:rooms(room_number, room_type, rate_per_night_paise)')
          .eq('business_id', ctx.business.id)
          .order('check_in_date', { ascending: false })
          .limit(100),
        supabase
          .from('housekeeping')
          .select('*, room:rooms(room_number)')
          .eq('business_id', ctx.business.id)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('customers')
          .select('id, name, phone')
          .eq('business_id', ctx.business.id)
          .order('name'),
      ]);

    const forecast = forecastHotelOccupancy(rooms?.length ?? 0, bookings ?? []);

    return jsonOk({
      rooms: rooms ?? [],
      bookings: bookings ?? [],
      housekeeping: housekeeping ?? [],
      customers: customers ?? [],
      forecast,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireProtectedApi(req, { rateLimitKey: 'hotel-write' });
    const supabase = await createSupabaseServerClient();
    if (!supabase) return jsonError('Supabase unavailable', 503);

    const body = await req.json();
    const parsed = hotelActionSchema.parse(body);

    if (parsed.action === 'create_room') {
      const { data, error } = await supabase
        .from('rooms')
        .insert({
          business_id: ctx.business.id,
          room_number: parsed.data.roomNumber,
          room_type: parsed.data.roomType,
          floor: parsed.data.floor,
          rate_per_night_paise: parsed.data.ratePerNightPaise,
          max_guests: parsed.data.maxGuests,
          amenities: parsed.data.amenities,
        })
        .select()
        .single();
      if (error) return jsonError(error.message, 400);
      return jsonOk({ room: data }, 201);
    }

    if (parsed.action === 'update_room_status') {
      const { error } = await supabase
        .from('rooms')
        .update({ status: parsed.status, updated_at: new Date().toISOString() })
        .eq('id', parsed.roomId)
        .eq('business_id', ctx.business.id);
      if (error) return jsonError(error.message, 400);
      return jsonOk({ updated: true });
    }

    if (parsed.action === 'create_booking') {
      const { data: bookingId, error } = await supabase.rpc('create_booking_atomic', {
        p_business_id: ctx.business.id,
        p_room_id: parsed.data.roomId,
        p_customer_id: parsed.data.customerId ?? null,
        p_guest_name: parsed.data.guestName,
        p_guest_phone: parsed.data.guestPhone,
        p_check_in_date: parsed.data.checkInDate,
        p_check_out_date: parsed.data.checkOutDate,
        p_guests_count: parsed.data.guestsCount,
        p_notes: parsed.data.notes,
      });
      if (error) return jsonError(error.message, 400);
      return jsonOk({ bookingId }, 201);
    }

    if (parsed.action === 'check_in') {
      const { data: booking } = await supabase
        .from('bookings')
        .select('id, room_id, status')
        .eq('id', parsed.bookingId)
        .eq('business_id', ctx.business.id)
        .single();

      if (!booking || booking.status !== 'reserved') {
        return jsonError('Only reserved bookings can be checked in.', 400);
      }

      await Promise.all([
        supabase
          .from('bookings')
          .update({ status: 'checked_in', updated_at: new Date().toISOString() })
          .eq('id', booking.id),
        supabase
          .from('rooms')
          .update({ status: 'occupied', updated_at: new Date().toISOString() })
          .eq('id', booking.room_id),
      ]);
      return jsonOk({ checkedIn: true });
    }

    if (parsed.action === 'check_out') {
      const { data: booking } = await supabase
        .from('bookings')
        .select('*, room:rooms(room_number, room_type)')
        .eq('id', parsed.bookingId)
        .eq('business_id', ctx.business.id)
        .single();

      if (!booking || booking.status !== 'checked_in') {
        return jsonError('Booking must be checked in before check-out.', 400);
      }

      // Create shared billing invoice for the stay
      const { data: invResult, error: invErr } = await supabase.rpc('create_invoice_atomic', {
        p_business_id: ctx.business.id,
        p_customer_id: booking.customer_id ?? null,
        p_source_module: 'hotel',
        p_discount_paise: 0,
        p_paid_paise: parsed.paidPaise,
        p_payment_method: parsed.paymentMethod,
        p_due_date: null,
        p_notes: `Hotel Room ${booking.room?.room_number ?? ''} (${booking.check_in_date} to ${booking.check_out_date})`,
        p_items: [
          {
            product_id: null,
            description: `Room ${booking.room?.room_number ?? ''} Stay - ${booking.guest_name}`,
            quantity: 1,
            unit_price_paise: booking.total_paise,
            gst_rate_bps: 1200,
            discount_paise: 0,
          },
        ],
      });

      if (invErr) return jsonError(invErr.message, 400);

      await Promise.all([
        supabase
          .from('bookings')
          .update({
            status: 'checked_out',
            invoice_id: invResult?.invoice_id ?? null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', booking.id),
        supabase
          .from('rooms')
          .update({ status: 'cleaning', updated_at: new Date().toISOString() })
          .eq('id', booking.room_id),
        supabase.from('housekeeping').insert({
          business_id: ctx.business.id,
          room_id: booking.room_id,
          status: 'pending',
          priority: 'high',
          notes: `Post check-out turnover for ${booking.guest_name}`,
        }),
      ]);

      return jsonOk({ checkedOut: true, invoice: invResult });
    }

    if (parsed.action === 'cancel_booking') {
      const { error } = await supabase
        .from('bookings')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', parsed.bookingId)
        .eq('business_id', ctx.business.id);
      if (error) return jsonError(error.message, 400);
      return jsonOk({ cancelled: true });
    }

    if (parsed.action === 'update_housekeeping') {
      const { data: task, error } = await supabase
        .from('housekeeping')
        .update({
          status: parsed.status,
          completed_at:
            parsed.status === 'completed' || parsed.status === 'inspected'
              ? new Date().toISOString()
              : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', parsed.taskId)
        .eq('business_id', ctx.business.id)
        .select('room_id')
        .single();
      if (error) return jsonError(error.message, 400);

      if (task && (parsed.status === 'completed' || parsed.status === 'inspected')) {
        await supabase
          .from('rooms')
          .update({ status: 'available', updated_at: new Date().toISOString() })
          .eq('id', task.room_id)
          .eq('business_id', ctx.business.id)
          .eq('status', 'cleaning');
      }
      return jsonOk({ updated: true });
    }

    return jsonError('Unsupported action', 400);
  } catch (err) {
    return handleApiError(err);
  }
}
