import { AuthenticatedShell } from '@/components/layout/authenticated-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { forecastHotelOccupancy } from '@/lib/hotel/conflicts';
import { HotelClient } from '@/components/modules/hotel-client';
import type { Booking, HousekeepingTask, Room } from '@/types/database';

export default async function HotelModulePage() {
  return (
    <AuthenticatedShell>
      {async (ctx) => {
        const supabase = await createSupabaseServerClient();
        const [{ data: rooms }, { data: bookings }, { data: housekeeping }, { data: customers }] =
          supabase
            ? await Promise.all([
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
              ])
            : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

        const forecast = forecastHotelOccupancy(rooms?.length ?? 0, bookings ?? []);

        return (
          <HotelClient
            initialRooms={(rooms ?? []) as Room[]}
            initialBookings={(bookings ?? []) as Booking[]}
            initialHousekeeping={(housekeeping ?? []) as HousekeepingTask[]}
            customers={(customers ?? []) as Array<{ id: string; name: string; phone: string }>}
            initialForecast={forecast}
          />
        );
      }}
    </AuthenticatedShell>
  );
}
