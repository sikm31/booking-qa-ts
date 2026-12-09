import { expect } from 'chai';
import { BookingClient } from '../../src/api/booking.client';
import { meta } from '../../src/core/report';
import { TestData } from '../../src/data/test-data';
import { BookingSteps } from '../../src/steps/booking.steps';

describe('CRUD /booking @api', () => {
  const client = new BookingClient();
  const steps = new BookingSteps(client);
  let created: number[] = [];

  // Каждый тест создаёт свои данные и удаляет их за собой
  afterEach(async () => {
    for (const id of created) await steps.deleteBooking(id);
    created = [];
  });

  async function givenBooking() {
    const booking = await steps.createBooking(TestData.booking());
    created.push(booking.bookingid);
    return booking;
  }

  it('POST создаёт бронирование, GET возвращает те же данные @smoke', async () => {
    await meta('Бронирования', 'CRUD /booking', 'blocker');
    const expected = TestData.booking();

    const { bookingid } = await steps.createBooking(expected);
    created.push(bookingid);

    expect(bookingid).to.be.a('number').and.greaterThan(0);
    const res = await client.get(bookingid);
    expect(res.status).to.equal(200);
    expect(res.data).to.deep.equal(expected);
  });

  it('PUT полностью заменяет бронирование и идемпотентен @regression', async () => {
    await meta('Бронирования', 'CRUD /booking');
    const { bookingid } = await givenBooking();
    const replacement = TestData.booking({ totalprice: 777 });
    const token = await steps.token();

    for (let i = 0; i < 2; i++) {
      expect((await client.update(bookingid, replacement, token)).status).to.equal(200);
    }

    expect((await client.get(bookingid)).data).to.deep.equal(replacement);
  });

  it('PATCH меняет только переданные поля @regression', async () => {
    await meta('Бронирования', 'CRUD /booking');
    const original = await givenBooking();
    const newName = `Patched-${TestData.uniqueSuffix()}`;

    const res = await client.partialUpdate(original.bookingid, { firstname: newName }, await steps.token());
    expect(res.status).to.equal(200);

    const actual = (await client.get(original.bookingid)).data;
    expect(actual).to.deep.equal({ ...original.booking, firstname: newName });
  });

  it('После DELETE бронирование недоступно (404) @regression', async () => {
    await meta('Бронирования', 'CRUD /booking');
    const { bookingid } = await givenBooking();

    expect((await client.delete(bookingid, await steps.token())).status).to.equal(201);
    created = created.filter((id) => id !== bookingid);

    expect((await client.get(bookingid)).status).to.equal(404);
  });

  it('DELETE без токена запрещён (403) @regression', async () => {
    await meta('Бронирования', 'CRUD /booking', 'critical');
    const { bookingid } = await givenBooking();

    expect((await client.delete(bookingid)).status).to.equal(403);
    expect((await client.get(bookingid)).status).to.equal(200);
  });
});
