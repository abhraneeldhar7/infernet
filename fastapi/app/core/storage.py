import asyncio
import uuid
from functools import lru_cache

import boto3
from botocore.config import Config

from app.core.config import get_settings


def avatar_key(user_id: str) -> str:
    return f"users/{user_id}/avatar"


def workspace_logo_key(workspace_id: str) -> str:
    return f"workspaces/{workspace_id}/logo"


class ObjectStorage:
    def __init__(self) -> None:
        settings = get_settings()
        self.bucket = settings.AWS_S3_BUCKET_NAME
        self.base_url = f"{settings.AWS_ENDPOINT_URL_S3.rstrip('/')}/{self.bucket}"
        self.client = boto3.client(
            "s3",
            endpoint_url=settings.AWS_ENDPOINT_URL_S3,
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            config=Config(s3={"addressing_style": "path"}),
        )

    async def put_avatar(self, user_id: str, content: bytes, content_type: str) -> str:
        key = avatar_key(user_id)
        await asyncio.to_thread(
            self.client.put_object,
            Bucket=self.bucket,
            Key=key,
            Body=content,
            ContentType=content_type,
        )
        # the key never changes, so the version breaks caches on every upload
        return f"{self.base_url}/{key}?v={uuid.uuid4().hex[:5]}"

    async def delete_avatar(self, user_id: str) -> None:
        try:
            await asyncio.to_thread(self.client.delete_object, Bucket=self.bucket, Key=avatar_key(user_id))
        except Exception:
            # storage cleanup must never block account deletion
            pass

    async def put_workspace_logo(self, workspace_id: str, content: bytes, content_type: str) -> str:
        key = workspace_logo_key(workspace_id)
        await asyncio.to_thread(
            self.client.put_object,
            Bucket=self.bucket,
            Key=key,
            Body=content,
            ContentType=content_type,
        )
        return f"{self.base_url}/{key}?v={uuid.uuid4().hex[:5]}"

    async def delete_workspace_logo(self, workspace_id: str) -> None:
        try:
            await asyncio.to_thread(
                self.client.delete_object, Bucket=self.bucket, Key=workspace_logo_key(workspace_id)
            )
        except Exception:
            pass


@lru_cache
def get_storage() -> ObjectStorage:
    return ObjectStorage()
