import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import AsyncClient

from app.models.import_history import ImportHistory, ImportStatus


AUTH_HEADER = {"Authorization": "Bearer fake_token"}


def _make_jwt_payload(user_id: str = None, email: str = "test@test.com"):
    uid = user_id or str(uuid.uuid4())
    return {"sub": uid, "email": email}


@pytest.fixture(autouse=True)
def _patch_jwt():
    with patch("app.middleware.auth.jwt.decode") as mock_decode:
        mock_decode.return_value = _make_jwt_payload()
        yield mock_decode


# ========================
# Test: Import valid CSV
# ========================
class TestImportValidCSV:
    @pytest.mark.asyncio
    async def test_import_valid_csv(self, client: AsyncClient, mock_db: AsyncMock):
        csv_content = (
            "title,address,city,start_date,price_min\n"
            '"Концерт","ул. Пушкина 1","Москва",2026-06-01T20:00:00,500\n'
            '"Выставка","пр. Невский 10","Санкт-Петербург",2026-07-01T10:00:00,0\n'
        )

        created_event_id = uuid.uuid4()

        # Mock: storage upload
        with patch("app.services.import_service.StorageService") as MockStorage:
            mock_storage_inst = MagicMock()
            mock_storage_inst.upload_csv = AsyncMock(return_value="https://s3/file.csv")
            MockStorage.return_value = mock_storage_inst

            # Mock: import history repo
            mock_record = MagicMock(spec=ImportHistory)
            mock_record.id = uuid.uuid4()
            mock_record.tenant_id = uuid.uuid4()
            mock_db.commit = AsyncMock()
            mock_db.refresh = AsyncMock()
            mock_db.add = MagicMock()

            with patch(
                "app.services.import_service.ImportHistoryRepository"
            ) as MockRepo:
                repo_inst = MagicMock()
                repo_inst.create = AsyncMock(return_value=mock_record)
                repo_inst.update_result = AsyncMock(return_value=mock_record)
                MockRepo.return_value = repo_inst

                # Mock: event client
                with patch(
                    "app.services.import_service.EventClient.create_event",
                    new_callable=AsyncMock,
                    return_value=created_event_id,
                ):
                    response = await client.post(
                        "/csv",
                        files={"file": ("events.csv", csv_content.encode(), "text/csv")},
                        headers=AUTH_HEADER,
                    )

        assert response.status_code == 201
        data = response.json()
        assert data["total"] == 2
        assert data["success"] == 2
        assert len(data["errors"]) == 0
        assert len(data["created_event_ids"]) == 2


# ========================
# Test: Import with errors
# ========================
class TestImportWithErrors:
    @pytest.mark.asyncio
    async def test_import_partial(self, client: AsyncClient, mock_db: AsyncMock):
        csv_content = (
            "title,address,city,start_date,latitude\n"
            '"OK Event","addr","City",2026-06-01T20:00:00,55.0\n'
            ',"addr","City",2026-06-01T20:00:00,55.0\n'  # missing title
            '"Bad Lat","addr","City",2026-06-01T20:00:00,999\n'  # bad latitude
        )

        created_event_id = uuid.uuid4()

        with patch("app.services.import_service.StorageService") as MockStorage:
            mock_storage_inst = MagicMock()
            mock_storage_inst.upload_csv = AsyncMock(return_value="https://s3/file.csv")
            MockStorage.return_value = mock_storage_inst

            mock_record = MagicMock(spec=ImportHistory)
            mock_record.id = uuid.uuid4()

            with patch("app.services.import_service.ImportHistoryRepository") as MockRepo:
                repo_inst = MagicMock()
                repo_inst.create = AsyncMock(return_value=mock_record)
                repo_inst.update_result = AsyncMock(return_value=mock_record)
                MockRepo.return_value = repo_inst

                with patch(
                    "app.services.import_service.EventClient.create_event",
                    new_callable=AsyncMock,
                    return_value=created_event_id,
                ):
                    response = await client.post(
                        "/csv",
                        files={"file": ("events.csv", csv_content.encode(), "text/csv")},
                        headers=AUTH_HEADER,
                    )

        assert response.status_code == 201
        data = response.json()
        assert data["total"] == 3
        assert data["success"] == 1
        assert len(data["errors"]) == 2


