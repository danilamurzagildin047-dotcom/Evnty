import asyncio
import logging
import signal

from app.services.consumer_service import ConsumerService
from app.services.notification_service import NotificationService

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger(__name__)


async def main() -> None:
    consumer = ConsumerService()

    consumer.register("user.registered", NotificationService.handle_user_registered)
    consumer.register("ticket.purchased", NotificationService.handle_ticket_purchased)
    await consumer.start()
    logger.info("Notification service started, waiting for messages...")

    stop_event = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, stop_event.set)

    await stop_event.wait()
    logger.info("Shutting down notification service...")
    await consumer.stop()


if __name__ == "__main__":
    asyncio.run(main())
