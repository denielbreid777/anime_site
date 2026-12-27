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


async def create_test_order(client: AsyncClient, admin_headers, headers, quantity: int = 2, **changes):
    product_id = await create_test_product(client, admin_headers, **changes)
    await client.post("/cart", json={"product_id": product_id, "quantity": quantity}, headers=headers)
    order = (await client.post("/orders", headers=headers)).json()
    return order, product_id


async def change_status(client: AsyncClient, admin_headers, order_id: int, new_status: str):
    return await client.patch(f"/admin/orders/{order_id}", json={"status": new_status}, headers=admin_headers)


# ---------- Всі замовлення ----------

@pytest.mark.asyncio
async def test_admin_sees_all_orders(client: AsyncClient, admin_headers, auth_headers, create_user):
    await create_test_order(client, admin_headers, auth_headers)

    other = await create_user("otheruser", "other@example.com", "12Ukrain34!")
    other_headers = {"Authorization": f"Bearer {other.json()['access_token']}"}
    await create_test_order(client, admin_headers, other_headers, name="Футболка AoT", category="merch")

    response = await client.get("/admin/orders", headers=admin_headers)
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert data[0]["user_id"] != data[1]["user_id"]


@pytest.mark.asyncio
async def test_admin_orders_filter_by_status(client: AsyncClient, admin_headers, auth_headers):
    first, _ = await create_test_order(client, admin_headers, auth_headers)
    await create_test_order(client, admin_headers, auth_headers, name="Футболка AoT", category="merch")
    await change_status(client, admin_headers, first["id"], "paid")

    response = await client.get("/admin/orders?status=paid", headers=admin_headers)
    data = response.json()
    assert len(data) == 1
    assert data[0]["id"] == first["id"]


@pytest.mark.asyncio
async def test_admin_orders_as_user(client: AsyncClient, auth_headers):
    response = await client.get("/admin/orders", headers=auth_headers)
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_admin_orders_unauthorized(client: AsyncClient):
    response = await client.get("/admin/orders")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_admin_get_any_order(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)

    response = await client.get(f"/admin/orders/{order['id']}", headers=admin_headers)
    assert response.status_code == 200
    assert response.json()["id"] == order["id"]


@pytest.mark.asyncio
async def test_admin_get_order_not_found(client: AsyncClient, admin_headers):
    response = await client.get("/admin/orders/999", headers=admin_headers)
    assert response.status_code == 404


# ---------- Статуси ----------

@pytest.mark.asyncio
async def test_full_order_way(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)

    for new_status in ["paid", "shipped", "delivered"]:
        response = await change_status(client, admin_headers, order["id"], new_status)
        assert response.status_code == 200
        assert response.json()["status"] == new_status

    # Юзер теж бачить новий статус
    my_order = (await client.get(f"/orders/{order['id']}", headers=auth_headers)).json()
    assert my_order["status"] == "delivered"


@pytest.mark.asyncio
async def test_skip_status_not_allowed(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)

    response = await change_status(client, admin_headers, order["id"], "delivered")
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_status_back_not_allowed(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)
    await change_status(client, admin_headers, order["id"], "paid")

    response = await change_status(client, admin_headers, order["id"], "pending")
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_cant_cancel_shipped(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)
    await change_status(client, admin_headers, order["id"], "paid")
    await change_status(client, admin_headers, order["id"], "shipped")

    response = await change_status(client, admin_headers, order["id"], "cancelled")
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_admin_cancel_paid_returns_stock(client: AsyncClient, admin_headers, auth_headers):
    order, product_id = await create_test_order(client, admin_headers, auth_headers, quantity=2, stock=5)
    await change_status(client, admin_headers, order["id"], "paid")
    assert (await client.get(f"/products/{product_id}")).json()["stock"] == 3

    response = await change_status(client, admin_headers, order["id"], "cancelled")
    assert response.status_code == 200
    assert (await client.get(f"/products/{product_id}")).json()["stock"] == 5


