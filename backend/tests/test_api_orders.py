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


async def create_test_order(client: AsyncClient, admin_headers, headers, quantity: int = 2, **changes):
    product_id = await create_test_product(client, admin_headers, **changes)
    await add_to_cart(client, headers, product_id, quantity)
    order = (await client.post("/orders", headers=headers)).json()
    return order, product_id


async def other_user_headers(create_user):
    response = await create_user("otheruser", "other@example.com", "12Ukrain34!")
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


# ---------- Мої замовлення ----------

@pytest.mark.asyncio
async def test_get_my_orders(client: AsyncClient, admin_headers, auth_headers):
    first, _ = await create_test_order(client, admin_headers, auth_headers)
    second, _ = await create_test_order(client, admin_headers, auth_headers, name="Футболка AoT", category="merch")

    response = await client.get("/orders", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    # Нові зверху
    assert data[0]["id"] == second["id"]
    assert data[1]["id"] == first["id"]
    assert len(data[0]["items"]) == 1


@pytest.mark.asyncio
async def test_get_my_orders_empty(client: AsyncClient, auth_headers):
    response = await client.get("/orders", headers=auth_headers)
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_get_orders_unauthorized(client: AsyncClient):
    response = await client.get("/orders")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_other_user_does_not_see_my_orders(client: AsyncClient, admin_headers, auth_headers, create_user):
    await create_test_order(client, admin_headers, auth_headers)

    other_headers = await other_user_headers(create_user)
    response = await client.get("/orders", headers=other_headers)
    assert response.json() == []


# ---------- Одне замовлення ----------

@pytest.mark.asyncio
async def test_get_order_by_id(client: AsyncClient, admin_headers, auth_headers):
    order, product_id = await create_test_order(client, admin_headers, auth_headers)

    response = await client.get(f"/orders/{order['id']}", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == order["id"]
    assert data["items"][0]["product_id"] == product_id
    assert data["items"][0]["product_name"] == "Фігурка Мікаси"


@pytest.mark.asyncio
async def test_get_order_not_found(client: AsyncClient, auth_headers):
    response = await client.get("/orders/999", headers=auth_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_order_invalid_id(client: AsyncClient, auth_headers):
    response = await client.get("/orders/0", headers=auth_headers)
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_get_other_user_order(client: AsyncClient, admin_headers, auth_headers, create_user):
    order, _ = await create_test_order(client, admin_headers, auth_headers)

    # Чуже замовлення - для іншого юзера його "не існує"
    other_headers = await other_user_headers(create_user)
    response = await client.get(f"/orders/{order['id']}", headers=other_headers)
    assert response.status_code == 404


# ---------- Скасування ----------

@pytest.mark.asyncio
async def test_cancel_order(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)

    response = await client.post(f"/orders/{order['id']}/cancel", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"


@pytest.mark.asyncio
async def test_cancel_order_returns_stock(client: AsyncClient, admin_headers, auth_headers):
    order, product_id = await create_test_order(client, admin_headers, auth_headers, quantity=2, stock=5)
    assert (await client.get(f"/products/{product_id}")).json()["stock"] == 3

    await client.post(f"/orders/{order['id']}/cancel", headers=auth_headers)

    assert (await client.get(f"/products/{product_id}")).json()["stock"] == 5


@pytest.mark.asyncio
async def test_cancel_order_twice(client: AsyncClient, admin_headers, auth_headers):
    order, product_id = await create_test_order(client, admin_headers, auth_headers, quantity=2, stock=5)
    await client.post(f"/orders/{order['id']}/cancel", headers=auth_headers)

    response = await client.post(f"/orders/{order['id']}/cancel", headers=auth_headers)
    assert response.status_code == 400
    # Склад не повернувся двічі
    assert (await client.get(f"/products/{product_id}")).json()["stock"] == 5


@pytest.mark.asyncio
async def test_cancel_paid_order(client: AsyncClient, admin_headers, auth_headers, test_session):
    from app.models.order import Order, OrderStatus

    order, _ = await create_test_order(client, admin_headers, auth_headers)

    # Адмінки ще нема - ставимо paid прямо в базі
    db_order = await test_session.get(Order, order["id"])
    db_order.status = OrderStatus.paid
    await test_session.commit()

    response = await client.post(f"/orders/{order['id']}/cancel", headers=auth_headers)
    assert response.status_code == 400
    assert response.json()["detail"] == "Only pending order can be cancelled"


@pytest.mark.asyncio
async def test_cancel_other_user_order(client: AsyncClient, admin_headers, auth_headers, create_user):
    order, _ = await create_test_order(client, admin_headers, auth_headers)

    other_headers = await other_user_headers(create_user)
    response = await client.post(f"/orders/{order['id']}/cancel", headers=other_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_cancel_order_not_found(client: AsyncClient, auth_headers):
    response = await client.post("/orders/999/cancel", headers=auth_headers)
    assert response.status_code == 404
