import pytest
from httpx import AsyncClient


async def create_test_product(client: AsyncClient, admin_headers, **changes):
    data = {
        "name": "Фігурка Мікаси",
        "description": "Фігурка 20 см з підставкою",
        "price": 1999,
        "stock": 5,
        "category": "figure",
        **changes
    }
    response = await client.post("/products", json=data, headers=admin_headers)
    return response.json()["id"]


async def add_to_cart(client: AsyncClient, headers, product_id: int, quantity: int = 1):
    await client.post("/cart", json={"product_id": product_id, "quantity": quantity}, headers=headers)


# ---------- Оформлення ----------

@pytest.mark.asyncio
async def test_create_order(client: AsyncClient, admin_headers, auth_headers):
    first_id = await create_test_product(client, admin_headers)
    second_id = await create_test_product(client, admin_headers, name="Футболка AoT", price=2500, category="merch")
    await add_to_cart(client, auth_headers, first_id, 2)
    await add_to_cart(client, auth_headers, second_id, 1)

    response = await client.post("/orders", headers=auth_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["status"] == "pending"
    assert data["total_price"] == 1999 * 2 + 2500
    assert len(data["items"]) == 2
    assert "created_at" in data


@pytest.mark.asyncio
async def test_order_items_have_price_and_name(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)
    await add_to_cart(client, auth_headers, product_id, 3)

    data = (await client.post("/orders", headers=auth_headers)).json()
    item = data["items"][0]
    assert item["product_id"] == product_id
    assert item["product_name"] == "Фігурка Мікаси"
    assert item["quantity"] == 3
    assert item["price"] == 1999


@pytest.mark.asyncio
async def test_create_order_decreases_stock(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers, stock=5)
    await add_to_cart(client, auth_headers, product_id, 2)

    await client.post("/orders", headers=auth_headers)

    product = (await client.get(f"/products/{product_id}")).json()
    assert product["stock"] == 3


@pytest.mark.asyncio
async def test_create_order_clears_cart(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)
    await add_to_cart(client, auth_headers, product_id, 1)

    await client.post("/orders", headers=auth_headers)

    cart = (await client.get("/cart", headers=auth_headers)).json()
    assert cart["items"] == []
    assert cart["total_price"] == 0


@pytest.mark.asyncio
async def test_order_price_does_not_change(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers, price=1000)
    await add_to_cart(client, auth_headers, product_id, 1)
    order = (await client.post("/orders", headers=auth_headers)).json()

    # Адмін підняв ціну - в замовленні лишилась стара
    await client.patch(f"/products/{product_id}", json={"price": 5000}, headers=admin_headers)
    assert order["items"][0]["price"] == 1000
    assert order["total_price"] == 1000


# ---------- Помилки ----------

@pytest.mark.asyncio
async def test_create_order_empty_cart(client: AsyncClient, auth_headers):
    response = await client.post("/orders", headers=auth_headers)
    assert response.status_code == 400
    assert response.json()["detail"] == "Cart is empty"


@pytest.mark.asyncio
async def test_create_order_unauthorized(client: AsyncClient):
    response = await client.post("/orders")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_create_order_not_enough_stock(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers, stock=5)
    await add_to_cart(client, auth_headers, product_id, 3)

    # Поки товар лежав в кошику, на складі лишилась 1 штука
    await client.patch(f"/products/{product_id}", json={"stock": 1}, headers=admin_headers)

    response = await client.post("/orders", headers=auth_headers)
    assert response.status_code == 400
    assert "Not enough stock" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_order_hidden_product(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)
    await add_to_cart(client, auth_headers, product_id, 1)

    # Поки товар лежав в кошику, адмін його сховав
    await client.delete(f"/products/{product_id}", headers=admin_headers)

    response = await client.post("/orders", headers=auth_headers)
    assert response.status_code == 400
    assert "not available" in response.json()["detail"]


@pytest.mark.asyncio
async def test_failed_order_changes_nothing(client: AsyncClient, admin_headers, auth_headers):
    good_id = await create_test_product(client, admin_headers, stock=5)
    bad_id = await create_test_product(client, admin_headers, name="Останній мерч", stock=5, category="merch")
    await add_to_cart(client, auth_headers, good_id, 2)
    await add_to_cart(client, auth_headers, bad_id, 3)
    await client.patch(f"/products/{bad_id}", json={"stock": 1}, headers=admin_headers)

    response = await client.post("/orders", headers=auth_headers)
    assert response.status_code == 400

    # Нічого не змінилось: склад той самий і кошик на місці
    assert (await client.get(f"/products/{good_id}")).json()["stock"] == 5
    cart = (await client.get("/cart", headers=auth_headers)).json()
    assert len(cart["items"]) == 2
