import * as allure from 'allure-js-commons';
import amqp, { Channel, ChannelModel, GetMessage } from 'amqplib';
import { config } from '../core/config';
import { poll, PollOptions } from '../core/poll';
import { assertTopology } from './topology';

/** Полученное сообщение: тело (JSON, если удалось разобрать) и свойства AMQP. */
export interface ReceivedMessage<T = unknown> {
  routingKey: string;
  correlationId?: string;
  body: T;
  raw: string;
  headers: Record<string, unknown>;
}

/**
 * Тестовый клиент RabbitMQ: публикует сообщения и ждёт результат через polling.
 *
 * Каждая подписка — своя временная очередь (exclusive, имя выдаёт RabbitMQ),
 * привязанная к exchange до публикации. Поэтому тесты не забирают чужие сообщения
 * и не зависят от того, что осталось в общих очередях от прошлых запусков.
 */
export class Rabbit {
  private constructor(
    private readonly connection: ChannelModel,
    private readonly channel: Channel,
  ) {}

  static async connect(url: string = config.mq.url): Promise<Rabbit> {
    const connection = await amqp.connect(url);
    const channel = await connection.createChannel();
    await assertTopology(channel);
    return new Rabbit(connection, channel);
  }

  /** Публикация прямо в очередь. body-строка уходит как есть: так можно отправить и битый JSON. */
  async sendToQueue(queue: string, body: unknown, correlationId: string): Promise<void> {
    const raw = typeof body === 'string' ? body : JSON.stringify(body);
    await allure.step(`Опубликовать сообщение в очередь ${queue}`, async () => {
      await allure.attachment(`${queue} (correlationId ${correlationId})`, raw, 'application/json');
      this.channel.sendToQueue(queue, Buffer.from(raw), {
        correlationId,
        contentType: 'application/json',
        persistent: true,
      });
    });
  }

  /** Временная очередь, привязанная к exchange по шаблону ключа маршрутизации. */
  async subscribe(exchange: string, pattern = '#'): Promise<Subscription> {
    const { queue } = await this.channel.assertQueue('', { exclusive: true, autoDelete: true });
    await this.channel.bindQueue(queue, exchange, pattern);
    return new Subscription(this.channel, queue, exchange);
  }

  async close(): Promise<void> {
    await this.connection.close();
  }
}

export class Subscription {
  constructor(
    private readonly channel: Channel,
    readonly queue: string,
    private readonly exchange: string,
  ) {}

  /**
   * Опрашивает очередь через basic.get, пока не придёт сообщение с нужным correlationId.
   * Чужие сообщения (например, от параллельного запуска) пропускаются.
   */
  waitFor<T = unknown>(correlationId: string, options?: PollOptions): Promise<ReceivedMessage<T>> {
    return poll(
      `сообщение с correlationId ${correlationId} в ${this.exchange}`,
      async () => {
        let msg: GetMessage | false;
        while ((msg = await this.channel.get(this.queue, { noAck: true }))) {
          if (msg.properties.correlationId === correlationId) {
            const received = toReceived<T>(msg);
            await allure.attachment(`${received.routingKey} ← ${this.exchange}`, received.raw, 'application/json');
            return received;
          }
        }
        return undefined;
      },
      options,
    );
  }

  async close(): Promise<void> {
    await this.channel.deleteQueue(this.queue);
  }
}

function toReceived<T>(msg: GetMessage): ReceivedMessage<T> {
  const raw = msg.content.toString('utf8');
  let body: unknown = raw;
  try {
    body = JSON.parse(raw);
  } catch {
    // не JSON — оставляем строку
  }
  return {
    routingKey: msg.fields.routingKey,
    correlationId: msg.properties.correlationId,
    body: body as T,
    raw,
    headers: (msg.properties.headers ?? {}) as Record<string, unknown>,
  };
}
