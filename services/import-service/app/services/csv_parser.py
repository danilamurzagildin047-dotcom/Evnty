import csv
import io
import logging
from datetime import datetime

from app.schemas.import_schema import ImportError

logger = logging.getLogger(__name__)

REQUIRED_FIELDS = {"title", "address", "city", "start_date"}

VALID_COLUMNS = {
    "title",
    "description",
    "category",
    "address",
    "city",
    "venue_name",
    "latitude",
    "longitude",
    "start_date",
    "end_date",
}

MAX_ROWS = 1000


def detect_encoding(raw: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1251"):
        try:
            raw.decode(encoding)
            return encoding
        except (UnicodeDecodeError, ValueError):
            continue
    return "utf-8"


def parse_date(value: str) -> datetime | None:
    for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%d.%m.%Y", "%d.%m.%Y %H:%M"):
        try:
            return datetime.strptime(value, fmt)
        except ValueError:
            continue
    return None


def parse_csv(raw: bytes) -> tuple[list[dict[str, str]], list[ImportError]]:
    encoding = detect_encoding(raw)
    text = raw.decode(encoding)
    errors: list[ImportError] = []

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        errors.append(ImportError(row=0, column="", message="Файл пустой или не содержит заголовков"))
        return [], errors

    unknown = set(reader.fieldnames) - VALID_COLUMNS
    if unknown:
        errors.append(ImportError(row=0, column=", ".join(unknown), message="Неизвестные колонки"))

    rows: list[dict[str, str]] = []
    for i, row in enumerate(reader, start=2):
        if i - 1 > MAX_ROWS:
            errors.append(
                ImportError(row=i, column="", message=f"Превышен лимит {MAX_ROWS} строк")
            )
            break
        if all(not v.strip() for v in row.values() if v):
            continue
        rows.append(row)

    return rows, errors


def validate_rows(rows: list[dict[str, str]]) -> tuple[list[dict], list[ImportError]]:
    errors: list[ImportError] = []
    valid: list[dict] = []

    for i, row in enumerate(rows):
        row_num = i + 2
        row_errors: list[ImportError] = []

        for field in REQUIRED_FIELDS:
            if not row.get(field, "").strip():
                row_errors.append(
                    ImportError(row=row_num, column=field, message="Обязательное поле")
                )

        parsed: dict = {}

        parsed["title"] = row.get("title", "").strip()
        parsed["description"] = row.get("description", "").strip() or None
        parsed["address"] = row.get("address", "").strip() or None
        parsed["city"] = row.get("city", "").strip() or None
        parsed["venue_name"] = row.get("venue_name", "").strip() or None

        category_name = row.get("category", "").strip() or None
        parsed["_category_name"] = category_name

        lat_str = row.get("latitude", "").strip()
        if lat_str:
            try:
                lat = float(lat_str)
                if lat < -90 or lat > 90:
                    row_errors.append(
                        ImportError(row=row_num, column="latitude", message="Широта должна быть от -90 до 90")
                    )
                else:
                    parsed["latitude"] = lat
            except ValueError:
                row_errors.append(
                    ImportError(row=row_num, column="latitude", message="Неверный формат числа")
                )

        lon_str = row.get("longitude", "").strip()
        if lon_str:
            try:
                lon = float(lon_str)
                if lon < -180 or lon > 180:
                    row_errors.append(
                        ImportError(row=row_num, column="longitude", message="Долгота должна быть от -180 до 180")
                    )
                else:
                    parsed["longitude"] = lon
            except ValueError:
                row_errors.append(
                    ImportError(row=row_num, column="longitude", message="Неверный формат числа")
                )

        start_str = row.get("start_date", "").strip()
        if start_str:
            dt = parse_date(start_str)
            if dt is None:
                row_errors.append(
                    ImportError(row=row_num, column="start_date", message="Неверный формат даты")
                )
            else:
                parsed["start_date"] = dt.isoformat()

        end_str = row.get("end_date", "").strip()
        if end_str:
            dt = parse_date(end_str)
            if dt is None:
                row_errors.append(
                    ImportError(row=row_num, column="end_date", message="Неверный формат даты")
                )
            else:
                parsed["end_date"] = dt.isoformat()

        if row_errors:
            errors.extend(row_errors)
        else:
            valid.append(parsed)

    return valid, errors
