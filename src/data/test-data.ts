import { faker } from '@faker-js/faker';
import { randomUUID } from 'node:crypto';
import { Booking } from '../api/models';

export interface Customer {
  firstName: string;
  lastName: string;
  postalCode: string;
}

/** Фабрика уникальных тестовых данных, аналог TestData.java (Datafaker → @faker-js/faker). */
export const TestData = {
  uniqueSuffix(): string {
    return randomUUID().slice(0, 8);
  },

  customer(): Customer {
    return {
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      postalCode: faker.location.zipCode(),
    };
  },

  booking(overrides: Partial<Booking> = {}): Booking {
    const checkin = faker.date.soon({ days: 60 });
    const checkout = new Date(checkin);
    checkout.setDate(checkout.getDate() + 3);
    return {
      firstname: `${faker.person.firstName()}-${TestData.uniqueSuffix()}`,
      lastname: faker.person.lastName(),
      totalprice: faker.number.int({ min: 50, max: 1000 }),
      depositpaid: true,
      bookingdates: { checkin: isoDate(checkin), checkout: isoDate(checkout) },
      additionalneeds: 'Breakfast',
      ...overrides,
    };
  },
};

const isoDate = (d: Date) => d.toISOString().slice(0, 10);