@pytest.mark.asyncio
async def test_cancelled_order_is_final(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)
    await change_status(client, admin_headers, order["id"], "cancelled")

    response = await change_status(client, admin_headers, order["id"], "paid")
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_wrong_status_value(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)

    response = await change_status(client, admin_headers, order["id"], "lost")
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_change_status_as_user(client: AsyncClient, admin_headers, auth_headers):
    order, _ = await create_test_order(client, admin_headers, auth_headers)

    response = await client.patch(f"/admin/orders/{order['id']}", json={"status": "paid"}, headers=auth_headers)
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_change_status_not_found(client: AsyncClient, admin_headers):
    response = await change_status(client, admin_headers, 999, "paid")
    assert response.status_code == 404


# ---------- Товари (і сховані) ----------

@pytest.mark.asyncio
async def test_admin_sees_hidden_products(client: AsyncClient, admin_headers):
    await create_test_product(client, admin_headers)
    hidden_id = await create_test_product(client, admin_headers, name="Старий мерч", category="merch")
    await client.delete(f"/products/{hidden_id}", headers=admin_headers)

    # У магазині видно 1, адмін бачить 2
    assert len((await client.get("/products")).json()) == 1
    response = await client.get("/admin/products", headers=admin_headers)
    assert response.status_code == 200
    assert len(response.json()) == 2

    hidden = (await client.get("/admin/products?is_active=false", headers=admin_headers)).json()
    assert len(hidden) == 1
    assert hidden[0]["id"] == hidden_id


@pytest.mark.asyncio
async def test_admin_products_as_user(client: AsyncClient, auth_headers):
    response = await client.get("/admin/products", headers=auth_headers)
    assert response.status_code == 403


# ---------- Юзери ----------

@pytest.mark.asyncio
async def test_admin_sees_users(client: AsyncClient, admin_headers, auth_headers):
    response = await client.get("/admin/users", headers=admin_headers)
    assert response.status_code == 200
    usernames = [user["username"] for user in response.json()]
    assert "admin" in usernames
    assert "testuser" in usernames
    # Паролів у відповіді нема
    assert "hashed_password" not in response.json()[0]


@pytest.mark.asyncio
async def test_admin_users_as_user(client: AsyncClient, auth_headers):
    response = await client.get("/admin/users", headers=auth_headers)
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_make_user_admin(client: AsyncClient, admin_headers, auth_headers):
    user_id = (await client.get("/account/me", headers=auth_headers)).json()["id"]

    response = await client.patch(f"/admin/users/{user_id}", json={"is_admin": True}, headers=admin_headers)
    assert response.status_code == 200
    assert response.json()["is_admin"] is True

    # Тепер він може те що адмін
    assert (await client.get("/admin/orders", headers=auth_headers)).status_code == 200

    # І забрати права назад
    response = await client.patch(f"/admin/users/{user_id}", json={"is_admin": False}, headers=admin_headers)
    assert response.json()["is_admin"] is False
    assert (await client.get("/admin/orders", headers=auth_headers)).status_code == 403


@pytest.mark.asyncio
async def test_admin_cant_change_himself(client: AsyncClient, admin_headers):
    admin_id = (await client.get("/account/me", headers=admin_headers)).json()["id"]

    response = await client.patch(f"/admin/users/{admin_id}", json={"is_admin": False}, headers=admin_headers)
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_make_admin_user_not_found(client: AsyncClient, admin_headers):
    response = await client.patch("/admin/users/999", json={"is_admin": True}, headers=admin_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_make_admin_as_user(client: AsyncClient, auth_headers):
    user_id = (await client.get("/account/me", headers=auth_headers)).json()["id"]

    # Сам себе адміном не зробиш
    response = await client.patch(f"/admin/users/{user_id}", json={"is_admin": True}, headers=auth_headers)
    assert response.status_code == 403
