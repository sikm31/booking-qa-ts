import { expect } from 'chai';
import { BookingClient } from '../../src/api/booking.client';
import { meta } from '../../src/core/report';
import { header, Mountebank } from '../../src/mocks/mountebank';

/**
 * Проверки самого API-клиента на заглушках Mountebank — аналог BookingClientMockTest (WireMock).
 * Перед запуском: npm run mb:up
 */
describe('Клиент API на моках Mountebank @mock', () => {
  const mb = new Mountebank();
  const client = new BookingClient(Mountebank.urlFor());

  beforeEach(() => mb.deleteImposter());
  afterEach(() => mb.deleteImposter());

  it('Клиент передаёт токен в cookie при удалении @smoke', async () => {
    await meta('Бронирования', 'Клиент API (на моках)');
    await mb.createImposter([
      {
        predicates: [{ equals: { method: 'DELETE', path: '/booking/42' } }],
        responses: [{ is: { statusCode: 201 } }],
      },
    ]);

    const res = await client.delete(42, 'secret-token');

    expect(res.status).to.equal(201);
    const requests = await mb.recordedRequests();
    expect(requests).to.have.lengthOf(1);
    expect(header(requests[0], 'cookie')).to.equal('token=secret-token');
  });

  it('Ответ 503 доходит до теста без потери статуса, заголовков и тела @regression', async () => {
    await meta('Бронирования', 'Клиент API (на моках)');
    await mb.createImposter([
      {
        predicates: [{ equals: { method: 'GET', path: '/booking/1' } }],
        responses: [{ is: { statusCode: 503, headers: { 'Retry-After': '30' }, body: 'Service Unavailable' } }],
      },
    ]);

    const res = await client.get(1);

    expect(res.status).to.equal(503);
    expect(res.headers['retry-after']).to.equal('30');
    expect(res.data).to.equal('Service Unavailable');
  });
});
