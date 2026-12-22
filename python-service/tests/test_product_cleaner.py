import pytest

from product_cleaner import clean_price, clean_stock, recheck_products


@pytest.mark.parametrize(
    ("messy_price", "expected_price"),
    [
        ("$1,299.00", "1299.00"),
        (" AUD 45 ", "45.00"),
        ("12.345", "12.35"),
        ("1.299,00", "1.299,00"),  # Ambiguous, so it must be left for the user
        ("-5", "-5"),
        ("POA", "POA"),
    ],
)
def test_clean_price(messy_price, expected_price):
    assert clean_price(messy_price) == expected_price


@pytest.mark.parametrize(
    ("messy_stock", "expected_stock"),
    [
        ("1,200", "1200"),
        ("12.0", "12"),
        ("25 pcs", "25"),
        ("2.5", "2.5"),
        ("In stock", "In stock"),
    ],
)
def test_clean_stock(messy_stock, expected_stock):
    assert clean_stock(messy_stock) == expected_stock


def test_repeated_skus_ignore_case():
    products = [{"sku": sku, "name": "Bit", "price": "1"} for sku in ["AB-1", "ab-1", "AB-2"]]
    results = recheck_products(["sku", "name", "price"], products)
    assert ["sku" in result["issues"] for result in results] == [True, True, False]
