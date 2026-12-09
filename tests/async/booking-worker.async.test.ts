import { expect } from 'chai';
import { randomUUID } from 'node:crypto';
import { BookingClient } from '../../src/api/booking.client';
import { meta } from '../../src/core/report';
import { TestData } from '../../src/data/test-data';
import { Rabbit, Subscription } from '../../src/mq/rabbit';
import { Topology } from '../../src/mq/topology';
import { BookingSteps } from '../../src/steps/booking.steps';

type BookingEvent =
  | { status: 'CONFIRMED'; bookingId: number }
  | { status: 'REJECTED' | 'FAILED'; reason: string };

/**
 * Асинхронная обработка: тест кладёт заявку в очередь, booking-worker обрабатывает её
 * в фоне, а тест через polling ждёт событие с тем же correlationId.
 * Перед запуском: npm run env:up (RabbitMQ + booking-worker в Docker)
 */
describe('Асинхронная обработка заявок через RabbitMQ @async', () => {
  const client = new BookingClient();
  const steps = new BookingSteps(client);
  let mq: Rabbit;
  let events: Subscription;
  let created: number[] = [];

  before(async () => {
    mq = await Rabbit.connect();
  });
  after(() => mq?.close());

  // Подписка до публикации: иначе событие может прийти раньше, чем появится очередь
  beforeEach(async () => {
    events = await mq.subscribe(Topology.eventsExchange, 'booking.*');
  });

  afterEach(async () => {
    await events?.close();
    for (const id of created) await steps.deleteBooking(id);
    created = [];
  });

  it('Заявка из очереди превращается в бронирование @smoke', async () => {
    await meta('Бронирования', 'Асинхронная обработка', 'critical');
    const request = TestData.booking();
    const correlationId = randomUUID();

    await mq.sendToQueue(Topology.requestsQueue, request, correlationId);
    const event = await events.waitFor<BookingEvent>(correlationId);

    expect(event.routingKey).to.equal('booking.confirmed');
    expect(event.body.status).to.equal('CONFIRMED');
    const { bookingId } = event.body as { bookingId: number };
    created.push(bookingId);

    const res = await client.get(bookingId);
    expect(res.status).to.equal(200);
    expect(res.data).to.deep.equal(request);
  });

  it('Заявка с выездом раньше заезда отклоняется @regression', async () => {
    await meta('Бронирования', 'Асинхронная обработка');
    const request = TestData.booking({ bookingdates: { checkin: '2030-05-10', checkout: '2030-05-01' } });
    const correlationId = randomUUID();

    await mq.sendToQueue(Topology.requestsQueue, request, correlationId);
    const event = await events.waitFor<BookingEvent>(correlationId);

    expect(event.routingKey).to.equal('booking.rejected');
    expect(event.body).to.deep.equal({
      status: 'REJECTED',
      reason: 'checkout 2030-05-01 must be after checkin 2030-05-10',
    });
  });

  it('Сообщение, которое не разбирается как JSON, уходит в dead letter queue @regression', async () => {
    await meta('Бронирования', 'Асинхронная обработка');
    const deadLetters = await mq.subscribe(Topology.deadLetterExchange);
    const correlationId = randomUUID();

    try {
      await mq.sendToQueue(Topology.requestsQueue, '{ not a json', correlationId);
      const dead = await deadLetters.waitFor(correlationId);

      expect(dead.raw).to.equal('{ not a json');
      // RabbitMQ сам дописывает x-death: откуда и почему сообщение попало в DLX
      const [death] = dead.headers['x-death'] as { queue: string; reason: string }[];
      expect(death).to.include({ queue: Topology.requestsQueue, reason: 'rejected' });
    } finally {
      await deadLetters.close();
    }
  });
});
