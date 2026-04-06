import io
import secrets
import uuid

import qrcode
from PIL import Image


class QRService:
    @staticmethod
    def generate_qr_data(order_id: uuid.UUID, index: int) -> str:
        rand = secrets.token_hex(4)
        return f"EVL-{str(order_id)[:8]}-{index}-{rand}"

    @staticmethod
    def generate_qr_image(data: str) -> bytes:
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_M,
            box_size=10,
            border=4,
        )
        qr.add_data(data)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")
        buffer = io.BytesIO()
        img.save(buffer, format="PNG")
        return buffer.getvalue()
