import type { Channel } from 'amqplib';

/**
 * Топология RabbitMQ для booking-worker. Та же, что в services/booking-worker/worker.ts:
 * тесты объявляют её сами, чтобы не зависеть от того, успел ли подняться обработчик.
 * Объявление идемпотентно, а если параметры разойдутся с обработчиком,
 * RabbitMQ закроет канал с PRECONDITION_FAILED, и тест упадёт с понятной ошибкой.
 *
 *   booking.requests ──(обработчик)──▶ exchange booking.events (topic)
 *         │                              booking.confirmed / booking.rejected / booking.failed
 *         └─ nack без requeue ──▶ exchange booking.dlx (fanout) ──▶ booking.requests.dlq
 */
export const Topology = {
  requestsQueue: 'booking.requests',
  eventsExchange: 'booking.events',
  deadLetterExchange: 'booking.dlx',
  deadLetterQueue: 'booking.requests.dlq',
} as const;

export async function assertTopology(ch: Channel): Promise<void> {
  await ch.assertExchange(Topology.deadLetterExchange, 'fanout', { durable: true });
  await ch.assertQueue(Topology.deadLetterQueue, { durable: true });
  await ch.bindQueue(Topology.deadLetterQueue, Topology.deadLetterExchange, '');
  await ch.assertExchange(Topology.eventsExchange, 'topic', { durable: true });
  await ch.assertQueue(Topology.requestsQueue, { durable: true, deadLetterExchange: Topology.deadLetterExchange });
}
