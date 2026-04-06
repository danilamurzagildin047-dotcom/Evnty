import json
import logging

import aio_pika

from app.config import settings

logger = logging.getLogger(__name__)


class RabbitMQService:
    @staticmethod
    async def publish_ticket_purchased(payload: dict) -> None:
        try:
            connection = await aio_pika.connect_robust(settings.rabbitmq_url)
            async with connection:
                channel = await connection.channel()
                exchange = await channel.declare_exchange(
                    settings.rabbitmq_exchange,
                    aio_pika.ExchangeType.TOPIC,
                    durable=True,
                )
                message = aio_pika.Message(
                    body=json.dumps(payload).encode(),
                    content_type="application/json",
                    delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
                )
                await exchange.publish(message, routing_key="ticket.purchased")
                logger.info("Published ticket.purchased event: %s", payload.get("order_id"))
        except Exception:
            logger.exception("Failed to publish ticket.purchased event")
