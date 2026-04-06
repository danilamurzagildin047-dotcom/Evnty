import asyncio
import json
import logging
from collections.abc import Callable, Coroutine
from typing import Any

import aio_pika
from aio_pika.abc import AbstractIncomingMessage

from app.config import settings

logger = logging.getLogger(__name__)

MAX_RETRIES = 3


class ConsumerService:
    def __init__(self) -> None:
        self._connection: aio_pika.abc.AbstractRobustConnection | None = None
        self._channel: aio_pika.abc.AbstractChannel | None = None
        self._handlers: dict[str, Callable[[dict[str, Any]], Coroutine[Any, Any, None]]] = {}

    def register(
        self, queue_name: str, handler: Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> None:
        self._handlers[queue_name] = handler

    async def start(self) -> None:
        self._connection = await aio_pika.connect_robust(settings.rabbitmq_url)
        self._channel = await self._connection.channel()

        await self._channel.set_qos(prefetch_count=10)

        # Объявляем DLQ exchange и очередь
        dlx = await self._channel.declare_exchange(
            "eventlist.dlx", aio_pika.ExchangeType.TOPIC, durable=True
        )
        dlq = await self._channel.declare_queue("dead_letter", durable=True)
        await dlq.bind(dlx, routing_key="#")

        for queue_name, handler in self._handlers.items():
            queue = await self._channel.declare_queue(
                queue_name,
                durable=True,
                arguments={
                    "x-dead-letter-exchange": "eventlist.dlx",
                    "x-dead-letter-routing-key": queue_name,
                },
            )
            exchange = await self._channel.declare_exchange(
                settings.rabbitmq_exchange, aio_pika.ExchangeType.TOPIC, durable=True
            )
            await queue.bind(exchange, routing_key=queue_name)

            await queue.consume(self._make_callback(handler))
            logger.info("Consuming queue: %s", queue_name)

    async def stop(self) -> None:
        if self._connection:
            await self._connection.close()

    def _make_callback(
        self, handler: Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> Callable[[AbstractIncomingMessage], Coroutine[Any, Any, None]]:
        async def callback(message: AbstractIncomingMessage) -> None:
            async with message.process(requeue=False):
                body = json.loads(message.body.decode())
                retry_count = int(message.headers.get("x-retry-count", 0))

                try:
                    await handler(body)
                except Exception:
                    logger.exception(
                        "Error processing message from %s (attempt %d/%d)",
                        message.routing_key,
                        retry_count + 1,
                        MAX_RETRIES,
                    )
                    if retry_count < MAX_RETRIES - 1:
                        await self._retry(message, body, retry_count + 1)
                    else:
                        logger.error(
                            "Message from %s failed after %d attempts, sent to DLQ",
                            message.routing_key,
                            MAX_RETRIES,
                        )

        return callback

    async def _retry(
        self, original: AbstractIncomingMessage, body: dict[str, Any], retry_count: int
    ) -> None:
        delay = 2**retry_count
        logger.info(
            "Retrying message from %s in %ds (attempt %d/%d)",
            original.routing_key,
            delay,
            retry_count + 1,
            MAX_RETRIES,
        )
        await asyncio.sleep(delay)

        assert self._channel is not None
        exchange = await self._channel.declare_exchange(
            settings.rabbitmq_exchange, aio_pika.ExchangeType.TOPIC, durable=True
        )
        new_message = aio_pika.Message(
            body=json.dumps(body).encode(),
            content_type="application/json",
            delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            headers={"x-retry-count": retry_count},
        )
        await exchange.publish(new_message, routing_key=original.routing_key or "")
