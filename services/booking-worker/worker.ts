/**
 * booking-worker — небольшой асинхронный сервис, на котором проверяются тесты из tests/async.
 *
 * Читает заявки из очереди booking.requests, создаёт бронирование в Restful-Booker
 * и публикует результат в exchange booking.events:
 *   booking.confirmed — бронирование создано, в событии есть bookingId
 *   booking.rejected  — заявка не прошла валидацию (например, выезд не позже заезда)
 *   booking.failed    — Restful-Booker ответил ошибкой или недоступен
 * Сообщение, которое нельзя разобрать как JSON, отклоняется (nack без requeue)
 * и через dead letter exchange попадает в очередь booking.requests.dlq.
 *
 * Запускается Node.js 22 напрямую из .ts (type stripping), поэтому здесь только
 * стираемый синтаксис TypeScript: без enum, namespace и parameter properties.
 * Топология продублирована в src/mq/topology.ts; если они разойдутся,
 * RabbitMQ ответит PRECONDITION_FAILED на assertQueue, и тесты сразу упадут.
 */
import amqp from 'amqplib';
import type { Channel, ChannelModel, ConsumeMessage } from 'amqplib';

const AMQP_URL = process.env.AMQP_URL ?? 'amqp://qa:qa@localhost:5672';
const API_BASE_URL = process.env.API_BASE_URL ?? 'https://restful-booker.herokuapp.com';

const REQUESTS_QUEUE = 'booking.requests';
const EVENTS_EXCHANGE = 'booking.events';
const DEAD_LETTER_EXCHANGE = 'booking.dlx';
const DEAD_LETTER_QUEUE = 'booking.requests.dlq';

interface BookingRequest {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: { checkin: string; checkout: string };
  additionalneeds?: string;
}

type Outcome =
  | { status: 'CONFIRMED'; bookingId: number }
  | { status: 'REJECTED'; reason: string }
  | { status: 'FAILED'; reason: string };

async function assertTopology(ch: Channel): Promise<void> {
  await ch.assertExchange(DEAD_LETTER_EXCHANGE, 'fanout', { durable: true });
  await ch.assertQueue(DEAD_LETTER_QUEUE, { durable: true });
  await ch.bindQueue(DEAD_LETTER_QUEUE, DEAD_LETTER_EXCHANGE, '');
  await ch.assertExchange(EVENTS_EXCHANGE, 'topic', { durable: true });
  await ch.assertQueue(REQUESTS_QUEUE, { durable: true, deadLetterExchange: DEAD_LETTER_EXCHANGE });
}

function validate(req: BookingRequest): string | undefined {
  const { checkin, checkout } = req.bookingdates ?? {};
  if (!req.firstname || !req.lastname) return 'firstname and lastname are required';
  if (!checkin || !checkout) return 'bookingdates.checkin and bookingdates.checkout are required';
  if (checkout <= checkin) return `checkout ${checkout} must be after checkin ${checkin}`;
  return undefined;
}

async function processRequest(req: BookingRequest): Promise<Outcome> {
  const reason = validate(req);
  if (reason) return { status: 'REJECTED', reason };
  try {
    const res = await fetch(`${API_BASE_URL}/booking`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return { status: 'FAILED', reason: `Restful-Booker responded ${res.status}` };
    const body = (await res.json()) as { bookingid: number };
    return { status: 'CONFIRMED', bookingId: body.bookingid };
  } catch (e) {
    return { status: 'FAILED', reason: `Restful-Booker is unavailable: ${(e as Error).message}` };
  }
}

async function handle(ch: Channel, msg: ConsumeMessage): Promise<void> {
  const correlationId = msg.properties.correlationId as string | undefined;
  let req: BookingRequest;
  try {
    req = JSON.parse(msg.content.toString('utf8')) as BookingRequest;
    if (typeof req !== 'object' || req === null) throw new Error('payload is not an object');
  } catch (e) {
    console.warn(`[worker] ${correlationId}: malformed message, sending to DLQ (${(e as Error).message})`);
    ch.nack(msg, false, false);
    return;
  }

  const outcome = await processRequest(req);
  const routingKey = `booking.${outcome.status.toLowerCase()}`;
  ch.publish(EVENTS_EXCHANGE, routingKey, Buffer.from(JSON.stringify(outcome)), {
    correlationId,
    contentType: 'application/json',
    persistent: true,
  });
  ch.ack(msg);
  console.log(`[worker] ${correlationId}: ${routingKey}`, outcome);
}

async function setup(model: ChannelModel): Promise<void> {
  const ch = await model.createChannel();
  await assertTopology(ch);
  await ch.prefetch(10);
  await ch.consume(REQUESTS_QUEUE, (msg) => {
    if (!msg) return;
    handle(ch, msg).catch((e) => {
      console.error('[worker] unexpected error, requeue', e);
      ch.nack(msg, false, true);
    });
  });
  console.log(`[worker] consuming ${REQUESTS_QUEUE}, API ${API_BASE_URL}`);
}

// recovery: amqplib сам переподключается, если RabbitMQ ещё не поднялся или перезапустился,
// и заново вызывает setup (топология + consumer)
const connection = await amqp.connect(AMQP_URL, { recovery: { setup, maxDelay: 5_000 } });
connection.on('connect-failed', (e: Error) => console.warn(`[worker] RabbitMQ is not available yet: ${e.message}`));
connection.on('disconnect', (e: Error) => console.warn(`[worker] connection lost: ${e.message}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    connection.close().finally(() => process.exit(0));
  });
}
