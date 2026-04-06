import json

import aiobotocore.session

from app.config import settings


class StorageService:
    def __init__(self):
        self.session = aiobotocore.session.get_session()
        self.bucket = settings.s3_bucket_name
        self.endpoint_url = settings.s3_endpoint_url

    def _client(self):
        return self.session.create_client(
            "s3",
            endpoint_url=self.endpoint_url,
            aws_access_key_id=settings.s3_access_key,
            aws_secret_access_key=settings.s3_secret_key,
            region_name="us-east-1",
        )

    async def ensure_bucket(self) -> None:
        async with self._client() as client:
            try:
                await client.head_bucket(Bucket=self.bucket)
            except Exception:
                await client.create_bucket(Bucket=self.bucket)
            # Always ensure public-read policy
            policy = {
                "Version": "2012-10-17",
                "Statement": [
                    {
                        "Effect": "Allow",
                        "Principal": "*",
                        "Action": ["s3:GetObject"],
                        "Resource": [f"arn:aws:s3:::{self.bucket}/*"],
                    }
                ],
            }
            await client.put_bucket_policy(
                Bucket=self.bucket, Policy=json.dumps(policy)
            )

    async def upload_media(self, key: str, data: bytes, content_type: str) -> str:
        async with self._client() as client:
            await client.put_object(
                Bucket=self.bucket,
                Key=key,
                Body=data,
                ContentType=content_type,
            )
        return f"{settings.s3_public_url}/{self.bucket}/{key}"
