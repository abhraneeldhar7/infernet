import asyncio
import uuid
from functools import lru_cache

import boto3
from botocore.config import Config

from app.core.config import get_settings


class ObjectStorage:
    def __init__(self) -> None:
        settings = get_settings()
        self._bucket = settings.NEONDB_S3_BUCKET_NAME
        self._base_url = f"{settings.NEONDB_S3_ENDPOINT_URL.rstrip('/')}/{self._bucket}"
        self._client = boto3.client(
            "s3",
            endpoint_url=settings.NEONDB_S3_ENDPOINT_URL,
            aws_access_key_id=settings.NEONDB_S3_ACCESS_KEY_ID,
            aws_secret_access_key=settings.NEONDB_S3_SECRET_ACCESS_KEY,
            region_name=settings.NEONDB_S3_REGION,
            config=Config(s3={"addressing_style": "path"}),
        )

    async def put(self, key: str, content: bytes, content_type: str) -> str:
        await asyncio.to_thread(
            self._client.put_object,
            Bucket=self._bucket,
            Key=key,
            Body=content,
            ContentType=content_type,
        )
        # the key never changes, so the version breaks caches on every upload
        return f"{self._base_url}/{key}?v={uuid.uuid4().hex[:5]}"

    async def delete(self, key: str) -> None:
        try:
            await asyncio.to_thread(self._client.delete_object, Bucket=self._bucket, Key=key)
        except Exception:
            # storage cleanup must never block record deletion
            pass

    async def clear(self) -> None:
        def _clear() -> None:
            paginator = self._client.get_paginator("list_objects_v2")
            for page in paginator.paginate(Bucket=self._bucket):
                keys = [obj["Key"] for obj in page.get("Contents", [])]
                if keys:
                    self._client.delete_objects(
                        Bucket=self._bucket,
                        Delete={"Objects": [{"Key": key} for key in keys]},
                    )

        await asyncio.to_thread(_clear)


@lru_cache
def get_storage() -> ObjectStorage:
    return ObjectStorage()