# ========================
# Test: Empty file → 422
# ========================
class TestEmptyFile:
    @pytest.mark.asyncio
    async def test_empty_file(self, client: AsyncClient):
        response = await client.post(
            "/csv",
            files={"file": ("events.csv", b"", "text/csv")},
            headers=AUTH_HEADER,
        )
        assert response.status_code == 422


# ========================
# Test: Wrong format → 422
# ========================
class TestWrongFormat:
    @pytest.mark.asyncio
    async def test_wrong_format(self, client: AsyncClient):
        response = await client.post(
            "/csv",
            files={"file": ("events.xlsx", b"some data", "application/vnd.ms-excel")},
            headers=AUTH_HEADER,
        )
        assert response.status_code == 422


# ========================
# Test: Over 1000 rows → error in result
# ========================
class TestRowLimit:
    @pytest.mark.asyncio
    async def test_over_limit(self, client: AsyncClient, mock_db: AsyncMock):
        header = "title,address,city,start_date\n"
        rows = ''.join(
            f'"Event {i}","addr","City",2026-06-01T20:00:00\n' for i in range(1002)
        )
        csv_content = header + rows

        with patch("app.services.import_service.StorageService") as MockStorage:
            mock_storage_inst = MagicMock()
            mock_storage_inst.upload_csv = AsyncMock(return_value="https://s3/file.csv")
            MockStorage.return_value = mock_storage_inst

            mock_record = MagicMock(spec=ImportHistory)
            mock_record.id = uuid.uuid4()

            with patch("app.services.import_service.ImportHistoryRepository") as MockRepo:
                repo_inst = MagicMock()
                repo_inst.create = AsyncMock(return_value=mock_record)
                repo_inst.update_result = AsyncMock(return_value=mock_record)
                MockRepo.return_value = repo_inst

                with patch(
                    "app.services.import_service.EventClient.create_event",
                    new_callable=AsyncMock,
                    return_value=uuid.uuid4(),
                ):
                    response = await client.post(
                        "/csv",
                        files={"file": ("events.csv", csv_content.encode(), "text/csv")},
                        headers=AUTH_HEADER,
                    )

        assert response.status_code == 201
        data = response.json()
        assert any("лимит" in e["message"].lower() or "1000" in e["message"] for e in data["errors"])


# ========================
# Test: Download template
# ========================
class TestDownloadTemplate:
    @pytest.mark.asyncio
    async def test_download_template(self, client: AsyncClient):
        response = await client.get("/template")
        assert response.status_code == 200
        assert "text/csv" in response.headers["content-type"]
        assert "title" in response.text
        assert "start_date" in response.text


# ========================
# Test: History
# ========================
class TestHistory:
    @pytest.mark.asyncio
    async def test_get_history(self, client: AsyncClient, mock_db: AsyncMock):
        mock_record = MagicMock(spec=ImportHistory)
        mock_record.id = uuid.uuid4()
        mock_record.tenant_id = uuid.uuid4()
        mock_record.filename = "test.csv"
        mock_record.total = 10
        mock_record.success = 8
        mock_record.errors_count = 2
        mock_record.status = ImportStatus.COMPLETED
        mock_record.created_at = "2026-01-01T00:00:00"

        mock_scalars = MagicMock()
        mock_scalars.all.return_value = [mock_record]
        mock_result = MagicMock()
        mock_result.scalars.return_value = mock_scalars
        mock_result.scalar.return_value = 1

        mock_db.execute = AsyncMock(side_effect=[
            MagicMock(scalar=MagicMock(return_value=1)),  # count query
            mock_result,  # list query
        ])

        response = await client.get("/history", headers=AUTH_HEADER)
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 1
        assert len(data["items"]) == 1
        assert data["items"][0]["filename"] == "test.csv"
