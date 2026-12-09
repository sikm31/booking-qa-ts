// Модели Restful-Booker. В Java это records, в TS хватает интерфейсов:
// JSON приходит как объект, отдельная десериализация (Jackson) не нужна.

export interface BookingDates {
  checkin: string;
  checkout: string;
}

export interface Booking {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: BookingDates;
  additionalneeds?: string;
}

export interface CreatedBooking {
  bookingid: number;
  booking: Booking;
}

export interface AuthResponse {
  token?: string;
  reason?: string;
}
