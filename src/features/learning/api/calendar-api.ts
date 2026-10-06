import { apiRequest } from '@/lib/api-client';
import type { CalendarResponse } from '@/types/calendar';

export const calendarApi = {
  range: (accessToken: string, from: string, to: string) =>
    apiRequest<CalendarResponse>(`/student/calendar?${new URLSearchParams({ from, to })}`, { accessToken }),
};
