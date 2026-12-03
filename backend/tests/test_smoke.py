import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_smoke_openapi(client: AsyncClient):
    response = await client.get("http://test/openapi.json")  # openapi без /api
    assert response.status_code == 200
