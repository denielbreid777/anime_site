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


async def other_user_headers(create_user):
    response = await create_user("otheruser", "other@example.com", "12Ukrain34!")
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


# ---------- Мій кошик ----------

@pytest.mark.asyncio
async def test_get_empty_cart(client: AsyncClient, auth_headers):
    response = await client.get("/cart", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["items"] == []
    assert data["total_quantity"] == 0
    assert data["total_price"] == 0


@pytest.mark.asyncio
async def test_get_cart_unauthorized(client: AsyncClient):
    response = await client.get("/cart")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_cart_total(client: AsyncClient, admin_headers, auth_headers):
    first_id = await create_test_product(client, admin_headers)
    second_id = await create_test_product(client, admin_headers, name="Футболка AoT", price=2500, category="merch")

    await client.post("/cart", json={"product_id": first_id, "quantity": 2}, headers=auth_headers)
    await client.post("/cart", json={"product_id": second_id, "quantity": 1}, headers=auth_headers)

    response = await client.get("/cart", headers=auth_headers)
    data = response.json()
    assert len(data["items"]) == 2
    assert data["total_quantity"] == 3
    assert data["total_price"] == 1999 * 2 + 2500


# ---------- Додавання ----------

@pytest.mark.asyncio
async def test_add_to_cart(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)

    response = await client.post("/cart", json={"product_id": product_id, "quantity": 2}, headers=auth_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["product_id"] == product_id
    assert data["quantity"] == 2
    assert data["product_name"] == "Фігурка Мікаси"
    assert data["product_price"] == 1999


@pytest.mark.asyncio
async def test_add_same_product_twice(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)

    await client.post("/cart", json={"product_id": product_id, "quantity": 1}, headers=auth_headers)
    response = await client.post("/cart", json={"product_id": product_id, "quantity": 2}, headers=auth_headers)
    assert response.status_code == 201
    assert response.json()["quantity"] == 3

    # В кошику все одно одна позиція
    cart = (await client.get("/cart", headers=auth_headers)).json()
    assert len(cart["items"]) == 1


@pytest.mark.asyncio
async def test_add_more_than_stock(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers, stock=2)

    response = await client.post("/cart", json={"product_id": product_id, "quantity": 3}, headers=auth_headers)
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_add_more_than_stock_second_time(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers, stock=3)

    await client.post("/cart", json={"product_id": product_id, "quantity": 2}, headers=auth_headers)
    response = await client.post("/cart", json={"product_id": product_id, "quantity": 2}, headers=auth_headers)
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_add_product_not_found(client: AsyncClient, auth_headers):
    response = await client.post("/cart", json={"product_id": 999, "quantity": 1}, headers=auth_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_add_hidden_product(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)
    await client.delete(f"/products/{product_id}", headers=admin_headers)

    response = await client.post("/cart", json={"product_id": product_id, "quantity": 1}, headers=auth_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_add_zero_quantity(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)

    response = await client.post("/cart", json={"product_id": product_id, "quantity": 0}, headers=auth_headers)
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_add_to_cart_unauthorized(client: AsyncClient):
    response = await client.post("/cart", json={"product_id": 1, "quantity": 1})
    assert response.status_code == 401


# ---------- Зміна кількості ----------

@pytest.mark.asyncio
async def test_update_cart_item(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)
    item_id = (await client.post("/cart", json={"product_id": product_id, "quantity": 1}, headers=auth_headers)).json()["id"]

    response = await client.patch(f"/cart/{item_id}", json={"quantity": 4}, headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["quantity"] == 4


@pytest.mark.asyncio
async def test_update_cart_item_more_than_stock(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers, stock=2)
    item_id = (await client.post("/cart", json={"product_id": product_id, "quantity": 1}, headers=auth_headers)).json()["id"]

    response = await client.patch(f"/cart/{item_id}", json={"quantity": 5}, headers=auth_headers)
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_update_cart_item_not_found(client: AsyncClient, auth_headers):
    response = await client.patch("/cart/999", json={"quantity": 2}, headers=auth_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_other_user_cart_item(client: AsyncClient, admin_headers, auth_headers, create_user):
    product_id = await create_test_product(client, admin_headers)
    item_id = (await client.post("/cart", json={"product_id": product_id, "quantity": 1}, headers=auth_headers)).json()["id"]

    # Чужий кошик - для іншого юзера цього запису "не існує"
    other_headers = await other_user_headers(create_user)
    response = await client.patch(f"/cart/{item_id}", json={"quantity": 2}, headers=other_headers)
    assert response.status_code == 404


# ---------- Видалення ----------

@pytest.mark.asyncio
async def test_delete_cart_item(client: AsyncClient, admin_headers, auth_headers):
    product_id = await create_test_product(client, admin_headers)
    item_id = (await client.post("/cart", json={"product_id": product_id, "quantity": 1}, headers=auth_headers)).json()["id"]

    response = await client.delete(f"/cart/{item_id}", headers=auth_headers)
    assert response.status_code == 204

    cart = (await client.get("/cart", headers=auth_headers)).json()
    assert cart["items"] == []


@pytest.mark.asyncio
async def test_delete_cart_item_not_found(client: AsyncClient, auth_headers):
    response = await client.delete("/cart/999", headers=auth_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_delete_other_user_cart_item(client: AsyncClient, admin_headers, auth_headers, create_user):
    product_id = await create_test_product(client, admin_headers)
    item_id = (await client.post("/cart", json={"product_id": product_id, "quantity": 1}, headers=auth_headers)).json()["id"]

    other_headers = await other_user_headers(create_user)
    response = await client.delete(f"/cart/{item_id}", headers=other_headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_cart_is_private(client: AsyncClient, admin_headers, auth_headers, create_user):
    product_id = await create_test_product(client, admin_headers)
    await client.post("/cart", json={"product_id": product_id, "quantity": 1}, headers=auth_headers)

    # Інший юзер бачить свій порожній кошик, а не мій
    other_headers = await other_user_headers(create_user)
    cart = (await client.get("/cart", headers=other_headers)).json()
    assert cart["items"] == []
